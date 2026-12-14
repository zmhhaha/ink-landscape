import type { BrushContactSample } from './brush-contact.js';

/** @internal Track the spread retained by the belly over actual brush travel. */
export function reboundHalfWidths(samples: readonly Pick<BrushContactSample, 'distance' | 'halfWidth'>[],
  width: number): number[] {
  let lag = 0;
  return samples.map(({ halfWidth, distance }, i) => {
    const previous = samples[i - 1];
    if (!previous || halfWidth === 0) {
      lag = -halfWidth;
      return halfWidth;
    }
    // For a linear target h over this interval, integrate dm/ds = (h - m) / reach
    // exactly. Keep the signed lag m - h, even when a press hides it.
    const step = (distance - previous.distance) / (width * .82);
    const ramp = step === 0 ? 1 : -Math.expm1(-step) / step;
    lag = lag * Math.exp(-step) + (previous.halfWidth - halfWidth) * ramp;
    const limit = halfWidth * .25;
    return lag > 0 && limit > 0 ? halfWidth + limit * Math.tanh(lag / limit) : halfWidth;
  });
}
