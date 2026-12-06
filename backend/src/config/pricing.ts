/**
 * Pricing configuration for the prototype.
 *
 * ALL VALUES ARE ILLUSTRATIVE DEMO ASSUMPTIONS, NOT SWIGGY POLICY.
 * Money is stored as integer paise everywhere (₹1 = 100 paise) to avoid floating point errors.
 */
export interface DiscountMilestone {
  /** Group food value (paise) at which this milestone unlocks */
  threshold: number;
  label: string;
  /** Percentage off the group food value */
  percentOff: number;
  /** Cap on the discount for the whole group (paise) */
  maxDiscount: number;
}

export const PRICING = {
  /** GST on restaurant food, estimated */
  taxRateBps: 500, // 5.00%
  /** Delivery fee one consolidated order is assumed to incur */
  groupDeliveryFee: 4900,
  /** Delivery fee each student is assumed to pay if ordering alone (used for savings comparison) */
  soloDeliveryFee: 4900,
  /** Small orders are assumed to also pay this fee when ordering alone below the threshold */
  soloSmallOrderFee: 1500,
  smallOrderThreshold: 14900,
} as const;

export const DEFAULT_MILESTONES: DiscountMilestone[] = [
  { threshold: 50000, label: 'Basic group offer', percentOff: 5, maxDiscount: 5000 },
  { threshold: 100000, label: 'Better group offer', percentOff: 10, maxDiscount: 12000 },
  { threshold: 150000, label: 'Premium group offer', percentOff: 15, maxDiscount: 20000 },
];

export const POOL_LIMITS = {
  minMembers: 2,
  maxMembers: 20,
  maxItemQuantity: 20,
  minDeadlineMinutes: 5,
  maxDeadlineHours: 48,
} as const;
