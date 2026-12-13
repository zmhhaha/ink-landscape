import test from 'node:test';
import assert from 'node:assert/strict';
import { compileBrushRecipe, createBrushDocument } from '../dist/brush-document.js';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { makeRecoveryPair } from '../examples/brush-recovery.mjs';
import { recoverySamples } from '../examples/brush-recovery-fixtures.mjs';

const line = (angle = Math.PI / 2) => ({
  points: [{ x: 8, y: 40, pressure: .7 }, { x: 136, y: 40, pressure: .9 }],
  options: { width: 20, seed: 32, opacity: .7, controls: [
    { at: 0, angle }, { at: .25, pressure: .6 }, { at: .5, inkLoad: .55 },
    { at: .75, dryness: .85 }, { at: 1, angle },
  ] },
  side: .75, from: .25, to: .75,
});
const contacts = doc => sampleBrushContact(doc.result, { spacing: 2 });

test('recovery merges side anchors, preserves source channels and replays both recipes', () => {
  const input = line();
  const pair = makeRecoveryPair(input);
  assert.deepEqual(input, line());
  assert.deepEqual(makeRecoveryPair(line()), pair);
  for (const doc of [pair.held, pair.recovered]) {
    assert.deepEqual(compileBrushRecipe(JSON.parse(JSON.stringify(doc.recipe))), doc.result);
    assert.deepEqual(doc.result.points, input.points);
    const anchors = doc.result.brush.controls;
    assert.deepEqual(anchors.map(c => c.at), [0, .25, .5, .75, 1]);
    for (const [i, control] of input.options.controls.entries()) {
      for (const [key, value] of Object.entries(control)) assert.equal(anchors[i][key], value);
    }
  }
});

for (const sign of [1, -1]) {
  test('side contact returns to center without changing pressure or material, sign ' + sign, () => {
    const input = line(sign * Math.PI / 2);
    const { held, recovered } = makeRecoveryPair(input);
    const a = contacts(held), b = contacts(recovered);
    const center = contacts(createBrushDocument(input.points, input.options));
    assert.equal(a.length, center.length);
    assert.equal(b.length, center.length);
    for (const [i, sample] of center.entries()) {
      for (const key of ['distance', 'x', 'y', 'angle', 'pressure', 'dryness', 'inkLoad']) {
        assert.equal(a[i][key], sample[key]);
        assert.equal(b[i][key], sample[key]);
      }
      assert.equal(a[i].side, input.side);
      assert.ok(sign * (a[i].centerY - sample.y) > 0);
      if (sample.distance <= 32) assert.deepEqual(b[i], a[i]);
      else if (sample.distance >= 96) assert.deepEqual(b[i], sample);
      else {
        assert.ok(b[i].side > 0 && b[i].side < b[i - 1].side);
        assert.ok(b[i].halfWidth < a[i].halfWidth && b[i].halfWidth > sample.halfWidth);
        assert.ok(sign * (b[i].centerY - sample.y) > 0);
      }
    }
  });
}

test('both recipes add the same missing internal anchors', () => {
  const { held, recovered } = makeRecoveryPair({ ...line(), options: {} });
  const pairs = doc => doc.recipe.options.controls.map(c => [c.at, c.side]);
  assert.deepEqual(pairs(held), [[0, .75], [.25, .75], [.75, .75], [1, .75]]);
  assert.deepEqual(pairs(recovered), [[0, .75], [.25, .75], [.75, 0], [1, 0]]);
});

test('zero side is a no-op; full-span recovery inserts only unique endpoint controls', () => {
  const centered = makeRecoveryPair({ ...line(), side: 0 });
  assert.deepEqual(centered.held.result, centered.recovered.result);
  const { recovered } = makeRecoveryPair({ ...line(), options: {}, side: 1, from: 0, to: 1 });
  assert.deepEqual(recovered.result.brush.controls.map(c => [c.at, c.side]), [[0, 1], [1, 0]]);
});

test('recovery rejects conflicting, duplicate, unordered or out-of-range controls', () => {
  for (const controls of [[{ at: .5, side: 0 }], [{ at: .25 }, { at: .25 }],
    [{ at: .6 }, { at: .3 }], [{ at: 1.2 }]]) {
    assert.throws(() => makeRecoveryPair({ ...line(), options: { controls } }));
  }
  for (const patch of [{ side: -.1 }, { side: 1.1 }, { side: NaN }, { from: -.1 },
    { to: 1.1 }, { from: .75 }, { from: .9 }, { to: NaN }]) {
    assert.throws(() => makeRecoveryPair({ ...line(), ...patch }));
  }
});

test('inserting recovery anchors cannot silently discard controls at the limit', () => {
  const controls = Array.from({ length: 128 }, (_, i) => ({ at: i / 127, pressure: .5 }));
  const source = { ...line(), options: { controls } };
  const copy = structuredClone(source);
  assert.throws(() => makeRecoveryPair(source), /128/);
  assert.deepEqual(source, copy);
});

test('horizontal recovery has no lateral overshoot or width bulge, even at constant pressure', () => {
  for (const { source } of recoverySamples().slice(0, 2)) {
    const { recovered } = makeRecoveryPair(source);
    const samples = contacts(recovered);
    const length = samples.at(-1).distance;
    const section = samples.filter(s => s.distance >= source.from * length && s.distance <= source.to * length);
    assert.ok(section.length > 2);
    for (const [i, point] of section.entries()) {
      assert.ok(point.centerY >= point.y);
      if (!i) continue;
      assert.ok(point.centerY <= section[i - 1].centerY + 1e-9);
      assert.ok(point.halfWidth <= section[i - 1].halfWidth + 1e-9);
    }
    assert.ok(section.at(-1).pressure > 0);
    assert.equal(section.at(-1).side, 0);
  }
});
