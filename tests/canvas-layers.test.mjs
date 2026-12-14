import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareCanvasLayers } from '../dist/entrypoints/canvas.js';
import { createInkProcessDocument } from '../dist/entrypoints/ink.js';
import { createInkScene } from '../dist/entrypoints/core.js';

const size = { width: 32, height: 16 };
const bytes = size.width * size.height * 4;
const noPaper = { paperTexture: 0 };

function scene(ink = '#213125') {
  const builder = createInkScene({ ...size, seed: 4, background: '#f5f1e6' });
  builder.stroke([{ x: 4, y: 4 }, { x: 26, y: 12 }], { ink, width: 3 });
  return structuredClone(builder.snapshot());
}

// Record paper and deposit order on private surfaces, without a browser.
const ownerDocument = {
  createElement(name) {
    assert.equal(name, 'canvas');
    const canvas = { ownerDocument, calls: [] };
    canvas.getContext = () => ({
      canvas, save() {}, restore() {}, setTransform() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
      clearRect() { canvas.calls.push('clear'); },
      fillRect() { canvas.calls.push(this.fillStyle); },
      fill() { canvas.calls.push(this.fillStyle); },
      createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
      putImageData(image) { canvas.image = image; },
      drawImage(tile) { canvas.calls.push(tile.image.data[3] === 255 ? 'opaque' : 'transparent'); },
    });
    return canvas;
  },
};

function target() {
  let saved;
  return {
    canvas: { ...size, ownerDocument }, copies: [], clears: 0,
    globalAlpha: .25, globalCompositeOperation: 'multiply', shadowOffsetX: 5,
    shadowBlur: 2, shadowOffsetY: 4, filter: 'blur(1px)', transform: [1, 0, 0, 1, 3, 3],
    state() {
      return [this.globalAlpha, this.globalCompositeOperation, this.shadowOffsetX, this.shadowBlur,
        this.shadowOffsetY, this.filter, this.transform];
    },
    save() { saved = this.state(); },
    restore() {
      [this.globalAlpha, this.globalCompositeOperation, this.shadowOffsetX, this.shadowBlur,
        this.shadowOffsetY, this.filter, this.transform] = saved;
    },
    setTransform(...args) { this.transform = args; },
    clearRect() { this.clears++; },
    drawImage(frame) {
      assert.deepEqual(this.state(), [1, 'source-over', 0, 0, 0, 'none', [1, 0, 0, 1, 0, 0]]);
      if (this.fail) throw new Error('Copy failed');
      this.copies.push(frame);
    },
  };
}

test('prepared scenes snapshot nested edits and apply only the first layer paper', () => {
  const process = createInkProcessDocument([{ id: 'm', at: 0, water: .35, concentration: .7,
    strokes: [{ points: [{ x: 7, y: 8 }, { x: 23, y: 8 }], options: { width: 3 } }] }], size).result;
  const layers = [scene(), process, scene('#453831')];
  const ctx = target(), prepared = prepareCanvasLayers(layers);
  assert.deepEqual([prepared.width, prepared.height], [32, 16]);
  layers[0].marks[0].ink = '#999999';
  prepared.render(ctx, noPaper);
  const calls = () => [...new Set(ctx.copies.at(-1).calls)];
  assert.deepEqual(calls(), ['clear', '#f5f1e6', '#213125', 'transparent', '#453831']);
  prepared.clearCache();
  prepared.render(ctx, noPaper);
  assert.ok(calls().includes('#213125'));
  prepareCanvasLayers([process, layers[0]]).render(ctx, noPaper);
  assert.deepEqual(calls(), ['clear', 'opaque', '#999999']);
});

test('byte budget uses LRU hits, skips oversized frames, and releases all retained surfaces', () => {
  const ctx = target(), prepared = prepareCanvasLayers([scene()], { maxCacheBytes: 2 * bytes });
  const hit = time => prepared.render(ctx, { time, ...noPaper }).cacheHit;
  assert.deepEqual([hit(0), hit(1), hit(0), hit(2)], [false, false, true, false]);
  assert.equal(ctx.copies[0], ctx.copies[2]);
  assert.equal(ctx.copies[1].width, 0);
  assert.equal(prepared.cacheBytes, 2 * bytes);
  ctx.canvas.width *= 3;
  assert.deepEqual([hit(0), hit(0)], [false, false]);
  assert.equal(prepared.cacheBytes, 2 * bytes);
  ctx.canvas.width = size.width;
  assert.deepEqual([hit(0), hit(1)], [true, false]);
  prepared.clearCache();
  assert.equal(prepared.cacheBytes, 0);
  assert.ok(ctx.copies.every(frame => frame.width === 0));
  assert.equal(hit(0), false);
  const disabled = prepareCanvasLayers([scene()], { maxCacheBytes: 0 });
  for (let i = 0; i < 2; i++) assert.equal(disabled.render(ctx).cacheHit, false);
  assert.equal(disabled.cacheBytes, 0);
});

test('frame keys normalize defaults and isolate size, profile, absolute time, paper and grid', () => {
  const ctx = target(), prepared = prepareCanvasLayers([scene()]);
  const hit = options => prepared.render(ctx, options).cacheHit;
  assert.equal(hit(), false);
  assert.equal(hit({ profile: 'classic', paperTexture: .06, cellSize: 2 }), true);
  for (const options of [{ time: 0 }, { profile: 'refined' }, { paperTexture: 0 }, { cellSize: 1 }]) {
    assert.equal(hit(options), false);
    assert.equal(hit(options), true);
  }
  assert.equal(prepared.cacheBytes, 4 * bytes);
  assert.equal(hit(), false);
  ctx.canvas.height *= 2;
  assert.equal(hit(), false);
  assert.equal(prepared.cacheBytes, 5 * bytes);
});

test('caller state is restored on hits, misses and failed copies; failures are not cached', () => {
  const ctx = target(), initial = ctx.state(), prepared = prepareCanvasLayers([scene()]);
  ctx.fail = true;
  assert.throws(() => prepared.render(ctx), /Copy failed/);
  assert.equal(prepared.cacheBytes, 0);
  assert.deepEqual(ctx.state(), initial);
  ctx.fail = false;
  for (const expected of [false, true]) {
    assert.equal(prepared.render(ctx).cacheHit, expected);
    assert.deepEqual(ctx.state(), initial);
  }
  ctx.fail = true;
  assert.throws(() => prepared.render(ctx), /Copy failed/);
  assert.deepEqual(ctx.state(), initial);
});

test('invalid layers, limits, target and render settings fail before touching the destination', () => {
  const source = scene(), ctx = target();
  for (const layers of [[], [null], [source, { ...source, width: 33 }], [{ ...source, height: Infinity }],
    [{ ...source, version: 2 }], [{ ...source, layers: [] }], [{ ...source, layers: null }], [size]]) {
    assert.throws(() => prepareCanvasLayers(layers), RangeError);
  }
  for (const maxCacheBytes of [-1, .5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => prepareCanvasLayers([source], { maxCacheBytes }), RangeError);
  }
  const prepared = prepareCanvasLayers([source]);
  for (const options of [{ time: NaN }, { cellSize: 0 }, { paperTexture: 2 }, { profile: 'other' }, { clear: false }]) {
    assert.throws(() => prepared.render(ctx, options), RangeError);
  }
  ctx.canvas.width = 0;
  assert.throws(() => prepared.render(ctx), RangeError);
  assert.equal(ctx.clears, 0);
  assert.equal(prepared.cacheBytes, 0);
});
