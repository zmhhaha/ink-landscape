import { renderDepletionStudy, renderCohesionStudy } from '../dist/canvas.js';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { depletionSamples } from './brush-depletion-fixtures.mjs';
import { pressureSheet } from './pressure-sheet.mjs';
import { measureCohesion } from './tuft-cohesion-metrics.mjs';

const [straight, wet, short, curve] = depletionSamples;
const reverse = {
  label: '反扫', path: [[512, 98], [412, 141], [288, 116], [167, 86], [48, 132]],
  width: 46, dryness: .36, seed: 17027, detail: 36, detailY: 63, region: [100, 230],
};
const variants = [['耗墨', renderDepletionStudy], ['聚散', renderCohesionStudy]];
pressureSheet([curve, straight, wet, short, reverse], variants, ({ ctx, mark, sample }) => {
  const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  const { count, area, gaps, weight } = measureCohesion(image, sampleBrushContact(mark));
  const [from, to] = sample.region ?? [330, 460];
  let tail = 0;
  for (let y = 0; y < image.height; y++) {
    for (let x = from; x < to; x++) tail += 242 - image.data[(y * image.width + x) * 4 + 1];
  }
  return [count, area, gaps, weight, (tail / (to - from)).toFixed(1)];
});
