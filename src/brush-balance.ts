import { sampleBrushContact } from './brush-contact.js';
import type { BrushContactSample } from './brush-contact.js';
import { reviseStrokeGroupDocument } from './stroke-group-document.js';
import type { GroupStrokeSource, StrokeGroupDocument } from './stroke-group-document.js';
import type { StrokeMark, Vec2 } from './types.js';

interface BalanceOptions {
  readonly guide: readonly Vec2[];
  readonly radius: number;
  /** Disjoint lists of authored group IDs. No ink passes between lists. */
  readonly pools: readonly (readonly string[])[];
}

export function reserveBand(guide: readonly Vec2[], radius: number) {
  if (!Number.isFinite(radius) || radius <= 0) throw new RangeError('Balance radius must be positive');
  if (!Array.isArray(guide) || guide.length < 2 || guide.length > 4096 ||
      !guide.every(p => Number.isFinite(p.x) && Number.isFinite(p.y))) {
    throw new RangeError('Balance guide requires 2..4096 finite points');
  }
  const segments = guide.slice(1).map((b, i) => {
    const a = guide[i]!, dx = b.x - a.x, dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    if (!Number.isFinite(length) || length === 0) throw new RangeError('Balance guide needs nonzero finite segments');
    return { a, length, ux: dx / length, uy: dy / length };
  });
  return (x: number, y: number) => segments.some(({ a, length, ux, uy }) => {
    const t = Math.max(0, Math.min(length, (x - a.x) * ux + (y - a.y) * uy));
    return Math.hypot(x - a.x - t * ux, y - a.y - t * uy) <= radius;
  });
}

interface Allocation {
  source: GroupStrokeSource;
  opacity: number;
  weight: number;
  delta: number;
}

export function contactOverlap(samples: readonly BrushContactSample[], inside: ReturnType<typeof reserveBand>) {
  let weight = 0, overlap = 0;
  for (const [i, p] of samples.entries()) {
    // Each contact contributes half of each adjacent arc interval.
    const span = (samples[i + 1] ?? p).distance - (samples[i - 1] ?? p).distance;
    const mass = span * p.halfWidth * p.inkLoad;
    if (mass === 0) continue;
    weight += mass;
    // Five transverse midpoints include the displaced belly of a side stroke.
    let hits = 0;
    for (let j = -2; j <= 2; j++) {
      const offset = p.halfWidth * j * .4;
      if (inside(p.centerX + p.nx * offset, p.centerY + p.ny * offset)) hits++;
    }
    overlap += mass * (hits / 5);
  }
  return { weight, overlap };
}

function allocation(source: GroupStrokeSource, mark: StrokeMark, inside: ReturnType<typeof reserveBand>): Allocation {
  const { weight, overlap } = contactOverlap(sampleBrushContact(mark), inside);
  const { opacity } = mark;
  const delta = overlap > 0 ? -opacity * Math.min(.5, .65 * overlap / weight) : Math.min(.5 * opacity, 1 - opacity);
  return { source, opacity, weight, delta };
}

/** Internal study: trade opacity within each pool, never geometry or stroke order. */
export function balanceBrushGroups(document: StrokeGroupDocument, options: BalanceOptions): StrokeGroupDocument {
  const inside = reserveBand(options.guide, options.radius);
  const selected = new Map<string, Allocation[]>();
  const pools = options.pools.map(ids => {
    const pool: Allocation[] = [];
    for (const id of ids) {
      if (selected.has(id)) throw new RangeError('Duplicate balance group: ' + id);
      selected.set(id, pool);
    }
    return pool;
  });
  let index = 0;
  for (const group of document.recipe.groups) {
    const pool = selected.get(group.id);
    if (!pool) { index += group.strokes.length; continue; }
    if (group.role === 'structure') throw new RangeError('Cannot balance structure group: ' + group.id);
    selected.delete(group.id);
    for (const source of group.strokes) {
      const mark = document.result.marks[index++];
      if (mark?.kind !== 'stroke') throw new RangeError('Expected a stroke group document');
      if (mark.opacity > 0) pool.push(allocation(source, mark, inside));
    }
  }
  if (selected.size) throw new RangeError('Unknown balance group: ' + selected.keys().next().value);

  const edits = new Map<GroupStrokeSource, number>();
  for (const pool of pools) {
    let offered = 0, capacity = 0;
    for (const { weight, delta } of pool) {
      if (delta < 0) offered -= weight * delta;
      else capacity += weight * delta;
    }
    const transfer = Math.min(offered, capacity);
    if (!transfer) continue;
    for (const { source, opacity, weight, delta } of pool) {
      if (!weight || !delta) continue;
      const fraction = transfer / (delta < 0 ? offered : capacity);
      edits.set(source, opacity + delta * fraction);
    }
  }
  if (!edits.size) return document;
  const groups = document.recipe.groups.map(group => ({ ...group, strokes: group.strokes.map(source => {
    const opacity = edits.get(source);
    return opacity === undefined ? source : { ...source, options: { ...source.options, opacity } };
  }) }));
  return reviseStrokeGroupDocument(document, { groups });
}
