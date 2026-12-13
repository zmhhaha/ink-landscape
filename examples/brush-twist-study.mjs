import { renderTwistStudy } from '../dist/canvas.js';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { twistHoldout, twistSamples } from './brush-twist-fixtures.mjs';
import { threeBrushSheet } from './three-brush-sheet.mjs';

const variants = [['A  不捻', 'fixed'], ['B  半捻', 'turn'], ['C  回捻', 'return']];

// Signed centroid of paper-relative darkness along the local contact normal.
function centroid(pixels, samples, from, to) {
  let sum = 0, count = 0;
  for (const p of samples) {
    const t = p.distance / samples.at(-1).distance;
    if (t < from || t > to || p.halfWidth === 0) continue;
    let mass = 0, moment = 0;
    for (let j = -24; j <= 24; j++) {
      const u = j / 24, d = u * p.halfWidth;
      const x = Math.floor(p.centerX + p.nx * d), y = Math.floor(p.centerY + p.ny * d);
      if (x < 0 || x >= pixels.width || y < 0 || y >= pixels.height) continue;
      const i = (y * pixels.width + x) * 4, rgb = pixels.data;
      const ink = Math.max(0, .2126 * (245 - rgb[i]) + .7152 * (242 - rgb[i + 1]) + .0722 * (233 - rgb[i + 2]));
      mass += ink;
      moment += u * ink;
    }
    if (mass > 0) { sum += moment / mass; count++; }
  }
  return count ? sum / count : null;
}

export function twistSheet(sample) {
  const contacts = sampleBrushContact(sample.scene.marks[0]);
  const measurements = {};
  const sheet = threeBrushSheet(sample, variants, (ctx, scene, options, mode) => {
    renderTwistStudy(ctx, scene, options, mode);
    const pixels = ctx.getImageData(0, 0, scene.width, scene.height);
    measurements[mode] = [[.07, .15], [.46, .54], [.85, .93]].map(([a, b]) => centroid(pixels, contacts, a, b));
  });
  return { sheet, measurements };
}

const gallery = document.querySelector('#brush-twist');
if (gallery) {
  for (const sample of [...twistSamples(), twistHoldout()]) {
    const { sheet, measurements } = twistSheet(sample);
    const figure = document.createElement('figure');
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = '墨色重心 · 前段 / 中段 / 末段';
    details.append(summary);
    for (const [name, mode] of variants) {
      const row = document.createElement('pre');
      row.textContent = name + '   ' + measurements[mode].map(x => x?.toFixed(3) ?? 'N/A').join(' / ');
      details.append(row);
    }
    figure.append(sheet, details);
    gallery.append(figure);
  }
}
