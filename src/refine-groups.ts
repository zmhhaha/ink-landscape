import { contactOverlap, reserveBand } from './brush-balance.js';
import { sampleBrushContact } from './brush-contact.js';
import type { InkScene, StrokeMark, Vec2 } from './types.js';

/** @internal Score crowding across pools, but trade nominal contact mass only within a pool. */
export function redistributeGroups(scene: InkScene, pools: readonly (readonly string[])[],
  guide: readonly Vec2[], radius: number): InkScene {
  const inside = reserveBand(guide, radius);
  const byId = new Map(scene.marks.map(mark => [mark.id, mark]));
  const selected = new Set<string>();
  const density = new Map<string, number>();
  const cell = (x: number, y: number) => Math.floor(x * 4 / radius) + ':' + Math.floor(y * 4 / radius);
  const groups = pools.map(ids => ids.map(id => {
    const mark = byId.get(id);
    if (!mark || mark.kind !== 'stroke' || selected.has(id)) throw new RangeError('Invalid group stroke: ' + id);
    selected.add(id);
    const samples = sampleBrushContact(mark);
    const cells = new Set<string>();
    const { weight, overlap } = contactOverlap(samples, (x, y) => {
      cells.add(cell(x, y));
      return inside(x, y);
    });
    const mass = weight * mark.opacity;
    // A long stroke revisiting a cell is not its own competitor.
    if (mass > 0) for (const key of cells) density.set(key, (density.get(key) ?? 0) + mark.opacity);
    return { mark, samples, weight, mass, overlap };
  }));
  const edits = new Map<StrokeMark, number>();
  for (const group of groups) {
    const active = group.filter(item => item.mass > 0).sort((a, b) =>
      b.mass - a.mass || (a.mark.id < b.mark.id ? -1 : 1));
    if (active.length < 3) continue;
    // Protect the dominant contact. The protected ridge can donate but never receive.
    const ranked = active.slice(1).map(({ mark, samples, weight, overlap }) => {
      const crowded = contactOverlap(samples, (x, y) =>
        (density.get(cell(x, y)) ?? 0) - mark.opacity > .8).overlap;
      return { mark, weight, overlap, score: (crowded + overlap) / weight };
    });
    const mean = ranked.reduce((sum, item) => sum + item.score, 0) / ranked.length;
    let supply = 0, capacity = 0;
    const changes = ranked.map(({ mark, weight, overlap, score }) => {
      const delta = score > mean ? -mark.opacity * Math.min(.38, (score - mean) * .85)
        : overlap > 0 ? 0 : Math.min(1 - mark.opacity, mark.opacity * Math.min(.35, mean - score));
      if (delta < 0) supply -= weight * delta;
      else capacity += weight * delta;
      return { mark, delta };
    });
    const amount = Math.min(supply, capacity);
    if (!amount) continue;
    for (const { mark, delta } of changes) {
      if (delta) edits.set(mark, mark.opacity + delta * (amount / (delta < 0 ? supply : capacity)));
    }
  }
  if (!edits.size) return scene;
  return { ...scene, marks: scene.marks.map(mark => {
    if (mark.kind !== 'stroke') return mark;
    const opacity = edits.get(mark);
    return opacity === undefined ? mark : { ...mark, opacity };
  }) };
}
