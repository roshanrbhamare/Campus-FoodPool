import { Types } from 'mongoose';
import { FoodPool, type PoolStatus } from '../models/FoodPool.js';
import { FoodPoolItem } from '../models/FoodPoolItem.js';
import { Restaurant } from '../models/Restaurant.js';
import { User } from '../models/User.js';
import { DEFAULT_MILESTONES, POOL_LIMITS } from '../config/pricing.js';
import { AppError, badRequest, conflict, forbidden, notFound } from '../utils/AppError.js';
import { randomCode } from '../utils/ids.js';
import { emitPoolEvent } from './realtime.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Lean = any;

export const POOL_POPULATE = [
  { path: 'restaurant', select: 'name slug image cuisines rating deliveryEstimateMins costForTwo isPureVeg source' },
  { path: 'creator', select: 'name hostel avatarColor' },
  { path: 'members.user', select: 'name hostel avatarColor' },
];

/** Moves pools whose joining deadline has passed from `open` to `locked`. Cheap and idempotent. */
export async function lockExpiredPools(now = new Date()) {
  await FoodPool.updateMany({ status: 'open', joinDeadline: { $lte: now } }, { $set: { status: 'locked' } });
}

export function serializePool(pool: Lean, viewerId?: string, now = new Date()) {
  const memberIds: string[] = pool.members.map((m: Lean) => String(m.user?._id ?? m.user));
  const creatorId = String(pool.creator?._id ?? pool.creator);
  const deadline = new Date(pool.joinDeadline);
  const deadlinePassed = deadline.getTime() <= now.getTime();
  const spotsLeft = Math.max(0, pool.maxMembers - memberIds.length);
  const isMember = viewerId ? memberIds.includes(viewerId) : false;
  return {
    id: String(pool._id),
    name: pool.name,
    inviteCode: pool.inviteCode,
    restaurant: pool.restaurant && pool.restaurant._id
      ? { ...pool.restaurant, id: String(pool.restaurant._id), _id: undefined }
      : { id: String(pool.restaurant) },
    creator: pool.creator && pool.creator._id
      ? { id: creatorId, name: pool.creator.name, hostel: pool.creator.hostel, avatarColor: pool.creator.avatarColor }
      : { id: creatorId },
    campus: pool.campus,
    location: pool.location,
    members: pool.members.map((m: Lean) => ({
      id: String(m.user?._id ?? m.user),
      name: m.user?.name,
      hostel: m.user?.hostel,
      avatarColor: m.user?.avatarColor,
      joinedAt: m.joinedAt,
      isOrganizer: String(m.user?._id ?? m.user) === creatorId,
    })),
    memberCount: memberIds.length,
    maxMembers: pool.maxMembers,
    spotsLeft,
    targetValue: pool.targetValue,
    targetDiscountPercent: pool.targetDiscountPercent ?? null,
    currentValue: pool.currentValue,
    itemCount: pool.itemCount,
    progressPercent: pool.targetValue > 0 ? Math.min(100, Math.round((pool.currentValue / pool.targetValue) * 100)) : 100,
    joinDeadline: pool.joinDeadline,
    pickupTime: pool.pickupTime,
    instructions: pool.instructions,
    status: pool.status as PoolStatus,
    milestones: pool.milestones,
    orderId: pool.order ? String(pool.order) : null,
    createdAt: pool.createdAt,
    deadlinePassed,
    joinable: pool.status === 'open' && !deadlinePassed && spotsLeft > 0,
    viewer: viewerId
      ? { isMember, isOrganizer: creatorId === viewerId, canEditCart: isMember && ['open', 'locked'].includes(pool.status) }
      : null,
  };
}

export type SerializedPool = ReturnType<typeof serializePool>;

async function loadPool(poolId: string) {
  if (!Types.ObjectId.isValid(poolId)) throw notFound('FoodPool not found');
  const pool = await FoodPool.findById(poolId).populate(POOL_POPULATE).lean();
  if (!pool) throw notFound('FoodPool not found');
  return pool as Lean;
}

