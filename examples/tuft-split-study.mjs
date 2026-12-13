import { renderTuftStudy } from '../dist/canvas.js';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { splitHoldout, splitSamples } from './tuft-split-fixtures.mjs';
import { threeBrushSheet } from './three-brush-sheet.mjs';

const variants = [['A  聚锋', 'joined'], ['B  铺毫', 'spread'], ['C  分锋复聚', 'split-return']];

// Green ranges from 242 (paper) to 37 (ink) on these untextured fixtures.
function green(image, p, d) {
  const x = Math.floor(p.centerX + p.nx * d), y = Math.floor(p.centerY + p.ny * d);
  return image.data[(y * image.width + x) * 4 + 1];
}

function separated(image, baseline, p, side) {
  if (green(image, p, 0) >= 150) return false;
  let gap = false;
  for (let d = 1; d <= p.halfWidth; d++) {
    const value = green(image, p, side * d);
    if (value > 215) gap = true;
    if (gap && value < 150 && green(baseline, p, side * d) - value > 50) return true;
  }
  return false;
}

// Report consecutive runs, not a single interval spanning unrelated breaks.
function intervals(image, baseline, contacts, side) {
  const percent = i => Math.round(100 * contacts[i].distance / contacts.at(-1).distance);
  const runs = [];
  let start = 0;
  for (let i = 0; i <= contacts.length; i++) {
    if (i < contacts.length && separated(image, baseline, contacts[i], side)) continue;
    if (i - start >= 3) runs.push([percent(start), percent(i - 1)]);
    start = i + 1;
  }
  return runs;
}

export function splitSheet(sample) {
  const contacts = sampleBrushContact(sample.scene.marks[0]);
  const measurements = {};
  let baseline;
  const sheet = threeBrushSheet(sample, variants, (ctx, scene, options, mode) => {
    renderTuftStudy(ctx, scene, options, mode);
    const image = ctx.getImageData(0, 0, scene.width, scene.height);
    if (mode === 'joined') baseline = image;
    measurements[mode] = {
      pale: contacts.filter(p => green(image, p, 0) >= 150)
        .map(p => Math.round(100 * p.distance / contacts.at(-1).distance)),
      negative: intervals(image, baseline, contacts, -1),
      positive: intervals(image, baseline, contacts, 1),
    };
  });
  return { sheet, measurements };
}

function format(runs) {
  return runs.map(([a, b]) => a + '% 至 ' + b + '%').join('、') || '无';
}

const gallery = document.querySelector('#tuft-split');
if (gallery) {
  for (const sample of [...splitSamples(), splitHoldout()]) {
    const { sheet, measurements } = splitSheet(sample);
    const figure = document.createElement('figure');
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = '笔心浅点 · 隔白后相对 A 增墨的区间（法线负侧 / 正侧）';
    details.append(summary);
    for (const [name, mode] of variants) {
      const { pale, negative, positive } = measurements[mode];
      const row = document.createElement('p');
      row.textContent = [name, pale.map(t => t + '%').join('、') || '无', format(negative), format(positive)].join('  /  ');
      details.append(row);
    }
    figure.append(sheet, details);
    gallery.append(figure);
  }
}
