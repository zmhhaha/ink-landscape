import test from 'node:test';
import assert from 'node:assert/strict';
import { brushRhythmAt } from '../dist/brush-rhythm.js';

const mark = Object.freeze({ start: 2, duration: 4 });
const accelerate = { kind: 'accelerate', from: .25, to: .75 };
const pause = { kind: 'pause', from: .25, to: .5 };

test('B08 changes only the chosen interval, increasing speed without moving either endpoint', () => {
  const at = time => brushRhythmAt(mark, time, accelerate);
  for (const t of [0, 2, 2.5, 3, 5, 5.5, 6, 9]) assert.deepEqual(at(t), brushRhythmAt(mark, t));
  const first = at(4);
  assert.equal(first.progress, .425);
  assert.equal(first.time, 3.7);
  const points = [3, 3.5, 4, 4.5, 5].map(t => at(t).progress);
  const steps = points.slice(1).map((p, i) => p - points[i]);
  assert.ok(steps.every((s, i) => s > 0 && (!i || steps[i - 1] < s)));
  assert.deepEqual(at(4), first);
});

test('B09 holds one exact source time then resumes continuously; random seeks have no history', () => {
  const at = time => brushRhythmAt(mark, time, pause);
  for (const t of [4, 3.2, 3.8, 3]) assert.deepEqual(at(t), { progress: .25, time: 3 });
  assert.ok(at(3 - 1e-6).progress < .25);
  assert.ok(at(4 + 1e-6).progress > .25 && at(4 + 1e-6).progress < .250001);
  assert.deepEqual(at(6), { progress: 1, time: 6 });
  assert.deepEqual(at(3.5), { progress: .25, time: 3 });
});

test('both timelines preserve duration-zero strokes, JSON replay and monotonic bounded progress', () => {
  const instant = { start: 2, duration: 0 };
  for (const profile of [pause, accelerate]) {
    assert.deepEqual(brushRhythmAt(instant, 1, profile), { progress: 0, time: 1 });
    assert.deepEqual(brushRhythmAt(instant, 2, profile), { progress: 1, time: 2 });
    let previous = 0;
    for (let i = 0; i <= 800; i++) {
      const t = i / 100;
      const frame = brushRhythmAt(mark, t, profile);
      assert.ok(frame.progress >= previous && frame.progress <= 1);
      assert.deepEqual(brushRhythmAt(mark, t, JSON.parse(JSON.stringify(profile))), frame);
      previous = frame.progress;
    }
  }
});

test('invalid timing, unavailable resume time and reversed intervals are rejected', () => {
  for (const profile of [{ ...pause, to: 1 }, { ...pause, from: -.1 }, { ...pause, kind: 'other' },
    { ...accelerate, to: 0 }, { ...accelerate, from: NaN }, { ...accelerate, to: 1.1 }]) {
    assert.throws(() => brushRhythmAt(mark, 0, profile), RangeError);
  }
  assert.throws(() => brushRhythmAt(mark, Infinity, pause), TypeError);
  assert.throws(() => brushRhythmAt({ start: 0, duration: -1 }, 1, pause), RangeError);
});
