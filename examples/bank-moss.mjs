import { spaceMoss } from '../dist/moss-spacing.js';
import { reserveBand } from '../dist/brush-balance.js';
import { readTone, zones } from './bank-depth.mjs';
import { renderCanvas } from '../dist/canvas.js';
import { scale, surface, timing } from './integrated-scene.mjs';

export function mossStudy(scene, adjacent, mode) {
  const first = adjacent ? 5804 : 5777;
  const ridge = scene.marks[4974];
  const original = scene.marks.slice(first, first + 27);
  if (ridge?.id !== 'wash-4975' || original.length !== 27 ||
      !original.every((m, i) => m.kind === 'stroke' && m.id === 'stroke-' + (first + i + 1))) {
    throw new Error('Expected the fixed Songwind moss groups');
  }
  const guide = adjacent ? ridge.outline.slice(209, 235) : ridge.outline.slice(186, 211);
  const radius = 2;
  const marks = spaceMoss(original, guide, radius, mode);
  const shift = adjacent ? 40 : 0;
  const ys = original.flatMap(mark => mark.points.map(p => p.y));
  const top = Math.round((Math.max(...ys) + Math.min(...ys)) / 2) - 22;
  return { original, marks, guide, radius, shift, box: [1388 + shift, top, 88, 44] };
}

// Measure added darkness against the same ridge before the final moss layer.
export function mossReading(render, study) {
  const { guide, radius, shift } = study;
  const [x, y, w, h] = zones.moss;
  const ctx = render.canvas.getContext('2d');
  const tone = readTone(ctx.getImageData((x + shift) * scale, y * scale, w * scale, h * scale));
  const before = render.stages.at(-3).detail;
  const read = canvas => canvas.getContext('2d').getImageData(0, 0, before.width, before.height).data;
  const a = read(before), b = read(render.stages.at(-1).detail);
  const inside = reserveBand(guide, radius);
  let loss = 0, count = 0;
  for (let j = 0; j < before.height; j++) for (let i = 0; i < before.width; i++) {
    if (!inside(1345 + (i + .5) / scale, 650 + (j + .5) / scale)) continue;
    const channel = 4 * (j * before.width + i) + 1;
    loss += a[channel] - b[channel];
    count++;
  }
  return { dark: 100 * tone.dark / tone.count, loss: loss / count };
}

// Check the actual changed contacts, independently of the illustration crop.
export function mossCoverage(scene, study, renderMoss) {
  const ctx = surface(scene.width, scene.height);
  const opaque = marks => ({ ...scene, marks: marks.map(m => ({ ...m, opacity: 1 })) });
  if (renderMoss) {
    // Identical marks can leave different footprints when only contact changes.
    renderCanvas(ctx, opaque(study.original), timing);
    renderMoss(ctx, opaque(study.marks), timing);
  } else {
    const marks = study.marks.flatMap((mark, i) => mark === study.original[i] ? [] : [study.original[i], mark]);
    renderCanvas(ctx, opaque(marks), timing);
  }
  // Faint antialiased edges can round to zero alpha in an 8-bit mask.
  const mask = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height, { pixelFormat: 'rgba-float16' }).data;
  ctx.canvas.width = 0;
  return mask;
}

export function mossDifference(a, b, coverage) {
  const pixels = canvas => new Uint32Array(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.buffer);
  const left = pixels(a), right = pixels(b);
  let changed = 0, outside = 0;
  for (let i = 0; i < left.length; i++) {
    if (left[i] === right[i]) continue;
    changed++;
    if (coverage && !coverage[4 * i + 3]) outside++;
  }
  return { changed, outside };
}
