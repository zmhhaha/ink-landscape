import { sampleBrushContact } from './brush-contact.js';
import { depleteBrushInk, tuftInkLoad } from './brush-depletion.js';
import { reboundHalfWidths } from './brush-rebound.js';
import { brokenContact, cushionPeak, feedBrushCore, seatTufts } from './refine-brush.js';
import { cohereTuft, type BandPoint } from './tuft-cohesion.js';
import { edgeSpread, exchangeInk } from './brush-mixing.js';
import { projectTuft, twistFrame, twistTuft, type TwistMode } from './brush-twist.js';
import type { BrushContactSample } from './brush-contact.js';
import type { StrokeMark } from './types.js';

interface Band { alpha: number; points: readonly BandPoint[] }
interface Plan { length: number; bands: readonly Band[] }
const cache = new WeakMap<StrokeMark, Plan>();
const clamp = (value: number, low = 0, high = 1): number => Math.max(low, Math.min(high, value));
function hash(seed: number, index: number, channel: number): number {
  let value = ((seed | 0) ^ Math.imul(index | 0, 0x9e3779b1) ^ Math.imul(channel, 0x85ebca77)) >>> 0;
  value = Math.imul(value ^ value >>> 16, 0x7feb352d);
  value = Math.imul(value ^ value >>> 15, 0x846ca68b);
  return ((value ^ value >>> 16) >>> 0) / 4294967296;
}
function noise(seed: number, at: number, channel: number): number {
  const index = Math.floor(at), t = at - index, eased = t * t * (3 - 2 * t);
  return hash(seed, index, channel) * (1 - eased) + hash(seed, index + 1, channel) * eased;
}
function split(points: readonly BandPoint[], alpha: number): Band[] {
  const result: Band[] = [];
  let run: BandPoint[] = [], previous: BandPoint | undefined;
  for (const point of points) {
    if (point.left + point.right > 1e-8) {
      if (run.length === 0 && previous) run.push(previous);
      run.push(point);
    } else if (run.length) { run.push(point); result.push({ alpha, points: run }); run = []; }
    previous = point;
  }
  if (run.length) result.push({ alpha, points: run });
  return result;
}

/** Sparse release traces, derived from the actual tail rather than a finish label. */
function releaseFilaments(mark: StrokeMark, samples: readonly BrushContactSample[]): Band[] {
  const last = samples.at(-1)!, length = last.distance;
  // Thin contour lines and short dabs should not acquire unrelated whiskers.
  if (mark.width < 8 || length < Math.max(24, mark.width * 6) || last.pressure > .08
    || last.inkLoad <= .15 || mark.opacity === 0) return [];
  const station = (distance: number): BrushContactSample => {
    let low = 0, high = samples.length - 1;
    while (low < high) { const middle = (low + high) >>> 1; if (samples[middle]!.distance < distance) low = middle + 1; else high = middle; }
    return samples[low]!;
  };
  const lookback = Math.min(length * .40, Math.max(mark.width * 3, length * .18));
  const release = samples.filter(sample => sample.distance >= length - lookback);
  const peak = Math.max(...release.map(sample => sample.pressure));
  if (peak < .15 || last.pressure > peak * .28 || peak - last.pressure < .12) return [];
  const tail = release.filter(sample => sample.distance >= length - Math.min(lookback * .3, mark.width * .45));
  if (tail.some((sample, index) => index > 0 && sample.pressure > tail[index - 1]!.pressure + .012)) return [];
  const before = samples[Math.max(0, samples.length - 3)]!;
  const dx = last.x - before.x, dy = last.y - before.y, magnitude = Math.hypot(dx, dy);
  const approachStart = station(length - lookback), approachEnd = station(length - lookback * .45);
  const ax = approachEnd.x - approachStart.x, ay = approachEnd.y - approachStart.y, approachLength = Math.hypot(ax, ay);
  if (magnitude < 1e-8 || approachLength < 1e-8 || (dx * ax + dy * ay) / (magnitude * approachLength) < .65) return [];
  const tx = dx / magnitude, ty = dy / magnitude, nx = -ty, ny = tx;
  const revealReach = Math.min(3, mark.width * .08, length * .012);
  const anchor = station(length - revealReach);
  if (anchor.inkLoad <= .15) return [];
  const count = 1 + (hash(mark.seed, 0, 1100) > .76 ? 1 : 0), result: Band[] = [];
  for (let fiber = 0; fiber < count; fiber++) {
    // At most 7 scene units forward and 1 sideways beyond the final source tip.
    // The radius is subpixel and the deposit is deliberately much paler than ink.
    const extension = Math.min(7, mark.width * .20, length * .015) * (.35 + hash(mark.seed, fiber, 1101) * .65);
    const side = hash(mark.seed, fiber, 1102) * 2 - 1;
    const sway = Math.min(1, mark.width * .03) * side;
    const rootOffset = Math.min(.65, anchor.halfWidth * .35) * side;
    const startX = anchor.centerX + nx * rootOffset, startY = anchor.centerY + ny * rootOffset;
    const endX = last.x + tx * extension + nx * sway, endY = last.y + ty * extension + ny * sway;
    const controlX = last.x + tx * extension * .2 - nx * sway * .30;
    const controlY = last.y + ty * extension * .2 - ny * sway * .30;
    const points = Array.from({ length: 9 }, (_, index) => {
      const t = index / 8, u = 1 - t;
      const vx = 2 * (controlX - startX) * u + 2 * (endX - controlX) * t;
      const vy = 2 * (controlY - startY) * u + 2 * (endY - controlY) * t;
      const speed = Math.hypot(vx, vy), radius = Math.min(.22, Math.max(.10, mark.width * .0045)) * Math.pow(u, 1.5);
      return { x: startX * u * u + 2 * controlX * u * t + endX * t * t,
        y: startY * u * u + 2 * controlY * u * t + endY * t * t,
        nx: speed > 1e-8 ? -vy / speed : nx, ny: speed > 1e-8 ? vx / speed : ny,
        left: radius, right: radius, distance: length - revealReach + t * revealReach };
    });
    result.push({ points, alpha: mark.opacity * Math.min(last.inkLoad, anchor.inkLoad)
      * (.065 + hash(mark.seed, fiber, 1103) * .045) });
  }
  return result;
}

