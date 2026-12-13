import { createBrushDocument, reviseBrushDocument } from '../dist/index.js';

// turnIndex identifies the last outward point, not a percentage of a generated gesture.
export function makeFinishPair({ points, turnIndex, options }) {
  const source = createBrushDocument(points, options);
  const { result, recipe } = source;
  if (!Number.isInteger(turnIndex) || turnIndex < 1 || turnIndex >= points.length - 1) {
    throw new RangeError('Expected an interior turnIndex');
  }
  if (result.smoothing !== 'linear' || result.points.length !== points.length ||
    result.points.some((p, i) => p.x !== points[i].x || p.y !== points[i].y)) {
    throw new RangeError('Finish study requires a preserved linear path with distinct adjacent points');
  }
  const distances = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    distances.push(distances[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const total = distances.at(-1);
  const from = distances[turnIndex - 1] / total, turn = distances[turnIndex] / total;
  const anchors = new Map();
  for (const control of recipe.options.controls) {
    if (control.pressure !== undefined) throw new RangeError('Finish requires an unassigned pressure channel');
    anchors.set(control.at, control);
  }
  for (const at of [from, turn, 1]) anchors.set(at, { ...anchors.get(at), at, pressure: 1 });
  const controls = [...anchors.values()].sort((a, b) => a.at - b.at);
  const pressed = reviseBrushDocument(source, { options: { controls } });
  const lifted = reviseBrushDocument(pressed, { options: {
    controls: controls.map(c => c.at === turn || c.at === 1 ? { ...c, pressure: 0 } : c),
  } });
  return { lifted, pressed, from, turn };
}