export async function getPoolOrThrow(poolId: string) {
  if (!Types.ObjectId.isValid(poolId)) throw notFound('FoodPool not found');
  const pool = await FoodPool.findById(poolId);
  if (!pool) throw notFound('FoodPool not found');
  return pool;
}

export function assertOrganizer(pool: { creator: unknown }, userId: string, role?: string) {
  if (String(pool.creator) !== userId && role !== 'admin') throw forbidden('Only the FoodPool organizer can do this');
}

export interface CreatePoolInput {
  name: string;
  restaurantId: string;
  location: string;
  maxMembers: number;
  targetValue: number;
  targetDiscountPercent?: number;
  joinDeadline: Date;
  pickupTime: Date;
  instructions?: string;
}

function validateTimes(joinDeadline: Date, pickupTime: Date, now = new Date()) {
  const minDeadline = now.getTime() + POOL_LIMITS.minDeadlineMinutes * 60_000;
  const maxDeadline = now.getTime() + POOL_LIMITS.maxDeadlineHours * 3_600_000;
  if (joinDeadline.getTime() < minDeadline)
    throw badRequest(`Joining deadline must be at least ${POOL_LIMITS.minDeadlineMinutes} minutes from now`);
  if (joinDeadline.getTime() > maxDeadline)
    throw badRequest(`Joining deadline must be within ${POOL_LIMITS.maxDeadlineHours} hours`);
  if (pickupTime.getTime() <= joinDeadline.getTime()) throw badRequest('Pickup time must be after the joining deadline');
}

export async function createPool(userId: string, input: CreatePoolInput) {
  const user = await User.findById(userId);
  if (!user) throw notFound('User not found');
  if (!Types.ObjectId.isValid(input.restaurantId)) throw badRequest('Invalid restaurant');
  const restaurant = await Restaurant.findOne({ _id: input.restaurantId, isActive: true });
  if (!restaurant) throw badRequest('Restaurant is not available');
  validateTimes(input.joinDeadline, input.pickupTime);

  const pool = await FoodPool.create({
    name: input.name,
    inviteCode: randomCode(8),
    creator: user._id,
    restaurant: restaurant._id,
    campus: user.college,
    location: input.location,
    members: [{ user: user._id, joinedAt: new Date() }],
    maxMembers: input.maxMembers,
    targetValue: input.targetValue,
    targetDiscountPercent: input.targetDiscountPercent,
    joinDeadline: input.joinDeadline,
    pickupTime: input.pickupTime,
    instructions: input.instructions ?? '',
    milestones: DEFAULT_MILESTONES,
  });
  return serializePool(await loadPool(String(pool._id)), userId);
}

export interface ListPoolsQuery {
  campus?: string;
  scope?: 'open' | 'active' | 'mine' | 'completed' | 'all';
  restaurantId?: string;
  location?: string;
  maxMinutesLeft?: number;
  minProgress?: number;
  q?: string;
  sort?: 'deadline' | 'progress' | 'newest';
  page: number;
  limit: number;
}

