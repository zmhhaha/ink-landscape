import type {
  InkPoint,
  InkScene,
  RenderOptions,
  RenderStats,
  StrokeMark,
  Vec2,
  WashMark,
} from './types.js';
import { sampleStrokePath } from './path.js';
import { copyStrokeBrush } from './brush-state.js';
import { drawContactStroke, type ContactStudy, type DipMode, type IntegratedFeature, type MixMode, type TuftLayout } from './canvas-contact.js';
import type { TwistMode } from './brush-twist.js';

const TAU = Math.PI * 2;
const EPSILON = 1e-8;
const refinedContact = { integrated: true, omit: undefined, reserve: 'core', feed: true, refined: true } as const;

interface PathSample extends Vec2 {
  readonly pressure: number;
  readonly distance: number;
  readonly nx: number;
  readonly ny: number;
}

const strokeSamples = new WeakMap<StrokeMark, readonly PathSample[]>();

interface BrushSample extends PathSample {
  readonly halfWidth: number;
  readonly contact: readonly number[];
}

interface FiberSample extends Vec2 {
  readonly nx: number;
  readonly ny: number;
  readonly radius: number;
}

type MossMode = 'edge' | 'tufts' | 'both';

function clamp(value: number, low = 0, high = 1): number {
  return Math.max(low, Math.min(high, value));
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Random access noise keeps partial and complete strokes on the same texture. */
function hash(seed: number, index: number, channel = 0): number {
  let value = ((seed | 0) ^ Math.imul(index | 0, 0x9e3779b1)
    ^ Math.imul(channel | 0, 0x85ebca77)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

function noise(seed: number, position: number, channel = 0): number {
  const left = Math.floor(position);
  const t = position - left;
  return mix(hash(seed, left, channel), hash(seed, left + 1, channel), t * t * (3 - 2 * t));
}

function finite(value: number, name: string): void {
  if (!Number.isFinite(value)) throw new RangeError(`${name} must be finite`);
}

function range(value: number, name: string, low: number, high: number): void {
  finite(value, name);
  if (value < low || value > high) throw new RangeError(`${name} must be in ${low}..${high}`);
}

function validatePoints(points: readonly InkPoint[], name: string, minimum: number): void {
  if (!Array.isArray(points) || points.length < minimum) {
    throw new RangeError(`${name} must contain at least ${minimum} points`);
  }
  for (const point of points) {
    finite(point.x, `${name}.x`);
    finite(point.y, `${name}.y`);
    if (point.pressure !== undefined) range(point.pressure, `${name}.pressure`, 0, 1);
  }
}

function validate(scene: InkScene, options: RenderOptions): void {
  if (options.profile !== undefined && options.profile !== 'classic' && options.profile !== 'refined') {
    throw new RangeError('Unknown render profile');
  }
  if (scene.version !== 1) throw new RangeError('Unsupported ink scene version');
  finite(scene.width, 'scene.width');
  finite(scene.height, 'scene.height');
  if (scene.width <= 0 || scene.height <= 0) throw new RangeError('Scene dimensions must be positive');
  if (options.time !== undefined) finite(options.time, 'time');
  if (options.paperTexture !== undefined) range(options.paperTexture, 'paperTexture', 0, 1);
  if (!Array.isArray(scene.marks)) throw new TypeError('scene.marks must be an array');
  for (const mark of scene.marks) {
    range(mark.opacity, 'mark.opacity', 0, 1);
    finite(mark.start, 'mark.start');
    finite(mark.duration, 'mark.duration');
    if (mark.start < 0 || mark.duration < 0) throw new RangeError('Mark timing must be nonnegative');
    if (mark.kind === 'stroke') {
      validatePoints(mark.points, 'stroke.points', 2);
      finite(mark.width, 'stroke.width');
      if (mark.width <= 0) throw new RangeError('stroke.width must be positive');
      range(mark.dryness, 'stroke.dryness', 0, 1);
      finite(mark.tipAngle, 'stroke.tipAngle');
      if (mark.nib !== 'round' && mark.nib !== 'flat') throw new RangeError('Unknown stroke nib');
      if (mark.smoothing !== undefined && mark.smoothing !== 'linear' && mark.smoothing !== 'catmull-rom') {
        throw new RangeError('Unknown stroke smoothing');
      }
      if (mark.clip !== undefined) validatePoints(mark.clip, 'stroke.clip', 3);
      if (mark.brush !== undefined) copyStrokeBrush(mark.brush);
    } else if (mark.kind === 'wash') {
      validatePoints(mark.outline, 'wash.outline', 3);
      range(mark.roughness, 'wash.roughness', 0, 1);
      if (!Number.isInteger(mark.passes) || mark.passes < 1 || mark.passes > 32) {
        throw new RangeError('wash.passes must be an integer in 1..32');
      }
    } else {
      throw new RangeError('Unknown ink mark kind');
    }
  }
}

function polygon(ctx: CanvasRenderingContext2D, points: readonly Vec2[]): void {
  const first = points[0];
  if (!first) return;
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < points.length; i++) {
    const point = points[i]!;
    ctx.lineTo(point.x, point.y);
  }
  ctx.closePath();
}

function progressAt(start: number, duration: number, time: number): number {
  if (time < start) return 0;
  return duration === 0 ? 1 : clamp((time - start) / duration);
}

/** Sample the complete stroke first, so seeking never changes the texture seed. */
function sampleStroke(mark: StrokeMark): readonly PathSample[] {
  const stored = strokeSamples.get(mark);
  if (stored) return stored;
  const samples = sampleStrokePath(mark.points, {
    spacing: clamp(mark.width * 0.12, 0.65, 4),
    smoothing: mark.smoothing ?? 'linear',
  });
  // Frozen marks can still contain mutable arrays or points. Imported JSON
  // keeps its live-edit behavior unless the complete sampling input is frozen.
  if (Object.isFrozen(mark) && Object.isFrozen(mark.points) && mark.points.every(Object.isFrozen)) {
    strokeSamples.set(mark, samples);
  }
  return samples;
}

function partialSamples(samples: readonly PathSample[], progress: number): readonly PathSample[] {
  if (progress >= 1 || samples.length < 2) return samples;
  const distance = samples[samples.length - 1]!.distance * progress;
  const end = samples.findIndex(sample => sample.distance >= distance);
  if (end <= 0) return [samples[0]!];
  const active = samples.slice(0, end);
  const a = samples[end - 1]!;
  const b = samples[end]!;
  const t = (distance - a.distance) / (b.distance - a.distance);
  const nx = mix(a.nx, b.nx, t);
  const ny = mix(a.ny, b.ny, t);
  const normalLength = Math.hypot(nx, ny);
  active.push({
    x: mix(a.x, b.x, t), y: mix(a.y, b.y, t),
    pressure: mix(a.pressure, b.pressure, t), distance,
    nx: normalLength > EPSILON ? nx / normalLength : b.nx,
    ny: normalLength > EPSILON ? ny / normalLength : b.ny,
  });
  return active;
}

function halfWidth(mark: StrokeMark, sample: PathSample): number {
  let support = 1;
  if (mark.nib === 'flat') {
    const across = sample.nx * Math.cos(mark.tipAngle) + sample.ny * Math.sin(mark.tipAngle);
    const along = -sample.nx * Math.sin(mark.tipAngle) + sample.ny * Math.cos(mark.tipAngle);
    support = Math.hypot(across, along * 0.16);
  }
  const variation = 1 + (noise(mark.seed, sample.distance / Math.max(5, mark.width), 1) - 0.5)
    * (0.1 + mark.dryness * 0.32);
  return mark.width * sample.pressure * support * variation * 0.5;
}

// Quadratic corner rounding is confined to each ribbon, including its end faces.
// A zero-width tip has coincident corners and still reaches the original endpoint.
function roundMossRibbon(ctx: CanvasRenderingContext2D, samples: readonly (BrushSample | FiberSample)[], scale: number): void {
  const side = (sample: BrushSample | FiberSample, sign: number) => {
    const width = ('radius' in sample ? sample.radius : sample.halfWidth) * scale * sign;
    return { x: sample.x + sample.nx * width, y: sample.y + sample.ny * width };
  };
  const ring = samples.map(s => side(s, 1)).concat(samples.map(s => side(s, -1)).reverse());
  const last = ring[ring.length - 1]!;
  ctx.beginPath();
  ctx.moveTo((last.x + ring[0]!.x) / 2, (last.y + ring[0]!.y) / 2);
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i]!, next = ring[(i + 1) % ring.length]!;
    ctx.quadraticCurveTo(p.x, p.y, (p.x + next.x) / 2, (p.y + next.y) / 2);
  }
  ctx.closePath();
}

