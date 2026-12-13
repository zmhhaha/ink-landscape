import { createBrushDocument, createBrushStroke } from '../dist/index.js';

// B01 study recipe. Retain the source IDs and selection, not generated indices.
export function compileMixedTurns({ points, round, width, seed, dryness = .29 }) {
  if (!Array.isArray(points) || points.length < 2 || !Array.isArray(round)) {
    throw new TypeError('Expected a path and a list of round turn IDs');
  }
  const ids = new Map();
  const path = points.map(({ id, x, y, pressure }, i) => {
    if (typeof id !== 'string' || !id.trim() || ids.has(id)) throw new RangeError('Invalid or duplicate node ID');
    if (i && points[i - 1].x === x && points[i - 1].y === y) throw new RangeError('Coincident neighbors');
    ids.set(id, i);
    return { x, y, pressure };
  });
  const selected = new Set();
  for (const id of round) {
    const i = ids.get(id);
    if (i === undefined || i === 0 || i === path.length - 1 || selected.has(i)) {
      throw new RangeError('Expected distinct interior turn IDs');
    }
    selected.add(i);
  }

  const style = { width, seed, dryness, ink: '#20251f', opacity: .94, duration: 2,
    gestureModel: 'local-v1', smoothing: 'linear' };
  // Both turns read the original shared segment. Never feed one arc into the next.
  const compiled = path.flatMap((point, i) => {
    if (!selected.has(i) || point.pressure === 0) return [point];
    const local = createBrushStroke(path.slice(i - 1, i + 2), { ...style, turn: 'round' });
    return local.points.slice(1, -1);
  });
  return createBrushDocument(compiled, style).result;
}
