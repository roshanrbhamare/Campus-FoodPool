import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app, createPool, makeRestaurant, menuId, registerStudent } from './helpers.js';
import { Order } from '../src/models/Order.js';
import { Payment } from '../src/models/Payment.js';
import { PRICING } from '../src/config/pricing.js';

let restaurant: Awaited<ReturnType<typeof makeRestaurant>>;
let rid: string;
beforeEach(async () => {
  restaurant = await makeRestaurant();
  rid = String(restaurant._id);
});

async function setup() {
  const org = await registerStudent();
  const a = await registerStudent();
  const b = await registerStudent();
  const outsider = await registerStudent();
  const pool = await createPool(org.auth, rid);
  await request(app).post(`/api/foodpools/${pool.id}/join`).set(a.auth).expect(200);
  await request(app).post(`/api/foodpools/${pool.id}/join`).set(b.auth).expect(200);
  return { org, a, b, outsider, pool };
}

describe('shared cart', () => {
  it('adds items with server-side price snapshots and merges duplicates', async () => {
    const { a, pool } = await setup();
    // Client-sent price fields are ignored; only menuItemId + quantity are accepted.
    const r1 = await request(app).post(`/api/foodpools/${pool.id}/items`).set(a.auth).send({ menuItemId: menuId(restaurant, 'Margherita'), quantity: 1, price: 1 });
    expect(r1.status).toBe(201);
    expect(r1.body.data.lines[0].price).toBe(25000);
    const r2 = await request(app).post(`/api/foodpools/${pool.id}/items`).set(a.auth).send({ menuItemId: menuId(restaurant, 'Margherita'), quantity: 2 });
    expect(r2.body.data.lines).toHaveLength(1);
    expect(r2.body.data.lines[0].quantity).toBe(3);
    expect(r2.body.data.pricing.foodValue).toBe(75000);
  });

  it('rejects unavailable items, items from another restaurant and non-members', async () => {
    const { a, outsider, pool } = await setup();
    const sold = await request(app).post(`/api/foodpools/${pool.id}/items`).set(a.auth).send({ menuItemId: menuId(restaurant, 'Sold Out Pie') });
    expect(sold.status).toBe(409);
    const other = await makeRestaurant();
    const wrong = await request(app).post(`/api/foodpools/${pool.id}/items`).set(a.auth).send({ menuItemId: menuId(other, 'Coke') });
    expect(wrong.status).toBe(400);
    const nm = await request(app).post(`/api/foodpools/${pool.id}/items`).set(outsider.auth).send({ menuItemId: menuId(restaurant, 'Coke') });
    expect(nm.status).toBe(403);
    expect((await request(app).get(`/api/foodpools/${pool.id}/cart`).set(outsider.auth)).status).toBe(403);
  });

  it('lets students edit their own items but not others', async () => {
    const { a, b, pool } = await setup();
    const added = await request(app).post(`/api/foodpools/${pool.id}/items`).set(a.auth).send({ menuItemId: menuId(restaurant, 'Coke') });
    const itemId = added.body.data.lines[0].id;
    const own = await request(app).patch(`/api/foodpools/${pool.id}/items/${itemId}`).set(a.auth).send({ quantity: 4 });
    expect(own.status).toBe(200);
    expect(own.body.data.lines[0].subtotal).toBe(20000);
    expect((await request(app).patch(`/api/foodpools/${pool.id}/items/${itemId}`).set(b.auth).send({ quantity: 1 })).status).toBe(403);
    expect((await request(app).delete(`/api/foodpools/${pool.id}/items/${itemId}`).set(b.auth)).status).toBe(403);
    expect((await request(app).delete(`/api/foodpools/${pool.id}/items/${itemId}`).set(a.auth)).status).toBe(200);
  });

  it('organizer can reduce or remove a member item but not increase it', async () => {
    const { org, a, pool } = await setup();
    const added = await request(app).post(`/api/foodpools/${pool.id}/items`).set(a.auth).send({ menuItemId: menuId(restaurant, 'Coke'), quantity: 3 });
    const itemId = added.body.data.lines[0].id;
    expect((await request(app).patch(`/api/foodpools/${pool.id}/items/${itemId}`).set(org.auth).send({ quantity: 5 })).status).toBe(403);
    expect((await request(app).patch(`/api/foodpools/${pool.id}/items/${itemId}`).set(org.auth).send({ quantity: 1 })).status).toBe(200);
    expect((await request(app).delete(`/api/foodpools/${pool.id}/items/${itemId}`).set(org.auth)).status).toBe(200);
  });

  it('computes individual contributions and group totals correctly', async () => {
    const { org, a, b, pool } = await setup();
    await request(app).post(`/api/foodpools/${pool.id}/items`).set(org.auth).send({ menuItemId: menuId(restaurant, 'Chicken Pizza'), quantity: 1 }); // 400
    await request(app).post(`/api/foodpools/${pool.id}/items`).set(a.auth).send({ menuItemId: menuId(restaurant, 'Margherita'), quantity: 2 }); // 500
    const res = await request(app).post(`/api/foodpools/${pool.id}/items`).set(b.auth).send({ menuItemId: menuId(restaurant, 'Coke'), quantity: 2 }); // 100
    const { pricing, participants, optimizer } = res.body.data;
    expect(pricing.foodValue).toBe(100000);
    expect(pricing.discount).toBe(10000); // ₹1000 milestone, 10%
    expect(participants.map((p: { total: number }) => p.total).reduce((x: number, y: number) => x + y, 0)).toBe(pricing.total);
    const me = participants.find((p: { userId: string }) => p.userId === b.user.id);
    expect(me.foodValue).toBe(10000);
    expect(me.discountShare).toBe(1000);
    expect(me.deliveryShare).toBe(Math.round(PRICING.groupDeliveryFee / 10));
    expect(optimizer.message).toMatch(/Add ₹500 more/);
    const pool2 = await request(app).get(`/api/foodpools/${pool.id}`).set(org.auth);
    expect(pool2.body.data.currentValue).toBe(100000);
    expect(pool2.body.data.progressPercent).toBe(100);
  });
});

