import { renderCanvas, renderPressureReleaseStudy, renderReboundStudy } from '../dist/canvas.js';
import { releaseHalfWidths } from '../dist/canvas-contact.js';
import { reboundHalfWidths } from '../dist/brush-rebound.js';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { pressureSheet } from './pressure-sheet.mjs';
import { reboundSamples, reboundScene } from './brush-rebound-fixtures.mjs';

const variants = [['默认', renderCanvas], ['首轮', renderPressureReleaseStudy], ['回弹', renderReboundStudy]];

function read({ ctx, mark, render }) {
  const samples = sampleBrushContact(mark);
  const widths = render === renderReboundStudy ? reboundHalfWidths(samples, mark.width)
    : render === renderPressureReleaseStudy ? releaseHalfWidths(samples, mark.width) : samples.map(p => p.halfWidth);
  const { data, width } = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  return [.42, .48, .66, .76].map(at => {
    const index = samples.findIndex(s => s.distance === samples.at(-1).distance * at);
    const p = samples[index];
    const ink = new Set();
    for (let d = -mark.width; d <= mark.width; d++) {
      const x = Math.floor(p.centerX + d * p.nx), y = Math.floor(p.centerY + d * p.ny);
      const pixel = y * width + x;
      if (data[pixel * 4 + 1] <= 150) ink.add(pixel);
    }
    return widths[index].toFixed(2) + ' / ' + ink.size;
  });
}

pressureSheet(reboundSamples, variants, read, {
  makeScene: reboundScene, pressures: [['短按', .10], ['长按', 1]],
});