/** @internal Study only: retain spread over distance, never over playback frames. */
export function releaseHalfWidths(samples: readonly BrushContactSample[], width: number): number[] {
  const reach = width * .35;
  let spread = 0;
  return samples.map(({ halfWidth, distance }, i) => {
    if (i === 0 || halfWidth === 0 || spread <= halfWidth) {
      spread = halfWidth;
    } else {
      const ds = distance - samples[i - 1]!.distance;
      spread = Math.min(1.25 * halfWidth, halfWidth + (spread - halfWidth) * Math.exp(-ds / reach));
    }
    return spread;
  });
}

export type TuftLayout = 'wrapped' | 'spread' | 'joined' | 'split-return' | 'lift-together' | 'lift-staggered';
export type DipMode = 'even' | 'positive' | 'negative';
export type MixMode = 'exchange' | 'blend';
export type IntegratedFeature = 'mixing' | 'depletion' | 'cohesion' | 'rebound';
export type ContactStudy = 'pressure-release' | 'rebound' | 'depletion' | 'cohesion'
  | 'cushion' | 'seat' | 'broken'
  | TuftLayout | TwistMode | DipMode | { dip: DipMode; mixing: MixMode }
  | { integrated: true; omit: IntegratedFeature | undefined; reserve?: 'core'; feed?: boolean; refined?: boolean };

/** @internal Average (3x - x^3) / 2 across each tuft so unequal widths still balance. */
export function dipLoad(mode: DipMode, midpoint: number, halfSpan: number): number {
  const bias = midpoint * (3 - midpoint * midpoint - halfSpan * halfSpan) / 2;
  const strength = mode === 'even' ? 0 : mode === 'positive' ? .48 : -.48;
  return .5 + strength * bias;
}

/** @internal Vary tuft spacing, not the contact envelope or individual radii. */
export function tuftOffset(u: number, progress: number, shift: number, spread: boolean): number {
  const wrapped = u * (.52 + .15 * u * u);
  if (!spread) return wrapped;
  const t = progress - shift;
  const part = clamp((Math.min(t, 1 - t) - .18) / .27);
  if (part === 1) return u;
  return wrapped + (u - wrapped) * part * part * (3 - 2 * part);
}

/** Signed progress through one outer group's opening, with zero at maximum spread. */
function tuftPhase(group: number, count: number, progress: number, shift: number, reach: number): number {
  const rank = Math.min(group, count - 1 - group);
  if (rank > 1 || reach <= 0) return Infinity;
  const side = group < count / 2 ? -1 : 1;
  const peak = .5 + side * .11 + shift + rank * .02;
  const span = Math.min(.20, reach) * (rank === 0 ? 1 : .74);
  return (progress - peak) / span;
}

