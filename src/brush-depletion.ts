import type { BrushContactSample } from './brush-contact.js';

// Capacity in squares of nominal brush width. Flow is initially saturated,
// then proportional to the remaining ink: dR/dA = -min(1, R / wick).
const surplus = 2;
const wick = 10;

/** Outer tufts lose their supply before the core as the reservoir empties. */
export function tuftInkLoad(requested: number, delivered: number, offset: number): number {
  return Math.max(0, delivered - 2 * (requested - delivered) * offset * offset);
}

/** @internal One reservoir per stroke. Integrate requested contact, not rendered pixels. */
export function depleteBrushInk(samples: readonly BrushContactSample[], width: number, model: 'uniform' | 'core' = 'uniform'):
  (BrushContactSample & { readonly reserve: number })[] {
  let demand = 0, previous = 0;
  return samples.map((sample, index) => {
    const contact = sample.halfWidth / width * 2 * sample.inkLoad;
    if (index && previous + contact > 0) {
      const step = (sample.distance - samples[index - 1]!.distance) / width;
      demand += step * (previous + contact) * .5;
    }
    previous = contact;
    // When only the core is still feeding, approximate the active area
    // fraction by f^2. Integrate df/du = -f^3 without a frame or step clock.
    const u = Math.max(0, demand - surplus) / wick;
    const flow = model === 'core' ? 1 / Math.sqrt(1 + 2 * u) : Math.exp(-u);
    const reserve = (Math.max(0, surplus - demand) + wick * flow) / (surplus + wick);
    return {
      ...sample, reserve, inkLoad: sample.inkLoad * flow,
      dryness: sample.dryness + (1 - sample.dryness) * .32 * (1 - flow),
    };
  });
}
