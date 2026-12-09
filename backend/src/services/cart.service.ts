import { Types } from 'mongoose';
import { FoodPoolItem } from '../models/FoodPoolItem.js';
import { Restaurant } from '../models/Restaurant.js';
import { User } from '../models/User.js';
import { POOL_LIMITS } from '../config/pricing.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/AppError.js';
import { computePoolPricing } from './pricing.service.js';
import { getPoolOrThrow, recomputePoolTotals } from './foodpool.service.js';
import { emitPoolEvent } from './realtime.js';

type PoolDoc = Awaited<ReturnType<typeof getPoolOrThrow>>;

function assertMember(pool: PoolDoc, userId: string) {
  if (!pool.members.some((m) => String(m.user) === userId)) throw forbidden('Join this FoodPool to view or change its cart');
}

function assertCartEditable(pool: PoolDoc) {
  if (!['open', 'locked'].includes(pool.status))
    throw conflict('The cart is frozen because checkout has started or the FoodPool has ended', 'CART_LOCKED');
}

export async function addItem(poolId: string, userId: string, input: { menuItemId: string; quantity: number; note?: string }) {
  const pool = await getPoolOrThrow(poolId);
  assertMember(pool, userId);
  assertCartEditable(pool);
  if (!Types.ObjectId.isValid(input.menuItemId)) throw badRequest('Invalid menu item');

  const restaurant = await Restaurant.findById(pool.restaurant).lean();
  const menuItem = restaurant?.menu.find((m) => String(m._id) === input.menuItemId);
  if (!menuItem) throw badRequest("This item is not on the FoodPool restaurant's menu");
  if (!menuItem.isAvailable) throw conflict(`${menuItem.name} is currently unavailable`, 'ITEM_UNAVAILABLE');

  const existing = await FoodPoolItem.findOne({ foodPool: pool._id, user: userId, menuItemId: menuItem._id });
  if (existing) {
    const qty = existing.quantity + input.quantity;
    if (qty > POOL_LIMITS.maxItemQuantity) throw badRequest(`Maximum ${POOL_LIMITS.maxItemQuantity} of one item`);
    existing.quantity = qty;
    existing.subtotal = existing.priceSnapshot * qty;
    if (input.note !== undefined) existing.note = input.note;
    await existing.save();
  } else {
    await FoodPoolItem.create({
      foodPool: pool._id,
      user: userId,
      menuItemId: menuItem._id,
      name: menuItem.name,
      isVeg: menuItem.isVeg,
      image: menuItem.image,
      quantity: input.quantity,
      priceSnapshot: menuItem.price,
      subtotal: menuItem.price * input.quantity,
      note: input.note ?? '',
    });
  }
  await recomputePoolTotals(pool._id);
  emitPoolEvent(poolId, 'cart_updated', { userId });
  return getCart(poolId, userId);
}

async function loadOwnedItem(poolId: string, itemId: string, userId: string, role: string) {
  const pool = await getPoolOrThrow(poolId);
  assertMember(pool, userId);
  assertCartEditable(pool);
  if (!Types.ObjectId.isValid(itemId)) throw notFound('Cart item not found');
  const item = await FoodPoolItem.findOne({ _id: itemId, foodPool: pool._id });
  if (!item) throw notFound('Cart item not found');
  const isOwner = String(item.user) === userId;
  const isOrganizer = String(pool.creator) === userId || role === 'admin';
  if (!isOwner && !isOrganizer) throw forbidden("You can only change your own items");
  return { pool, item };
}

export async function updateItem(poolId: string, itemId: string, userId: string, role: string, input: { quantity?: number; note?: string }) {
  const { pool, item } = await loadOwnedItem(poolId, itemId, userId, role);
  // Organizers may reduce/remove items (e.g. to resolve a problem) but only owners may increase them.
  if (input.quantity !== undefined) {
    if (String(item.user) !== userId && input.quantity > item.quantity)
      throw forbidden('Organizers can reduce or remove items, but only the owner can add more');
    item.quantity = input.quantity;
    item.subtotal = item.priceSnapshot * input.quantity;
  }
  if (input.note !== undefined) item.note = input.note;
  await item.save();
  await recomputePoolTotals(pool._id);
  emitPoolEvent(poolId, 'cart_updated', { userId });
  return getCart(poolId, userId);
}

