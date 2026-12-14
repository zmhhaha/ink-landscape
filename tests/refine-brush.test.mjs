import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { depleteBrushInk } from '../dist/brush-depletion.js';
import { reboundHalfWidths } from '../dist/brush-rebound.js';
import { brokenContact, cushionPeak, feedBrushCore, seatTufts } from '../dist/refine-brush.js';
import { renderRefinedBrushStudy } from '../dist/canvas.js';
import { reboundSamples, reboundScene } from '../examples/brush-rebound-fixtures.mjs';
import { depletionSamples, depletionScene } from '../examples/brush-depletion-fixtures.mjs';
import { brushStudies } from '../examples/refine-brush.mjs';

test('peak cushioning distinguishes a short press from a held one and respects lifts', () => {
  function peak(pressure) {
    const mark = reboundScene(reboundSamples[0], pressure).marks[0];
    const samples = sampleBrushContact(mark);
    return cushionPeak(samples, mark.width)[samples.findIndex(p => p.distance >= .42 * samples.at(-1).distance)];
  }
  assert.ok(peak(.15) < peak(1));
  const mark = reboundScene(reboundSamples[1], .15).marks[0];
  const samples = sampleBrushContact(mark);
  const widths = cushionPeak(samples, mark.width);
  assert.ok(samples.every((s, i) => s.halfWidth ? widths[i] > 0 : widths[i] === 0));
});

test('short fragments seat on their own edge while long gaps remain', () => {
  const line = Array.from({ length: 10 }, (_, x) => ({ x, y: 5, distance: x, nx: 0, ny: 1, left: 1, right: 1 }));
  const core = line.map(p => ({ ...p, y: 0, left: 2, right: 2 }));
  assert.deepEqual(seatTufts(line, core, 6), line);
  const short = line.slice(0, 3);
  assert.ok(seatTufts(short, core.slice(0, 3), 6).every(p => p.y === 3));
  assert.deepEqual(seatTufts(short, core.map(p => ({ ...p, left: 0 })), 6), short);
});

test('dry contact can open and close gaps without changing a wet pass', () => {
  assert.equal(brokenContact(.5, .48, 0, 0), .5);
  assert.ok(brokenContact(.5, .75, 0, 0) < .5);
  assert.ok(brokenContact(.5, .75, 1, 1) > .5);
});

test('held ink feeds the late stroke without exceeding the initial budget', () => {
  for (const k of [0, 2, 3]) {
    const mark = depletionScene(depletionSamples[k], .98).marks[0];
    const samples = sampleBrushContact(mark);
    const widths = reboundHalfWidths(samples, mark.width);
    const source = samples.map((p, i) => ({ ...p, halfWidth: widths[i] }));
    const original = depleteBrushInk(source, mark.width, 'core');
    const fed = feedBrushCore(source, original);
    if (k === 2) { assert.deepEqual(fed, original); continue; }
    let balance = 0, tail = 0;
    fed.forEach((s, i) => {
      const weight = s.halfWidth * ((fed[i + 1] ?? s).distance - (fed[i - 1] ?? s).distance);
      const extra = (s.inkLoad - original[i].inkLoad) * weight;
      assert.ok(s.inkLoad >= 0 && s.inkLoad <= source[i].inkLoad);
      balance += extra;
      assert.ok(balance < 1e-8);
      if (s.distance > .6 * fed.at(-1).distance) tail += extra;
    });
    assert.ok(tail > 0);
  }
});

test('brush comparisons have distinct, repeatable, finite paths', () => {
  assert.throws(() => renderRefinedBrushStudy(null, null, {}, 'invalid'), RangeError);
  for (const item of brushStudies) {
    const draw = revised => {
      const paths = [];
      const ctx = new Proxy({ canvas: item }, { get(target, key) {
        if (key in target) return target[key];
        return (...args) => {
          if (key !== 'lineTo') return;
          assert.ok(args.every(Number.isFinite));
          assert.ok(args[1] >= 0 && args[1] <= 210);
          paths.push(...args);
        };
      } });
      item.draw(ctx, revised);
      return paths;
    };
    const old = draw(false), revised = draw(true);
    assert.notDeepEqual(revised, old);
    assert.deepEqual(draw(true), revised);
    assert.deepEqual(draw(false), old);
  }
});
