// Immutable compiled passes let both rasterizers reuse the same contact masks.
function freezePass(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freezePass(child);
    Object.freeze(value);
  }
  return value;
}

// The ferry pass has unit concentration. Invert transmission at full coverage
// before settling multiplies the deposited amount by 2.6. Never boost dark ink.
export function calibrateWetOpacity(process) {
  const calibrated = structuredClone(process);
  for (const layer of calibrated.layers) {
    for (const mark of layer.marks) {
      if (mark.opacity < 1) mark.opacity = Math.min(mark.opacity, -Math.log1p(-mark.opacity) / 2.6);
    }
  }
  return freezePass(calibrated);
}

// Fifteen adjacent strokes on the bank immediately right of the house in
// Songwind's fixed "beyond the ferry" layer. Retain even the off-tile clip
// vertices: the complete polygon still determines contact near the ridge.
export function makeWetPass(scene) {
  const start = 5171, end = 5186, x = 1356, y = 652;
  const source = scene.marks.slice(start, end);
  if (source.length !== end - start || !source.every((mark, i) =>
    mark.kind === 'stroke' && mark.id === 'stroke-' + (start + i + 1) && mark.ink === '#101918' && mark.clip && !mark.brush)) {
    throw new RangeError('Expected the fixed Songwind ferry bank strokes');
  }
  const local = p => ({ ...p, x: p.x - x, y: p.y - y });
  const marks = source.map(mark => ({
    ...mark, points: mark.points.map(local), clip: mark.clip.map(local),
  }));
  // Translate the compiled marks directly; recompiling a brush gesture would
  // change the pressure profiles. Only the two wet events are study inputs.
  const process = {
    version: 1, width: 144, height: 144, seed: scene.seed,
    background: scene.background, ink: source[0].ink, wetModel: 'settling-v1',
    layers: [
      { id: 'bank', at: 0, dryAfter: 2, water: .9, concentration: 1, mode: 'glaze', marks: marks.slice(0, 6) },
      { id: 'fold', at: .5, dryAfter: 2, water: .9, concentration: 1, mode: 'wet-mix', marks: marks.slice(6) },
    ],
  };
  return { start, end, x, y, process: freezePass(process) };
}