function ribbon(
  ctx: CanvasRenderingContext2D,
  samples: readonly BrushSample[],
  scale = 1,
  round = false,
): void {
  if (round) return roundMossRibbon(ctx, samples, scale);
  ctx.beginPath();
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i]!;
    const width = sample.halfWidth * scale;
    const x = sample.x + sample.nx * width;
    const y = sample.y + sample.ny * width;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = samples.length - 1; i >= 0; i--) {
    const sample = samples[i]!;
    const width = sample.halfWidth * scale;
    ctx.lineTo(sample.x - sample.nx * width, sample.y - sample.ny * width);
  }
  ctx.closePath();
}

function fiberRun(
  ctx: CanvasRenderingContext2D,
  samples: readonly FiberSample[],
  round = false,
): void {
  if (samples.length < 2) return;
  if (round) {
    roundMossRibbon(ctx, samples, 1);
    ctx.fill();
    return;
  }
  ctx.beginPath();
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i]!;
    const x = sample.x + sample.nx * sample.radius;
    const y = sample.y + sample.ny * sample.radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = samples.length - 1; i >= 0; i--) {
    const sample = samples[i]!;
    ctx.lineTo(sample.x - sample.nx * sample.radius, sample.y - sample.ny * sample.radius);
  }
  ctx.closePath();
  ctx.fill();
}

