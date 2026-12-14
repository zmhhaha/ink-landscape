import { prepareCanvasLayers, renderCanvas } from '../dist/entrypoints/canvas.js';
import { renderInkProcess } from '../dist/entrypoints/ink-canvas.js';

async function sources(id) {
  if (id !== 'songwind') {
    const { compositions } = await import('./landscape-profile-fixtures.mjs');
    return compositions.find(c => c.id === id).build();
  }
  const response = await fetch('/works/songwind/layers.json.gz');
  if (!response.ok) throw new Error('未能读取松風溪釣');
  const layers = await response.json();
  if (layers.length !== 11) throw new Error('原作图层数不符');
  return layers.map(([, scene]) => scene);
}

function difference(a, b) {
  const x = new Uint32Array(a.data.buffer), y = new Uint32Array(b.data.buffer);
  let changed = 0;
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) changed++;
  return changed;
}

async function compare(id) {
  const layers = await sources(id);
  const start = performance.now();
  const renderer = prepareCanvasLayers(layers);
  const prep = performance.now() - start;
  const { width, height } = renderer;
  const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
  const paint = (profile, expected) => {
    const t = performance.now();
    const { cacheHit } = renderer.render(ctx, { time: 8, paperTexture: .04, cellSize: 2, profile });
    const pixels = ctx.getImageData(0, 0, width, height);
    const ms = performance.now() - t;
    if (cacheHit !== expected) throw new Error('帧缓存命中不符');
    return { pixels, ms };
  };
  postMessage({ status: '绘制原稿' });
  const base = paint('classic', false);
  // Independently replay the original public calls, not a cache hit for the same key.
  for (const [i, source] of layers.entries()) {
    const options = { time: 8, clear: i === 0 };
    if ('marks' in source) renderCanvas(ctx, source, { ...options, paperTexture: .04 });
    else renderInkProcess(ctx, source, { ...options, cellSize: 2 });
  }
  const legacy = difference(base.pixels, ctx.getImageData(0, 0, width, height));
  postMessage({ status: '绘制修订稿' });
  const revised = paint('refined', false);
  const changed = difference(base.pixels, revised.pixels);
  let replay = 0;
  const samples = [];
  for (let i = 0; i < 5; i++) {
    const warm = paint('refined', true);
    replay = Math.max(replay, difference(warm.pixels, revised.pixels));
    samples.push(warm.ms);
  }
  const bytes = renderer.cacheBytes;
  renderer.clearCache();
  if (renderer.cacheBytes !== 0) throw new Error('未能释放帧缓存');
  postMessage({ status: '清缓存复绘', left: base.pixels, right: revised.pixels });
  const clean = paint('refined', false);
  const cold = difference(clean.pixels, revised.pixels);
  renderer.clearCache();
  postMessage({ report: { width, height, count: layers.length, changed, legacy, replay, cold, bytes,
    prep, classic: base.ms, refined: revised.ms, warm: samples.sort((a, b) => a - b)[2], rebuild: clean.ms } });
}

onmessage = event => compare(event.data).catch(error => postMessage({ error: error.message }));
