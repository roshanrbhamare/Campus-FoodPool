/** Money helpers. All amounts are integer paise. */
export const rupeesToPaise = (r: number) => Math.round(r * 100);
export const paiseToRupees = (p: number) => p / 100;

/** Basis-point percentage of an amount, rounded half-up to the nearest paisa. */
export const bps = (amount: number, basisPoints: number) => Math.round((amount * basisPoints) / 10000);

/**
 * Split `total` across weights proportionally, guaranteeing the parts sum exactly to `total`
 * (largest-remainder method). Used for discount and delivery fee allocation.
 */
export function allocateProportionally(total: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || total === 0) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const floors = raw.map((r) => Math.floor(r));
  let remainder = total - floors.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (remainder <= 0) break;
    floors[i] += 1;
    remainder -= 1;
  }
  return floors;
}