function drawDot(ctx: CanvasRenderingContext2D, mark: StrokeMark, sample: PathSample, progress: number): void {
  const radius = mark.width * sample.pressure * 0.5;
  if (radius <= 0) return;
  ctx.save();
  try {
    ctx.beginPath();
    ctx.ellipse(sample.x, sample.y, radius, radius * (mark.nib === 'flat' ? 0.16 : 1), mark.tipAngle, 0, TAU);
    ctx.clip();
    ctx.globalAlpha = mark.opacity * (1 - mark.dryness) * progress;
    ctx.fill();
    const flecks = Math.min(180, Math.max(8, Math.ceil(radius * radius * 0.5)));
    ctx.globalAlpha = mark.opacity * (0.25 + mark.dryness * 0.5) * progress;
    for (let i = 0; i < flecks; i++) {
      const x = sample.x + (hash(mark.seed, i, 71) * 2 - 1) * radius;
      const y = sample.y + (hash(mark.seed, i, 72) * 2 - 1) * radius;
      const size = Math.max(0.3, radius * 0.12);
      ctx.fillRect(x, y, size, size * 0.45);
    }
  } finally {
    ctx.restore();
  }
}

/** A/B study: use the shared field to stagger lifts, not to add pigment.
 * Each window only permutes its tuft's existing contact values. */
function retimeContacts(
  mark: StrokeMark, path: readonly PathSample[], visible: readonly PathSample[],
  group: number, fiber: number, contactLength: number, phase: number,
): number[] {
  const scale = Math.max(8, mark.width * 1.3);
  const lag = (hash(mark.seed, fiber, 264) - .5) * .38;
  const at = (distance: number, stretch: number, delay: number) =>
    noise(mark.seed, distance / (contactLength * stretch) + phase, fiber + 43) * .74
    + noise(mark.seed, distance / scale + delay, group + 231) * .26;
  const timing = path.map(p => at(p.distance, 1, 0));
  const guide = path.map(p => at(p.distance, 2.6, lag));

  // Offset the windows between tufts. Preserve both endpoints and light lifts.
  const span = mark.width * 2.6;
  let end = span * (.4 + hash(mark.seed, fiber, 265) * .6);
  for (let first = 1; first < path.length - 1;) {
    if (path[first]!.pressure < .3) { first++; continue; }
    let last = first + 1;
    while (last < path.length - 1 && path[last]!.distance < end && path[last]!.pressure >= .3) last++;
    const indices = Array.from({ length: last - first }, (_, j) => first + j);
    indices.sort((a, b) => guide[a]! - guide[b]!);
    const values = timing.slice(first, last).sort((a, b) => a - b);
    for (let j = 0; j < indices.length; j++) timing[indices[j]!] = values[j]!;
    first = last;
    end = path[first]!.distance + span;
  }
  // Interpolate a partial reveal only across a retimed interval. An untouched
  // interval still uses the original noise at the exact reveal distance.
  const tip = visible.length - 1;
  const distance = visible[tip]!.distance;
  if (tip > 0 && distance < path[tip]!.distance) {
    const a = path[tip - 1]!.distance, b = path[tip]!.distance;
    const from = timing[tip - 1]!, to = timing[tip]!;
    timing[tip] = from === at(a, 1, 0) && to === at(b, 1, 0)
      ? at(distance, 1, 0) : mix(from, to, (distance - a) / (b - a));
  }
  return timing;
}

