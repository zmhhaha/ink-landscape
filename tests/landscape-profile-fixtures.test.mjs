import test from 'node:test';
import assert from 'node:assert/strict';
import { rasterizeInkProcess } from '../dist/index.js';
import { compositions } from '../examples/landscape-profile-fixtures.mjs';

test('landscape compositions rebuild the same editable horizontal and vertical layers', () => {
  const orientations = new Set();
  for (const { build } of compositions) {
    const layers = build();
    assert.equal(JSON.stringify(build()), JSON.stringify(layers));
    const { width, height } = layers[0];
    orientations.add(Math.sign(width - height));
    assert.ok(layers.every(layer => layer.width === width && layer.height === height));
    const marks = layers.flatMap(layer => layer.marks ?? []);
    assert.ok(marks.some(m => m.kind === 'wash'));
    assert.ok(marks.some(m => m.kind === 'stroke' && !m.brush));
    assert.ok(marks.some(m => m.brush && m.dryness > .48));
  }
  assert.deepEqual(orientations, new Set([-1, 1]));
});

test('the vertical composition includes a wet exchange before the foreground', () => {
  const layers = compositions.find(c => c.id === 'peak').build();
  const wet = layers.findIndex(layer => layer.layers);
  assert.ok(wet > 0 && wet < layers.length - 1);
  const frame = rasterizeInkProcess(layers[wet], { time: 8 });
  assert.equal(frame.activeLayers, 3);
  assert.ok(frame.interactions > 0);
});
