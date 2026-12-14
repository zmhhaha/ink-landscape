import test from 'node:test';
import assert from 'node:assert/strict';
import { rasterizeInkProcess } from '../dist/entrypoints/ink.js';
import { renderInkProcess } from '../dist/entrypoints/ink-canvas.js';
import { rasterizeRefinedWet } from '../dist/ink-process.js';
import { wetFixtures } from '../examples/refine-wet.mjs';

const source = wetFixtures.depth[0];
const refined = { profile: 'refined' };
const mass = grid => grid.reduce((sum, item) => sum + item, 0);

test('wet profile preserves classic, separates optical depth and replays without aliasing', () => {
  const prior = rasterizeInkProcess(source);
  const frame = rasterizeInkProcess(source, refined);
  assert.deepEqual(prior, rasterizeInkProcess(source, { profile: 'classic' }));
  assert.equal(prior.displayDensity, undefined);
  assert.notDeepEqual(prior.density, frame.density);
  assert.ok(Math.abs(mass(frame.density) - mass(prior.density)) < mass(prior.density) * 1e-6);
  assert.ok(frame.displayDensity.some((v, i) => v < frame.density[i]));
  assert.ok(frame.displayDensity.every((v, i) => v >= 0 && v <= frame.density[i]));
  assert.ok(frame.density.every((v, i) => v === Math.fround(frame.mobileDensity[i] + frame.settledDensity[i])));
  assert.deepEqual(rasterizeInkProcess(source, { ...refined, time: 0 }),
    rasterizeRefinedWet(source, { time: 0 }, 'mixing'));
  const copy = JSON.parse(JSON.stringify(source));
  assert.deepEqual(rasterizeInkProcess(copy, refined), frame);
  frame.density.fill(0);
  frame.displayDensity.fill(0);
  assert.deepEqual(rasterizeInkProcess(copy, refined), rasterizeInkProcess(source, refined));
  delete copy.wetModel;
  assert.deepEqual(rasterizeInkProcess(copy, refined), rasterizeInkProcess(copy));
});

function recorder() {
  const ownerDocument = { createElement() {
    const canvas = { getContext: () => ({
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData(image) { canvas.pixels = image.data; },
    }) };
    return canvas;
  } };
  return {
    canvas: { ownerDocument, width: source.width, height: source.height },
    save() {}, setTransform() {}, restore() {},
    clears: 0,
    clearRect() { this.clears++; },
    drawImage(image) { this.image = image; },
  };
}

test('wet frames isolate classic, refined and overlay caches and respect absolute layer times', () => {
  const ctx = recorder();
  const draw = (options, process = source) => {
    renderInkProcess(ctx, process, options);
    return ctx.image;
  };
  const overlay = draw({ ...refined, clear: false });
  assert.equal(ctx.clears, 0);
  const frame = rasterizeInkProcess(source, refined);
  assert.ok(frame.displayDensity.every((v, i) =>
    overlay.pixels[4 * i + 3] === Math.round(255 * (1 - Math.exp(-v)))));
  const classic = draw();
  const paper = draw(refined);
  assert.equal(ctx.clears, 2);
  assert.notDeepEqual(classic.pixels, paper.pixels);
  assert.ok(paper.pixels.every((v, i) => i % 4 !== 3 || v === 255));
  const empty = draw(Object.create({ ...refined, clear: false, time: -1 }));
  assert.ok(empty.pixels.every((v, i) => i % 4 !== 3 || !v));
  assert.equal(draw({ ...refined, clear: false, time: -1 }), empty);
  assert.equal(draw({ ...refined, time: 8, clear: false }), overlay);
  assert.equal(draw({ profile: 'classic', clear: true }), classic);
  assert.equal(draw({ ...refined, time: 9 }), paper);
  const copy = structuredClone(source);
  assert.deepEqual(draw(refined, copy).pixels, paper.pixels);
  copy.layers[0].concentration = 0;
  assert.notDeepEqual(draw(refined, copy).pixels, paper.pixels);
});

test('bad wet options fail on both paths before clearing a canvas, including a warm cache', () => {
  const ctx = recorder();
  renderInkProcess(ctx, source);
  for (const profile of [null, false, 'unknown']) {
    assert.throws(() => rasterizeInkProcess(source, { profile }), RangeError);
    assert.throws(() => renderInkProcess(ctx, source, { profile }), RangeError);
  }
  assert.throws(() => rasterizeInkProcess(source, { clear: false }), RangeError);
  assert.throws(() => renderInkProcess(ctx, source, { clear: 0 }), TypeError);
  assert.equal(ctx.clears, 1);
});