function drawStroke(ctx: CanvasRenderingContext2D, mark: StrokeMark, progress: number,
  mode: 'feibai' | 'refined' | undefined, moss?: MossMode): void {
  const complete = sampleStroke(mark);
  // Only soften short flat contacts. Do not round across a deliberate lift.
  if (mode === 'refined' && mark.nib === 'flat' && mark.points.length >= 3 && mark.points.length <= 5
    && complete.at(-1)!.distance <= mark.width * 6 && !mark.points.some((p, i) =>
      i > 0 && i < mark.points.length - 1 && p.pressure === 0)) {
    moss = mark.points.length === 5 ? 'both' : 'edge';
  }
  const round = moss === 'edge' || moss === 'both';
  const split = moss === 'tufts' || moss === 'both';
  const samples = partialSamples(complete, progress).map(sample => ({
    ...sample, halfWidth: halfWidth(mark, sample),
    // Neighboring tufts reuse four broad contact fields rather than recomputing each one.
    contact: Array.from({ length: 4 }, (_, group) =>
      noise(mark.seed, sample.distance / Math.max(8, mark.width * 1.3), group + 231)),
  }));
  ctx.save();
  try {
    if (mark.clip) {
      polygon(ctx, mark.clip);
      ctx.clip();
    }
    // Canvas ignores invalid CSS colors; reset first so they cannot inherit a previous fill.
    ctx.fillStyle = '#171b18';
    ctx.fillStyle = mark.ink;
    if (samples.length === 1) {
      drawDot(ctx, mark, samples[0]!, progress);
      return;
    }
    // Dry contact leaves actual paper between tufts instead of a continuous grey undercoat.
    const base = mark.opacity * Math.pow(Math.max(0, 1 - mark.dryness / 0.78), 1.7);
    if (base > 0) {
      // A small stylized soft edge. This is not a fluid or paper-fibre simulation.
      if (mark.dryness < 0.3 && mark.width > 3) {
        ctx.globalAlpha = base * 0.09;
        // Invalid CSS must not inherit a previous or transparent shadow color.
        ctx.shadowColor = '#171b18';
        ctx.shadowColor = mark.ink;
        ctx.shadowBlur = Math.min(3, mark.width * 0.12) * (1 - mark.dryness);
        ribbon(ctx, samples, 1.035, round);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      ctx.globalAlpha = base * 0.9;
      ribbon(ctx, samples, 1, round);
      ctx.fill();
    }
    const count = Math.round(clamp(mark.width * 0.45 + 6, 8, 24));
    const length = complete[complete.length - 1]!.distance || 1;
    for (let fiber = 0; fiber < count; fiber++) {
      // Unequal tuft placement and breadth break the old evenly spaced comb.
      const broad = fiber % 6 === 0;
      const offset = (hash(mark.seed, fiber, 81) * 2 - 1) * (broad ? 0.68 : 0.92);
      const breadth = (broad ? 2.4 + hash(mark.seed, fiber, 51) * 1.4
        : 0.18 + Math.pow(hash(mark.seed, fiber, 51), 2) * 1.3) / count;
      const contactLength = Math.max(3, mark.width * (0.2 + hash(mark.seed, fiber, 82) * 0.55));
      const phase = hash(mark.seed, fiber, 83) * 19;
      const liftAt = split ? .18 + .64 * hash(mark.seed, fiber, 311) : 0;
      const shift = split ? (hash(mark.seed, fiber, 312) - .5) * .46 : 0;
      const group = Math.floor((offset + 1) * 2);
      const timing = mode && mark.width >= 6 && mark.dryness >= .6
        ? retimeContacts(mark, complete, samples, group, fiber, contactLength, phase) : undefined;
      const run: FiberSample[] = [];
      let previous: FiberSample | undefined;
      ctx.globalAlpha = mark.opacity * (0.22 + hash(mark.seed, fiber, 14) * 0.58)
        * (0.5 + mark.dryness * 0.5);
      if (split && broad) ctx.globalAlpha *= .75;
      for (let i = 0; i < samples.length; i++) {
        const sample = samples[i]!;
        const along = sample.distance / contactLength + phase;
        // Nearby bristles share some contact but retain independent gaps and splitting.
        const shared = sample.contact[group]!;
        const contact = timing?.[i] ?? (noise(mark.seed, along, fiber + 43) * 0.74 + shared * 0.26);
        const threshold = 0.04 + mark.dryness * 0.48 + Math.pow(mark.dryness, 3) * 0.17
          - (broad ? 0.06 * (1 - mark.dryness) : 0) + (1 - sample.pressure) * 0.09
          + mark.dryness * sample.distance / length * 0.06;
        const amount = clamp((contact - threshold) / 0.22);
        const taper = amount * amount * (3 - 2 * amount);
        const drift = noise(mark.seed, along * 0.47, fiber + 17);
        let wander = (drift - 0.5) * 0.19
          + (shared - 0.5) * 0.12;
        let band = sample.halfWidth * breadth * (0.35 + drift * 1.2)
          * taper;
        if (split) {
          // Fine tufts leave the paper at different distances and return on
          // a shifted track. Broader tufts keep a continuous loaded core.
          const delta = sample.distance / length - liftAt;
          const reach = .19 + mark.dryness * .16;
          const u = clamp((Math.abs(delta) / reach - .24) / .76);
          const returnWeight = u * u * (3 - 2 * u);
          band *= broad ? .85 + .6 * returnWeight + .38 * sample.pressure : 1.28 * returnWeight;
          wander += clamp(delta / reach, -1, 1) * shift;
        }
        let center = clamp(offset + wander, -0.98, 0.98) * sample.halfWidth;
        if (split && broad) center *= 1 - .32 * sample.pressure;
        const radius = Math.max(0, Math.min(band, sample.halfWidth - Math.abs(center)));
        const point = { x: sample.x + sample.nx * center, y: sample.y + sample.ny * center,
          nx: sample.nx, ny: sample.ny, radius };
        // Zero-width boundaries taper each contact locally, including during partial reveals.
        if (radius > EPSILON) {
          if (run.length === 0 && previous) run.push(previous);
          run.push(point);
        } else if (run.length > 0) {
          run.push(point);
          fiberRun(ctx, run, round);
          run.length = 0;
        }
        previous = point;
      }
      fiberRun(ctx, run, round);
    }
  } finally {
    ctx.restore();
  }
}

function roughOutline(mark: WashMark, pass: number): Vec2[] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of mark.outline) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  const diagonal = Math.hypot(maxX - minX, maxY - minY);
  const amplitude = Math.min(16, diagonal * 0.035) * mark.roughness;
  const result: Vec2[] = [];
  let distance = 0;
  const perimeter = mark.outline.reduce((sum, point, index) => {
    const next = mark.outline[(index + 1) % mark.outline.length]!;
    return sum + Math.hypot(next.x - point.x, next.y - point.y);
  }, 0);
  const spacing = Math.max(3, perimeter / 4096);
  for (let i = 0; i < mark.outline.length; i++) {
    const a = mark.outline[i]!;
    const b = mark.outline[(i + 1) % mark.outline.length]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(length / spacing));
    const nx = length < EPSILON ? 0 : -(b.y - a.y) / length;
    const ny = length < EPSILON ? 0 : (b.x - a.x) / length;
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      const variation = (noise(mark.seed, (distance + length * t) / 12, pass + 101) * 2 - 1) * amplitude;
      // Anchor every corner, while varying the edge between caller-supplied points.
      const displacement = variation * Math.sin(Math.PI * t);
      result.push({ x: mix(a.x, b.x, t) + nx * displacement, y: mix(a.y, b.y, t) + ny * displacement });
    }
    distance += length;
  }
  return result;
}

