import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { reboundHalfWidths } from '../dist/brush-rebound.js';
import { releaseHalfWidths } from '../dist/canvas-contact.js';
import { pressureSamples } from '../examples/pressure-release-fixtures.mjs';
import { reboundSamples, reboundScene } from '../examples/brush-rebound-fixtures.mjs';

function trace(sample, pressure, spacing) {
  const mark = reboundScene(sample, pressure).marks[0];
  const path = sampleBrushContact(mark, { spacing });
  const widths = reboundHalfWidths(path, mark.width);
  const index = t => path.findIndex(p => p.distance === t * path.at(-1).distance);
  return { path, widths, index, at: t => widths[index(t)] };
}

test('equal peaks release differently after different loaded travel, then converge', () => {
  const sample = reboundSamples[0];
  const a = trace(sample, .1), b = trace(sample, 1);
  const peak = a.index(.42);
  assert.deepEqual(a.path.slice(peak), b.path.slice(peak));
  const first = p => releaseHalfWidths(p.path, sample.width).slice(peak);
  assert.deepEqual(first(a), first(b));
  for (const { widths, path } of [a, b]) {
    path.forEach(({ halfWidth }, i) => {
      if (i <= peak) assert.equal(widths[i], halfWidth);
      assert.ok(widths[i] >= halfWidth && widths[i] <= 1.25 * halfWidth + 1e-12);
    });
  }
  assert.ok(b.at(.48) - a.at(.48) > 1);
  assert.ok(b.at(.66) - a.at(.66) < b.at(.48) - a.at(.48));
  assert.equal(b.at(.76), a.at(.76));
});

test('a lifted interval resets the loaded belly before renewed contact', () => {
  const [a, b] = [.1, 1].map(p => trace(reboundSamples[1], p));
  const off = b.index(.48), on = b.index(.57);
  assert.ok(b.widths.slice(off, on + 1).every(h => h === 0));
  assert.deepEqual(a.widths.slice(off), b.widths.slice(off));
});

test('linear target subdivision and repeated stations preserve retained spread', () => {
  const solve = stations => reboundHalfWidths(stations.map(([distance, halfWidth]) =>
    Object.freeze({ distance, halfWidth })), 40);
  const coarse = solve([[0, 0], [100, 20], [180, 12], [220, 12]]);
  const fine = solve([[0, 0], [30, 6], [100, 20], [140, 16], [180, 12], [180, 12], [220, 12]]);
  assert.ok(coarse[2] > 12);
  assert.ok(Math.abs(coarse[2] - fine[4]) < 1e-10);
  assert.equal(fine[4], fine[5]);
  assert.ok(Math.abs(coarse[3] - fine[6]) < 1e-10);
  for (const p of [.1, 1]) {
    const run = spacing => trace(reboundSamples[0], p, spacing).at(.48);
    assert.ok(Math.abs(run(.5) - run(4)) < .01);
  }
});

test('original release studies keep constant pressure, first press and re-entry intact', () => {
  const [arch, flat, press, lift] = pressureSamples().map(({ scene }) => {
    const mark = scene.marks[0], path = sampleBrushContact(mark);
    const h = reboundHalfWidths(path, mark.width);
    return path.map((point, i) => h[i] - point.halfWidth);
  });
  assert.ok(arch.some(delta => delta > 0));
  assert.ok([...flat, ...press, ...lift.slice(Math.floor(lift.length / 2))].every(delta => delta === 0));
});
