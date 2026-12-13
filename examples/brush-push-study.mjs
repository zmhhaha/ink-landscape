import { renderCanvas } from '../dist/canvas.js';
import { threeBrushSheet } from './three-brush-sheet.mjs';
import { bark, pushSample, reverseBark, ridge } from './brush-push.mjs';

const variants = [['A  顺行', 0], ['B  中段逆推', 1], ['C  移后逆推', 2]];
for (const sample of [ridge, bark, reverseBark]) {
  const documents = pushSample(sample);
  const scene = { version: 1, width: 560, height: 240, seed: sample.seed, background: '#f5f2e9' };
  const figure = document.createElement('figure');
  const sheet = threeBrushSheet({ ...sample, scene }, variants, (ctx, input, options, index) => {
    renderCanvas(ctx, { ...input, marks: [documents[index].result] }, options);
  });
  const caption = document.createElement('figcaption');
  caption.textContent = 'B  22% 至 64% · C  39% 至 81%';
  figure.append(sheet, caption);
  document.querySelector('#brush-push').append(figure);
}
