import test from 'node:test';
import assert from 'node:assert/strict';
import { wetFixtures } from '../examples/refine-wet.mjs';
import { rasterizePaperStudy, rasterizeRefinedWet } from '../dist/ink-process.js';
import * as publicInk from '../dist/entrypoints/ink.js';

const options = { cellSize: 1, time: 8 };
const sum = a => a.reduce((s, v) => s + v, 0);
const distance = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0);
const render = (p, mode, opts = options) => rasterizeRefinedWet(p, opts, mode);
const original = p => rasterizePaperStudy(p, options);

function checkPigment(a, b) {
  assert.ok(Math.abs(sum(a.density) - sum(b.density)) < sum(a.density) * 1e-6);
  for (const component of [b.density, b.mobileDensity, b.settledDensity]) {
    assert.ok(component.every(value => value >= 0 && Number.isFinite(value)));
  }
}

test('01: wet contact exchange reduces banding within the same loaded area without filling dry gaps', () => {
  const [source] = wetFixtures.mixing;
  const a = original(source), b = render(source, 'mixing');
  checkPigment(a, b);
  const contrast = d => d.reduce((s, v, i) => {
    const j = i + a.columns;
    return s + (a.density[i] > .15 && a.density[j] > .15 ? Math.abs(v - d[j]) : 0);
  }, 0);
  assert.ok(contrast(b.density) < .95 * contrast(a.density));
  assert.ok(b.density.every((v, i) => a.density[i] > 0 || v === 0));
  const dry = { ...source, layers: [{ ...source.layers[0], water: 0 }] };
  assert.deepEqual(render(dry, 'mixing'), original(dry));
});

test('02: local uptake separates the wet and half-dry contacts and leaves the dry crossing intact', () => {
  const sources = wetFixtures.uptake;
  const [a, b, c] = sources.map(original);
  const [wet, half, dry] = sources.map(p => render(p, 'uptake'));
  assert.deepEqual(dry, c);
  checkPigment(a, wet);
  checkPigment(b, half);
  assert.ok(distance(wet.density, half.density) > distance(a.density, b.density));
  assert.ok(distance(wet.density, dry.density) > distance(half.density, dry.density));
  assert.ok(distance(half.density, dry.density) > 0);
  assert.ok(half.settledDensity.some((v, i) => v > b.settledDensity[i]));
});

test('11: three wet deposits retain physical density but recover values in their darkest overlap', () => {
  const [source] = wetFixtures.depth;
  const { displayDensity, ...frame } = render(source, 'depth');
  assert.deepEqual(frame, original(source));
  assert.equal(frame.interactions, 2);
  assert.ok(displayDensity.every((v, i) => v >= 0 && v <= frame.density[i] &&
    (frame.density[i] > 1 || v === frame.density[i])));
  const dark = d => d.filter(v => v >= 3).length;
  assert.ok(dark(displayDensity) > 0 && dark(displayDensity) < dark(frame.density));
  const [first, second] = source.layers;
  const clear = { ...source, layers: [first, { ...second, concentration: 0 }] };
  const water = render(clear, 'depth', { cellSize: 2 });
  assert.deepEqual(water.displayDensity, water.density);
  const dry = { ...source, layers: [first, { ...second, at: 3 }] };
  assert.equal(render(dry, 'depth', { cellSize: 2 }).displayDensity, undefined);
});

test('wet refinements preserve original masks, absolute seeks and JSON replay', () => {
  for (const [mode, [source]] of Object.entries(wetFixtures)) {
    const opts = { cellSize: 2 };
    const baseline = rasterizePaperStudy(source, opts);
    const result = render(source, mode, opts);
    const future = render(source, mode, { ...opts, time: -1 });
    assert.equal(sum(future.density), 0);
    assert.deepEqual(render(JSON.parse(JSON.stringify(source)), mode, opts), result);
    assert.deepEqual(rasterizePaperStudy(source, opts), baseline);
  }
  assert.equal('rasterizeRefinedWet' in publicInk, false);
  assert.throws(() => render(wetFixtures.mixing[0], 'invalid'), RangeError);
});