function drawWash(ctx: CanvasRenderingContext2D, mark: WashMark, progress: number): void {
  ctx.save();
  try {
    // Keep the fallback: an invalid CSS color assignment is ignored by Canvas.
    ctx.fillStyle = '#171b18';
    ctx.fillStyle = mark.ink;
    const passOpacity = 1 - Math.pow(1 - mark.opacity * progress, 1 / mark.passes);
    for (let pass = 0; pass < mark.passes; pass++) {
      ctx.globalAlpha = passOpacity;
      // Match the fill fallback when an imported CSS color is invalid.
      ctx.shadowColor = '#171b18';
      ctx.shadowColor = mark.ink;
      ctx.shadowBlur = mark.roughness * 2;
      polygon(ctx, roughOutline(mark, pass));
      ctx.fill();
    }
  } finally {
    ctx.restore();
  }
}

function drawPaper(ctx: CanvasRenderingContext2D, scene: InkScene, strength: number): void {
  if (strength === 0) return;
  const count = Math.min(12000, Math.ceil(scene.width * scene.height / 180));
  ctx.fillStyle = '#504638';
  ctx.globalAlpha = strength * 0.17;
  for (let i = 0; i < count; i++) {
    const x = hash(scene.seed, i, 201) * scene.width;
    const y = hash(scene.seed, i, 202) * scene.height;
    ctx.fillRect(x, y, 0.35 + hash(scene.seed, i, 203) * 1.1, 0.2 + hash(scene.seed, i, 204) * 0.45);
  }
}

