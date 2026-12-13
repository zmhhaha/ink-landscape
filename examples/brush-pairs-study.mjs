import { renderCanvas } from '../dist/canvas.js';
import { threeBrushSheet } from './three-brush-sheet.mjs';
import { compileThread, compileOutline } from './brush-pairs.mjs';
import { vine, leaves, bamboo, petal, threadVariants, outlineVariants } from './brush-pairs-fixtures.mjs';

function peak({ data }) {
  let max = 0;
  for (let i = 1; i < data.length; i += 4) max = Math.max(max, 242 - data[i]);
  return max;
}

function pairFigure(sample, variants, compile) {
  const scene = { version: 1, width: 560, height: 240, background: '#f5f2e9', seed: 431 };
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = compile === compileThread ? '纸底减墨色峰值（G） · 笔间 / 全图' : '纸底减墨色峰值（G） · 缺口 / 全图';
  details.append(summary);
  const sheet = threeBrushSheet({ ...sample, scene }, variants, (ctx, base, options, source) => {
    renderCanvas(ctx, { ...base, marks: compile(source) }, options);
    const local = peak(ctx.getImageData(...sample.probe));
    const full = peak(ctx.getImageData(0, 0, base.width, base.height));
    const row = document.createElement('pre');
    row.textContent = variants.find(([, item]) => item === source)[0] + '   ' + local + ' / ' + full;
    details.append(row);
  });
  const figure = document.createElement('figure');
  figure.append(sheet, details);
  return figure;
}

const gallery = document.querySelector('#brush-pairs');
for (const sample of [vine(), bamboo(), leaves(), petal()]) {
  gallery.append(sample.source.thread
    ? pairFigure(sample, threadVariants(sample), compileThread)
    : pairFigure(sample, outlineVariants(sample), compileOutline));
}
