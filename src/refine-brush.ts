import type { BrushContactSample } from './brush-contact.js';
import { reboundHalfWidths } from './brush-rebound.js';
import type { BandPoint } from './tuft-cohesion.js';

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** @internal A finite footprint shares peak pressure with its shoulders. */
export function cushionPeak(samples: readonly BrushContactSample[], width: number): number[] {
  const spread = reboundHalfWidths(samples, width);
  // Average over distance, not over the count of nonuniform control anchors.
  function relax(direction: 1 | -1) {
    const result = new Array<number>(samples.length);
    for (let i = direction === 1 ? 0 : samples.length - 1; samples[i]; i += direction) {
      const p = samples[i]!, prev = samples[i - direction];
      const h = spread[i]!;
      if (!prev || !h || !prev.halfWidth) {
        result[i] = h;
        continue;
      }
      const step = Math.abs(p.distance - prev.distance) / (width * .14);
      const slope = step ? -Math.expm1(-step) / step : 1;
      const a = spread[i - direction]!;
      result[i] = h + (a - h) * slope + (result[i - direction]! - a) * Math.exp(-step);
    }
    return result;
  }
  const forward = relax(1), reverse = relax(-1);
  return spread.map((h, i) => {
    if (!i || i === spread.length - 1 || !h) return h;
    const target = (forward[i]! + reverse[i]!) / 2;
    return h + Math.max(-.16 * h, Math.min(.16 * h, target - h));
  });
}

/** @internal Seat short unsupported fragments, but let long dry channels stay open. */
export function seatTufts(points: readonly BandPoint[], body: readonly BandPoint[], width: number): BandPoint[] {
  const distances = points.map((p, i) => {
    const core = body[i]!;
    const offset = (p.x - core.x) * p.nx + (p.y - core.y) * p.ny;
    const edge = offset > 0 ? core.left : core.right;
    const gap = Math.abs(offset) - edge - (offset > 0 ? p.right : p.left);
    return edge > 0 && gap > 0 && p.left + p.right > 1e-8 ? Math.sign(offset) * gap : 0;
  });
  const result = points.slice();
  for (let i = 0; i < points.length;) {
    if (!distances[i]) { i++; continue; }
    const first = i;
    while (i < points.length && distances[i]! * distances[first]! > 0) i++;
    const span = points[i - 1]!.distance - points[first]!.distance;
    const pull = clamp((1.1 - span / width) / .5);
    const end = points.at(-1)!.distance;
    for (let j = first; j < i; j++) {
      const p = points[j]!;
      // A long loose tuft about to fold back at a lifted tip trails off instead.
      const tip = body.at(-1)!;
      const fade = !tip.left && !tip.right ? clamp((end - p.distance) / (.85 * width)) : 1;
      const scale = pull + (1 - pull) * fade;
      const shift = distances[j]! * pull;
      if (scale !== 1 || shift) result[j] = { ...p, x: p.x - p.nx * shift, y: p.y - p.ny * shift,
        left: p.left * scale, right: p.right * scale };
    }
  }
  return result;
}

/** @internal Dry tufts share longer contacts but lift at different positions. */
export function brokenContact(contact: number, dryness: number, shared: number, local: number): number {
  const dry = clamp((dryness - .48) / .28);
  return contact + dry * ((shared - .5) * .32 + (local - .5) * .12);
}

/** @internal Set a little ink aside under load, then feed it into later deficits.
 * The ledger is in contact area times load, with trapezoidal station weights. */
export function feedBrushCore(requested: readonly BrushContactSample[], supplied: readonly BrushContactSample[]) {
  if (!supplied.some((s, i) => s.inkLoad < requested[i]!.inkLoad)) return supplied;
  let held = 0;
  return supplied.map((s, i) => {
    const before = supplied[i - 1] ?? s, after = supplied[i + 1] ?? s;
    const area = s.halfWidth * (after.distance - before.distance);
    if (!area || !s.inkLoad) return s;
    const cap = requested[i]!.inkLoad;
    const deficit = cap - s.inkLoad;
    const deposit = s.inkLoad * .065 * clamp((s.pressure - .65) / .35) * clamp(1 - deficit / .12);
    const release = Math.min(held / area, deficit * .35, held / (held + s.halfWidth ** 2 * 4) * deficit);
    held += (deposit - release) * area;
    const inkLoad = s.inkLoad - deposit + release;
    return { ...s, inkLoad, dryness: requested[i]!.dryness
      + (1 - requested[i]!.dryness) * .32 * (1 - inkLoad / cap) };
  });
}
