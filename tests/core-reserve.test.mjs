import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { depleteBrushInk } from '../dist/brush-depletion.js';
import { reboundHalfWidths } from '../dist/brush-rebound.js';
import { prepareLandscape } from '../examples/integrated-scene.mjs';

const sample = (distance, halfWidth = 5, inkLoad = 1) => ({ distance, halfWidth, inkLoad, dryness: .25 });
const core = samples => depleteBrushInk(samples, 10, 'core');

test('core model preserves saturation, default flow and the authored supply ceiling', () => {
  const input = [0, 10, 20, 60, 120].map(d => sample(d));
  const previous = depleteBrushInk(input, 10);
  const result = core(input);
  assert.deepEqual(result.slice(0, 3), previous.slice(0, 3));
  assert.equal(previous.at(-1).inkLoad, Math.exp(-1));
  assert.equal(result.at(-1).inkLoad, 1 / Math.sqrt(3));
  const half = core(input.map(p => sample(p.distance * 2, p.halfWidth, .5)));
  for (const [i, p] of half.entries()) {
    assert.equal(p.reserve, result[i].reserve);
    assert.equal(p.inkLoad, .5 * result[i].inkLoad);
  }
});

test('core wetness and active area draw on one finite reserve without a tail floor', () => {
  const samples = core(Array.from({ length: 4001 }, (_, i) => sample(i * .5)));
  let released = 0;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    assert.ok(b.reserve > 0 && b.reserve < a.reserve);
    assert.ok(b.inkLoad > 0 && b.inkLoad <= a.inkLoad);
    // Full-width stroke: one unit of demand per brush width. Active area
    // scales with wetness squared, so integrate f^3 rather than just f.
    if (i % 2 === 0) {
      released += (samples[i - 2].inkLoad ** 3 + 4 * a.inkLoad ** 3 + b.inkLoad ** 3) * .1 / 6;
      assert.ok(Math.abs(released + 12 * b.reserve - 12) < 1e-7);
    }
  }
  assert.ok(core([sample(0), sample(1e9)])[1].inkLoad < .001);
});

test('early pressure still limits a light tail independently of linear subdivisions', () => {
  const end = sample(160, 1);
  const [light, heavy] = [1, 5].map(w => core([sample(0, w), sample(80, 1), end]).at(-1));
  assert.ok(heavy.reserve < light.reserve && heavy.inkLoad < light.inkLoad);
  assert.ok(heavy.dryness > light.dryness);
  assert.deepEqual(core([sample(0), sample(40, 3), sample(80, 1), end]).at(-1), heavy);
});

test('a lift or closed supply freezes the core reserve without recharging it', () => {
  for (const [width, load] of [[0, 1], [5, 0]]) {
    const run = gap => core([sample(0), sample(90), sample(91, width, load),
      sample(91 + gap, width, load), sample(92 + gap)]);
    const result = run(200);
    assert.equal(result[2].reserve, result[3].reserve);
    assert.equal(result[3].halfWidth * result[3].inkLoad, 0);
    assert.equal(result[4].inkLoad, run(0)[4].inkLoad);
    assert.ok(result[4].inkLoad < result[1].inkLoad);
  }
});

test('two visible Songwind tails retain core wetness without widening or reloading the tip', () => {
  const file = new URL('../works/songwind/layers.json.gz', import.meta.url);
  const { study } = prepareLandscape(JSON.parse(gunzipSync(readFileSync(file))));
  for (const id of ['stroke-1267', 'stroke-1276']) {
    const mark = study.marks.find(m => m.id === id);
    const path = sampleBrushContact(mark);
    const widths = reboundHalfWidths(path, mark.width);
    const contact = path.map((p, i) => ({ ...p, halfWidth: widths[i] }));
    const old = depleteBrushInk(contact, mark.width);
    const next = depleteBrushInk(contact, mark.width, 'core');
    const i = path.findIndex(p => p.distance >= .85 * path.at(-1).distance);
    assert.ok(next[i].inkLoad > old[i].inkLoad && next[i].inkLoad < 1);
    assert.ok(next[i].dryness < old[i].dryness);
    assert.equal(next[i].halfWidth, old[i].halfWidth);
    assert.equal(next.at(-1).halfWidth, 0);
  }
});
