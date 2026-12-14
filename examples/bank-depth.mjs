import { renderCanvas, renderCoreReserveStudy } from '../dist/canvas.js';
import { rasterizeWetResponseStudy } from '../dist/ink-process.js';
import { prepareLandscape, scale, timing, surface, wetTile, drawLayer } from './integrated-scene.mjs';
import { calibrateWetOpacity } from './integrated-wet.mjs';

export const zones = {
  face: [1390, 690, 70, 60],
  moss: [1408, 687, 36, 20],
  slope: [1408, 708, 36, 30],
};

export function readTone({ data }) {
  let dark = 0, sum = 0, square = 0;
  const count = data.length / 4;
  for (let i = 1; i < data.length; i += 4) {
    const g = data[i];
    if (g <= 45) dark++;
    sum += g;
    square += g * g;
  }
  const mean = sum / count;
  return { dark, count, mean, deviation: Math.sqrt(Math.max(0, square / count - mean * mean)) };
}

function capture(ctx, label) {
  const detail = surface(176, 104);
  detail.drawImage(ctx.canvas, -1345 * scale, -650 * scale);
  const readings = {};
  for (const [key, [x, y, w, h]] of Object.entries(zones)) {
    readings[key] = readTone(ctx.getImageData(x * scale, y * scale, w * scale, h * scale));
  }
  return { label, detail: detail.canvas, readings };
}

// Boundaries are exclusive indices in the fixed ferry layer, not generated IDs.
export const beforeWet = [[4974, '山居树丛'], [4976, '石面铺染'], [5114, '岸沿碎笔'], [5171, '前段宽皴']];
export const afterWet = [[5224, '后段宽皴'], [5353, '斧劈'], [5401, '折面勾染'], [5723, '水纹与邻石'], [5912, '点苔']];

export async function bankPainter(layers) {
  const { prefix, originalWet, wet, remainder, study, suffix } = prepareLandscape(layers);
  const base = surface(study.width, study.height);
  const early = [];
  for (const [i, scene] of prefix.slice(0, -1).entries()) await drawLayer(base, scene, i === 0);
  async function accumulate(ctx, scene, start, boundaries, stages, paintLayer = drawLayer) {
    let from = 0;
    for (const [end, label] of boundaries) {
      await paintLayer(ctx, { ...scene, marks: scene.marks.slice(from, end - start) });
      stages.push(capture(ctx, label));
      from = end - start;
    }
    if (from !== scene.marks.length) throw new Error('Unexpected ferry layer length');
  }
  await accumulate(base, prefix.at(-1), 0, beforeWet, early);
  const calibrated = calibrateWetOpacity(wet.process);
  return async (mode, moss = [], renderMoss) => {
    if (!['dry', 'tones', 'calibrated'].includes(mode)) throw new RangeError('Unknown bank comparison');
    const ctx = surface(study.width, study.height), stages = [...early];
    ctx.drawImage(base.canvas, 0, 0);
    const process = mode === 'calibrated' ? calibrated : wet.process;
    const group = process.layers[0];
    // The second event recomputes the joint deposit. Always replace the
    // first event from the same clean underpaint, never paint it twice.
    if (mode === 'dry') renderCanvas(ctx, { ...originalWet, marks: originalWet.marks.slice(0, group.marks.length) }, timing);
    else ctx.drawImage(wetTile(process, rasterizeWetResponseStudy, group.at), wet.x * scale, wet.y * scale);
    stages.push(capture(ctx, '其中前 6 笔'));
    ctx.drawImage(base.canvas, 0, 0);
    if (mode === 'dry') renderCanvas(ctx, originalWet, timing);
    else ctx.drawImage(wetTile(process, rasterizeWetResponseStudy), wet.x * scale, wet.y * scale);
    stages.push(capture(ctx, '选中 15 笔'));
    const replacements = new Map(moss.map(mark => [mark.id, mark]));
    const finish = moss.length ? { ...remainder, marks: remainder.marks.map(m => replacements.get(m.id) ?? m) } : remainder;
    // Switch renderers in place, preserving the order of any intervening marks.
    async function drawFinish(ctx, scene) {
      for (let i = 0; i < scene.marks.length;) {
        const selected = replacements.has(scene.marks[i].id);
        let end = i + 1;
        while (end < scene.marks.length && replacements.has(scene.marks[end].id) === selected) end++;
        const batch = { ...scene, marks: scene.marks.slice(i, end) };
        if (selected) renderMoss(ctx, batch, timing);
        else await drawLayer(ctx, batch);
        i = end;
      }
    }
    await accumulate(ctx, finish, wet.end, afterWet, stages, renderMoss ? drawFinish : drawLayer);
    renderCoreReserveStudy(ctx, study, timing);
    for (const scene of suffix) await drawLayer(ctx, scene);
    stages.push(capture(ctx, '完稿'));
    return { stages, canvas: ctx.canvas };
  };
}