describe('checkout, payments and tracking', () => {
  async function filledPool() {
    const ctx = await setup();
    await request(app).post(`/api/foodpools/${ctx.pool.id}/items`).set(ctx.org.auth).send({ menuItemId: menuId(restaurant, 'Chicken Pizza') });
    await request(app).post(`/api/foodpools/${ctx.pool.id}/items`).set(ctx.a.auth).send({ menuItemId: menuId(restaurant, 'Margherita') });
    return ctx;
  }

  it('creates an order with a snapshot and pending payments for members who ordered', async () => {
    const { org, a, b, pool } = await filledPool();
    const cart = await request(app).get(`/api/foodpools/${pool.id}/cart`).set(org.auth);
    const res = await request(app).post(`/api/foodpools/${pool.id}/checkout`).set(org.auth).send({ expectedTotal: cart.body.data.pricing.total });
    expect(res.status).toBe(201);
    const order = res.body.data;
    expect(order.status).toBe('awaiting_payment');
    expect(order.mode).toBe('simulated');
    expect(order.pricing.total).toBe(cart.body.data.pricing.total);
    expect(order.contributions).toHaveLength(2); // b added nothing, owes nothing
    expect(await Payment.countDocuments({ order: order.id })).toBe(2);
    // Cart is frozen after checkout
    const late = await request(app).post(`/api/foodpools/${pool.id}/items`).set(a.auth).send({ menuItemId: menuId(restaurant, 'Coke') });
    expect(late.body.error.code).toBe('CART_LOCKED');
    expect((await request(app).get(`/api/orders/${order.id}`).set(b.auth)).status).toBe(403);
  });

  it('rejects checkout when the reviewed total is stale or the cart is empty', async () => {
    const { org, pool } = await filledPool();
    const stale = await request(app).post(`/api/foodpools/${pool.id}/checkout`).set(org.auth).send({ expectedTotal: 1 });
    expect(stale.body.error.code).toBe('CART_CHANGED');
    const emptyPool = await createPool(org.auth, rid);
    expect((await request(app).post(`/api/foodpools/${emptyPool.id}/checkout`).set(org.auth).send({})).status).toBe(400);
  });

  it('prevents duplicate checkout, including concurrent double-clicks', async () => {
    const { org, pool } = await filledPool();
    const results = await Promise.all([1, 2, 3].map(() => request(app).post(`/api/foodpools/${pool.id}/checkout`).set(org.auth).send({})));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409).every((r) => r.body.error.code === 'ALREADY_CHECKED_OUT')).toBe(true);
    expect(await Order.countDocuments({ foodPool: pool.id })).toBe(1);
  });

  it('simulates payment success and failure and places the order when all paid', async () => {
    const { org, a, pool } = await filledPool();
    const order = (await request(app).post(`/api/foodpools/${pool.id}/checkout`).set(org.auth).send({})).body.data;

    const fail = await request(app).post(`/api/orders/${order.id}/payment/simulate`).set(a.auth).send({ outcome: 'failure' });
    expect(fail.body.data.payment.status).toBe('failed');
    expect(fail.body.data.order.paymentStatus).toBe('failed');

    const blocked = await request(app).post(`/api/orders/${order.id}/status`).set(org.auth).send({});
    expect(blocked.body.error.code).toBe('PAYMENT_PENDING');

    const retry = await request(app).post(`/api/orders/${order.id}/payment/simulate`).set(a.auth).send({ outcome: 'success' });
    expect(retry.body.data.payment.simulatedTransactionId).toMatch(/^SIM-/);
    expect(retry.body.data.order.paymentStatus).toBe('partial');

    const dup = await request(app).post(`/api/orders/${order.id}/payment/simulate`).set(a.auth).send({ outcome: 'success' });
    expect(dup.body.error.code).toBe('ALREADY_PAID');

    // A member cannot pay on someone else's behalf; the organizer can record cash collected.
    expect((await request(app).post(`/api/orders/${order.id}/payment/simulate`).set(a.auth).send({ forUserId: org.user.id })).status).toBe(403);
    const orgPaid = await request(app).post(`/api/orders/${order.id}/payment/simulate`).set(org.auth).send({ outcome: 'success' });
    expect(orgPaid.body.data.order.paymentStatus).toBe('paid');
    expect(orgPaid.body.data.order.status).toBe('placed');
  });

  it('advances order status in order and only by the organizer', async () => {
    const { org, a, pool } = await filledPool();
    const order = (await request(app).post(`/api/foodpools/${pool.id}/checkout`).set(org.auth).send({})).body.data;
    await request(app).post(`/api/orders/${order.id}/payment/simulate`).set(org.auth).send({ forUserId: a.user.id });
    await request(app).post(`/api/orders/${order.id}/payment/simulate`).set(org.auth).send({});

    expect((await request(app).post(`/api/orders/${order.id}/status`).set(a.auth).send({})).status).toBe(403);
    expect((await request(app).post(`/api/orders/${order.id}/status`).set(org.auth).send({ status: 'completed' })).status).toBe(400);
    for (const expected of ['preparing', 'ready', 'completed']) {
      const r = await request(app).post(`/api/orders/${order.id}/status`).set(org.auth).send({});
      expect(r.body.data.status).toBe(expected);
    }
    const done = await request(app).get(`/api/orders/${order.id}`).set(a.auth);
    expect(done.body.data.timeline.every((t: { done: boolean }) => t.done)).toBe(true);
    const p = await request(app).get(`/api/foodpools/${pool.id}`).set(org.auth);
    expect(p.body.data.status).toBe('completed');
    const hist = await request(app).get('/api/orders/history').set(a.auth);
    expect(hist.body.data[0].myTotal).toBeGreaterThan(0);
    expect((await request(app).post(`/api/orders/${order.id}/status`).set(org.auth).send({})).status).toBe(409);
  });
});
