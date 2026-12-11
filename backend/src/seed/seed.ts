import bcrypt from 'bcryptjs';
import mongoose, { Types } from 'mongoose';
import { User } from '../models/User.js';
import { Restaurant } from '../models/Restaurant.js';
import { FoodPool } from '../models/FoodPool.js';
import { FoodPoolItem } from '../models/FoodPoolItem.js';
import { Order } from '../models/Order.js';
import { Payment } from '../models/Payment.js';
import { DEFAULT_MILESTONES } from '../config/pricing.js';
import { randomCode } from '../utils/ids.js';
import { recomputePoolTotals } from '../services/foodpool.service.js';
import { advanceOrderStatus, checkout, simulatePayment } from '../services/order.service.js';
import { CAMPUSES, DEMO_PASSWORD, RESTAURANTS, STUDENTS } from './data.js';

/* eslint-disable @typescript-eslint/no-explicit-any */

const CAMPUS = CAMPUSES[0].name;
const MIN = 60_000;
const DAY = 86_400_000;

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Pick = [email: string, item: string, qty: number];

interface Ctx {
  users: Map<string, any>;
  restaurants: Map<string, any>;
  admin: any;
}

async function makePool(
  ctx: Ctx,
  opts: {
    name: string;
    restaurant: string;
    organizer: string;
    location: string;
    members: string[];
    maxMembers: number;
    target: number; // rupees
    deadlineMins: number; // relative to now (negative = past)
    createdAgoMins?: number;
    instructions?: string;
    picks: Pick[];
    status?: 'open' | 'locked';
  },
) {
  const r = ctx.restaurants.get(opts.restaurant);
  const org = ctx.users.get(opts.organizer);
  const now = Date.now();
  const createdAt = new Date(now - (opts.createdAgoMins ?? 30) * MIN);
  const allMembers = [opts.organizer, ...opts.members.filter((m) => m !== opts.organizer)];
  const pool = await FoodPool.create({
    name: opts.name,
    inviteCode: randomCode(8),
    creator: org._id,
    restaurant: r._id,
    campus: CAMPUS,
    location: opts.location,
    members: allMembers.map((e, i) => ({ user: ctx.users.get(e)._id, joinedAt: new Date(createdAt.getTime() + i * 3 * MIN) })),
    maxMembers: opts.maxMembers,
    targetValue: opts.target * 100,
    joinDeadline: new Date(now + opts.deadlineMins * MIN),
    pickupTime: new Date(now + (opts.deadlineMins + 45) * MIN),
    instructions: opts.instructions ?? '',
    status: opts.status ?? (opts.deadlineMins > 0 ? 'open' : 'locked'),
    milestones: DEFAULT_MILESTONES,
  });
  for (const [email, itemName, qty] of opts.picks) {
    const item = r.menu.find((m: any) => m.name === itemName);
    if (!item) throw new Error(`Seed: menu item "${itemName}" not found at ${r.name}`);
    await FoodPoolItem.create({
      foodPool: pool._id,
      user: ctx.users.get(email)._id,
      menuItemId: item._id,
      name: item.name,
      isVeg: item.isVeg,
      image: item.image,
      quantity: qty,
      priceSnapshot: item.price,
      subtotal: item.price * qty,
    });
  }
  await recomputePoolTotals(pool._id);
  await FoodPool.collection.updateOne({ _id: pool._id }, { $set: { createdAt } });
  return pool;
}

async function backdate(poolId: Types.ObjectId, orderId: string, at: Date) {
  const steps = [0, 20, 30, 55, 75];
  const order = await Order.findById(orderId);
  if (!order) return;
  const history = order.statusHistory.map((h: any, i: number) => ({ status: h.status, note: h.note, at: new Date(at.getTime() + (steps[i] ?? 80) * MIN) }));
  await Order.collection.updateOne({ _id: order._id }, { $set: { createdAt: at, updatedAt: history[history.length - 1].at, statusHistory: history } });
  await Payment.collection.updateMany({ order: order._id }, { $set: { createdAt: at, updatedAt: new Date(at.getTime() + 10 * MIN) } });
  await FoodPool.collection.updateOne({ _id: poolId }, { $set: { createdAt: new Date(at.getTime() - 60 * MIN), updatedAt: history[history.length - 1].at } });
  await FoodPoolItem.collection.updateMany({ foodPool: poolId }, { $set: { createdAt: new Date(at.getTime() - 40 * MIN) } });
}

