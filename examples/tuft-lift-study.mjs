import { renderTuftStudy } from '../dist/canvas.js';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { splitHoldout, splitSamples } from './tuft-split-fixtures.mjs';
import { scene } from './tuft-spread-fixtures.mjs';
import { threeBrushSheet } from './three-brush-sheet.mjs';

const variants = [['A  首轮分锋', 'split-return'], ['B  同束齐离', 'lift-together'], ['C  错时离纸', 'lift-staggered']];

// Measure at original resolution, before the 2x detail view is resampled.
function measure(image, original, contacts) {
  const length = contacts.at(-1).distance;
  const negative = [], positive = [];
  let newPale = 0, endDelta = 0;
  for (const p of contacts) {
    const t = p.distance / length;
    let left = 0, right = 0;
    for (let d = -Math.floor(p.halfWidth); d <= p.halfWidth; d++) {
      const x = Math.floor(p.centerX + d * p.nx), y = Math.floor(p.centerY + d * p.ny);
      const i = (y * image.width + x) * 4 + 1;
      const delta = image.data[i] - original.data[i];
      if (t <= .15 || t >= .85) endDelta = Math.max(endDelta, Math.abs(delta));
      if (d === 0 && original.data[i] < 150 && image.data[i] >= 150) newPale++;
      if (d < 0) left = Math.max(left, delta);
      if (d > 0) right = Math.max(right, delta);
    }
    negative.push(left);
    positive.push(right);
  }
  function ranges(values) {
    const percent = i => Math.round(100 * contacts[i].distance / length);
    const runs = [];
    let first = 0;
    for (let i = 0; i <= values.length; i++) {
      if (values[i] >= 50) continue;
      if (i - first >= 3) runs.push(percent(first) + '% 至 ' + percent(i - 1) + '%');
      first = i + 1;
    }
    return runs.join('、') || '无';
  }
  return [ranges(negative), ranges(positive), newPale, endDelta];
}

function liftFigure(sample) {
  const contacts = sampleBrushContact(sample.scene.marks[0]);
  const figure = document.createElement('figure');
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = '相对 A 减墨（负侧 / 正侧） · 新增笔心浅点数 · 首尾最大色差值（G）';
  details.append(summary);
  let original;
  const sheet = threeBrushSheet(sample, variants, (ctx, scene, options, mode) => {
    renderTuftStudy(ctx, scene, options, mode);
    const image = ctx.getImageData(0, 0, scene.width, scene.height);
    if (mode === 'split-return') {
      original = image;
    } else {
      const row = document.createElement('p');
      row.textContent = [mode === 'lift-together' ? 'B' : 'C', ...measure(image, original, contacts)].join('  /  ');
      details.append(row);
    }
  });
  figure.append(sheet, details);
  return figure;
}

const holdout = {
  label: 'H2  回弧', detail: [155, 94], scene: scene([
    [56, 76, .16], [160, 126, .70], [266, 148, .96], [382, 119, .82], [502, 62, .10],
  ], 52, .53, 9301),
};
const gallery = document.querySelector('#tuft-lift');
for (const sample of [...splitSamples(), splitHoldout(), holdout]) gallery.append(liftFigure(sample));
