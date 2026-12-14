import { balanceBrushGroups } from '../dist/brush-balance.js';
import { createStrokeGroupDocument } from '../dist/stroke-group-document.js';

// Songwind's third pine-bank slab and the four grass tufts rooted beside it.
// These IDs belong to the fixed layer, not to later generations of the painting.
export function makeBankBalance(scene) {
  const byId = new Map(scene.marks.map(mark => [mark.id, mark]));
  const edge = byId.get('wash-1095')?.outline;
  if (scene.seed !== 7251 || !edge) throw new Error('Expected the fixed Songwind pine bank');
  const guide = [79, 115, 142, 170, 194].map(i => ({ ...edge[i] }));
  const radius = 12;

  // Only the contact inputs are needed for nominal mass, before clipping.
  function group(id, first, last) {
    const strokes = Array.from({ length: last - first + 1 }, (_, offset) => {
      const mark = byId.get('stroke-' + (first + offset));
      if (mark?.kind !== 'stroke') throw new Error('Missing pine-bank stroke ' + (first + offset));
      const { id, points, width, opacity, dryness, smoothing } = mark;
      // The archived curves are already authored; local gestures would resample them.
      return { id, points, options: { width, opacity, dryness, smoothing, gestureModel: 'legacy' } };
    });
    return { id, role: 'mark', strokes };
  }
  const groups = [group('slab', 1223, 1316), group('grass', 2201, 2280)];
  const { width, height, seed } = scene;
  const contact = createStrokeGroupDocument(groups, { width, height, seed });
  const adjusted = balanceBrushGroups(contact, { guide, radius, pools: groups.map(g => [g.id]) });
  const opacities = new Map(adjusted.recipe.groups.flatMap(g => g.strokes.map(s => [s.id, s.options.opacity])));
  const marks = scene.marks.map(mark => {
    const opacity = opacities.get(mark.id);
    return opacity === undefined || opacity === mark.opacity ? mark : { ...mark, opacity };
  });
  const pools = groups.map(group => group.strokes.map(stroke => stroke.id));
  return { balanced: { ...scene, marks }, guide, radius, pools };
}
