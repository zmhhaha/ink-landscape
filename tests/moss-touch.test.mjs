import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createInkScene } from '../dist/core.js';
import { shapeMoss } from '../dist/moss-touch.js';
import { mossStudy } from '../examples/bank-moss.mjs';

function dot(seed) {
  return createInkScene({ width: 80, height: 60, seed }).stroke([
    { x: 18, y: 20, pressure: .045 }, { x: 25, y: 19, pressure: 1 }, { x: 31, y: 21, pressure: .05 },
  ], { id: 'moss-' + seed, seed, width: 5.3, opacity: .68, dryness: .32, start: 1.2, duration: 1.5,
    smoothing: 'catmull-rom' });
}

function checkTouch(before, after) {
  const { points, nib, tipAngle, dryness } = after;
  assert.deepEqual(after, { ...before, points, nib, tipAngle, dryness });
  assert.equal(after.brush, undefined);
  assert.equal(points.length, 5);
  for (const [i, p] of before.points.entries()) {
    assert.equal(points[i * 2].x, p.x);
    assert.equal(points[i * 2].y, p.y);
  }
  assert.ok(points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y) && p.pressure >= 0 && p.pressure <= 1));
  assert.ok(dryness >= 0 && dryness <= 1);
  assert.equal(nib, 'flat');
  assert.ok(Number.isFinite(tipAngle));
}

test('each moss touch study changes only its own channels', () => {
  const source = [dot(18), dot(97), dot(366)];
  const press = shapeMoss(source, 'press');
  const tilt = shapeMoss(source, 'tilt');
  const moisture = shapeMoss(source, 'moisture');
  const all = shapeMoss(source);
  assert.deepEqual(all, shapeMoss(source, 'all'));
  assert.deepEqual(all, press.map((m, i) => ({ ...m, nib: tilt[i].nib, tipAngle: tilt[i].tipAngle,
    dryness: moisture[i].dryness })));
  assert.ok(moisture.some((m, i) => m.dryness !== source[i].dryness));
  for (const [i, original] of source.entries()) {
    checkTouch(original, all[i]);
    assert.equal(press[i].points.length, 5);
    assert.deepEqual(press[i], { ...original, points: press[i].points });
    assert.equal(tilt[i].nib, 'flat');
    assert.deepEqual(tilt[i], { ...original, nib: 'flat', tipAngle: tilt[i].tipAngle });
    assert.deepEqual(moisture[i], { ...original, dryness: moisture[i].dryness });
  }
});

test('unsupported moss contacts pass through and invalid study modes fail', () => {
  const m = dot(18);
  const marks = [
    { ...m, opacity: 0 },
    { ...m, brush: { version: 1, controls: [] } },
    { ...m, points: m.points.slice(0, 2) },
    { ...m, points: m.points.map((p, i) => i === 1 ? { ...p, pressure: 0 } : p) },
    { ...m, points: m.points.map(p => ({ ...p, x: 25, y: 19 })) },
  ];
  for (const mode of ['press', 'tilt', 'moisture', 'all']) {
    assert.deepEqual(shapeMoss(marks, mode), marks);
  }
  for (const mode of [null, 'none', 'side']) assert.throws(() => shapeMoss([m], mode));
});

test('Songwind primary moss preserves round-four anchors, weight settings and seed-local replay', () => {
  const file = new URL('../works/songwind/layers.json.gz', import.meta.url);
  const scene = new Map(JSON.parse(gunzipSync(readFileSync(file)))).get('beyond the ferry');
  const { marks } = mossStudy(scene, false, 'both');
  const before = structuredClone(marks);
  const shaped = shapeMoss(marks);
  assert.equal(shaped.length, 27);
  shaped.forEach((m, i) => checkTouch(before[i], m));
  assert.ok(shaped.some(({ points: p }) => p[1].pressure > p[3].pressure));
  assert.ok(shaped.some(({ points: p }) => p[1].pressure < p[3].pressure));
  assert.deepEqual(shapeMoss([...marks].reverse()).reverse(), shaped);
  assert.deepEqual(shapeMoss(JSON.parse(JSON.stringify(marks))), shaped);
  assert.deepEqual(marks, before);
});
