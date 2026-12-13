import test from 'node:test';
import assert from 'node:assert/strict';
import { projectTuft, twistFrame, twistTuft } from '../dist/brush-twist.js';

test('B04 half turn swaps the loaded side and return restores it without changing the load', () => {
  const heavy = twistTuft(.7, 6, .23), light = twistTuft(-.7, 0, .23);
  assert.ok(heavy.load > light.load);
  const trace = mode => [.1, .5, .9].map(t => projectTuft(.7, heavy.depth, twistFrame(mode, t)));
  assert.deepEqual(trace('fixed'), [.7, .7, .7]);
  assert.deepEqual(trace('turn'), [.7, -.7, -.7]);
  assert.deepEqual(trace('return'), [.7, -.7, .7]);
  assert.deepEqual(heavy, twistTuft(.7, 6, .23));
});

test('B04 quarter turn retains distinct bundle depths and stays in the contact envelope', () => {
  const quarter = twistFrame('return', .305);
  const projected = [];
  for (let group = 0; group < 9; group++) {
    const u = (group - 4) / 4.1;
    const { depth } = twistTuft(u, group, .37);
    projected.push(projectTuft(u, depth, quarter));
    for (let i = 0; i <= 100; i++) {
      const p = projectTuft(u, depth, twistFrame('return', i / 100));
      assert.ok(Math.abs(p) <= 1);
      assert.ok(Math.abs(p - projectTuft(u, depth, twistFrame('return', 1 - i / 100))) < 1e-12);
    }
  }
  assert.ok(Math.min(...projected) < -.25 && Math.max(...projected) > .25);
});