/** @internal The two outer groups peel away on each side. Never reassign a wandering fiber. */
export function tuftRelease(group: number, count: number, progress: number, shift: number, reach: number): number {
  const t = 1 - Math.abs(tuftPhase(group, count, progress, shift, reach));
  if (t <= 0) return 0;
  return (group === 0 || group === count - 1 ? 1 : .76) * t * t * (3 - 2 * t);
}

const liftHalfGap = .13;

/** @internal Reduce contact only; a lifted strand can never restore missing ink. */
export function tuftContact(group: number, count: number, progress: number, shift: number, reach: number,
  branch?: number): number {
  if (group !== 0 && group !== count - 1) return 1;
  const phase = tuftPhase(group, count, progress, shift, reach);
  // The narrow branches let go before the broad one. Omit the branch to lift in unison.
  const lift = branch === 1 ? -.14 : branch === 0 ? .34 : .10;
  const t = clamp((Math.abs(phase - lift) - liftHalfGap) / (phase < lift ? .34 : .43));
  return t * t * (3 - 2 * t);
}

/** @internal Keep the gathered strands at the ink edge, not a second parallel outline. */
export function joinedCenter(wrapped: number, edge: number, halfWidth: number, release: number): number {
  const slack = Math.max(0, Math.abs(wrapped) - edge);
  const pull = Math.min(slack * .92, edge);
  // A wandering strand near the axis must not jump across it when its sign changes.
  const travel = Math.min(.19 * halfWidth, Math.abs(wrapped));
  return wrapped + Math.sign(wrapped) * (release * (travel + pull) - pull);
}

function blendBands(points: readonly BandPoint[], body: readonly BandPoint[], alpha: number): Band[] {
  const spreads = points.map((p, i) => {
    const wet = body[i]!;
    const offset = (p.x - wet.x) * p.nx + (p.y - wet.y) * p.ny;
    const left = wet.left - offset, right = wet.right + offset;
    return { left: edgeSpread(p.left, left, right), right: edgeSpread(p.right, right, left) };
  });
  if (!spreads.some(s => s.left || s.right)) return split(points, alpha);
  // Equal optical depth per layer preserves the fully covered core's opacity.
  const layers = [-1, -.5, 0, .5, 1];
  const opacity = 1 - (1 - alpha) ** (1 / layers.length);
  return layers.flatMap(k => split(k === 0 ? points : points.map((p, i) => ({
    ...p, left: p.left + k * spreads[i]!.left, right: p.right + k * spreads[i]!.right,
  })), opacity));
}

