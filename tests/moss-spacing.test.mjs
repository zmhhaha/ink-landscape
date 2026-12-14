import test from 'node:test';
import assert from 'node:assert/strict';
import { createInkScene } from '../dist/core.js';
import { spaceMoss } from '../dist/moss-spacing.js';

const guide = [{ x: 12, y: 32 }, { x: 96, y: 32 }, { x: 96, y: 72 }];
const radius = 4;

function dot(id, x, y, width, opacity = .8) {
  return createInkScene({ width: 160, height: 128, seed: 421 }).stroke([
    { x: x - 6, y, pressure: .05 }, { x, y, pressure: 1 }, { x: x + 6, y, pressure: .05 },
  ], { id, opacity, width, dryness: .17, smoothing: 'catmull-rom', start: 1, duration: 2 });
}

test('ridge and cluster spacing affect only their own conflicts and keep the principal mark', () => {
  const marks = [
    dot('principal', 32, 32, 12), dot('on-edge', 68, 32, 4), dot('outside', 136, 32, 5),
    dot('anchor', 46, 86, 8), dot('crowded', 46, 86, 3), dot('both', 32, 32, 4),
    dot('clear', 68, 32, 16, 0),
  ];
  const source = structuredClone(marks);
  for (const [mode, expected] of [['ridge', ['on-edge', 'both']], ['cluster', ['crowded', 'both']],
    ['both', ['on-edge', 'crowded', 'both']]]) {
    const result = spaceMoss(marks, guide, radius, mode);
    assert.equal(result.length, marks.length);
    for (const [i, mark] of marks.entries()) {
      const { width, opacity } = result[i];
      if (!expected.includes(mark.id)) assert.deepEqual(result[i], mark);
      else {
        assert.ok(width < mark.width || opacity < mark.opacity);
        assert.ok(width >= .4 * mark.width && width <= mark.width);
        assert.ok(opacity >= .4 * mark.opacity && opacity <= mark.opacity);
        assert.deepEqual(result[i], { ...mark, width, opacity });
      }
    }
  }
  assert.deepEqual(marks, source);
});

test('equal weight ties follow IDs regardless of input order or JSON replay', () => {
  const marks = [dot('b', 50, 90, 6), dot('a', 50, 90, 6), dot('c', 96, 60, 3)];
  const result = spaceMoss(marks, guide, radius);
  assert.deepEqual(result[1], marks[1]);
  assert.notDeepEqual(result[0], marks[0]);
  assert.notDeepEqual(result[2], marks[2]);
  assert.deepEqual(spaceMoss([...marks].reverse(), guide, radius).reverse(), result);
  const replay = JSON.parse(JSON.stringify({ marks, guide }));
  assert.deepEqual(spaceMoss(replay.marks, replay.guide, radius, 'both'), result);
  assert.deepEqual(replay.marks, marks);
});

test('invalid moss spacing radii and modes are rejected', () => {
  const marks = [dot('a', 44, 30, 6), dot('b', 44, 30, 5)];
  for (const value of [0, -1, Infinity, NaN]) assert.throws(() => spaceMoss(marks, guide, value));
  for (const mode of ['none', '', null]) assert.throws(() => spaceMoss(marks, guide, radius, mode));
});
