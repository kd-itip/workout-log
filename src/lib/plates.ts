// Barbell plate-loading math: given a total weight, the bar weight, and the
// plates a user has, work out what to slide onto each side.

export interface PlateBreakdown {
  /** Plates for one side, largest first. */
  perSide: number[];
  /** Bar + both sides — may differ slightly from the requested total if the
   * available plates can't hit it exactly. */
  achieved: number;
}

const EPS = 1e-6;

/** Greedy fill: largest plate first, repeating each size as many times as it fits. */
export function calcPlates(total: number, bar: number, available: number[]): PlateBreakdown {
  const target = Math.max(0, (total - bar) / 2);
  const sizes = [...new Set(available)].filter((p) => p > 0).sort((a, b) => b - a);
  let remaining = target;
  const perSide: number[] = [];
  for (const size of sizes) {
    while (remaining + EPS >= size) {
      perSide.push(size);
      remaining -= size;
    }
  }
  const achieved = Math.round((bar + 2 * perSide.reduce((sum, p) => sum + p, 0)) * 100) / 100;
  return { perSide, achieved };
}

/** "2×45 + 10 + 2.5", or "Bar only" for an empty side. */
export function formatPlates(perSide: number[]): string {
  if (perSide.length === 0) return 'Bar only';
  const counts = new Map<number, number>();
  for (const p of perSide) counts.set(p, (counts.get(p) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([size, n]) => (n > 1 ? `${n}×${size}` : `${size}`))
    .join(' + ');
}
