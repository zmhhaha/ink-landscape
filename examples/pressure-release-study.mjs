import { renderCanvas, renderPressureReleaseStudy } from '../dist/canvas.js';
import { pressureHoldout, pressureSamples } from './pressure-release-fixtures.mjs';

function canvas(width, height) {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  return el.getContext('2d', { willReadFrequently: true });
}

function pair({ label, scene }) {
  const images = [renderCanvas, renderPressureReleaseStudy].map(render => {
    const ctx = canvas(scene.width, scene.height);
    render(ctx, scene, { time: 2, paperTexture: 0 });
    return ctx.canvas;
  });
  return { label, images };
}

function sheet(title, rows) {
  const ctx = canvas(1240, 84 + rows.reduce((sum, row) => sum + row.height, 0));
  ctx.canvas.setAttribute('aria-label', title);
  ctx.fillStyle = '#f5f2e9';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.fillStyle = '#20251f';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(title, 24, 48);
  ctx.fillText('A', 396, 48);
  ctx.fillText('B', 940, 48);
  ctx.font = '17px sans-serif';
  let top = 76;
  for (const { label, images, crop, height, zoom = 1 } of rows) {
    ctx.fillStyle = '#d2d0c5';
    ctx.fillRect(24, top, 1192, 1);
    ctx.fillStyle = '#20251f';
    ctx.fillText(label, 24, top + height / 2 + 6);
    const w = crop[2] * zoom, h = crop[3] * zoom;
    images.forEach((image, i) => {
      ctx.drawImage(image, ...crop, 404 + i * 544 - w / 2, top + (height - h) / 2, w, h);
    });
    top += height;
  }
  return ctx.canvas;
}

// All details are crops of the same 1:1 render, not wider redraws.
export function pressureSheets() {
  const rows = pressureSamples().map(pair);
  return {
    main: sheet('中锋 · 原笔', rows.map(row => ({ ...row, crop: [20, 72, 520, 96], height: 118 }))),
    detail: sheet('中锋 · 局部 3×', [
      { ...rows[0], label: 'S1  过峰', crop: [196, 94, 172, 52], height: 176, zoom: 3 },
      { ...rows[0], label: 'S1  提锋', crop: [342, 94, 172, 52], height: 176, zoom: 3 },
      { ...rows[3], label: 'S4  重落', crop: [194, 94, 172, 52], height: 176, zoom: 3 },
    ]),
  };
}

export function pressureCurve() {
  const row = pair(pressureHoldout());
  return sheet('中锋 · 换笔路', [
    { ...row, crop: [20, 38, 520, 160], height: 184 },
    { ...row, label: 'H1  转向', crop: [179, 72, 172, 96], height: 310, zoom: 3 },
    { ...row, label: 'H1  收笔', crop: [342, 58, 172, 76], height: 250, zoom: 3 },
  ]);
}

const gallery = document.querySelector('#pressure-release');
if (gallery) {
  const { main, detail } = pressureSheets();
  for (const image of [main, detail, pressureCurve()]) {
    const figure = document.createElement('figure');
    figure.append(image);
    gallery.append(figure);
  }
}
