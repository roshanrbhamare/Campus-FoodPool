import { describe, expect, it } from 'vitest';
import { computePoolPricing, discountFor, soloEstimate } from '../src/services/pricing.service.js';
import { allocateProportionally } from '../src/utils/money.js';
import { DEFAULT_MILESTONES, PRICING } from '../src/config/pricing.js';

describe('allocateProportionally', () => {
  it('always sums exactly to the total', () => {
    for (let t = 0; t < 200; t++) {
      const total = Math.floor(Math.random() * 100000);
      const weights = Array.from({ length: 1 + Math.floor(Math.random() * 8) }, () => Math.floor(Math.random() * 50000));
      const parts = allocateProportionally(total, weights);
      if (weights.some((w) => w > 0)) expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
    }
  });
  it('gives zero to zero-weight members', () => {
    expect(allocateProportionally(1000, [0, 500, 500])).toEqual([0, 500, 500]);
  });
});

describe('discount milestones', () => {
  it('applies no discount below the first milestone', () => {
    const r = discountFor(49999, DEFAULT_MILESTONES);
    expect(r.discount).toBe(0);
    expect(r.next?.threshold).toBe(50000);
  });
  it('applies the highest reached milestone with its cap', () => {
    expect(discountFor(50000, DEFAULT_MILESTONES).discount).toBe(2500); // 5% of ₹500
    expect(discountFor(100000, DEFAULT_MILESTONES).discount).toBe(10000); // 10% of ₹1000
    expect(discountFor(140000, DEFAULT_MILESTONES).discount).toBe(12000); // capped at ₹120
    expect(discountFor(200000, DEFAULT_MILESTONES).discount).toBe(20000); // 15% capped at ₹200
    expect(discountFor(200000, DEFAULT_MILESTONES).next).toBeNull();
  });
  it('works with custom configured milestones', () => {
    const custom = [{ threshold: 30000, label: 'Mini', percentOff: 20, maxDiscount: 100000 }];
    expect(discountFor(30000, custom).discount).toBe(6000);
  });
});

describe('computePoolPricing', () => {
  const lines = [
    { userId: 'a', quantity: 1, subtotal: 60000 },
    { userId: 'b', quantity: 2, subtotal: 30000 },
    { userId: 'c', quantity: 1, subtotal: 10000 },
  ];
  const p = computePoolPricing({ lines, memberIds: ['a', 'b', 'c', 'd'], milestones: DEFAULT_MILESTONES, targetValue: 100000 });

  it('computes group totals', () => {
    expect(p.foodValue).toBe(100000);
    expect(p.itemCount).toBe(4);
    expect(p.discount).toBe(10000);
    expect(p.tax).toBe(4500); // 5% of 90000
    expect(p.deliveryFee).toBe(PRICING.groupDeliveryFee);
    expect(p.total).toBe(100000 - 10000 + 4500 + PRICING.groupDeliveryFee);
    expect(p.progressPercent).toBe(100);
  });

  it('member contributions add up exactly to the group total', () => {
    const sum = p.members.reduce((a, m) => a + m.total, 0);
    expect(sum).toBe(p.total);
    expect(p.members.reduce((a, m) => a + m.discountShare, 0)).toBe(p.discount);
    expect(p.members.reduce((a, m) => a + m.deliveryShare, 0)).toBe(p.deliveryFee);
  });

  it('does not split equally when carts differ', () => {
    const a = p.members.find((m) => m.userId === 'a')!;
    const c = p.members.find((m) => m.userId === 'c')!;
    expect(a.total).toBeGreaterThan(c.total * 5);
    expect(a.discountShare).toBe(6000); // 60% of the discount
    expect(c.deliveryShare).toBe(Math.round(PRICING.groupDeliveryFee * 0.1));
  });

  it('members with an empty cart owe nothing', () => {
    const d = p.members.find((m) => m.userId === 'd')!;
    expect(d.total).toBe(0);
    expect(d.savings).toBe(0);
  });

  it('reports next milestone gap for the optimizer', () => {
    const q = computePoolPricing({ lines: [{ userId: 'a', quantity: 1, subtotal: 85000 }], memberIds: ['a'], milestones: DEFAULT_MILESTONES, targetValue: 100000 });
    expect(q.nextMilestone?.threshold).toBe(100000);
    expect(q.amountToNextMilestone).toBe(15000);
    expect(q.amountToTarget).toBe(15000);
    expect(q.progressPercent).toBe(85);
  });

  it('solo estimate includes delivery, tax and small-order fee', () => {
    expect(soloEstimate(10000)).toBe(10000 + 500 + PRICING.soloDeliveryFee + PRICING.soloSmallOrderFee);
    expect(soloEstimate(0)).toBe(0);
  });

  it('empty pool has zero totals', () => {
    const e = computePoolPricing({ lines: [], memberIds: ['a'], milestones: DEFAULT_MILESTONES, targetValue: 50000 });
    expect(e.total).toBe(0);
    expect(e.deliveryFee).toBe(0);
  });
});
