import test from 'node:test';
import assert from 'node:assert/strict';
import { edgeSpread, exchangeInk } from '../dist/brush-mixing.js';

test('neighboring ink exchange uses the same starting state on both sides', () => {
  const loads = Object.freeze([1, 0, 0, 0]);
  assert.deepEqual(exchangeInk([1, 2, 1, 1], loads), [.75, .125, 0, 0]);
  assert.deepEqual(exchangeInk([2, 1, 3], [.5, .5, .5]), [.5, .5, .5]);
  assert.throws(() => exchangeInk([0], [.4]), RangeError);
  assert.throws(() => exchangeInk([1], []), RangeError);
  assert.throws(() => exchangeInk([1], [1.1]), RangeError);
});

test('unequal tuft widths conserve ink, stay bounded and mirror when reversed', () => {
  const widths = [.37, 1.58, 1.12, .41, .53, 1.07, .71];
  const total = values => values.reduce((sum, v, i) => sum + widths[i] * v, 0);
  for (const loads of [[0, 1, 0, 1, 0, 1, 0], [.01, .11, .18, .62, .8, .9, 1]]) {
    const mixed = exchangeInk(widths, loads);
    const reverse = exchangeInk([...widths].reverse(), [...loads].reverse()).reverse();
    assert.ok(Math.abs(total(mixed) - total(loads)) < 1e-12);
    assert.ok(mixed.every((v, i) => v >= 0 && v <= 1 && Math.abs(v - reverse[i]) < 1e-12));
  }
});

test('wet edge spread never creates contact or expands beyond the existing wet region', () => {
  assert.equal(edgeSpread(0, 4, 5), 0);
  assert.equal(edgeSpread(2, 1, 3), 0);
  assert.equal(edgeSpread(2, -1, 3), 0);
  assert.equal(edgeSpread(2, 8, -3), 0);
  assert.equal(edgeSpread(2, 8, -1.5), .5);
  assert.equal(edgeSpread(2, 2.5, 4), .5);
  assert.ok(edgeSpread(2, 7, 3) > 0 && edgeSpread(2, 7, 3) < 2);
});