/**
 * Paints editable scene data on an existing Canvas 2D context.
 *
 * Default rendering clears the canvas and seeks by absolute seconds. Stroke
 * timing reveals path length; wash timing fades its pigment density. `clear:
 * false` intentionally composites over existing pixels and does not promise
 * call-order independence. Repeatability applies to a fixed browser/backend,
 * backing-canvas size and inputs, not byte-identical output across browsers.
 */
export function renderCanvas(
  ctx: CanvasRenderingContext2D,
  scene: InkScene,
  options: RenderOptions = {},
): RenderStats {
  return paintScene(ctx, scene, options);
}

/** @internal A/B study only. Not exported by any public package entrypoint. */
export function renderFeibaiStudy(
  ctx: CanvasRenderingContext2D, scene: InkScene, options: RenderOptions = {},
): RenderStats {
  return paintScene(ctx, scene, options, 'feibai');
}

/** @internal Separate from the ordinary-brush feibai experiment. */
export function renderPressureReleaseStudy(
  ctx: CanvasRenderingContext2D, scene: InkScene, options: RenderOptions = {},
): RenderStats {
  return paintScene(ctx, scene, options, 'pressure-release');
}

/** @internal Retained spread depends on loaded travel before the release. */
export function renderReboundStudy(
  ctx: CanvasRenderingContext2D, scene: InkScene, options: RenderOptions = {},
): RenderStats {
  return paintScene(ctx, scene, options, 'rebound');
}

/** @internal B03 and B06: only the controlled brush's transverse tuft layout changes. */
export function renderTuftStudy(
  ctx: CanvasRenderingContext2D, scene: InkScene, options: RenderOptions, mode: TuftLayout,
): RenderStats {
  if (mode !== 'wrapped' && mode !== 'spread' && mode !== 'joined' && mode !== 'split-return'
    && mode !== 'lift-together' && mode !== 'lift-staggered') {
    throw new RangeError('Invalid tuft layout');
  }
  return paintScene(ctx, scene, options, mode);
}

/** @internal All three B04 variants share a diagnostic load, including the fixed reference. */
export function renderTwistStudy(
  ctx: CanvasRenderingContext2D, scene: InkScene, options: RenderOptions, mode: TwistMode,
): RenderStats {
  if (mode !== 'fixed' && mode !== 'turn' && mode !== 'return') throw new RangeError('Invalid brush twist');
  return paintScene(ctx, scene, options, mode);
}

/** @internal B07: redistribute initial ink without moving or turning the tufts. */
export function renderDipStudy(
  ctx: CanvasRenderingContext2D, scene: InkScene, options: RenderOptions, mode: DipMode,
): RenderStats {
  if (mode !== 'even' && mode !== 'positive' && mode !== 'negative') throw new RangeError('Invalid brush dip');
  return paintScene(ctx, scene, options, mode);
}

/** @internal Compare inter-tuft exchange with and without softer wet edges. */
export function renderMixStudy(
  ctx: CanvasRenderingContext2D, scene: InkScene, options: RenderOptions, dip: DipMode, mixing: MixMode,
): RenderStats {
  if (dip !== 'even' && dip !== 'positive' && dip !== 'negative') throw new RangeError('Invalid brush dip');
  if (mixing !== 'exchange' && mixing !== 'blend') throw new RangeError('Invalid brush mixing');
  return paintScene(ctx, scene, options, { dip, mixing });
}

