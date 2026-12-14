import test from 'node:test';
import assert from 'node:assert/strict';
import { cohereTuft } from '../dist/tuft-cohesion.js';
import { measureCohesion } from '../examples/tuft-cohesion-metrics.mjs';

const section = (distance, y, radius) => Object.freeze({
  distance, x: distance, y, nx: 0, ny: 1, left: radius, right: radius,
});

function gather(points, edges = [], enabled = []) {
  const body = points.map((p, i) => section(p.distance, 0, edges[i] ?? 6));
  return cohereTuft(points, body, points.map((_, i) => enabled[i] ?? true), 40);
}

test('a detached root meets its own wet edge, then opens by travel, not station count', () => {
  for (const side of [-1, 1]) {
    const at = d => section(d, side * 13, 1);
    const points = [at(0), at(20), at(60)];
    const [root, opening, free] = gather(points);
    assert.ok(root.y * side > 1 && root.y * side - 1 < 6);
    assert.ok(opening.y * side > root.y * side && opening.y * side < 13);
    assert.deepEqual(free, points[2]);
    assert.deepEqual(gather([at(0), at(7), at(20), at(100)])[2], opening);
    assert.deepEqual({ ...root, y: 13 * side }, points[0]);
  }
});

test('missing support, inactive ink and already attached runs stay put', () => {
  const point = section(0, 13, 1);
  assert.deepEqual(gather([point], [0]), [point]);
  assert.deepEqual(gather([point], [], [false]), [point]);
  const connected = [section(0, 6.5, 1), section(1, 8, 1), section(2, 10, 1)];
  assert.deepEqual(gather(connected), connected);
  const interrupted = [point, section(1, 13, 1), section(2, 13, 1)];
  assert.deepEqual(gather(interrupted, [6, 0, 6]).slice(1), interrupted.slice(1));
});

test('a later tuft contact has its own root and does not widen its leading cap', () => {
  const points = [section(0, 13, 1), section(80, 13, 0), section(81, 13, 1)];
  const [first, cap, renewed] = gather(points);
  assert.equal(first.y, renewed.y);
  assert.ok(cap.y < 6);
  assert.equal(cap.left + cap.right, 0);
  assert.deepEqual(gather(points, [6, 0, 6])[1], points[1]);
});

test('paper measurement excludes the largest deposit and specks but joins diagonal ink', () => {
  const data = new Uint8ClampedArray(16 * 8 * 4).fill(242);
  const dots = [0, 1, 2, 3, 4, 5, 6, 10, 11, 12, 29, 30, 31, 96, 97];
  for (const i of dots) data[4 * i + 1] = 142;
  const image = { data, width: 16, height: 8 };
  const point = { centerX: 8, centerY: 0, halfWidth: 5, nx: 1, ny: 0 };
  assert.deepEqual(measureCohesion(image, [point]), { count: 1, area: 6, gaps: 1, weight: 1500 });
});
