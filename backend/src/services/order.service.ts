import { Types } from 'mongoose';
import { FoodPool } from '../models/FoodPool.js';
import { FoodPoolItem } from '../models/FoodPoolItem.js';
import { Order, type OrderStatus } from '../models/Order.js';
import { Payment } from '../models/Payment.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/AppError.js';
import { simulatedTxnId } from '../utils/ids.js';
import { computePoolPricing } from './pricing.service.js';
import { assertOrganizer, getPoolOrThrow, recomputePoolTotals } from './foodpool.service.js';
import { emitOrderEvent, emitPoolEvent } from './realtime.js';

/* eslint-disable @typescript-eslint/no-explicit-any */

export const STATUS_FLOW: OrderStatus[] = ['awaiting_payment', 'placed', 'preparing', 'ready', 'completed'];
export const STATUS_LABELS: Record<string, string> = {
  awaiting_payment: 'FoodPool confirmed',
  placed: 'Order placed',
  preparing: 'Restaurant preparing',
  ready: 'Ready for pickup',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

/**
 * Checkout. Recalculates everything from stored cart lines (never trusts client totals), then
 * atomically transitions the pool to `ordered`. The atomic status guard plus the unique index on
 * Order.foodPool make duplicate checkouts impossible even under concurrent requests.
 */
export async function checkout(poolId: string, userId: string, role: string, opts: { expectedTotal?: number } = {}) {
  const pool = await getPoolOrThrow(poolId);
  assertOrganizer(pool, userId, role);
  if (pool.status === 'ordered' || pool.order) throw conflict('This FoodPool has already been checked out', 'ALREADY_CHECKED_OUT');
  if (!['open', 'locked'].includes(pool.status)) throw conflict(`Cannot check out a ${pool.status} FoodPool`, 'POOL_CLOSED');

  await recomputePoolTotals(pool._id);
  const items = await FoodPoolItem.find({ foodPool: pool._id }).lean();
  if (items.length === 0) throw badRequest('The shared cart is empty');

  const memberIds = pool.members.map((m) => String(m.user));
  const activeLines = items.filter((i) => memberIds.includes(String(i.user)));
  const pricing = computePoolPricing({
    lines: activeLines.map((i) => ({ userId: String(i.user), quantity: i.quantity, subtotal: i.subtotal })),
    memberIds,
    milestones: pool.milestones,
    targetValue: pool.targetValue,
  });
  if (opts.expectedTotal !== undefined && opts.expectedTotal !== pricing.total)
    throw conflict('The cart changed since you reviewed it. Please review the updated total.', 'CART_CHANGED');

  // Claim the pool atomically. Only one request can win this transition.
  const orderId = new Types.ObjectId();
  const claimed = await FoodPool.findOneAndUpdate(
    { _id: pool._id, status: { $in: ['open', 'locked'] }, order: { $exists: false } },
    { $set: { status: 'ordered', order: orderId } },
    { new: true },
  );
  if (!claimed) throw conflict('This FoodPool has already been checked out', 'ALREADY_CHECKED_OUT');

  const payers = pricing.members.filter((m) => m.total > 0);
  try {
    const order = await Order.create({
      _id: orderId,
      foodPool: pool._id,
      restaurant: pool.restaurant,
      organizer: pool.creator,
      participants: payers.map((m) => m.userId),
      items: activeLines.map((i) => ({
        user: i.user,
        menuItemId: i.menuItemId,
        name: i.name,
        isVeg: i.isVeg,
        quantity: i.quantity,
        price: i.priceSnapshot,
        subtotal: i.subtotal,
      })),
      contributions: payers.map((m) => ({
        user: m.userId,
        itemCount: m.itemCount,
        foodValue: m.foodValue,
        discountShare: m.discountShare,
        taxShare: m.taxShare,
        deliveryShare: m.deliveryShare,
        total: m.total,
        soloEstimate: m.soloEstimate,
        savings: m.savings,
        paymentStatus: 'pending',
      })),
      pricing: {
        foodValue: pricing.foodValue,
        discount: pricing.discount,
        tax: pricing.tax,
        deliveryFee: pricing.deliveryFee,
        total: pricing.total,
        soloTotal: pricing.soloTotal,
        savings: pricing.savings,
        milestoneLabel: pricing.currentMilestone?.label,
      },
      status: 'awaiting_payment',
      paymentStatus: 'pending',
      statusHistory: [{ status: 'awaiting_payment', note: 'FoodPool confirmed by organizer' }],
      pickupPoint: pool.location,
    });
    await Payment.insertMany(
      payers.map((m) => ({ user: m.userId, order: order._id, foodPool: pool._id, amount: m.total, status: 'pending' })),
    );
    emitPoolEvent(poolId, 'pool_updated', { orderId: String(order._id) });
    return getOrder(String(order._id), userId, role);
  } catch (err) {
    // Roll back the claim so the organizer can retry if order creation failed.
    await FoodPool.updateOne({ _id: pool._id, order: orderId }, { $set: { status: 'locked' }, $unset: { order: 1 } });
    await Order.deleteOne({ _id: orderId });
    await Payment.deleteMany({ order: orderId });
    throw err;
  }
}

async function loadOrder(orderId: string) {
  if (!Types.ObjectId.isValid(orderId)) throw notFound('Order not found');
  const order = await Order.findById(orderId);
  if (!order) throw notFound('Order not found');
  return order;
}

function assertCanView(order: any, userId: string, role: string) {
  const ok = role === 'admin' || String(order.organizer) === userId || order.participants.some((p: any) => String(p) === userId);
  if (!ok) throw forbidden('You are not part of this order');
}

export async function getOrder(orderId: string, userId: string, role: string) {
  if (!Types.ObjectId.isValid(orderId)) throw notFound('Order not found');
  const order = await Order.findById(orderId)
    .populate('restaurant', 'name image cuisines deliveryEstimateMins')
    .populate('participants', 'name hostel avatarColor')
    .populate('organizer', 'name')
    .populate('foodPool', 'name location pickupTime inviteCode')
    .lean();
  if (!order) throw notFound('Order not found');
  const plain: any = order;
  assertCanView({ ...plain, organizer: plain.organizer?._id, participants: plain.participants.map((p: any) => p._id) }, userId, role);
  const payments = await Payment.find({ order: order._id }).lean();
  const names = new Map(plain.participants.map((p: any) => [String(p._id), p.name]));
  const currentIdx = STATUS_FLOW.indexOf(plain.status);
  return {
    id: String(plain._id),
    status: plain.status,
    statusLabel: STATUS_LABELS[plain.status],
    paymentStatus: plain.paymentStatus,
    mode: plain.mode,
    restaurant: plain.restaurant,
    foodPool: plain.foodPool,
    organizer: { id: String(plain.organizer?._id), name: plain.organizer?.name },
    pickupPoint: plain.pickupPoint,
    pricing: plain.pricing,
    items: plain.items.map((i: any) => ({ ...i, user: String(i.user), userName: names.get(String(i.user)) })),
    contributions: plain.contributions.map((c: any) => ({
      ...c,
      user: String(c.user),
      name: names.get(String(c.user)),
      isMe: String(c.user) === userId,
      payment: payments.find((p) => String(p.user) === String(c.user)) ?? null,
    })),
    timeline: STATUS_FLOW.map((s, idx) => ({
      status: s,
      label: STATUS_LABELS[s],
      done: plain.status !== 'cancelled' && idx <= currentIdx,
      current: idx === currentIdx,
      at: plain.statusHistory.find((h: any) => h.status === s)?.at ?? null,
    })),
    statusHistory: plain.statusHistory,
    viewer: {
      isOrganizer: String(plain.organizer?._id) === userId,
      canAdvance: role === 'admin' || String(plain.organizer?._id) === userId,
      myContribution: plain.contributions.find((c: any) => String(c.user) === userId) ?? null,
    },
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}

export async function orderHistory(userId: string, page: number, limit: number) {
  const filter = { participants: new Types.ObjectId(userId) };
  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('restaurant', 'name image cuisines')
      .populate('foodPool', 'name location')
      .lean(),
    Order.countDocuments(filter),
  ]);
  return {
    items: orders.map((o: any) => {
      const mine = o.contributions.find((c: any) => String(c.user) === userId);
      return {
        id: String(o._id),
        status: o.status,
        statusLabel: STATUS_LABELS[o.status],
        paymentStatus: o.paymentStatus,
        restaurant: o.restaurant,
        foodPool: o.foodPool,
        participantCount: o.participants.length,
        groupTotal: o.pricing.total,
        myTotal: mine?.total ?? 0,
        mySavings: mine?.savings ?? 0,
        myItems: o.items.filter((i: any) => String(i.user) === userId).map((i: any) => `${i.quantity}× ${i.name}`),
        myPaymentStatus: mine?.paymentStatus ?? 'pending',
        createdAt: o.createdAt,
      };
    }),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

async function refreshPaymentStatus(orderId: Types.ObjectId) {
  const payments = await Payment.find({ order: orderId }).lean();
  const allPaid = payments.length > 0 && payments.every((p) => p.status === 'success');
  const anyPaid = payments.some((p) => p.status === 'success');
  const anyFailed = payments.some((p) => p.status === 'failed');
  const paymentStatus = allPaid ? 'paid' : anyPaid ? 'partial' : anyFailed ? 'failed' : 'pending';
  const order = await Order.findById(orderId);
  if (!order) return;
  order.paymentStatus = paymentStatus;
  for (const c of order.contributions) {
    const p = payments.find((x) => String(x.user) === String(c.user));
    if (p) c.paymentStatus = p.status;
  }
  // Once every participant has paid (simulated), the order is placed with the restaurant (simulated).
  if (allPaid && order.status === 'awaiting_payment') {
    order.status = 'placed';
    order.statusHistory.push({ status: 'placed', at: new Date(), note: 'All contributions received (simulated)' });
  }
  await order.save();
}

/**
 * SIMULATED payment. `outcome` lets the demo show success and failure paths.
 * A participant pays their own share; the organizer may mark another member's share as collected in cash.
 */
export async function simulatePayment(
  orderId: string,
  userId: string,
  role: string,
  input: { outcome: 'success' | 'failure'; forUserId?: string },
) {
  const order = await loadOrder(orderId);
  assertCanView(order, userId, role);
  if (order.status !== 'awaiting_payment') throw conflict('Payments are closed for this order', 'PAYMENTS_CLOSED');
  const payer = input.forUserId ?? userId;
  if (payer !== userId && String(order.organizer) !== userId && role !== 'admin')
    throw forbidden('Only the organizer can record a payment for another member');

  const payment = await Payment.findOne({ order: order._id, user: payer });
  if (!payment) throw notFound('No contribution is due for this participant');
  if (payment.status === 'success') throw conflict('This contribution is already paid', 'ALREADY_PAID');

  payment.attempts += 1;
  payment.status = input.outcome === 'success' ? 'success' : 'failed';
  payment.method = payer === userId ? 'simulated_upi' : 'simulated_cash';
  payment.simulatedTransactionId = input.outcome === 'success' ? simulatedTxnId() : undefined;
  if (payer !== userId) payment.settledBy = new Types.ObjectId(userId);
  await payment.save();
  await refreshPaymentStatus(order._id);
  emitOrderEvent(orderId, String(order.foodPool), { type: 'payment' });
  return { payment: payment.toObject(), order: await getOrder(orderId, userId, role) };
}

/** Demo control: move the order one step along the (simulated) status journey. */
export async function advanceOrderStatus(orderId: string, userId: string, role: string, target?: OrderStatus) {
  const order = await loadOrder(orderId);
  if (String(order.organizer) !== userId && role !== 'admin') throw forbidden('Only the organizer can update order status');
  if (order.status === 'cancelled' || order.status === 'completed') throw conflict(`Order is already ${order.status}`, 'ORDER_FINAL');
  if (order.status === 'awaiting_payment' && order.paymentStatus !== 'paid')
    throw conflict('All participants must complete their (simulated) payment before the order is placed', 'PAYMENT_PENDING');

  const idx = STATUS_FLOW.indexOf(order.status as OrderStatus);
  const next = target ?? STATUS_FLOW[idx + 1];
  const nextIdx = STATUS_FLOW.indexOf(next);
  if (nextIdx !== idx + 1) throw badRequest(`Order can only move from ${order.status} to ${STATUS_FLOW[idx + 1]}`);

  order.status = next;
  order.statusHistory.push({ status: next, at: new Date(), note: 'Simulated status update' });
  await order.save();
  if (next === 'completed') await FoodPool.updateOne({ _id: order.foodPool }, { $set: { status: 'completed' } });
  emitOrderEvent(orderId, String(order.foodPool), { status: next });
  return getOrder(orderId, userId, role);
}