/** @internal Along-stroke supply, independent of transverse mixing. */
export function renderDepletionStudy(
  ctx: CanvasRenderingContext2D, scene: InkScene, options: RenderOptions = {},
): RenderStats {
  return paintScene(ctx, scene, options, 'depletion');
}

/** @internal Compare local tuft contact against the same depleted brush. */
export function renderCohesionStudy(
  ctx: CanvasRenderingContext2D, scene: InkScene, options: RenderOptions = {},
): RenderStats {
  return paintScene(ctx, scene, options, 'cohesion');
}

/** @internal Compare a combined center-brush deposit with any one feature omitted. */
export function renderIntegratedStudy(
  ctx: CanvasRenderingContext2D, scene: InkScene, options: RenderOptions = {}, omit?: IntegratedFeature,
): RenderStats {
  if (omit !== undefined && !['mixing', 'depletion', 'cohesion', 'rebound'].includes(omit)) {
    throw new RangeError('Invalid integrated brush omission');
  }
  return paintScene(ctx, scene, options, { integrated: true, omit });
}

/** @internal Keep the combined brush, changing only its depleted reservoir. */
export function renderCoreReserveStudy(ctx: CanvasRenderingContext2D, scene: InkScene, options: RenderOptions = {}): RenderStats {
  return paintScene(ctx, scene, options, { integrated: true, omit: undefined, reserve: 'core' });
}

/** @internal Single-factor comparisons against the earlier contact experiments. */
export function renderRefinedBrushStudy(ctx: CanvasRenderingContext2D, scene: InkScene, options: RenderOptions,
  mode: 'cushion' | 'seat' | 'broken' | 'feed'): RenderStats {
  if (!['cushion', 'seat', 'broken', 'feed'].includes(mode)) throw new RangeError('Invalid brush refinement');
  return paintScene(ctx, scene, options, mode === 'feed'
    ? { integrated: true, omit: undefined, reserve: 'core', feed: true } : mode);
}

/** @internal Local comparison for the five-point flat moss studies only. */
export function renderMossContactStudy(
  ctx: CanvasRenderingContext2D, scene: InkScene, options: RenderOptions, mode: MossMode,
): RenderStats {
  if (mode !== 'edge' && mode !== 'tufts' && mode !== 'both') throw new RangeError('Invalid moss contact mode');
  return paintScene(ctx, scene, options, undefined, mode);
}

function paintScene(
  ctx: CanvasRenderingContext2D, scene: InkScene, options: RenderOptions, study?: 'feibai' | ContactStudy,
  moss?: MossMode,
): RenderStats {
  validate(scene, options);
  const refined = options.profile === 'refined' && !study && !moss;
  const ordinary = refined ? 'refined' : study === 'feibai' ? 'feibai' : undefined;
  const controlled = study === 'feibai' ? undefined : study;
  const time = options.time ?? Infinity;
  let strokeCount = 0;
  let washCount = 0;
  ctx.save();
  try {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.filter = 'none';
    if (options.clear !== false) ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(ctx.canvas.width / scene.width, 0, 0, ctx.canvas.height / scene.height, 0, 0);
    if (options.clear !== false) {
      // Invalid imported CSS colors must fall back to paper, not the caller's fill.
      ctx.fillStyle = '#f2efe6';
      ctx.fillStyle = scene.background;
      ctx.fillRect(0, 0, scene.width, scene.height);
      drawPaper(ctx, scene, options.paperTexture ?? 0.06);
    }
    for (const mark of scene.marks) {
      const progress = progressAt(mark.start, mark.duration, time);
      if (progress <= 0 || mark.opacity <= 0) continue;
      ctx.globalAlpha = 1;
      if (mark.kind === 'stroke') {
        if (mark.brush) {
          // Fine outlines and authored side work keep their original supply.
          const useProfile = refined && mark.width >= 6 && !mark.brush.controls.some(c => c.side);
          drawContactStroke(ctx, mark, progress, useProfile ? refinedContact : controlled);
        } else drawStroke(ctx, mark, progress, ordinary,
          moss && mark.nib === 'flat' && mark.points.length === 5 ? moss : undefined);
        strokeCount++;
      } else {
        drawWash(ctx, mark, progress);
        washCount++;
      }
    }
  } finally {
    ctx.restore();
  }
  return { visibleMarks: strokeCount + washCount, strokeCount, washCount };
}
