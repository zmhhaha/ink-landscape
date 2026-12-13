import test from 'node:test';
import assert from 'node:assert/strict';
import { dipLoad } from '../dist/canvas-contact.js';

test('B07 reversing the loaded side preserves initial ink even across uneven tuft widths', () => {
  for (const weights of [[1, 3, 2, 1, 5, 7, 2], [.35, 1.65, .8, .49, .76, 1.4, .81, .92]]) {
    const total = weights.reduce((sum, w) => sum + w, 0);
    let edge = -1, positive = 0, negative = 0;
    for (const width of weights) {
      const u = edge + width / total;
      edge += 2 * width / total;
      const b = dipLoad('positive', u, width / total), c = dipLoad('negative', u, width / total);
      assert.equal(dipLoad('even', u, width / total), .5);
      assert.ok(b > 0 && b < 1 && c > 0 && c < 1);
      assert.equal(Math.sign(b - c), Math.sign(u));
      assert.ok(Math.abs(b + c - 1) < 1e-12);
      positive += b * width;
      negative += c * width;
    }
    assert.ok(Math.abs(positive - total / 2) < 1e-12);
    assert.ok(Math.abs(negative - total / 2) < 1e-12);
  }
});
