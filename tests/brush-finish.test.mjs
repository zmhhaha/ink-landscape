import assert from 'node:assert/strict';
import test from 'node:test';
import { compileBrushRecipe, sampleBrushContact, sampleStrokePath } from '../dist/index.js';
import { makeFinishPair } from '../examples/brush-finish.mjs';
import { finishSamples } from '../examples/brush-finish-fixtures.mjs';

for (const { label, source } of finishSamples()) {
  test('B10: only return contact differs along the same editable path, ' + label, () => {
    const before = structuredClone(source);
    const { lifted, pressed, from, turn } = makeFinishPair(source);
    for (const doc of [lifted, pressed]) {
      assert.deepEqual(doc.result.points, source.points);
      assert.deepEqual(compileBrushRecipe(JSON.parse(JSON.stringify(doc.recipe))), doc.result);
    }
    const a = sampleBrushContact(lifted.result), b = sampleBrushContact(pressed.result);
    const length = a.at(-1).distance;
    assert.equal(a.length, b.length);
    const pivot = a.find(p => p.distance === turn * length);
    const node = source.points[source.turnIndex];
    const outgoing = sampleStrokePath(source.points.slice(0, source.turnIndex + 1));
    assert.ok(Math.abs(pivot.distance - outgoing.at(-1).distance) < 1e-9);
    // The control interval is exact; the cusp is interpolated between 2-unit stations.
    assert.ok(Math.hypot(pivot.x - node.x, pivot.y - node.y) <= 1);
    for (const [i, p] of a.entries()) {
      if (p.distance <= from * length) assert.deepEqual(p, b[i]);
      for (const key of ['x', 'y', 'nx', 'ny', 'distance', 'inkLoad', 'dryness']) assert.equal(p[key], b[i][key]);
      if (p.distance >= turn * length) {
        assert.equal(p.halfWidth, 0);
        if (p.distance < length) assert.ok(b[i].halfWidth > 0);
      }
    }
    assert.equal(b.at(-1).halfWidth, 0);
    assert.deepEqual(source, before);
  });
}

test('B10: editing the lead relocates the normalized turn while preserving other channels', () => {
  const { source } = finishSamples()[0];
  const original = makeFinishPair(source);
  source.points[0].x -= 50;
  source.options.controls.unshift({ at: .4, angle: 1.23 });
  const edited = makeFinishPair(source);
  assert.ok(edited.turn > original.turn);
  for (const doc of [edited.lifted, edited.pressed]) {
    assert.equal(doc.recipe.options.controls[0].angle, 1.23);
  }
  assert.notEqual(original.lifted.result.points[0].x, edited.lifted.result.points[0].x);
});

test('B10: reject ambiguous anchors, changed paths and preassigned pressure controls', () => {
  const { source } = finishSamples()[0];
  for (const turnIndex of [0, .5, source.points.length - 1]) {
    assert.throws(() => makeFinishPair({ ...source, turnIndex }), /turnIndex/);
  }
  for (const options of [{ smoothing: 'catmull-rom' }, { finish: 'return' }, { controls: [{ at: .8, pressure: .3 }] }]) {
    assert.throws(() => makeFinishPair({ ...source, options }), /linear path|pressure channel/);
  }
});
