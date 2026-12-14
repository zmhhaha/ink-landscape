import { renderDipStudy } from '../dist/canvas.js';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { dipSamples } from './brush-dip-fixtures.mjs';
import { threeBrushSheet } from './three-brush-sheet.mjs';

const variants = [['A  均蘸', 'even'], ['B  正侧浓', 'positive'], ['C  负侧浓', 'negative']];

// Paper-relative darkness sampled in pairs on the local contact normal.
function balance(image, contacts, from, to) {
  const { data, width } = image;
  const length = contacts.at(-1).distance;
  function darkness(p, d) {
    const x = Math.floor(p.centerX + p.nx * d), y = Math.floor(p.centerY + p.ny * d);
    const i = (y * width + x) * 4;
    return Math.max(0, .2126 * (245 - data[i]) + .7152 * (242 - data[i + 1]) + .0722 * (233 - data[i + 2]));
  }
  let positive = 0, negative = 0;
  for (const p of contacts) {
    if (p.distance < from * length || p.distance > to * length || !p.halfWidth) continue;
    for (let j = 0; j < 24; j++) {
      const d = (j + .5) * p.halfWidth / 24;
      positive += darkness(p, d);
      negative += darkness(p, -d);
    }
  }
  return positive + negative > 0 ? (positive - negative) / (positive + negative) : null;
}

function dipFigure(sample) {
  const contacts = sampleBrushContact(sample.scene.marks[0]);
  const figure = document.createElement('figure');
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = '法向偏墨 · 前段 / 中段 / 末段';
  details.append(summary);
  const sheet = threeBrushSheet(sample, variants, (ctx, input, options, mode) => {
    renderDipStudy(ctx, input, options, mode);
    const image = ctx.getImageData(0, 0, input.width, input.height);
    const values = [[.15, .30], [.40, .60], [.70, .85]].map(([a, b]) => balance(image, contacts, a, b));
    const row = document.createElement('pre');
    const [label] = variants.find(([, key]) => key === mode);
    row.textContent = label + '   ' + values.map(value => value?.toFixed(3) ?? 'N/A').join(' / ');
    details.append(row);
  });
  figure.append(sheet, details);
  return figure;
}

const gallery = document.querySelector('#brush-dip');
for (const sample of dipSamples()) gallery.append(dipFigure(sample));
