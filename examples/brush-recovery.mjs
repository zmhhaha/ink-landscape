import { createBrushDocument, reviseBrushDocument } from '../dist/index.js';

// Build paired, editable documents. Only the side channel may differ.
export function makeRecoveryPair({ points, options, side, from, to }) {
  if (![side, from, to].every(n => Number.isFinite(n) && n >= 0 && n <= 1) || from >= to) {
    throw new RangeError('Expected side in 0..1 and 0 <= from < to <= 1');
  }
  // Validate first so merging anchors never hides a duplicate or unordered input.
  const source = createBrushDocument(points, options);
  const anchors = new Map();
  for (const control of source.recipe.options.controls) {
    if (control.side !== undefined) throw new RangeError('Recovery requires an unassigned side channel');
    anchors.set(control.at, control);
  }
  for (const at of [0, from, to, 1]) {
    anchors.set(at, { ...anchors.get(at), at, side });
  }
  const controls = [...anchors.values()].sort((a, b) => a.at - b.at);
  const held = reviseBrushDocument(source, { options: { controls } });
  const recovered = reviseBrushDocument(held, { options: {
    controls: controls.map(c => c.at === to || c.at === 1 ? { ...c, side: 0 } : c),
  } });
  return { held, recovered };
}
