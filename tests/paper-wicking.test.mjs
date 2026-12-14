import test from 'node:test';
import assert from 'node:assert/strict';
import { createInkProcessDocument, rasterizeInkProcess, rasterizePaperStudy } from '../dist/ink-process.js';

const options = { width: 112, height: 76, seed: 1709, wetModel: 'settling-v1' };
const stroke = (x, y, u, v) => ({
  points: [{ x, y, pressure: .9 }, { x: u, y: v, pressure: .9 }],
  options: { width: 18, dryness: .1 },
});
const base = { id: 'base', strokes: [stroke(13, 38, 99, 38)], at: 0, dryAfter: 2, water: .92, concentration: .65 };
const cross = { ...base, id: 'cross', strokes: [stroke(55, 12, 57, 64)], at: .2, mode: 'wet-mix' };
const compile = layers => createInkProcessDocument(layers, options).result;
const render = layers => rasterizePaperStudy(compile(layers), { cellSize: 1 });
const sum = values => values.reduce((a, b) => a + b, 0);
const close = (a, b) => assert.ok(Math.abs(a - b) <= 2e-6 * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test('wet pigment reaches nearby bare paper, conserves mass and never frees bound ink', () => {
  for (const layer of [base, cross]) for (const cellSize of [1, 2]) {
    const input = compile([layer]);
    const before = rasterizeInkProcess(input, { cellSize });
    const after = rasterizePaperStudy(input, { cellSize });
    close(sum(after.density), sum(before.density));
    assert.ok(sum(after.settledDensity) > sum(before.settledDensity));
    assert.ok(after.density.some((value, i) => before.density[i] === 0 && value > 1e-4));
    for (const [i, value] of after.density.entries()) {
      assert.ok(after.mobileDensity[i] >= 0 && after.settledDensity[i] >= before.settledDensity[i]);
      close(value, after.mobileDensity[i] + after.settledDensity[i]);
      const x = (i % after.columns + .5) * cellSize, y = (Math.floor(i / after.columns) + .5) * cellSize;
      if (layer === base ? Math.abs(y - 38) > 22 : Math.abs(x - 56) > 22) assert.equal(value, 0);
    }
  }
});

test('wicking leaves the covered interior unchanged while wet and dry crossings remain distinct', () => {
  const wide = { ...base, strokes: [{ ...base.strokes[0], options: { width: 40, dryness: .08 } }] };
  const original = rasterizeInkProcess(compile([wide]), { cellSize: 1 });
  const single = render([wide]);
  for (let y = 34; y < 42; y++) for (let x = 24; x < 88; x++) {
    const i = y * single.columns + x;
    assert.ok(original.density[i] > 0);
    assert.equal(single.density[i], original.density[i]);
  }
  const dry = render([wide, { ...cross, at: 3 }]);
  const difference = at => render([wide, { ...cross, at }]).density.reduce(
    (total, value, i) => total + Math.abs(value - dry.density[i]), 0);
  const half = difference(1.2);
  assert.ok(difference(.15) > half && half > 0);
});

test('wet exchange remains local and strokes deposited after drying add independently', () => {
  const a = render([base]), b = render([cross]);
  const wet = render([base, cross]), dry = render([base, { ...cross, at: base.dryAfter }]);
  assert.equal(wet.interactions, 1);
  assert.equal(dry.interactions, 0);
  close(sum(wet.density), sum(a.density) + sum(b.density));
  let changed = 0;
  for (const [i, value] of wet.density.entries()) {
    close(dry.density[i], a.density[i] + b.density[i]);
    assert.ok(wet.settledDensity[i] + 1e-6 >= a.settledDensity[i]);
    if (Math.abs(value - dry.density[i]) < 1e-5) continue;
    changed++;
    assert.ok(Math.abs(i % wet.columns - 56) < 22 && Math.abs(Math.floor(i / wet.columns) - 38) < 22);
  }
  assert.ok(changed > 0);
});

test('clear water adds no ink or mobility to dried pigment; inactive paper leaves deposits alone', () => {
  const clear = { ...cross, concentration: 0 };
  assert.equal(sum(render([clear]).density), 0);
  const a = render([base]), later = render([base, { ...clear, at: 3 }]);
  close(sum(render([base, clear]).density), sum(a.density));
  assert.equal(sum(later.mobileDensity), 0);
  later.density.forEach((value, i) => close(value, a.density[i]));
  for (const patch of [{ water: 0 }, { dryAfter: 0 }]) {
    const input = compile([{ ...base, ...patch }]);
    assert.deepEqual(rasterizePaperStudy(input).density, rasterizeInkProcess(input).density);
  }
  const legacy = createInkProcessDocument([base, cross], { ...options, wetModel: undefined }).result;
  assert.deepEqual(rasterizePaperStudy(legacy), rasterizeInkProcess(legacy));
});

test('future events do not change the first stroke; JSON, seeking and baseline stay isolated', () => {
  const input = compile([base, cross]), json = JSON.parse(JSON.stringify(input));
  const original = rasterizeInkProcess(input), end = rasterizePaperStudy(input);
  assert.deepEqual(rasterizePaperStudy(input, { time: 0 }), rasterizePaperStudy(compile([base])));
  assert.equal(sum(rasterizePaperStudy(input, { time: -1 }).density), 0);
  assert.deepEqual(rasterizePaperStudy(input, { time: 3 }), end);
  assert.deepEqual(rasterizePaperStudy(json), end);
  assert.deepEqual(rasterizeInkProcess(input), original);
  assert.deepEqual(json, input);
});
