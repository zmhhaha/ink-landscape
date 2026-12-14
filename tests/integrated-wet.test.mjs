import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { makeWetPass } from '../examples/integrated-wet.mjs';
import { prepareLandscape } from '../examples/integrated-scene.mjs';
import { rasterizeInkProcess, rasterizePaperStudy } from '../dist/ink-process.js';

const layers = JSON.parse(gunzipSync(readFileSync(new URL('../works/songwind/layers.json.gz', import.meta.url))));
const scene = layers.find(([name]) => name === 'beyond the ferry')[1];

test('integrated study uses each archived mark once in place and converts the same contacts in both arms', () => {
  const { prefix, originalWet, remainder, bank, base, study, suffix } = prepareLandscape(layers);
  const replay = [...prefix, originalWet, remainder, bank, ...suffix].flatMap(s => s.marks);
  const original = layers.flatMap(([, s]) => s.marks);
  assert.equal(replay.length, original.length);
  assert.ok(replay.every((m, i) => m === original[i]));
  assert.equal(base.marks.filter(m => m.brush).length, 79);
  assert.equal(study.marks.length, bank.marks.length);
  for (const [i, m] of base.marks.entries()) {
    const source = bank.marks[i];
    assert.equal(source.brush, undefined);
    assert.deepEqual(m, m.brush ? { ...source, brush: { version: 1, controls: [] } } : source);
    assert.deepEqual(study.marks[i], { ...m, opacity: study.marks[i].opacity });
  }
});

test('ferry bank wet pass keeps its source marks, clips, material and order', () => {
  const before = structuredClone(scene.marks.slice(5171, 5186));
  const { start, end, x, y, process } = makeWetPass(scene);
  assert.equal(process.seed, scene.seed);
  assert.deepEqual(scene.marks.slice(start, end), before);
  assert.equal(Object.isFrozen(scene.marks[start].points[0]), false);
  const global = p => ({ ...p, x: p.x + x, y: p.y + y });
  const restored = process.layers.flatMap(layer => layer.marks).map(mark => ({
    ...mark, points: mark.points.map(global), clip: mark.clip.map(global),
  }));
  assert.deepEqual(restored, before);
});

test('ferry bank wet contact changes pigment distribution without reaching tile edges', () => {
  const { process } = makeWetPass(scene);
  const options = { cellSize: 1, time: 8 };
  const a = rasterizeInkProcess(process, options);
  const b = rasterizePaperStudy(process, options);
  assert.equal(a.interactions, 1);
  assert.equal(b.interactions, 1);
  let changed = 0, totalA = 0, totalB = 0;
  for (let i = 0; i < a.density.length; i++) {
    const x = i % a.columns, y = Math.floor(i / a.columns);
    if (x < 8 || x >= a.columns - 8 || y < 8 || y >= a.rows - 8) {
      assert.equal(a.density[i] + b.density[i], 0);
    }
    if (Math.abs(a.density[i] - b.density[i]) > .01) changed++;
    totalA += a.density[i];
    totalB += b.density[i];
  }
  assert.ok(changed > 0);
  assert.ok(Math.abs(totalB / totalA - 1) < 1e-7);
  assert.equal(rasterizePaperStudy(process, { ...options, time: 0 }).activeLayers, 1);
  assert.deepEqual(rasterizePaperStudy(process, options).density, b.density);
});