export async function listPools(userId: string, campus: string, query: ListPoolsQuery) {
  await lockExpiredPools();
  const now = new Date();
  const filter: Record<string, unknown> = { campus: query.campus ?? campus };
  const and: Record<string, unknown>[] = [];
  switch (query.scope ?? 'open') {
    case 'open':
      filter.status = 'open';
      filter.joinDeadline = { $gt: now };
      break;
    case 'active':
      filter.status = { $in: ['open', 'locked', 'ordered'] };
      break;
    case 'mine':
      filter['members.user'] = new Types.ObjectId(userId);
      break;
    case 'completed':
      filter.status = 'completed';
      break;
    case 'all':
      break;
  }
  if (query.restaurantId && Types.ObjectId.isValid(query.restaurantId)) filter.restaurant = new Types.ObjectId(query.restaurantId);
  if (query.location) filter.location = query.location;
  if (query.maxMinutesLeft) {
    and.push({ joinDeadline: { $gt: now, $lte: new Date(now.getTime() + query.maxMinutesLeft * 60_000) } });
  }
  if (query.minProgress) {
    and.push({ $expr: { $gte: [{ $multiply: ['$currentValue', 100] }, { $multiply: ['$targetValue', query.minProgress] }] } });
  }
  if (query.q) {
    const rx = new RegExp(query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const restaurantIds = await Restaurant.find({ name: rx }).distinct('_id');
    and.push({ $or: [{ name: rx }, { restaurant: { $in: restaurantIds } }] });
  }
  if (and.length) filter.$and = and;

  const sort: Record<string, 1 | -1> =
    query.sort === 'progress' ? { currentValue: -1 } : query.sort === 'newest' ? { createdAt: -1 } : query.scope === 'mine' || query.scope === 'completed' ? { createdAt: -1 } : { joinDeadline: 1 };

  const [items, total] = await Promise.all([
    FoodPool.find(filter).sort(sort).skip((query.page - 1) * query.limit).limit(query.limit).populate(POOL_POPULATE).lean(),
    FoodPool.countDocuments(filter),
  ]);
  return {
    items: items.map((p) => serializePool(p, userId, now)),
    meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) },
  };
}

export async function getPool(poolId: string, viewerId: string) {
  await lockExpiredPools();
  return serializePool(await loadPool(poolId), viewerId);
}

export async function getPoolByInvite(code: string, viewerId: string) {
  await lockExpiredPools();
  const pool = await FoodPool.findOne({ inviteCode: code.toUpperCase() }).populate(POOL_POPULATE).lean();
  if (!pool) throw notFound('This invite link is invalid or has expired');
  return serializePool(pool, viewerId);
}

/** Explains precisely why a user cannot join. Returns null if joining is allowed. */
function joinBlocker(pool: Lean, userId: string, college: string, now: Date): AppError | null {
  if (pool.members.some((m: Lean) => String(m.user) === userId)) return conflict('You are already in this FoodPool', 'ALREADY_MEMBER');
  if (pool.campus !== college) return forbidden('This FoodPool belongs to a different campus');
  if (pool.status !== 'open') return conflict(`This FoodPool is ${pool.status} and not accepting new members`, 'POOL_CLOSED');
  if (new Date(pool.joinDeadline).getTime() <= now.getTime()) return conflict('The joining deadline for this FoodPool has passed', 'DEADLINE_PASSED');
  if (pool.members.length >= pool.maxMembers) return conflict('This FoodPool is full', 'POOL_FULL');
  return null;
}

export async function joinPool(poolId: string, userId: string) {
  const user = await User.findById(userId);
  if (!user) throw notFound('User not found');
  const pool = await getPoolOrThrow(poolId);
  const now = new Date();
  const blocker = joinBlocker(pool.toObject(), userId, user.college, now);
  if (blocker) throw blocker;

  // Atomic guard against races (two students taking the last spot at the same time).
  const updated = await FoodPool.findOneAndUpdate(
    {
      _id: pool._id,
      status: 'open',
      joinDeadline: { $gt: now },
      'members.user': { $ne: user._id },
      $expr: { $lt: [{ $size: '$members' }, '$maxMembers'] },
    },
    { $push: { members: { user: user._id, joinedAt: now } } },
    { new: true },
  );
  if (!updated) {
    const fresh = await getPoolOrThrow(poolId);
    throw joinBlocker(fresh.toObject(), userId, user.college, new Date()) ?? conflict('Could not join this FoodPool, please retry');
  }
  emitPoolEvent(poolId, 'member_joined', { userId, name: user.name });
  return serializePool(await loadPool(poolId), userId);
}