export async function removeItem(poolId: string, itemId: string, userId: string, role: string) {
  const { pool, item } = await loadOwnedItem(poolId, itemId, userId, role);
  await item.deleteOne();
  await recomputePoolTotals(pool._id);
  emitPoolEvent(poolId, 'cart_updated', { userId });
  return getCart(poolId, userId);
}

/** Full shared cart: lines grouped by participant, server-computed pricing, and optimizer hints. */
export async function getCart(poolId: string, userId: string, role = 'student') {
  const pool = await getPoolOrThrow(poolId);
  if (role !== 'admin') assertMember(pool, userId);
  const [items, users, restaurant] = await Promise.all([
    FoodPoolItem.find({ foodPool: pool._id }).sort({ createdAt: 1 }).lean(),
    User.find({ _id: { $in: pool.members.map((m) => m.user) } }).select('name hostel avatarColor').lean(),
    Restaurant.findById(pool.restaurant).lean(),
  ]);
  const userMap = new Map(users.map((u) => [String(u._id), u]));
  const memberIds = pool.members.map((m) => String(m.user));
  const pricing = computePoolPricing({
    lines: items.map((i) => ({ userId: String(i.user), quantity: i.quantity, subtotal: i.subtotal })),
    memberIds,
    milestones: pool.milestones,
    targetValue: pool.targetValue,
  });

  const lines = items.map((i) => ({
    id: String(i._id),
    menuItemId: String(i.menuItemId),
    name: i.name,
    isVeg: i.isVeg,
    image: i.image,
    quantity: i.quantity,
    price: i.priceSnapshot,
    subtotal: i.subtotal,
    note: i.note,
    addedBy: { id: String(i.user), name: userMap.get(String(i.user))?.name ?? 'Former member' },
    isMine: String(i.user) === userId,
  }));

  const participants = pricing.members
    .filter((m) => memberIds.includes(m.userId))
    .map((m) => ({
      ...m,
      name: userMap.get(m.userId)?.name ?? 'Member',
      avatarColor: userMap.get(m.userId)?.avatarColor,
      isOrganizer: m.userId === String(pool.creator),
      isMe: m.userId === userId,
      items: lines.filter((l) => l.addedBy.id === m.userId),
    }));

  // Smart Group Discount Optimizer: suggest menu items that close the gap to the next milestone.
  const gap = pricing.amountToNextMilestone;
  const available = (restaurant?.menu ?? []).filter((m) => m.isAvailable);
  const suggestions = gap > 0
    ? available
        .map((m) => ({ id: String(m._id), name: m.name, price: m.price, isVeg: m.isVeg, image: m.image, qty: Math.max(1, Math.ceil(gap / m.price)) }))
        .filter((s) => s.qty <= 3)
        .sort((a, b) => a.price * a.qty - gap - (b.price * b.qty - gap))
        .slice(0, 3)
        .map((s) => ({ ...s, total: s.price * s.qty, unlocks: pricing.nextMilestone?.label }))
    : [];

  return {
    poolId: String(pool._id),
    status: pool.status,
    lines,
    participants,
    pricing,
    optimizer: {
      message: pricing.nextMilestone
        ? `Your group has ordered ₹${(pricing.foodValue / 100).toFixed(0)}. Add ₹${(gap / 100).toFixed(0)} more to unlock the ${pricing.nextMilestone.label} (simulated, ${pricing.nextMilestone.percentOff}% off up to ₹${pricing.nextMilestone.maxDiscount / 100}).`
        : pricing.currentMilestone
          ? `Top group offer unlocked: ${pricing.currentMilestone.label} (simulated).`
          : 'Add items to start unlocking group offers.',
      suggestions,
    },
    me: participants.find((p) => p.isMe) ?? null,
  };
}
