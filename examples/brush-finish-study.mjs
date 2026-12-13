import { renderCanvas } from '../dist/index.js';
import { makeFinishPair } from './brush-finish.mjs';
import { finishSamples } from './brush-finish-fixtures.mjs';

const paper = '#f5f2e9';

function canvas(width, height) {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  return element.getContext('2d', { willReadFrequently: true });
}

function drawFinish(mark, turn, vertical) {
  const [width, height] = vertical ? [200, 460] : [520, 200];
  const ctx = canvas(width, height);
  const scene = { version: 1, width, height, background: paper, seed: mark.seed, marks: [mark] };
  function frame(at) {
    renderCanvas(ctx, scene, { time: mark.start + at * mark.duration, paperTexture: 0 });
    return ctx.getImageData(0, 0, width, height).data;
  }
  const before = frame(turn), after = frame(1);
  let darkened = 0, outside = 0;
  for (let i = 1; i < after.length; i += 4) {
    if (before[i] - after[i] < 16) continue;
    darkened++;
    const pixel = (i - 1) / 4;
    if (vertical ? Math.floor(pixel / width) < 340 : pixel % width < 390) outside++;
  }
  return { image: ctx.canvas, darkened, outside };
}

function figureFor({ label, source }, vertical) {
  const { lifted, pressed, turn } = makeFinishPair(source);
  const sheet = canvas(1240, 572);
  sheet.canvas.setAttribute('aria-label', label);
  sheet.fillStyle = paper;
  sheet.fillRect(0, 0, 1240, 572);
  sheet.fillStyle = '#d2d0c5';
  sheet.fillRect(24, 64, 1192, 1);
  sheet.fillRect(620, 76, 1, 470);
  sheet.fillStyle = '#20251f';
  sheet.font = 'bold 22px sans-serif';
  sheet.fillText(label, 24, 42);
  sheet.fillText('A  空收', 260, 42);
  sheet.fillText('B  实回', 880, 42);
  sheet.font = '17px sans-serif';
  sheet.fillText('笔尾  4×', 1114, 42);
  const figure = document.createElement('figure');
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = '回行段增墨像素 · 全图 / 笔尾以外';
  details.append(summary);
  for (const [i, doc] of [lifted, pressed].entries()) {
    const { image, darkened, outside } = drawFinish(doc.result, turn, vertical);
    const x = i * 620;
    if (vertical) {
      sheet.drawImage(image, x + 28, 82);
      sheet.drawImage(image, 50, 328, 88, 110, x + 232, 93, 352, 440);
    } else {
      sheet.drawImage(image, x + 50, 68);
      sheet.drawImage(image, 366, 68, 130, 70, x + 50, 270, 520, 280);
    }
    const row = document.createElement('p');
    row.textContent = (i ? 'B  实回' : 'A  空收') + '   ' + darkened + ' / ' + outside;
    details.append(row);
  }
  figure.append(sheet.canvas, details);
  return figure;
}

const gallery = document.querySelector('#brush-finish');
for (const [i, sample] of finishSamples().entries()) gallery.append(figureFor(sample, i === 1));
