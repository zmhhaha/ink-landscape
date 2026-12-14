import { createRandom } from './core.js';
import { sampleStrokePath } from './path.js';
import { createNoise1D } from './perturbation.js';
import type { InkPoint, StrokeMark, Vec2 } from './types.js';

/** @internal Lean the two shoulders independently without moving the original three anchors. */
export function inflectDab(mark: StrokeMark, subject: 'moss' | 'leaf'): StrokeMark {
  if (subject !== 'moss' && subject !== 'leaf') throw new RangeError('Unknown dab');
  if (mark.brush || mark.points.length !== 5 || mark.nib !== 'flat') return mark;
  const a = mark.points[0]!, b = mark.points[4]!;
  const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
  if (!length) return mark;
  const random = createRandom(mark.seed ^ 0x53d7);
  const side = random() < .5 ? 1 : -1;
  const span = Math.min(length * .42, mark.width);
  const bow = side * span * (.08 + random() * .14);
  const points = mark.points.map((p, i) => {
    if (i !== 1 && i !== 3) return p;
    const t = i === 1 ? 1 : -1;
    const pressure = p.pressure ?? 1;
    const normal = subject === 'leaf' ? bow * t : bow * pressure;
    const weight = subject === 'leaf' ? t * .18 : (.45 - random()) * .55;
    return { x: p.x - dy / length * normal, y: p.y + dx / length * normal,
      pressure: Math.min(1, pressure * (1 + weight)) };
  });
  return { ...mark, points };
}

/** @internal Transfer relief relative to the chord, not the absolute position of the guide. */
export function followRock(marks: readonly StrokeMark[], guide: readonly Vec2[]): StrokeMark[] {
  const samples = sampleStrokePath(guide, { spacing: .5 });
  const a = guide[0]!, b = guide[guide.length - 1]!;
  const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
  if (!length) throw new RangeError('Rock guide needs a distinct end');
  const relief = (p: Vec2, phase: number) => {
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (length * length)));
    // Dephase interior bends only; both limits of the guide stay fixed.
    const index = (t + 4 * t * (1 - t) * phase) * (samples.length - 1);
    const l = samples[Math.floor(index)]!, r = samples[Math.ceil(index)]!;
    const f = index - Math.floor(index);
    return ((l.y + f * (r.y - l.y) - a.y) * dx - (l.x + f * (r.x - l.x) - a.x) * dy) / length;
  };
  return marks.map(mark => {
    const origin = mark.points[0]!, random = createRandom(mark.seed);
    const cross = ((origin.y - a.y) * dx - (origin.x - a.x) * dy) / (length * length);
    const phase = .08 * Math.sin(cross * 6) + (random() - .5) * .16;
    const start = relief(origin, phase);
    const strength = .24 + .39 * random();
    return { ...mark, points: mark.points.map(p => {
      const offset = (relief(p, phase) - start) * strength;
      return { ...p, x: p.x - offset * dy / length, y: p.y + offset * dx / length };
    }) };
  });
}

/** @internal Match a fork's initial tangent to the local trunk. Preserve the distal branch. */
export function seatBranch(mark: StrokeMark, trunk: readonly Vec2[]): StrokeMark {
  const samples = sampleStrokePath(trunk, { spacing: .75, smoothing: 'catmull-rom' });
  const [a, b] = mark.points as readonly [InkPoint, InkPoint, ...InkPoint[]];
  const dx = b.x - a.x, dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (!length || samples.length < 2) return mark;
  const distance = (p: Vec2) => Math.hypot(p.x - a.x, p.y - a.y);
  const root = samples.reduce((u, v) => distance(u) <= distance(v) ? u : v);
  if (distance(root) > mark.width) return mark;
  const direction = root.ny * dx - root.nx * dy < 0 ? -1 : 1;
  const reach = direction * Math.min(length * .3, mark.width * .8);
  const shoulder = { x: a.x + .09 * dx + reach * root.ny, y: a.y + .09 * dy - reach * root.nx,
    pressure: ((a.pressure ?? 1) + (b.pressure ?? 1)) / 2 };
  return { ...mark, points: [{ ...a, pressure: (a.pressure ?? 1) * .48 }, shoulder, ...mark.points.slice(1)] };
}

/** @internal Break bark along distance instead of at regular control-point intervals. */
export function weatherBark(mark: StrokeMark): StrokeMark {
  if (mark.brush) return mark;
  const noise = createNoise1D(mark.seed);
  const span = Math.max(5, mark.width * 3);
  const samples = sampleStrokePath(mark.points, { spacing: span / 6, smoothing: mark.smoothing ?? 'linear' });
  if (samples.length < 3) return mark;
  const points = samples.map(({ x, y, pressure, distance, nx, ny }, i) => {
    if (!i || i === samples.length - 1) return { x, y, pressure };
    const t = distance / span;
    const offset = mark.width * .38 * noise(t + 27);
    return { x: x + offset * nx, y: y + offset * ny, pressure: pressure * Math.max(0, Math.min(1, 1.58 + 2 * noise(t))) };
  });
  return { ...mark, points, dryness: mark.dryness + .07 * (1 - mark.dryness) };
}

/** @internal Replace only the last approach, keeping earlier corners and both endpoints. */
export function finishLine(mark: StrokeMark, type: 'expose' | 'hide' | 'press'): StrokeMark {
  if (!['expose', 'hide', 'press'].includes(type)) throw new RangeError('Unknown line finish');
  const end = mark.points.length - 1;
  const a = mark.points[end - 1]!, b = mark.points[end]!;
  const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
  if (!length || a.pressure === 0) return mark;
  const span = Math.min(length, mark.width * 2.4);
  const at = (t: number, lean: number, pressure: number) => ({
    x: b.x - ((1 - t) * dx + lean * dy) * span / length,
    y: b.y - ((1 - t) * dy - lean * dx) * span / length, pressure,
  });
  const load = a.pressure ?? 1;
  const finish = type === 'expose' ? [at(.3, .03, load * .72), at(.7, 0, load * .23), { ...b, pressure: 0 }]
    : type === 'hide' ? [at(.55, 0, load), at(.86, -.08, load * .89), at(.98, -.06, load * .57),
      { ...b, pressure: load * .16 }]
    : [at(.46, .04, load * .8), at(.79, .09, Math.min(1, load * 1.48)), { ...b, pressure: load * .67 }];
  return { ...mark, points: [...mark.points.slice(0, end), ...finish] };
}
