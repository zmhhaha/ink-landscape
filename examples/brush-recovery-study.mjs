import { renderCanvas, sampleBrushContact } from '../dist/index.js';
import { makeRecoveryPair } from './brush-recovery.mjs';
import { recoverySamples, recoveryHoldout } from './brush-recovery-fixtures.mjs';

const paper = '#f5f2e9';

function canvas(width, height) {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  return el.getContext('2d', { willReadFrequently: true });
}

function trace(ctx, mark) {
  const samples = sampleBrushContact(mark);
  for (const [x, y, color, dash] of [
    ['x', 'y', '#d75032', []], ['centerX', 'centerY', '#28b9b4', [5, 4]],
  ]) {
    ctx.beginPath();
    ctx.setLineDash(dash);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = color;
    for (const sample of samples) ctx.lineTo(sample[x], sample[y]);
    ctx.stroke();
  }
}

export function recoverySheet(holdout = false, traces = false) {
  const rows = holdout ? [recoveryHoldout()] : recoverySamples();
  const rowHeight = holdout ? 220 : 144;
  const sheet = canvas(1240, 84 + rows.length * rowHeight + 214);
  const title = holdout ? '反侧换笔路' : '调锋复正';
  sheet.canvas.setAttribute('aria-label', title);
  sheet.fillStyle = paper;
  sheet.fillRect(0, 0, sheet.canvas.width, sheet.canvas.height);
  sheet.fillStyle = '#20251f';
  sheet.font = 'bold 22px sans-serif';
  sheet.fillText(title, 24, 44);
  sheet.fillText('A   保持原锋', 332, 44);
  sheet.fillText('B   区间复正', 882, 44);
  sheet.font = '16px sans-serif';
  if (traces) {
    sheet.fillStyle = '#bf4024';
    sheet.fillText('实线  锋尖', 24, 69);
    sheet.fillStyle = '#07736e';
    sheet.fillText('虚线  接触中心', 127, 69);
  }
  function caption(label, top, height) {
    sheet.fillStyle = '#d2d0c5';
    sheet.fillRect(24, top, 1192, 1);
    sheet.fillStyle = '#20251f';
    sheet.fillText(label, 24, top + height / 2 + 5);
  }
  const detailTop = 80 + rows.length * rowHeight;
  caption('复正段  2×', detailTop, 214);
  rows.forEach(({ label, source }, index) => {
    const { held, recovered } = makeRecoveryPair(source);
    const top = 80 + index * rowHeight;
    caption(label, top, rowHeight);
    for (const [col, doc] of [held, recovered].entries()) {
      const ctx = canvas(560, 240);
      const mark = doc.result;
      renderCanvas(ctx, { version: 1, width: 560, height: 240, background: paper, seed: mark.seed, marks: [mark] },
        { time: 2, paperTexture: 0 });
      if (traces) trace(ctx, mark);
      const x = 140 + col * 548;
      sheet.drawImage(ctx.canvas, 20, holdout ? 10 : 48, 520, rowHeight - 4, x, top + 2, 520, rowHeight - 4);
      if (!index) {
        sheet.drawImage(ctx.canvas, 154, holdout ? 84 : 70, 260, 94, x, detailTop + 13, 520, 188);
      }
    }
  });
  return sheet.canvas;
}

const gallery = document.querySelector('#brush-recovery');
if (gallery) {
  const traces = document.querySelector('#traces');
  const update = () => gallery.replaceChildren(...[false, true].map(held => {
    const figure = document.createElement('figure');
    figure.append(recoverySheet(held, traces.checked));
    return figure;
  }));
  traces.addEventListener('change', update);
  update();
}
