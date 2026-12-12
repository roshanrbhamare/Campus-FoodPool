import request from 'supertest';
import { createApp } from '../src/app.js';
import { Restaurant } from '../src/models/Restaurant.js';
import { FoodPool } from '../src/models/FoodPool.js';

export const app = createApp();

let n = 0;
export async function registerStudent(overrides: Record<string, string> = {}) {
  n += 1;
  const body = {
    name: `Student ${n}`,
    email: `student${n}_${Date.now()}@iiits.in`,
    password: 'Password123',
    college: 'IIIT Sri City',
    hostel: 'Hostel Block A',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.body)}`);
  return { token: res.body.data.token as string, user: res.body.data.user, auth: { Authorization: `Bearer ${res.body.data.token}` } };
}

export async function makeRestaurant() {
  return Restaurant.create({
    name: 'Test Pizza',
    slug: `test-pizza-${Date.now()}-${Math.random()}`,
    cuisines: ['Pizza'],
    menu: [
      { name: 'Margherita', category: 'Pizza', price: 25000, isVeg: true },
      { name: 'Chicken Pizza', category: 'Pizza', price: 40000, isVeg: false },
      { name: 'Coke', category: 'Drinks', price: 5000, isVeg: true },
      { name: 'Sold Out Pie', category: 'Pizza', price: 30000, isVeg: true, isAvailable: false },
    ],
  });
}

export function poolBody(restaurantId: string, overrides: Record<string, unknown> = {}) {
  const now = Date.now();
  return {
    name: 'Friday Night Feast',
    restaurantId,
    location: 'Hostel Block A',
    maxMembers: 4,
    targetValue: 1000, // rupees
    joinDeadline: new Date(now + 60 * 60_000).toISOString(),
    pickupTime: new Date(now + 120 * 60_000).toISOString(),
    instructions: 'Meet at the gate',
    ...overrides,
  };
}

export async function createPool(auth: Record<string, string>, restaurantId: string, overrides: Record<string, unknown> = {}) {
  const res = await request(app).post('/api/foodpools').set(auth).send(poolBody(restaurantId, overrides));
  if (res.status !== 201) throw new Error(`create pool failed: ${JSON.stringify(res.body)}`);
  return res.body.data;
}

export async function expireDeadline(poolId: string) {
  await FoodPool.updateOne({ _id: poolId }, { $set: { joinDeadline: new Date(Date.now() - 60_000) } });
}

export const menuId = (r: { menu: { name: string; _id: unknown }[] }, name: string) => String(r.menu.find((m) => m.name === name)!._id);