export async function recomputePoolTotals(poolId: string | Types.ObjectId) {
  const [agg] = await FoodPoolItem.aggregate([
    { $match: { foodPool: new Types.ObjectId(String(poolId)) } },
    { $group: { _id: null, value: { $sum: '$subtotal' }, count: { $sum: '$quantity' } } },
  ]);
  await FoodPool.updateOne({ _id: poolId }, { $set: { currentValue: agg?.value ?? 0, itemCount: agg?.count ?? 0 } });
}

export async function leavePool(poolId: string, userId: string) {
  const pool = await getPoolOrThrow(poolId);
  if (!pool.members.some((m) => String(m.user) === userId)) throw badRequest('You are not a member of this FoodPool');
  if (String(pool.creator) === userId) throw badRequest('Organizers cannot leave. Cancel the FoodPool instead.');
  if (!['open', 'locked'].includes(pool.status)) throw conflict('You cannot leave after checkout has started', 'POOL_CLOSED');
  const res = await FoodPool.updateOne(
    { _id: pool._id, status: { $in: ['open', 'locked'] } },
    { $pull: { members: { user: new Types.ObjectId(userId) } } },
  );
  if (res.modifiedCount === 0) throw conflict('You cannot leave after checkout has started', 'POOL_CLOSED');
  await FoodPoolItem.deleteMany({ foodPool: pool._id, user: userId });
  await recomputePoolTotals(pool._id);
  emitPoolEvent(poolId, 'member_left', { userId });
  return { left: true };
}

export interface UpdatePoolInput {
  name?: string;
  location?: string;
  maxMembers?: number;
  targetValue?: number;
  targetDiscountPercent?: number | null;
  joinDeadline?: Date;
  pickupTime?: Date;
  instructions?: string;
}

export async function updatePool(poolId: string, userId: string, role: string, input: UpdatePoolInput) {
  const pool = await getPoolOrThrow(poolId);
  assertOrganizer(pool, userId, role);
  if (!['open', 'locked'].includes(pool.status)) throw conflict('Only open or locked FoodPools can be edited', 'POOL_CLOSED');
  if (input.maxMembers !== undefined && input.maxMembers < pool.members.length)
    throw badRequest(`Maximum participants cannot be below the current ${pool.members.length} members`);

  const deadline = input.joinDeadline ?? pool.joinDeadline;
  const pickup = input.pickupTime ?? pool.pickupTime;
  if (input.joinDeadline) validateTimes(deadline, pickup);
  else if (input.pickupTime && pickup.getTime() <= deadline.getTime()) throw badRequest('Pickup time must be after the joining deadline');

  if (input.name !== undefined) pool.name = input.name;
  if (input.location !== undefined) pool.location = input.location;
  if (input.maxMembers !== undefined) pool.maxMembers = input.maxMembers;
  if (input.targetValue !== undefined) pool.targetValue = input.targetValue;
  if (input.targetDiscountPercent !== undefined) pool.targetDiscountPercent = input.targetDiscountPercent ?? undefined;
  if (input.instructions !== undefined) pool.instructions = input.instructions;
  pool.joinDeadline = deadline;
  pool.pickupTime = pickup;
  // Extending the deadline of a pool that was auto-locked by its deadline reopens joining.
  if (input.joinDeadline && pool.status === 'locked' && deadline.getTime() > Date.now()) pool.status = 'open';
  await pool.save();
  emitPoolEvent(poolId, 'pool_updated');
  return serializePool(await loadPool(poolId), userId);
}

export async function closePool(poolId: string, userId: string, role: string) {
  const pool = await getPoolOrThrow(poolId);
  assertOrganizer(pool, userId, role);
  const res = await FoodPool.updateOne({ _id: pool._id, status: 'open' }, { $set: { status: 'locked' } });
  if (res.modifiedCount === 0) throw conflict(`FoodPool is already ${pool.status}`, 'POOL_CLOSED');
  emitPoolEvent(poolId, 'pool_updated');
  return serializePool(await loadPool(poolId), userId);
}

