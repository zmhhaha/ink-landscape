import { renderInkProcess, renderPaperStudy } from '../dist/ink-canvas.js';
import { paperScene } from './paper-wicking-fixtures.mjs';

const phases = [['单笔'], ['趁湿', .15], ['半干', 1.2], ['干叠', 3]];
const form = document.querySelector('form');
const gallery = document.querySelector('#samples');
const readings = document.querySelector('tbody');
const progress = document.querySelector('progress');
const sheets = new Map();
let revision = 0;

function canvas() {
  const el = document.createElement('canvas');
  el.width = 560;
  el.height = 200;
  return el.getContext('2d', { willReadFrequently: true });
}

function renderPair(shape, at) {
  const process = paperScene(shape, at);
  return [renderInkProcess, renderPaperStudy].map(render => {
    const ctx = canvas();
    render(ctx, process, { cellSize: 1 });
    return { canvas: ctx.canvas, data: ctx.getImageData(0, 0, 560, 200).data };
  });
}

function measure([a, b], dry, single) {
  let spread = 0, before = 0, after = 0, far = 0;
  for (let i = 1; i < a.data.length; i += 4) {
    if (a.data[i] === 242 && b.data[i] <= 232) spread++;
    if (Math.abs(a.data[i] - dry[0].data[i]) >= 8) before++;
    if (Math.abs(b.data[i] - dry[1].data[i]) >= 8) after++;
    const x = (i - 1) / 4 % 560;
    if ((x < 110 || x >= 450) && b.data[i] !== dry[1].data[i]) far++;
  }
  return single ? [spread, '-', '-', '-'] : ['-', before, after, far];
}

async function draw() {
  const version = ++revision;
  const shape = form.elements.shape.value, zoom = form.elements.scale.value === '2';
  if (!sheets.has(shape)) sheets.set(shape, []);
  const pairs = sheets.get(shape);
  gallery.replaceChildren();
  readings.replaceChildren();
  progress.hidden = pairs.length === phases.length;
  progress.value = pairs.length;
  for (const [index, [name, at]] of phases.entries()) {
    if (!pairs[index]) {
      // Yield between comparisons so a new selection can supersede this sheet.
      await new Promise(requestAnimationFrame);
      if (revision !== version) return;
      pairs.push(renderPair(shape, at));
      progress.value = pairs.length;
    }
    const pair = pairs[index];
    const row = document.createElement('div');
    row.className = 'pair';
    const title = document.createElement('div');
    title.textContent = name;
    if (at !== undefined) {
      const time = document.createElement('small');
      time.textContent = at + ' s';
      title.append(time);
    }
    row.append(title);
    for (const [column, source] of pair.entries()) {
      const ctx = canvas();
      ctx.canvas.setAttribute('aria-label', name + (column ? ' 纸面渗墨' : ' 原版沉积'));
      if (zoom) ctx.drawImage(source.canvas, 140, 50, 280, 100, 0, 0, 560, 200);
      else ctx.drawImage(source.canvas, 0, 0);
      const variant = document.createElement('div');
      variant.className = 'variant';
      const key = document.createElement('span');
      key.textContent = column ? 'B' : 'A';
      variant.append(key, ctx.canvas);
      row.append(variant);
    }
    gallery.append(row);
  }
  progress.hidden = true;
  for (const [index, pair] of pairs.entries()) {
    const line = readings.insertRow();
    for (const value of [phases[index][0], ...measure(pair, pairs.at(-1), index === 0)]) line.insertCell().textContent = value;
  }
}

form.addEventListener('change', draw);
draw();
