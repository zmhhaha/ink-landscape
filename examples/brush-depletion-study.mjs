import { renderCanvas, renderDepletionStudy } from '../dist/canvas.js';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { depleteBrushInk } from '../dist/brush-depletion.js';
import { depletionSamples } from './brush-depletion-fixtures.mjs';
import { pressureSheet } from './pressure-sheet.mjs';

function measure({ data, width, height }, light) {
  let weight = 0, coverage = 0, empty = 0, changed = 0;
  for (let x = 0; x < width; x++) {
    let count = 0;
    for (let y = 0; y < height; y++) {
      const i = (y * width + x) * 4 + 1;
      const ink = 242 - data[i];
      weight += ink;
      if (ink >= 20) count++;
      if (light && light[i] !== data[i]) changed++;
    }
    coverage += count;
    if (!count) empty++;
  }
  return [(weight / width).toFixed(1), (coverage / width).toFixed(1), empty, light ? changed : '-'];
}

pressureSheet(depletionSamples, [['默认', renderCanvas], ['耗墨', renderDepletionStudy]], ({ sample, ctx, mark, render, light }) => {
  const [from, to] = sample.region ?? [330, 460];
  const remaining = render === renderCanvas ? '-' :
    (100 * depleteBrushInk(sampleBrushContact(mark), mark.width).at(-1).reserve).toFixed(1) + '%';
  const strip = source => source.getImageData(from, 0, to - from, source.canvas.height);
  return [remaining, ...measure(strip(ctx), light && strip(light).data)];
});
