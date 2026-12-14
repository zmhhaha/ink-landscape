import { renderCanvas, renderIntegratedStudy, renderCoreReserveStudy } from '../dist/canvas.js';
import { drawContactStroke } from '../dist/canvas-contact.js';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { rasterizeInkProcess, rasterizePaperStudy, rasterizeWetResponseStudy } from '../dist/ink-process.js';
import { makeBankBalance } from './integrated-balance.mjs';
import { makeWetPass } from './integrated-wet.mjs';

export const scale = 2;
export const timing = { time: 8, clear: false, paperTexture: .04 };

export function prepareLandscape(layers) {
  const ferryIndex = layers.findIndex(([id]) => id === 'beyond the ferry');
  if (ferryIndex !== 5 || layers[ferryIndex + 1]?.[0] !== 'pine bank' || layers.length !== 11) {
    throw new RangeError('Expected the fixed Songwind layer sequence');
  }
  const ferry = layers[ferryIndex][1], bank = layers[ferryIndex + 1][1];
  const wet = makeWetPass(ferry);
  const { balanced, pools } = makeBankBalance(bank);
  const slab = new Set(pools[0]);
  // Use the archived pressures verbatim. Both comparison arms switch the
  // identical subset to the contact renderer, without regenerating a gesture.
  const controlled = scene => ({ ...scene, marks: scene.marks.map(mark =>
    slab.has(mark.id) && mark.width >= 6 && mark.dryness > .16 && mark.dryness < .76
      ? { ...mark, brush: { version: 1, controls: [] } } : mark) });
  return {
    prefix: [...layers.slice(0, ferryIndex).map(([, scene]) => scene),
      { ...ferry, marks: ferry.marks.slice(0, wet.start) }],
    originalWet: { ...ferry, marks: ferry.marks.slice(wet.start, wet.end) },
    wet, remainder: { ...ferry, marks: ferry.marks.slice(wet.end) },
    bank, base: controlled(bank), study: controlled(balanced),
    suffix: layers.slice(ferryIndex + 2).map(([, scene]) => scene),
  };
}

export function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  // Match the studio: rounding each faint glaze to eight bits tints the distant ridges.
  return canvas.getContext('2d', { willReadFrequently: true, colorType: 'float16' });
}

// The usual ink renderer supplies its own opaque paper. This pass sits
// between two parts of an existing layer, so transmit the actual underpaint.
export function wetTile(process, raster, time = timing.time) {
  const frame = raster(process, { cellSize: 1 / scale, time });
  const density = frame.displayDensity ?? frame.density;
  const ctx = surface(process.width, process.height);
  const image = new ImageData(frame.columns, frame.rows);
  const [r, g, b] = [1, 3, 5].map(i => parseInt(process.ink.slice(i, i + 2), 16));
  for (let i = 0; i < density.length; i++) {
    image.data[4 * i] = r;
    image.data[4 * i + 1] = g;
    image.data[4 * i + 2] = b;
    image.data[4 * i + 3] = 255 * (1 - Math.exp(-density[i]));
  }
  ctx.putImageData(image, 0, 0);
  return ctx.canvas;
}

// Yield between batches on dense layers, never advancing the scene clock.
export async function drawLayer(ctx, scene, clear = false) {
  for (let i = 0; i < scene.marks.length; i += 400) {
    renderCanvas(ctx, { ...scene, marks: scene.marks.slice(i, i + 400) }, { ...timing, clear: clear && i === 0 });
    if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
    else await new Promise(resolve => setTimeout(resolve, 0));
  }
}