export async function cancelPool(poolId: string, userId: string, role: string, reason?: string) {
  const pool = await getPoolOrThrow(poolId);
  assertOrganizer(pool, userId, role);
  const res = await FoodPool.updateOne(
    { _id: pool._id, status: { $in: ['open', 'locked'] } },
    { $set: { status: 'cancelled', cancelledReason: reason ?? 'Cancelled by organizer' } },
  );
  if (res.modifiedCount === 0) throw conflict('A FoodPool can only be cancelled before the order is confirmed', 'POOL_CLOSED');
  emitPoolEvent(poolId, 'pool_updated');
  return serializePool(await loadPool(poolId), userId);
}

/**
 * Smart FoodPool Matching (deterministic). Scores open pools on the viewer's campus by hostel proximity,
 * cuisine preference, order history, time remaining and progress, and explains each recommendation.
 */
export async function recommendPools(userId: string, limit = 5) {
  await lockExpiredPools();
  const user = await User.findById(userId).lean();
  if (!user) throw notFound('User not found');
  const now = new Date();
  const pools = await FoodPool.find({
    campus: user.college,
    status: 'open',
    joinDeadline: { $gt: now },
    'members.user': { $ne: user._id },
    $expr: { $lt: [{ $size: '$members' }, '$maxMembers'] },
  })
    .populate(POOL_POPULATE)
    .lean();

  const pastPools = await FoodPool.find({ 'members.user': user._id, status: 'completed' }).select('restaurant').lean();
  const pastRestaurants = new Set(pastPools.map((p) => String(p.restaurant)));
  const prefCuisines = new Set((user.preferences?.cuisines ?? []).map((c: string) => c.toLowerCase()));

  const scored = pools.map((p: Lean) => {
    let score = 0;
    const reasons: string[] = [];
    const sameBlockMembers = p.members.filter((m: Lean) => m.user?.hostel === user.hostel).length;
    if (p.location === user.hostel) {
      score += 40;
      reasons.push(`Pickup at ${p.location}, your hostel`);
    } else if (sameBlockMembers > 0) {
      score += 20;
      reasons.push(`${sameBlockMembers} student${sameBlockMembers > 1 ? 's' : ''} from ${user.hostel} already joined`);
    }
    const cuisines: string[] = p.restaurant?.cuisines ?? [];
    const match = cuisines.find((c) => prefCuisines.has(c.toLowerCase()));
    if (match) {
      score += 20;
      reasons.push(`Matches your love for ${match}`);
    }
    if (pastRestaurants.has(String(p.restaurant?._id))) {
      score += 15;
      reasons.push(`You have ordered from ${p.restaurant.name} before`);
    }
    if (user.preferences?.diet === 'veg' && p.restaurant?.isPureVeg) {
      score += 10;
      reasons.push('Pure veg restaurant');
    }
    const minsLeft = (new Date(p.joinDeadline).getTime() - now.getTime()) / 60000;
    if (minsLeft >= 10 && minsLeft <= 120) {
      score += 10;
      reasons.push(`${Math.round(minsLeft)} min left to join`);
    } else if (minsLeft < 10) {
      score += 3;
      reasons.push('Closing very soon');
    }
    const progress = p.targetValue > 0 ? p.currentValue / p.targetValue : 1;
    if (progress >= 0.4 && progress < 1) {
      score += 15;
      reasons.push(`${Math.round(progress * 100)}% of the target reached`);
    }
    score += Math.min(10, p.members.length * 2);
    const headline =
      sameBlockMembers > 0
        ? `You and ${sameBlockMembers} other student${sameBlockMembers > 1 ? 's' : ''} in ${user.hostel} are ordering from ${p.restaurant?.name}. Join their FoodPool.`
        : `${p.members.length} student${p.members.length > 1 ? 's are' : ' is'} ordering from ${p.restaurant?.name} for pickup at ${p.location}.`;
    return { pool: serializePool(p, userId, now), score, reasons, headline };
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}
