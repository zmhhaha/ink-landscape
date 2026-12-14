import { createRandom } from './core.js';
import type { InkPoint, StrokeMark } from './types.js';

type TouchMode = 'press' | 'tilt' | 'moisture' | 'all';

/** @internal Shape short three-point marks without switching brush renderers. */
export function shapeMoss(marks: readonly StrokeMark[], mode: TouchMode = 'all'): StrokeMark[] {
  if (!['press', 'tilt', 'moisture', 'all'].includes(mode)) throw new RangeError('Unknown moss touch mode');
  return marks.map(mark => {
    if (mark.brush || mark.points.length !== 3 || !mark.opacity) return mark;
    const [a, middle, b] = mark.points as readonly [InkPoint, InkPoint, InkPoint];
    const peak = middle.pressure ?? 1;
    const dx = b.x - a.x, dy = b.y - a.y;
    if (!peak || !Math.hypot(dx, dy) || (a.x === middle.x && a.y === middle.y)
      || (middle.x === b.x && middle.y === b.y)) return mark;

    // Draw the same choices for each arm of the comparison, keyed by mark.
    const random = createRandom(mark.seed);
    const entry = random() < .58;
    const weight = .08 + .28 * random();
    const shoulder = .64 + .32 * random();
    const reach = .20 + .32 * random();
    const lift = .31 + .25 * random();
    const skew = (random() < .5 ? -1 : 1) * (.20 + .44 * random());
    const moisture = random();
    const press = mode === 'press' || mode === 'all';
    const tilt = mode === 'tilt' || mode === 'all';
    const at = (point: InkPoint, t: number, pressure: number) => ({
      x: point.x + (middle.x - point.x) * t, y: point.y + (middle.y - point.y) * t,
      pressure: peak * pressure,
    });
    // A short loaded shoulder on one side, a longer release on the other.
    const points = press ? [
      entry ? { ...a, pressure: peak * weight } : a,
      entry ? at(a, reach, shoulder) : at(a, .58, lift),
      middle,
      entry ? at(b, .58, lift) : at(b, reach, shoulder),
      entry ? b : { ...b, pressure: peak * weight },
    ] : mark.points;
    const dryness = mode === 'moisture' || mode === 'all'
      ? mark.dryness * .66 + .34 * moisture ** 2 : mark.dryness;
    return { ...mark, points, dryness, ...(tilt ? {
      nib: 'flat' as const, tipAngle: Math.atan2(dy, dx) + Math.PI / 2 + skew,
    } : {}) };
  });
}
