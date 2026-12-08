import { PRICING, type DiscountMilestone } from '../config/pricing.js';
import { allocateProportionally, bps } from '../utils/money.js';

export interface PricingLine {
  userId: string;
  quantity: number;
  subtotal: number; // paise
}

export interface MemberBreakdown {
  userId: string;
  itemCount: number;
  foodValue: number;
  discountShare: number;
  taxShare: number;
  deliveryShare: number;
  total: number;
  /** Estimated cost if this student ordered the same items alone (no group offer, own delivery fee) */
  soloEstimate: number;
  savings: number;
}

export interface PoolPricing {
  foodValue: number;
  itemCount: number;
  discount: number;
  tax: number;
  deliveryFee: number;
  total: number;
  soloTotal: number;
  savings: number;
  targetValue: number;
  progressPercent: number;
  amountToTarget: number;
  currentMilestone: DiscountMilestone | null;
  nextMilestone: DiscountMilestone | null;
  amountToNextMilestone: number;
  milestones: (DiscountMilestone & { reached: boolean })[];
  members: MemberBreakdown[];
  assumptions: string[];
}

export function discountFor(foodValue: number, milestones: DiscountMilestone[]) {
  const sorted = [...milestones].sort((a, b) => a.threshold - b.threshold);
  const reached = sorted.filter((m) => foodValue >= m.threshold);
  const current = reached.length ? reached[reached.length - 1] : null;
  const next = sorted.find((m) => foodValue < m.threshold) ?? null;
  const discount = current ? Math.min(bps(foodValue, current.percentOff * 100), current.maxDiscount) : 0;
  return { current, next, discount, sorted };
}

export function soloEstimate(foodValue: number): number {
  if (foodValue <= 0) return 0;
  const small = foodValue < PRICING.smallOrderThreshold ? PRICING.soloSmallOrderFee : 0;
  return foodValue + bps(foodValue, PRICING.taxRateBps) + PRICING.soloDeliveryFee + small;
}

/**
 * Server-side source of truth for every FoodPool amount.
 * Each member pays for their own food; group-level discount, tax and delivery are allocated
 * proportionally to each member's food value (never split equally), with exact paise totals.
 */
export function computePoolPricing(input: {
  lines: PricingLine[];
  memberIds: string[];
  milestones: DiscountMilestone[];
  targetValue: number;
}): PoolPricing {
  const { lines, memberIds, milestones, targetValue } = input;
  const ids = [...new Set([...memberIds, ...lines.map((l) => l.userId)])];

  const foodByUser = new Map<string, number>();
  const countByUser = new Map<string, number>();
  for (const id of ids) {
    foodByUser.set(id, 0);
    countByUser.set(id, 0);
  }
  for (const l of lines) {
    foodByUser.set(l.userId, (foodByUser.get(l.userId) ?? 0) + l.subtotal);
    countByUser.set(l.userId, (countByUser.get(l.userId) ?? 0) + l.quantity);
  }

  const foodValue = [...foodByUser.values()].reduce((a, b) => a + b, 0);
  const itemCount = [...countByUser.values()].reduce((a, b) => a + b, 0);
  const { current, next, discount, sorted } = discountFor(foodValue, milestones);
  const tax = bps(foodValue - discount, PRICING.taxRateBps);
  const deliveryFee = foodValue > 0 ? PRICING.groupDeliveryFee : 0;
  const total = foodValue - discount + tax + deliveryFee;

  const foods = ids.map((id) => foodByUser.get(id) ?? 0);
  const discountShares = allocateProportionally(discount, foods);
  const nets = foods.map((f, i) => f - discountShares[i]);
  const taxShares = allocateProportionally(tax, nets);
  const deliveryShares = allocateProportionally(deliveryFee, foods);

  const members: MemberBreakdown[] = ids.map((userId, i) => {
    const memberTotal = foods[i] - discountShares[i] + taxShares[i] + deliveryShares[i];
    const solo = soloEstimate(foods[i]);
    return {
      userId,
      itemCount: countByUser.get(userId) ?? 0,
      foodValue: foods[i],
      discountShare: discountShares[i],
      taxShare: taxShares[i],
      deliveryShare: deliveryShares[i],
      total: memberTotal,
      soloEstimate: solo,
      savings: Math.max(0, solo - memberTotal),
    };
  });

  const soloTotal = members.reduce((a, m) => a + m.soloEstimate, 0);

  return {
    foodValue,
    itemCount,
    discount,
    tax,
    deliveryFee,
    total,
    soloTotal,
    savings: Math.max(0, soloTotal - total),
    targetValue,
    progressPercent: targetValue > 0 ? Math.min(100, Math.round((foodValue / targetValue) * 100)) : 100,
    amountToTarget: Math.max(0, targetValue - foodValue),
    currentMilestone: current,
    nextMilestone: next,
    amountToNextMilestone: next ? next.threshold - foodValue : 0,
    milestones: sorted.map((m) => ({ ...m, reached: foodValue >= m.threshold })),
    members,
    assumptions: [
      `Estimated tax ${PRICING.taxRateBps / 100}% on food after discount`,
      `One consolidated delivery fee of ₹${PRICING.groupDeliveryFee / 100} shared in proportion to each member's food value`,
      `Solo comparison assumes ₹${PRICING.soloDeliveryFee / 100} delivery each, plus ₹${PRICING.soloSmallOrderFee / 100} small-order fee below ₹${PRICING.smallOrderThreshold / 100}`,
      'Group offers are simulated demo promotions, not actual Swiggy offers',
    ],
  };
}