function prepare(mark: StrokeMark, study?: ContactStudy): Plan {
  // Neither experimental plans nor mutable JSON may reuse the default cache.
  const cacheable = !study && Object.isFrozen(mark) && Object.isFrozen(mark.points) && mark.points.every(Object.isFrozen)
    && !!mark.brush && Object.isFrozen(mark.brush) && Object.isFrozen(mark.brush.controls) && mark.brush.controls.every(Object.isFrozen);
  const stored = cacheable ? cache.get(mark) : undefined;
  if (stored) return stored;
  const contactSamples = sampleBrushContact(mark), bands: Band[] = [];
  const integrated = typeof study === 'object' && 'integrated' in study && contactSamples.every(s => s.side === 0)
    ? study : undefined;
  const spread = study === 'pressure-release' ? releaseHalfWidths
    : study === 'cushion' || integrated?.refined ? cushionPeak
    : study === 'rebound' || (integrated && integrated.omit !== 'rebound') ? reboundHalfWidths : undefined;
  const widths = spread && contactSamples.every(s => s.side === 0) ? spread(contactSamples, mark.width) : undefined;
  // The retained belly draws on the same reservoir as the authored contact.
  const contact = integrated && widths ? contactSamples.map((s, i) => ({ ...s, halfWidth: widths[i]! })) : contactSamples;
  const depleting = integrated ? integrated.omit !== 'depletion'
    : (study === 'depletion' || study === 'cohesion' || study === 'seat') && contact.every(s => s.side === 0);
  const supplied = depleting ? depleteBrushInk(contact, mark.width, integrated?.reserve) : contact;
  const samples = integrated?.feed ? feedBrushCore(contact, supplied) : supplied;
  const cohesion = integrated ? integrated.omit !== 'cohesion' && samples.map(s => s.dryness > .16)
    : depleting && (study === 'cohesion' || study === 'seat')
      && contact.map((s, i) => s.dryness > .16 && s.inkLoad > samples[i]!.inkLoad);
  const length = samples.at(-1)!.distance;
  const eligible = study && !spread && length > 0
    && samples.every(sample => sample.side === 0 && sample.dryness > .16);
  const lift = eligible && (study === 'lift-together' || study === 'lift-staggered');
  const join = lift || (eligible && (study === 'joined' || study === 'split-return'));
  const regroup = join || (eligible && (study === 'wrapped' || study === 'spread'));
  // Limit the detached run on long sweeps to a few brush widths.
  const splitReach = join && study !== 'joined' ? 1.3 * mark.width / length : 0;
  // One zero-width station still joins two ribbons. Allow two 2-unit spacings.
  const canLift = lift && Math.min(.20, splitReach) * length * (2 * liftHalfGap) >= 4
    && samples.every(sample => sample.dryness < .76 && sample.inkLoad > 0);
  const frames = eligible && (study === 'fixed' || study === 'turn' || study === 'return')
    ? samples.map(sample => twistFrame(study, sample.distance / length)) : undefined;
  const dip = eligible && typeof study === 'object' && 'dip' in study ? study.dip
    : eligible && (study === 'even' || study === 'positive' || study === 'negative') ? study : undefined;
  const mixSupply = integrated && integrated.omit !== 'mixing' && contact.every(s => s.dryness > .16 && s.dryness < .76);
  const mixing = mixSupply ? 'blend'
    : eligible && typeof study === 'object' && 'mixing' in study && samples.every(s => s.dryness < .76) ? study.mixing : undefined;
  // Material coordinates follow arc length, independently of playback time.
  // Both sides stay inside the authored contact envelope, but they do not
  // inherit the same edge. The tip trajectory and pressure data remain intact.
  const wetBody = samples.map((sample, index) => {
      const halfWidth = widths?.[index] ?? sample.halfWidth;
      const fineScale = Math.max(1.4, mark.width * .075);
      const broadScale = Math.max(5, mark.width * .38);
      const leftGrain = noise(mark.seed, sample.distance / fineScale, 600);
      const rightGrain = noise(mark.seed, sample.distance / fineScale + 7.3, 601);
      const leftBody = noise(mark.seed, sample.distance / broadScale, 620);
      const rightBody = noise(mark.seed, sample.distance / broadScale + 3.7, 621);
      const side = sample.side * Math.sin(sample.angle);
      const roughness = (.035 + sample.pressure * .075 + sample.dryness * .10)
        * Math.min(1, mark.width / 5);
      const leftRough = roughness * (1 + Math.max(0, -side) * 2.1);
      const rightRough = roughness * (1 + Math.max(0, side) * 2.1);
      // Dry contact has no unbroken undercoat. Broad deposits interlock with
      // the tufts below instead of surrounding them with a smooth grey ribbon.
      const contact = clamp(1 - Math.pow(sample.dryness / .76, 1.18)) * sample.inkLoad;
      const left = clamp(contact * (1 - leftRough * (.25 + leftGrain * .75)
        - (1 - leftBody) * .10));
      const right = clamp(contact * (1 - rightRough * (.25 + rightGrain * .75)
        - (1 - rightBody) * .10));
      return { x: sample.centerX, y: sample.centerY, nx: sample.nx, ny: sample.ny,
        left: halfWidth * left, right: halfWidth * right, distance: sample.distance };
  });
  // Unequal tufts contain a broad deposit and narrower offshoots. Their spacing
  // and breadth vary together; this avoids equally spaced parallel comb teeth.
  const count = 7 + Math.floor(hash(mark.seed, 0, 700) * 3);
  const weights = Array.from({ length: count }, (_, group) => .35 + hash(mark.seed, group, 701) * 1.3);
  const sum = weights.reduce((a, b) => a + b, 0);
  let before = 0;
  const centers = weights.map(weight => {
    const center = -1 + (before + weight * .5) / sum * 2;
    before += weight;
    return center;
  });
  const initial = dip && centers.map((u, i) => dipLoad(dip, u, weights[i]! / sum));
  const loads = mixing && initial ? exchangeInk(weights, initial) : initial;
  // Exchange actual main-tuft supply at each station, without a diagnostic dip or extra alpha loss.
  const mixed = mixSupply && depleting ? samples.map((s, i) => exchangeInk(weights,
    centers.map(u => tuftInkLoad(contactSamples[i]!.inkLoad, s.inkLoad, clamp(u, -.96, .96))))) : undefined;
  for (let fiber = 0; fiber < count * 3; fiber++) {
    const group = Math.floor(fiber / 3), branch = fiber % 3;
    const centerOfTuft = centers[group]!;
    const offset = clamp(centerOfTuft + (branch === 0 ? 0 : (hash(mark.seed, fiber, 702) - .5) * .19), -.96, .96);
    const breadth = branch === 0 ? weights[group]! / sum * (.76 + hash(mark.seed, group, 703) * .74)
      : (.055 + hash(mark.seed, fiber, 704) * .24) / count;
    const phase = hash(mark.seed, group, 705) * 17;
    const shift = regroup ? (hash(mark.seed, group, 706) - .5) * .07 : 0;
    const tuft = frames ? twistTuft(offset, group, hash(mark.seed, 0, 707)) : undefined;
    const points = samples.map((sample, index) => {
      const along = sample.distance / Math.max(3, mark.width * (.14 + hash(mark.seed, group, 706) * .45));
      const shared = noise(mark.seed, along * .65 + phase, 710 + group);
      const local = noise(mark.seed, along * 1.7 + phase, 800 + fiber);
      const slow = noise(mark.seed, along * .27 + phase, 900 + group);
      const baseContact = local * .33 + shared * .5 + slow * .17;
      const contact = (study === 'broken' || integrated?.refined) && sample.dryness > .48
        ? brokenContact(baseContact, sample.dryness, noise(mark.seed, along * .38 + phase, 1200 + group),
          noise(mark.seed, along * 1.26, 1250 + fiber)) : baseContact;
      const rupture = noise(mark.seed, sample.distance / Math.max(3, mark.width * .30), 720);
      const roughSide = Math.max(0, -offset * sample.side * Math.sin(sample.angle));
      const inkLoad = branch === 0 && mixed ? mixed[index]![group]!
        : depleting ? tuftInkLoad(contactSamples[index]!.inkLoad, sample.inkLoad, offset) : sample.inkLoad;
      const threshold = .025 + Math.pow(sample.dryness, 1.25) * .52 + (1 - inkLoad) * .48
        + sample.dryness * clamp(.48 - rupture) * .50 + roughSide * .14;
      const amount = clamp((contact - threshold) / .19);
      const taper = amount * amount * (3 - 2 * amount);
      const wander = ((slow - .5) * .24 + (shared - .5) * .12) * Math.min(1, mark.width / 5);
      const halfWidth = widths?.[index] ?? sample.halfWidth;
      const u = clamp(offset + wander, -.99, .99);
      const originalCenter = u * halfWidth;
      let center = originalCenter;
      if (regroup) {
        const t = sample.distance / length;
        center = tuftOffset(u, t, shift, study === 'spread') * halfWidth;
        if (join) {
          const edge = center < 0 ? wetBody[index]!.right : wetBody[index]!.left;
          const release = tuftRelease(group, count, t, shift, splitReach);
          // Strong local contact holds the three branches of a tuft together.
          center = joinedCenter(center, edge, halfWidth, release * clamp(1.4 - shared));
        }
      }
      if (frames && tuft) center = projectTuft(u, tuft.depth, frames[index]!) * halfWidth;
      // Tufts release at different distances near nonzero-pressure endpoints;
      // zero-pressure endpoints still collapse exactly to the authored tip.
      const endReach = Math.min(length * .08, mark.width * .20);
      const entryDistance = hash(mark.seed, group, 730) * endReach;
      const finishDistance = hash(mark.seed, group, 731) * endReach;
      const ends = endReach > 0 ? clamp((sample.distance + endReach - entryDistance) / endReach)
        * clamp((length - sample.distance + endReach - finishDistance) / endReach) : 1;
      const touching = canLift ? tuftContact(group, count, sample.distance / length, shift, splitReach,
        study === 'lift-staggered' ? branch : undefined) : 1;
      const radius = Math.max(0, Math.min(halfWidth - Math.abs(originalCenter),
        halfWidth * breadth * (.48 + slow * 1.2) * taper * ends)) * inkLoad * touching;
      const edge = noise(mark.seed, sample.distance / Math.max(1.2, mark.width * .055), 950 + fiber);
      // Wet tufts merge into the same silhouette as the body. Otherwise their
      // separate parallel strands would trace a second outline outside it.
      // As contact dries, the envelope opens up into actual spaces between tufts.
      const wet = clamp((.48 - sample.dryness) / .32);
      const upper = halfWidth * (1 - wet) + wetBody[index]!.left * wet;
      const lower = -halfWidth * (1 - wet) - wetBody[index]!.right * wet;
      const clippedCenter = clamp(center, lower, upper);
      const left = Math.max(0, Math.min(upper, center + radius * (.72 + edge * .28)) - clippedCenter);
      const right = Math.max(0, clippedCenter - Math.max(lower, center - radius * (1 - edge * .28)));
      return { x: sample.centerX + sample.nx * clippedCenter, y: sample.centerY + sample.ny * clippedCenter,
        nx: sample.nx, ny: sample.ny, left, right, distance: sample.distance };
    });
    const alpha = mark.opacity * (branch === 0 ? .65 + hash(mark.seed, group, 740) * .30
      : .40 + hash(mark.seed, fiber, 741) * .46);
    // All branches carry their original group's ink, even when they wander.
    const load = loads?.[group] ?? tuft?.load ?? 1;
    const gathered = cohesion ? cohereTuft(points, wetBody, cohesion, mark.width) : points;
    const deposits = cohesion && (study === 'seat' || integrated?.refined)
      ? seatTufts(gathered, wetBody, mark.width) : gathered;
    bands.push(...(mixing === 'blend' && branch === 0
      ? blendBands(deposits, wetBody, alpha * load) : split(deposits, alpha * load)));
  }
  // One wet body avoids concentric opacity shoulders. Drawing it last joins
  // the wetter tufts into a single deposit while leaving the dry gaps transparent.
  bands.push(...split(wetBody, mark.opacity * .94 * (dip ? dipLoad(dip, 0, 1) : 1)));
  bands.push(...releaseFilaments(mark, samples));
  const plan = { length, bands };
  if (cacheable) cache.set(mark, plan);
  return plan;
}
function prefix(points: readonly BandPoint[], distance: number): readonly BandPoint[] {
  if (!points.length || points[0]!.distance >= distance) return [];
  if (points.at(-1)!.distance <= distance) return points;
  const end = points.findIndex(point => point.distance >= distance);
  const a = points[end - 1]!, b = points[end]!, t = (distance - a.distance) / (b.distance - a.distance);
  const nx = a.nx * (1 - t) + b.nx * t, ny = a.ny * (1 - t) + b.ny * t, magnitude = Math.hypot(nx, ny);
  return [...points.slice(0, end), { x: a.x * (1 - t) + b.x * t, y: a.y * (1 - t) + b.y * t,
    nx: magnitude > 1e-8 ? nx / magnitude : b.nx, ny: magnitude > 1e-8 ? ny / magnitude : b.ny,
    left: a.left * (1 - t) + b.left * t, right: a.right * (1 - t) + b.right * t, distance }];
}
function ribbon(ctx: CanvasRenderingContext2D, points: readonly BandPoint[]): void {
  if (points.length < 2) return;
  ctx.beginPath();
  points.forEach((point, index) => {
    const x = point.x + point.nx * point.left, y = point.y + point.ny * point.left;
    if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  const last = points.at(-1)!;
  const lastCap = (last.left + last.right) * .28;
  ctx.quadraticCurveTo(last.x + last.ny * lastCap, last.y - last.nx * lastCap,
    last.x - last.nx * last.right, last.y - last.ny * last.right);
  for (let i = points.length - 2; i >= 0; i--) {
    const point = points[i]!;
    ctx.lineTo(point.x - point.nx * point.right, point.y - point.ny * point.right);
  }
  const first = points[0]!;
  const firstCap = (first.left + first.right) * .28;
  ctx.quadraticCurveTo(first.x - first.ny * firstCap, first.y + first.nx * firstCap,
    first.x + first.nx * first.left, first.y + first.ny * first.left);
  ctx.closePath(); ctx.fill();
}

/** Renderer-only deposit plan; no browser globals are needed by the data core. */
export function drawContactStroke(ctx: CanvasRenderingContext2D, mark: StrokeMark, progress: number, study?: ContactStudy): void {
  const plan = prepare(mark, study);
  ctx.save();
  try {
    if (mark.clip) {
      ctx.beginPath(); mark.clip.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
      ctx.closePath(); ctx.clip();
    }
    // Canvas ignores invalid CSS colors; establish ink fallback before assigning the source color.
    ctx.fillStyle = '#171b18';
    ctx.fillStyle = mark.ink;
    for (const band of plan.bands) {
      ctx.globalAlpha = band.alpha;
      ribbon(ctx, prefix(band.points, plan.length * progress));
    }
  } finally { ctx.restore(); }
}