async function checkoutAndPay(ctx: Ctx, pool: any, payers: 'all' | string[]) {
  const org = ctx.users.get([...ctx.users.keys()].find((k) => String(ctx.users.get(k)._id) === String(pool.creator))!);
  const order = await checkout(String(pool._id), String(org._id), 'student');
  for (const c of order.contributions) {
    const email = [...ctx.users.entries()].find(([, u]) => String(u._id) === c.user)?.[0];
    if (payers === 'all' || (email && payers.includes(email))) {
      await simulatePayment(order.id, c.user, 'student', { outcome: 'success' });
    }
  }
  return order;
}

export async function seedDatabase() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const users = new Map<string, any>();
  for (const s of STUDENTS) {
    const u = await User.create({
      name: s.name,
      email: s.email,
      passwordHash,
      college: CAMPUS,
      hostel: s.hostel,
      avatarColor: s.color,
      preferences: { diet: s.diet, cuisines: s.cuisines, budgetPerOrder: 25000 },
      role: 'student',
      verification: { status: 'simulated_verified', verifiedAt: new Date() },
    });
    users.set(s.email, u);
  }
  const admin = await User.create({
    name: 'Ops Admin',
    email: 'admin@campusfoodpool.demo',
    passwordHash,
    college: CAMPUS,
    hostel: 'Academic Block Gate',
    role: 'admin',
    avatarColor: '#111827',
  });

  const restaurants = new Map<string, any>();
  for (const r of RESTAURANTS) {
    const doc = await Restaurant.create({
      ...r,
      costForTwo: r.costForTwo * 100,
      priceLevel: r.costForTwo > 450 ? 3 : r.costForTwo > 280 ? 2 : 1,
      isPureVeg: r.isPureVeg ?? false,
      servesCampuses: [CAMPUS],
      menu: r.menu.map(([name, category, rupees, isVeg, image, isBestseller, description]) => ({
        name, category, price: rupees * 100, isVeg, image, isBestseller: Boolean(isBestseller), description: description ?? '',
      })),
    });
    restaurants.set(r.slug, doc);
  }
  const ctx: Ctx = { users, restaurants, admin };

  /* ---------------- Historical completed FoodPools (past 28 days) ---------------- */
  const rand = mulberry32(42);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
  const emails = STUDENTS.map((s) => s.email);
  const poolNames = ['Midnight Munchies', 'Post-Lab Feast', 'Hackathon Fuel', 'Sunday Binge', 'Match Night Order', 'Birthday Treat', 'Project Submission Party', 'Weekend Combo', 'Rainy Day Cravings', 'Fest Prep Dinner'];
  const histRestaurants = ['slice-republic', 'biryani-junction', 'biryani-junction', 'burger-barn', 'dosa-plaza-express', 'wok-this-way', 'the-punjabi-dhaba', 'roll-call', 'sweet-tooth-desserts', 'andhra-spice-kitchen', 'slice-republic', 'campus-cafe', 'green-bowl-co'];
  const locations = CAMPUSES[0].locations.slice(0, 5);
  for (let i = 0; i < 26; i++) {
    const slug = histRestaurants[i % histRestaurants.length];
    const r = restaurants.get(slug);
    const organizer = pick(emails);
    const size = 3 + Math.floor(rand() * 5);
    const members = [organizer];
    while (members.length < size) {
      const e = pick(emails);
      if (!members.includes(e)) members.push(e);
    }
    const picks: Pick[] = [];
    for (const m of members) {
      const n = 1 + Math.floor(rand() * 2);
      for (let k = 0; k < n; k++) {
        const item = pick(r.menu as any[]);
        if (!picks.some(([e, it]) => e === m && it === item.name)) picks.push([m, item.name, rand() > 0.8 ? 2 : 1]);
      }
    }
    // Spread over the last 4 weeks with more activity on weekends (Fri-Sun evenings).
    let daysAgo = 1 + Math.floor(rand() * 27);
    const dow = new Date(Date.now() - daysAgo * DAY).getDay();
    if (![0, 5, 6].includes(dow) && rand() < 0.4) daysAgo = Math.max(1, daysAgo - ((dow + 1) % 7));
    const pool = await makePool(ctx, {
      name: `${pick(poolNames)}`,
      restaurant: slug,
      organizer,
      location: pick(locations),
      members,
      maxMembers: Math.max(size, 6 + Math.floor(rand() * 4)),
      target: pick([600, 800, 1000, 1200]),
      deadlineMins: 30,
      createdAgoMins: 60,
      picks,
    });
    const order = await checkoutAndPay(ctx, pool, 'all');
    const orgId = String(pool.creator);
    for (let s = 0; s < 3; s++) await advanceOrderStatus(order.id, orgId, 'student');
    const at = new Date(Date.now() - daysAgo * DAY - Math.floor(rand() * 10) * 3600_000);
    await FoodPool.collection.updateOne({ _id: pool._id }, { $set: { joinDeadline: new Date(at.getTime() - 20 * MIN), pickupTime: new Date(at.getTime() + 60 * MIN) } });
    await backdate(pool._id, order.id, at);
  }

  // Two cancelled pools for realistic funnel metrics
  for (const [name, slug, org] of [['Too Late Pizza', 'slice-republic', 'kavya@iiits.in'], ['Quick Rolls', 'roll-call', 'aditya@iiits.in']] as const) {
    const p = await makePool(ctx, { name, restaurant: slug, organizer: org, location: 'Hostel Block C', members: [org], maxMembers: 5, target: 600, deadlineMins: 30, picks: [] });
    await FoodPool.collection.updateOne({ _id: p._id }, { $set: { status: 'cancelled', cancelledReason: 'Not enough participants', joinDeadline: new Date(Date.now() - 3 * DAY), createdAt: new Date(Date.now() - 3 * DAY - 2 * 3600_000) } });
  }

  /* ---------------- Live demo scenario ---------------- */
  await makePool(ctx, {
    name: 'Friday Night Feast', restaurant: 'slice-republic', organizer: 'priya@iiits.in', location: 'Hostel Block A',
    members: ['rohan@iiits.in', 'arjun@iiits.in'], maxMembers: 8, target: 1000, deadlineMins: 55, createdAgoMins: 25,
    instructions: 'Pickup at Block A gate. Ping the group when you reach. Add your pizza before 9!',
    picks: [
      ['priya@iiits.in', 'Margherita Pizza (Medium)', 1],
      ['rohan@iiits.in', 'Chicken Tikka Pizza (Medium)', 1],
      ['arjun@iiits.in', 'Peri Peri Fries', 1],
      ['arjun@iiits.in', 'Cold Coffee', 1],
    ],
  });
  await makePool(ctx, {
    name: 'Biryani Bros', restaurant: 'biryani-junction', organizer: 'vikram@iiits.in', location: 'Hostel Block B',
    members: ['karthik@iiits.in', 'nikhil@iiits.in', 'farhan@iiits.in', 'aarav@iiits.in'], maxMembers: 6, target: 1200, deadlineMins: 95, createdAgoMins: 40,
    instructions: 'Family pack split between Karthik and me. Everyone else add your own.',
    picks: [
      ['vikram@iiits.in', 'Family Pack Chicken Biryani (4)', 1],
      ['karthik@iiits.in', 'Chicken 65', 1],
      ['nikhil@iiits.in', 'Mutton Dum Biryani', 1],
      ['farhan@iiits.in', 'Chicken Dum Biryani', 1],
      ['aarav@iiits.in', 'Veg Dum Biryani', 1],
      ['aarav@iiits.in', 'Double Ka Meetha', 1],
    ],
  });
  await makePool(ctx, {
    name: 'Exam Week Dosa Run', restaurant: 'dosa-plaza-express', organizer: 'sneha@iiits.in', location: 'Girls Hostel 1',
    members: ['ananya@iiits.in', 'divya@iiits.in'], maxMembers: 6, target: 600, deadlineMins: 22, createdAgoMins: 35,
    picks: [
      ['sneha@iiits.in', 'Masala Dosa', 2],
      ['ananya@iiits.in', 'Ghee Podi Dosa', 1],
      ['ananya@iiits.in', 'Filter Coffee', 1],
      ['divya@iiits.in', 'Mini Meals', 1],
    ],
  });
  await makePool(ctx, {
    name: 'Late Night Momos', restaurant: 'wok-this-way', organizer: 'ishita@iiits.in', location: 'Girls Hostel 2',
    members: ['kavya@iiits.in', 'meera@iiits.in'], maxMembers: 8, target: 800, deadlineMins: 140, createdAgoMins: 15,
    picks: [
      ['ishita@iiits.in', 'Chicken Fried Momos (8)', 1],
      ['ishita@iiits.in', 'Chilli Chicken (Dry)', 1],
      ['kavya@iiits.in', 'Veg Hakka Noodles', 1],
      ['meera@iiits.in', 'Veg Steamed Momos (8)', 1],
    ],
  });
  await makePool(ctx, {
    name: 'Burger Barn Blitz', restaurant: 'burger-barn', organizer: 'aditya@iiits.in', location: 'Hostel Block C',
    members: ['rahul@iiits.in', 'sanya@iiits.in', 'rohan@iiits.in'], maxMembers: 4, target: 700, deadlineMins: 70, createdAgoMins: 50,
    picks: [
      ['aditya@iiits.in', 'Double Smash Burger', 1],
      ['rahul@iiits.in', 'Crispy Chicken Burger', 1],
      ['sanya@iiits.in', 'Paneer Tikka Burger', 1],
      ['rohan@iiits.in', 'Loaded Cheese Fries', 1],
      ['rohan@iiits.in', 'Oreo Shake', 1],
    ],
  });
  await makePool(ctx, {
    name: 'Block A Dessert Raid', restaurant: 'sweet-tooth-desserts', organizer: 'aarav@iiits.in', location: 'Hostel Block A',
    members: ['arjun@iiits.in'], maxMembers: 6, target: 500, deadlineMins: 180, createdAgoMins: 10,
    instructions: 'Brownies for the hackathon team. Join if you are in Block A.',
    picks: [
      ['aarav@iiits.in', 'Walnut Brownie', 2],
      ['arjun@iiits.in', 'Hot Fudge Sundae', 1],
    ],
  });
  await makePool(ctx, {
    name: 'Healthy Bowl Club', restaurant: 'green-bowl-co', organizer: 'divya@iiits.in', location: 'Girls Hostel 1',
    members: ['sanya@iiits.in'], maxMembers: 5, target: 700, deadlineMins: 120, createdAgoMins: 5,
    picks: [['divya@iiits.in', 'Paneer Protein Bowl', 1]],
  });

  // Checked out, waiting for contributions (Aarav and Arjun still to pay)
  const lunch = await makePool(ctx, {
    name: 'Punjabi Sunday Lunch', restaurant: 'the-punjabi-dhaba', organizer: 'priya@iiits.in', location: 'Hostel Block A',
    members: ['aarav@iiits.in', 'vikram@iiits.in', 'arjun@iiits.in'], maxMembers: 6, target: 1000, deadlineMins: 15, createdAgoMins: 70,
    picks: [
      ['priya@iiits.in', 'Paneer Butter Masala', 1],
      ['priya@iiits.in', 'Butter Naan', 2],
      ['aarav@iiits.in', 'Butter Chicken', 1],
      ['aarav@iiits.in', 'Butter Naan', 2],
      ['vikram@iiits.in', 'Tandoori Chicken (Half)', 1],
      ['arjun@iiits.in', 'Veg Thali', 1],
    ],
  });
  await FoodPool.updateOne({ _id: lunch._id }, { $set: { status: 'locked' } });
  await checkoutAndPay(ctx, lunch, ['priya@iiits.in', 'vikram@iiits.in']);

  // Paid and being prepared (tracking demo)
  const andhra = await makePool(ctx, {
    name: 'Andhra Meals Gang', restaurant: 'andhra-spice-kitchen', organizer: 'rahul@iiits.in', location: 'Hostel Block C',
    members: ['aarav@iiits.in', 'nikhil@iiits.in', 'farhan@iiits.in'], maxMembers: 6, target: 800, deadlineMins: 10, createdAgoMins: 90,
    picks: [
      ['rahul@iiits.in', 'Guntur Chicken Curry', 1],
      ['rahul@iiits.in', 'Curd Rice', 1],
      ['aarav@iiits.in', 'Andhra Veg Meals', 1],
      ['nikhil@iiits.in', 'Gongura Mutton', 1],
      ['farhan@iiits.in', 'Chicken Pulao', 1],
    ],
  });
  const andhraOrder = await checkoutAndPay(ctx, andhra, 'all');
  await advanceOrderStatus(andhraOrder.id, String(andhra.creator), 'student');

  return { users: users.size + 1, restaurants: restaurants.size, pools: await FoodPool.countDocuments(), orders: await Order.countDocuments() };
}

export async function clearDatabase() {
  const collections = await mongoose.connection.db!.collections();
  for (const c of collections) await c.deleteMany({});
}

export async function seedIfEmpty() {
  if (await User.exists({})) return false;
  await seedDatabase();
  return true;
}

export async function resetDemo() {
  await clearDatabase();
  const summary = await seedDatabase();
  return { reset: true, ...summary, at: new Date().toISOString() };
}
