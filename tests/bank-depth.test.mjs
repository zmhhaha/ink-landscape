import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readTone, beforeWet, afterWet } from '../examples/bank-depth.mjs';
import { makeWetPass, calibrateWetOpacity } from '../examples/integrated-wet.mjs';
import { rasterizeWetResponseStudy } from '../dist/ink-process.js';

const file = new URL('../works/songwind/layers.json.gz', import.meta.url);
const scene = new Map(JSON.parse(gunzipSync(readFileSync(file)))).get('beyond the ferry');
const wet = makeWetPass(scene);

test('bank readings use green, include 45 as dark and report population deviation', () => {
  const data = Uint8ClampedArray.of(0, 45, 255, 255, 255, 46, 0, 255);
  assert.deepEqual(readTone({ data }), { dark: 1, count: 2, mean: 45.5, deviation: .5 });
});

test('cumulative checkpoints bracket the original 15 strokes and end at the last moss contact', () => {
  const lastIds = boundaries => boundaries.map(([end]) => scene.marks[end - 1].id);
  assert.deepEqual(lastIds(beforeWet), ['stroke-4974', 'wash-4976', 'stroke-5114', 'stroke-5171']);
  assert.equal(beforeWet.at(-1)[0], wet.start);
  assert.equal(wet.end - wet.start, 15);
  assert.equal(scene.marks[wet.end].id, 'stroke-5187');
  assert.deepEqual(lastIds(afterWet), ['stroke-5224', 'axe-5225-129', 'stroke-5401', 'stroke-5723', 'stroke-5912']);
  assert.equal(afterWet.at(-1)[0], scene.marks.length);
});

test('opacity calibration matches full contact transmission without strengthening dense marks', () => {
  const input = structuredClone(wet.process);
  const values = [0, .001, .25, .5, .99, 1];
  input.layers[0].marks.forEach((m, i) => { m.opacity = values[i]; });
  const result = calibrateWetOpacity(input);
  assert.equal(Object.isFrozen(input.layers[0].marks[0].points[0]), false);
  assert.equal(Object.isFrozen(input.layers[0].marks[0].clip), false);
  assert.equal(Object.isFrozen(result.layers[0].marks[0].points[0]), true);
  for (const [i, { opacity }] of result.layers[0].marks.entries()) {
    assert.ok(opacity >= 0 && opacity <= values[i]);
    if (i >= 4) assert.equal(opacity, values[i]);
    else assert.ok(Math.abs(1 - Math.exp(-2.6 * opacity) - values[i]) < 1e-12);
  }
});

test('calibrated ferry contacts deposit less ink, still mix and leave the cached original intact', () => {
  const source = wet.process, expected = structuredClone(source);
  const render = process => rasterizeWetResponseStudy(process, { cellSize: 1, time: 8 });
  const original = render(source);
  const adjusted = calibrateWetOpacity(source);
  assert.deepEqual(source, expected);
  for (const layer of expected.layers) for (const mark of layer.marks) {
    mark.opacity = Math.min(mark.opacity, -Math.log1p(-mark.opacity) / 2.6);
  }
  assert.deepEqual(adjusted, expected);
  const changed = render(adjusted);
  const total = frame => frame.density.reduce((sum, d) => sum + d, 0);
  assert.equal(changed.interactions, 1);
  assert.ok(total(changed) > 0 && total(changed) < total(original));
  assert.deepEqual(render(source), original);
});
