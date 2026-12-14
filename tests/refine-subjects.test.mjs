import assert from 'node:assert/strict';
import test from 'node:test';
import { createInkScene } from '../dist/core.js';
import { shapeMoss } from '../dist/moss-touch.js';
import { inflectDab, followRock, seatBranch, weatherBark, finishLine } from '../dist/refine-subjects.js';

const xy = (x, y, pressure = 1) => ({ x, y, pressure });
const clip = [xy(0, 0), xy(80, 0), xy(80, 80), xy(0, 80)];
const stroke = points => createInkScene({ width: 80, height: 80 }).stroke(points, {
  width: 6, dryness: .34, clip, seed: 123, smoothing: 'catmull-rom', start: 1, duration: 2,
});

function editable(mark, refine) {
  const source = JSON.parse(JSON.stringify(mark));
  const result = refine(source);
  assert.deepEqual(source, mark);
  assert.deepEqual(result, refine(mark));
  assert.deepEqual({ ...result, points: mark.points, dryness: mark.dryness }, mark);
  assert.ok(result.points.every(p => p.pressure >= 0 && p.pressure <= 1 && Number.isFinite(p.x + p.y)));
  return result;
}

test('dab shoulders bow together for moss and counterturn for leaves, preserving all three anchors', () => {
  const original = stroke([xy(10, 17, .05), xy(16, 17), xy(23, 17, .03)]);
  const [shaped] = shapeMoss([original]);
  for (const type of ['moss', 'leaf']) {
    const result = editable(shaped, mark => inflectDab(mark, type));
    for (const i of [0, 2, 4]) assert.deepEqual(result.points[i], shaped.points[i]);
    const sign = Math.sign((result.points[1].y - 17) * (result.points[3].y - 17));
    assert.equal(sign, type === 'moss' ? 1 : -1);
  }
  assert.equal(inflectDab(original, 'leaf'), original);
  assert.throws(() => inflectDab(shaped, 'other'));
});

test('cun bends with the supplied rock, not with the absolute origin of its guide', () => {
  const source = stroke([xy(12, 0), xy(12, 24), xy(12, 48, .1)]);
  for (const side of [-1, 1]) {
    const guide = [xy(40, 0), xy(40 + side * 9, 24), xy(40, 48)];
    const { points } = editable(source, mark => followRock([mark], guide)[0]);
    assert.deepEqual(points[0], source.points[0]);
    assert.deepEqual(points[2], source.points[2]);
    const displacement = (points[1].x - 12) * side;
    assert.ok(displacement > 1 && displacement < 6);
    assert.equal(points[1].y, 24);
  }
  const guide = [xy(40, 0), xy(49, 24), xy(40, 48)];
  const pair = [source, { ...source, seed: 567 }];
  const result = followRock(pair, guide);
  assert.notEqual(result[0].points[1].x, result[1].points[1].x);
  assert.deepEqual(followRock(pair.reverse(), guide).reverse(), result);
  assert.throws(() => followRock([source], [xy(0, 0), xy(0, 0)]));
});

test('branch seating changes only the root approach; bark weathering preserves both ends', () => {
  const trunk = stroke([xy(0, 40), xy(32, 40), xy(78, 40, .05)]);
  const branch = stroke([xy(32, 40), xy(41, 14, .7), xy(63, 8, 0)]);
  const fork = editable(branch, mark => seatBranch(mark, trunk.points));
  assert.deepEqual(fork.points.slice(2), branch.points.slice(1));
  const first = fork.points[1];
  assert.ok(first.x - 32 > 40 - first.y);
  assert.equal(seatBranch(branch, [xy(0, 70), xy(60, 70)]), branch);
  const bark = editable(trunk, weatherBark);
  assert.ok(bark.dryness > trunk.dryness);
  assert.deepEqual(bark.points[0], trunk.points[0]);
  assert.deepEqual(bark.points.at(-1), trunk.points.at(-1));
  const solid = stroke([xy(0, 40), xy(32, 40), xy(78, 40)]);
  const interior = Array.from({ length: 16 }, (_, i) => weatherBark({ ...solid, seed: i + 123 })
    .points.slice(1, -1)).flat();
  assert.ok(interior.some(p => p.pressure < .6));
  assert.ok(interior.filter(p => p.pressure === 1).length > .7 * interior.length);
});

test('exposed, hidden and pressed finishes give distinct final pressures, without extending the stroke', () => {
  const line = stroke([xy(0, 20), xy(15, 24, .7), xy(53, 24, .03)]);
  const results = ['expose', 'hide', 'press'].map(type => editable(line, mark => finishLine(mark, type)));
  for (const { points } of results) {
    assert.deepEqual(points.slice(0, 2), line.points.slice(0, 2));
    assert.equal(points.at(-1).x, 53);
    assert.equal(points.at(-1).y, 24);
  }
  const [expose, hide, press] = results.map(m => m.points.at(-1).pressure);
  assert.equal(expose, 0);
  assert.ok(expose < hide && hide < press);
  assert.throws(() => finishLine(line, 'bad'));
});