// Rotate the paper, not the archived paths or the clip. Both contacts travel
// monotonically down the bank, so columns correspond to their longitudinal cuts.
function tailProof(study, core) {
  const canvas = document.createElement('canvas'), zoom = 6;
  canvas.width = 176 * zoom;
  canvas.height = 96 * zoom;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = study.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const rows = [];
  for (const [row, id] of ['stroke-1267', 'stroke-1276'].entries()) {
    const mark = study.marks.find(m => m.id === id);
    const samples = sampleBrushContact(mark);
    const origin = Math.round(samples[0].y) - 14;
    const offset = row * 48 + 24 + Math.round(samples[0].x);
    ctx.setTransform(0, -zoom, zoom, 0, -origin * zoom, offset * zoom);
    drawContactStroke(ctx, mark, 1, { integrated: true, reserve: core ? 'core' : undefined });
    const column = fraction => {
      const distance = samples.at(-1).distance * fraction;
      const i = samples.findIndex(p => p.distance >= distance);
      const a = samples[i - 1], b = samples[i];
      return Math.round((a.y + (b.y - a.y) * (distance - a.distance) / (b.distance - a.distance) - origin) * zoom);
    };
    const x = column(.7);
    const { data } = ctx.getImageData(x, row * 48 * zoom, column(.95) - x, 48 * zoom);
    const paper = parseInt(study.background.slice(3, 5), 16);
    let ink = 0;
    for (let i = 1; i < data.length; i += 4) ink += Math.max(0, paper - data[i]);
    rows.push(Math.round(ink / zoom ** 2));
  }
  return { canvas, rows };
}

export async function landscapePainter(layers, proofs) {
  const { prefix, originalWet, wet, remainder, bank, base, study, suffix } = prepareLandscape(layers);
  if (proofs) proofs.push(tailProof(study, false), tailProof(study, true));
  const underpaint = surface(bank.width, bank.height);
  for (const [i, scene] of prefix.entries()) await drawLayer(underpaint, scene, i === 0);
  const tiles = new Map();
  return async mode => {
    const target = surface(bank.width, bank.height);
    target.drawImage(underpaint.canvas, 0, 0);
    if (mode === 'original') renderCanvas(target, originalWet, timing);
    else {
      const raster = mode === 'base' || mode === 'paper' ? rasterizeInkProcess
        : mode === 'response' || mode === 'tones' ? rasterizeWetResponseStudy : rasterizePaperStudy;
      if (!tiles.has(raster)) tiles.set(raster, wetTile(wet.process, raster));
      target.drawImage(tiles.get(raster), wet.x * scale, wet.y * scale);
    }
    await drawLayer(target, remainder);
    if (mode === 'original' || mode === 'base') renderCanvas(target, mode === 'original' ? bank : base, timing);
    else if (mode === 'core' || mode === 'tones') renderCoreReserveStudy(target, study, timing);
    else {
      const omit = ['all', 'balance', 'paper', 'response'].includes(mode) ? undefined : mode;
      renderIntegratedStudy(target, mode === 'balance' ? base : study, timing, omit);
    }
    for (const scene of suffix) await drawLayer(target, scene);
    return target.canvas;
  };
}

// Count only changes that survive later layers and quantization to 8-bit RGB.
export function compareFrames(a, b) {
  const area = () => ({ changed: 0, peak: 0, original: 0, delta: 0 });
  const regions = { bank: area(), wet: area(), far: area(), full: area() };
  const read = canvas => canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  const left = read(a), right = read(b);
  for (let y = 0, i = 0; y < a.height; y++) {
    for (let x = 0; x < a.width; x++, i += 4) {
      const region = x < 500 * scale && y >= 800 * scale ? regions.bank
        : x >= 1356 * scale && x < 1500 * scale && y >= 652 * scale && y < 796 * scale ? regions.wet : regions.far;
      const diff = right[i + 1] - left[i + 1];
      const peak = Math.max(Math.abs(left[i] - right[i]), Math.abs(diff), Math.abs(left[i + 2] - right[i + 2]));
      if (peak) region.changed++;
      region.peak = Math.max(region.peak, peak);
      region.original += 255 - left[i + 1];
      region.delta -= diff;
    }
  }
  for (const region of [regions.bank, regions.wet, regions.far]) {
    for (const key of ['changed', 'original', 'delta']) regions.full[key] += region[key];
    regions.full.peak = Math.max(regions.full.peak, region.peak);
  }
  return regions;
}
