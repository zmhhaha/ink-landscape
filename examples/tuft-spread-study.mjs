import { renderCanvas, renderTuftStudy } from '../dist/canvas.js';
import { tuftSamples, tuftHoldout } from './tuft-spread-fixtures.mjs';

import { threeBrushSheet } from './three-brush-sheet.mjs';

export function tuftSheet(sample) {
  const variants = [['A  默认'], ['B  裹锋', 'wrapped'], ['C  局部铺毫', 'spread']];
  return threeBrushSheet(sample, variants, (ctx, scene, options, mode) => {
    if (mode) renderTuftStudy(ctx, scene, options, mode);
    else renderCanvas(ctx, scene, options);
  });
}

const gallery = document.querySelector('#tuft-spread');
if (gallery) {
  for (const sample of [...tuftSamples(), tuftHoldout()]) {
    const figure = document.createElement('figure');
    figure.append(tuftSheet(sample));
    gallery.append(figure);
  }
}
