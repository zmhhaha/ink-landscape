import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { makeBankBalance } from '../examples/integrated-balance.mjs';

test('Songwind balances real bank strokes in place and preserves both original contact budgets', () => {
  const file = new URL('../works/songwind/layers.json.gz', import.meta.url);
  const scene = new Map(JSON.parse(gunzipSync(readFileSync(file)))).get('pine bank');
  const original = structuredClone(scene);
  const { balanced, guide, pools } = makeBankBalance(scene);
  assert.deepEqual(scene, original);
  assert.deepEqual(guide.map(p => [p.x, p.y]), [[157,975], [198,916], [251,915], [295,944], [284,988]]);
  assert.deepEqual(pools.map(ids => ids.length), [94, 80]);
  const expected = new Set(pools.flat());
  assert.equal(balanced.marks.length, scene.marks.length);
  for (const [i, mark] of original.marks.entries()) {
    const next = balanced.marks[i];
    if (!expected.has(mark.id)) assert.equal(next, scene.marks[i]);
    else assert.deepEqual(next, { ...mark, opacity: next.opacity });
  }
  for (const ids of pools) {
    let before = 0, after = 0, donated = 0;
    for (const [i, mark] of original.marks.entries()) {
      if (!ids.includes(mark.id)) continue;
      const samples = sampleBrushContact(mark);
      let mass = 0;
      for (let j = 1; j < samples.length; j++) {
        const a = samples[j - 1], b = samples[j];
        mass += (b.distance - a.distance) * (a.halfWidth * a.inkLoad + b.halfWidth * b.inkLoad);
      }
      const next = balanced.marks[i].opacity;
      before += mass * mark.opacity;
      after += mass * next;
      donated += mass * Math.max(0, mark.opacity - next);
    }
    assert.ok(donated > 0);
    assert.ok(Math.abs(before - after) < before * 1e-10);
  }
});
