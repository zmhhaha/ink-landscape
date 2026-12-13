import { createBrushDocument } from '../dist/brush-document.js';

// Each segment keeps its own style, seed and absolute timing across edits.
function stroke({ id, width, seed, dryness, opacity, start, duration }, points) {
  return createBrushDocument(points, {
    id, width, seed, dryness, opacity, start, duration, ink: '#20251f', smoothing: 'catmull-rom',
  }).result;
}

function distinct(marks) {
  if (new Set(marks.map(mark => mark.id)).size !== marks.length) throw new RangeError('Duplicate stroke ID');
  return marks;
}

export function compileThread({ lead, follow, thread }) {
  const a = stroke(lead, lead.points), b = stroke(follow, follow.points);
  if (thread === undefined) return distinct([a, b]);
  const link = stroke(thread, [a.points.at(-1), ...thread.points, b.points[0]]);
  if (link.width >= Math.min(a.width, b.width) || link.opacity >= Math.min(a.opacity, b.opacity)) {
    throw new RangeError('The thread must be finer and paler than both strokes');
  }
  const tolerance = Number.EPSILON * Math.max(1, b.start);
  if (link.start + tolerance < a.start + a.duration || link.start + link.duration > b.start + tolerance) {
    throw new RangeError('The thread must fit between the two strokes');
  }
  return distinct([a, link, b]);
}

export function compileOutline({ origin, tip, sides }) {
  if (sides.length !== 2 || sides.some(side => !Array.isArray(side) || !side.length)) {
    throw new RangeError('Expected two sides with visible segments');
  }
  // Only the outer endpoints are shared. Never interpolate across omitted runs.
  return distinct(sides.flatMap(side => side.map((run, i) => {
    const path = [...run.points];
    if (i === 0) path.unshift(origin);
    if (i === side.length - 1) path.push(tip);
    return stroke(run, path);
  })));
}
