import { renderDipStudy, renderMixStudy } from '../dist/canvas.js';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { dipSamples } from './brush-dip-fixtures.mjs';
import { scene } from './tuft-spread-fixtures.mjs';
import { threeBrushSheet } from './three-brush-sheet.mjs';

const variants = [['A  原版', 'original'], ['B  仅交换', 'exchange'], ['C  交换柔边', 'blend']];

// Use A's mask in all three readings. Do not count paper-to-ink edges as stripes.
function measure(image, baseline, contacts) {
  const { width, data } = image;
  const length = contacts.at(-1).distance;
  let squared = 0, pairs = 0, positive = 0, negative = 0, count = 0, filled = 0;
  for (const p of contacts) {
    const t = p.distance / length;
    if (t < .2 || t > .8) continue;
    const radius = Math.floor(p.halfWidth);
    let last;
    for (let d = -radius; d <= radius; d++) {
      const x = Math.floor(p.centerX + d * p.nx), y = Math.floor(p.centerY + d * p.ny);
      const i = (y * width + x) * 4 + 1;
      const ink = 242 - data[i];
      if (d < 0) negative += ink;
      if (d > 0) positive += ink;
      if (d !== 0) count++;
      if (Math.abs(d) > .65 * p.halfWidth || baseline[i] > 217) {
        last = undefined;
        continue;
      }
      if (last !== undefined && last !== i) {
        squared += (data[i] - data[last]) ** 2;
        pairs++;
      }
      last = i;
    }
  }
  for (let i = 1; i < data.length; i += 4) {
    if (baseline[i] === 242 && data[i] <= 222) filled++;
  }
  const sum = positive + negative;
  return [Math.sqrt(squared / pairs).toFixed(2), ((positive - negative) / sum).toFixed(3),
    (sum / count).toFixed(1), filled];
}

function mixingFigure(sample, mode) {
  const contacts = sampleBrushContact(sample.scene.marks[0]);
  const figure = document.createElement('figure');
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = '笔腹跳变 / 法向偏墨 / 平均墨重 / 纸白转墨像素';
  details.append(summary);
  let baseline;
  const sheet = threeBrushSheet(sample, variants, (ctx, input, options, mixing) => {
    if (mixing === 'original') renderDipStudy(ctx, input, options, mode);
    else renderMixStudy(ctx, input, options, mode, mixing);
    const image = ctx.getImageData(0, 0, input.width, input.height);
    baseline ??= image.data;
    const [label] = variants.find(([, key]) => key === mixing);
    const row = document.createElement('pre');
    row.textContent = label + '   ' + measure(image, baseline, contacts).join(' / ');
    details.append(row);
  });
  figure.append(sheet, details);
  return figure;
}

const gallery = document.querySelector('#brush-mixing');
const form = document.querySelector('#dip');
const samples = [...dipSamples(), {
  label: 'H2  回弧', detail: [155, 90], scene: scene([
    [55, 74, .24], [162, 125, .81], [275, 144, .98], [385, 118, .76], [507, 68, .12],
  ], 68, .31, 9301),
}];
function draw() {
  const figures = samples.map(sample => mixingFigure(sample, form.elements.mode.value));
  gallery.replaceChildren(...figures);
}
form.addEventListener('change', draw);
draw();
