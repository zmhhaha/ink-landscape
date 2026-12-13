import { renderCanvas } from '../dist/canvas.js';
import { primaryTurns, heldTurns } from './mixed-turns-fixtures.mjs';
import { compileMixedTurns } from './mixed-turns.mjs';

function canvas(width, height) {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  return el.getContext('2d', { willReadFrequently: true });
}

export function mixedTurnSheet(source, title) {
  const sheet = canvas(1240, 800);
  const background = '#f5f2e9';
  sheet.canvas.setAttribute('aria-label', title);
  sheet.fillStyle = background;
  sheet.fillRect(0, 0, 1240, 800);
  sheet.fillStyle = '#20251f';
  sheet.font = 'bold 22px sans-serif';
  sheet.fillText(title, 24, 45);
  sheet.font = '18px sans-serif';
  sheet.fillText('原笔', 388, 45);
  sheet.fillText('甲角  2×', 796, 45);
  sheet.fillText('乙角  2×', 1060, 45);
  const variants = [['A  原折角', []], ['B  只圆甲', ['jia']], ['C  只圆乙', ['yi']]];
  for (const [row, [label, round]] of variants.entries()) {
    const mark = compileMixedTurns({ ...source, round });
    const ctx = canvas(560, 240);
    renderCanvas(ctx, { version: 1, width: 560, height: 240, background, seed: source.seed, marks: [mark] },
      { time: 2, paperTexture: 0 });
    const top = 62 + row * 242;
    sheet.fillStyle = '#d2d0c5';
    sheet.fillRect(24, top, 1192, 1);
    sheet.fillStyle = '#20251f';
    sheet.fillText(label, 24, top + 126);
    sheet.drawImage(ctx.canvas, 130, top + 1);
    // Use identical crops of the original raster, even when an arc misses the source vertex.
    for (const [i, point] of source.points.slice(1, 3).entries()) {
      const y = Math.max(0, Math.min(138, point.y - 51));
      sheet.drawImage(ctx.canvas, point.x - 58, y, 116, 102, 710 + i * 266, top + 19, 232, 204);
    }
  }
  return sheet.canvas;
}

const gallery = document.querySelector('#mixed-turns');
if (gallery) {
  for (const [source, title] of [[primaryTurns(), 'S1  主笔'], [heldTurns(), 'H1  换笔路']]) {
    const figure = document.createElement('figure');
    figure.append(mixedTurnSheet(source, title));
    gallery.append(figure);
  }
}
