import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { depleteBrushInk, tuftInkLoad } from '../dist/brush-depletion.js';
import { depletionSamples, depletionScene } from '../examples/brush-depletion-fixtures.mjs';

test('only earlier pressure differs; the same later contact draws on a smaller reserve', () => {
  const sample = depletionSamples[0];
  const [light, heavy] = [.2, 1].map(p => sampleBrushContact(depletionScene(sample, p).marks[0]));
  const common = light.findIndex(s => s.distance >= .48 * light.at(-1).distance);
  assert.deepEqual(light.slice(common), heavy.slice(common));
  const [a, b] = [light, heavy].map(samples => depleteBrushInk(samples, sample.width));
  assert.equal(b[0].reserve, 1);
  assert.deepEqual(a[0], b[0]);
  for (let i = common; i < a.length; i++) {
    assert.ok(b[i].reserve < a[i].reserve && b[i].inkLoad < a[i].inkLoad);
    assert.ok(b[i].dryness > a[i].dryness);
  }
});

test('distance, not sample count or eventual length, governs flow', () => {
  const sweep = (distances, scale = 1) => depleteBrushInk(distances.map(d => ({
    distance: d * scale, halfWidth: 5 * scale, inkLoad: 1, dryness: .1,
  })), 10 * scale);
  const short = sweep([0, 20, 100]);
  assert.equal(short[1].inkLoad, 1);
  assert.ok(short[2].inkLoad < 1);
  assert.deepEqual(sweep([0, 20, 100, 400]).slice(0, 3), short);
  assert.deepEqual(sweep([0, 5, 17, 20, 21, 99, 100]).at(-1), short.at(-1));
  assert.equal(sweep([0, 20, 100], 3).at(-1).reserve, short.at(-1).reserve);
});

test('outer tufts lose supply symmetrically without weakening a saturated brush or the core', () => {
  assert.equal(tuftInkLoad(.6, .6, .9), .6);
  assert.equal(tuftInkLoad(.6, .35, 0), .35);
  const mid = tuftInkLoad(.6, .35, .5);
  assert.ok(mid > 0 && mid < .35);
  assert.equal(tuftInkLoad(.6, .35, -.5), mid);
  assert.equal(tuftInkLoad(.6, .35, .95), 0);
  assert.equal(tuftInkLoad(0, 0, .5), 0);
});

test('lifting or closing the ink supply pauses consumption without reloading on return', () => {
  const full = { halfWidth: 5, inkLoad: 1, dryness: .16 };
  for (const gap of [{ halfWidth: 0 }, { inkLoad: 0 }]) {
    const run = length => depleteBrushInk([
      { ...full, distance: 0 }, { ...full, distance: 55 },
      { ...full, ...gap, distance: 56 }, { ...full, ...gap, distance: 56 + length },
      { ...full, distance: 57 + length },
    ], 10);
    const samples = run(100);
    assert.equal(samples[2].reserve, samples[3].reserve);
    assert.equal(samples[4].reserve, run(1)[4].reserve);
    assert.ok(samples[4].inkLoad < samples[1].inkLoad);
  }
});

test('depletion retains geometry, follows local supply ceilings and never mutates the source', () => {
  const input = sampleBrushContact(depletionScene(depletionSamples[0], 1).marks[0]);
  const source = input.map((s, i) => Object.freeze({ ...s, inkLoad: (i % 11) / 10 }));
  const output = depleteBrushInk(source, 44);
  let last = 1;
  for (const [i, { reserve, inkLoad, dryness, ...geometry }] of output.entries()) {
    assert.ok(reserve >= 0 && reserve <= last);
    assert.ok(inkLoad >= 0 && inkLoad <= source[i].inkLoad);
    assert.ok(dryness >= source[i].dryness && dryness <= 1);
    assert.deepEqual({ ...geometry, inkLoad: source[i].inkLoad, dryness: source[i].dryness }, source[i]);
    last = reserve;
  }
});
