/** @internal One simultaneous exchange between adjacent, unequal-width tufts. */
export function exchangeInk(widths: readonly number[], loads: readonly number[]): number[] {
  if (widths.length !== loads.length || widths.some(w => !Number.isFinite(w) || w <= 0)
    || loads.some(v => !Number.isFinite(v) || v < 0 || v > 1)) {
    throw new RangeError('Expected positive tuft widths and matching loads in 0..1');
  }
  const next = loads.slice();
  for (let i = 1; i < loads.length; i++) {
    const left = widths[i - 1]!, right = widths[i]!;
    const flux = .25 * Math.min(left, right) * (loads[i]! - loads[i - 1]!);
    next[i - 1] = next[i - 1]! + flux / left;
    next[i] = next[i]! - flux / right;
  }
  return next;
}

/** Symmetric offsets keep the mean radius and never extend across dry paper. */
export function edgeSpread(radius: number, wetReach: number, oppositeReach: number): number {
  // An outlying tuft can face the far edge across a dry gap. Both distances
  // from this edge of the tuft to the wet interval must be positive.
  return Math.max(0, Math.min(radius * .85, wetReach - radius, oppositeReach + radius));
}
