import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { bark, pushDocuments, pushSample, reverseBark, ridge } from '../examples/brush-push.mjs';

test('B05 changes contact only in the selected interval, never the tip, time or direction', () => {
  for (const sample of [ridge, bark, reverseBark]) {
    const docs = pushSample(sample);
    assert.deepEqual(pushSample(sample), docs);
    const [base, middle, later] = docs.map(doc => sampleBrushContact(doc.result));
    for (const [trace, from, to] of [[middle, .22, .64], [later, .39, .81]]) {
      assert.equal(trace.length, base.length);
      let presses = 0, slips = 0;
      trace.forEach((point, i) => {
        const t = point.distance / trace.at(-1).distance;
        const original = base[i];
        assert.deepEqual([point.x, point.y, point.distance], [original.x, original.y, original.distance]);
        if (t <= from || t >= to) assert.deepEqual(point, original);
        if (point.pressure > original.pressure + .05) presses++;
        if (point.pressure < original.pressure - .05) slips++;
      });
      assert.ok(presses > 2 && slips > 2);
    }
    for (const { result } of docs) {
      assert.deepEqual(result.points, docs[0].result.points);
      assert.equal(result.duration, 2);
      assert.deepEqual(sampleBrushContact(JSON.parse(JSON.stringify(result))), sampleBrushContact(result));
    }
  }
});

test('B05 exposes editable, non-periodic controls, preserving lifts and control count limits', () => {
  const path = [{ x: 0, y: 0, pressure: 0 }, { x: 3500, y: 0, pressure: 0 }];
  const options = { width: 20, seed: 22 };
  const [, pushed] = pushDocuments(path, options, [[.1, .9]]);
  const controls = pushed.result.brush.controls;
  assert.ok(controls.length <= 128);
  const peaks = controls.filter(p => p.pressure > .8);
  assert.ok(new Set(peaks.slice(1).map((p, i) => (p.at - peaks[i].at).toFixed(3))).size >= 3);
  assert.ok(sampleBrushContact(pushed.result).every(p => p.halfWidth === 0));
  assert.throws(() => pushDocuments(path, options, [[.7, .1]]), RangeError);
});
