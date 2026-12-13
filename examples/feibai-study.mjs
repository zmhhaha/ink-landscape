import { renderCanvas, renderFeibaiStudy } from '../dist/canvas.js';
import { feibaiHoldouts, feibaiSamples } from './feibai-fixtures.mjs';

const paper = '#f5f2e9';

function canvas(width, height) {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  return element.getContext('2d', { willReadFrequently: true });
}

function measure(data, x, y, w, h) {
  let ink = 0, light = 0;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    const p = (560 * j + i) * 4;
    const r = data[p], g = data[p + 1], b = data[p + 2];
    if (Math.abs(245 - r) + Math.abs(242 - g) + Math.abs(233 - b) > 24) ink++;
    light += .2126 * r + .7152 * g + .0722 * b;
  }
  return { ink, exposed: 1 - ink / (w * h), meanLuma: light / (w * h) };
}

function header(title, rows, height) {
  const sheet = canvas(1240, 84 + rows * height);
  sheet.fillStyle = paper;
  sheet.fillRect(0, 0, sheet.canvas.width, sheet.canvas.height);
  sheet.fillStyle = '#202822';
  sheet.font = 'bold 23px sans-serif';
  sheet.fillText(title, 24, 48);
  sheet.fillText('A', 380, 48);
  sheet.fillText('B', 932, 48);
  sheet.font = '16px sans-serif';
  return sheet;
}

function caption(sheet, label, row, height) {
  const y = 80 + row * height;
  sheet.fillStyle = '#c8c5b8';
  sheet.fillRect(24, y, 1192, 1);
  sheet.fillStyle = '#303b32';
  sheet.fillText(label, 24, y + height / 2);
  return y;
}

// Source rectangles in the original 560 x 240 raster, never re-rendered at a new width.
const crops = [
  { sample: 1, label: '02  枯笔', x: 190, y: 70 },
  { sample: 2, label: '03  按笔', x: 160, y: 30 },
  { sample: 3, label: '04  转折', x: 174, y: 86 },
  { sample: 2, label: '03  收锋', x: 275, y: 74 },
];

export function feibaiSheet(holdout = false) {
  const samples = holdout ? feibaiHoldouts() : feibaiSamples();
  const sheet = header(holdout ? '飞白 · 保留笔路' : '飞白 · 原笔对照', samples.length, 176);
  const detail = holdout ? null : header('飞白 · 局部 2×', crops.length, 208);
  const results = samples.map(({ label, scene }, row) => {
    const y = caption(sheet, label, row, 176);
    const pixels = [], metrics = [];
    for (const [column, render] of [renderCanvas, renderFeibaiStudy].entries()) {
      const ctx = canvas(scene.width, scene.height);
      render(ctx, scene, { time: 8, paperTexture: 0 });
      const data = ctx.getImageData(0, 0, scene.width, scene.height).data;
      pixels.push(data);
      const straight = !holdout && [0, 1, 5].includes(row);
      metrics.push({ whole: measure(data, 0, 0, 560, 240),
        ...(straight ? { middle: measure(data, 150, 112, 280, 16) } : {}) });
      const left = 150 + column * 548;
      sheet.drawImage(ctx.canvas, 20, 34, 520, 172, left, y + 2, 520, 172);
      if (detail) crops.forEach((crop, index) => {
        if (crop.sample !== row) return;
        if (!column) caption(detail, crop.label, index, 208);
        detail.drawImage(ctx.canvas, crop.x, crop.y, 260, 100, left, 84 + index * 208, 520, 200);
      });
    }
    let changed = 0;
    const [a, b] = pixels;
    for (let i = 0; i < a.length; i += 4) {
      if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) changed++;
    }
    return { label, changed, a: metrics[0], b: metrics[1] };
  });
  return { sheet: sheet.canvas, detail: detail?.canvas, results };
}

const gallery = document.querySelector('#feibai');
if (gallery) {
  const main = feibaiSheet(), holdouts = feibaiSheet(true);
  for (const [label, sheet] of [['原笔对照', main.sheet], ['局部放大', main.detail], ['保留笔路', holdouts.sheet]]) {
    const figure = document.createElement('figure');
    sheet.setAttribute('aria-label', label);
    figure.append(sheet);
    gallery.append(figure);
  }
  document.querySelector('pre').textContent = JSON.stringify([...main.results, ...holdouts.results], null, 2);
}
