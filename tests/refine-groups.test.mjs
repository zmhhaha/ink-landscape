import test from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { createInkScene } from '../dist/core.js';
import { contactOverlap, reserveBand } from '../dist/brush-balance.js';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { redistributeGroups } from '../dist/refine-groups.js';
import { makeBankBalance } from '../examples/integrated-balance.mjs';

test('only crowded secondary contacts donate, and never to the reserve', () => {
  const builder = createInkScene({ width: 120, height: 80, seed: 81 });
  for (const [id, y, opacity] of [['lead', 10, 1], ['second', 10, .6], ['free', 32, .4], ['hidden', 10, 0]]) {
    builder.stroke([{ x: 2, y }, { x: 40, y }], { id, width: 4, opacity });
  }
  const scene = builder.snapshot();
  const pool = scene.marks.map(m => m.id);
  const run = ids => redistributeGroups(scene, [ids], [{ x: 0, y: 10 }, { x: 55, y: 10 }], 4);
  const result = run(pool);
  assert.deepEqual(result, run([...pool].reverse()));
  assert.equal(result.marks[0], scene.marks[0]);
  assert.ok(result.marks[1].opacity < .6 && result.marks[2].opacity > .4);
  assert.equal(result.marks[3], scene.marks[3]);
  assert.equal(run(pool.slice(0, 2)), scene);
  assert.throws(() => run([...pool, 'lead']), RangeError);
  assert.throws(() => run(['missing']), RangeError);
});

test('Songwind keeps order, geometry, dominant strokes and separate stone/grass budgets', () => {
  const url = new URL('../works/songwind/layers.json.gz', import.meta.url);
  const scene = new Map(JSON.parse(gunzipSync(readFileSync(url)))).get('pine bank');
  const { balanced, pools, guide, radius } = makeBankBalance(scene);
  const before = structuredClone(balanced);
  const after = redistributeGroups(balanced, pools, guide, radius);
  const inside = reserveBand(guide, radius);
  assert.deepEqual(balanced, before);
  assert.deepEqual(after, redistributeGroups(JSON.parse(JSON.stringify(before)), pools, guide, radius));
  for (const [i, mark] of balanced.marks.entries()) {
    if (!pools.some(ids => ids.includes(mark.id))) assert.equal(after.marks[i], mark);
  }
  for (const pool of pools) {
    let lead, change = 0, gained = 0;
    for (const [i, mark] of balanced.marks.entries()) {
      if (!pool.includes(mark.id)) continue;
      const next = after.marks[i];
      const { weight, overlap } = contactOverlap(sampleBrushContact(mark), inside);
      const mass = weight * mark.opacity;
      if (!lead || mass > lead.mass) lead = { mass, i };
      assert.deepEqual(next, { ...mark, opacity: next.opacity });
      assert.ok(next.opacity >= 0 && next.opacity <= 1);
      if (overlap) assert.ok(next.opacity <= mark.opacity);
      const delta = weight * (next.opacity - mark.opacity);
      change += delta;
      gained += Math.max(0, delta);
    }
    assert.equal(after.marks[lead.i], balanced.marks[lead.i]);
    assert.ok(gained > 0 && Math.abs(change) < 1e-8);
  }
});
