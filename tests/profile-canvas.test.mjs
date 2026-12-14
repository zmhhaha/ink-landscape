import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createInkScene } from '../dist/core.js';
import { renderCanvas } from '../dist/entrypoints/canvas.js';
import { renderFeibaiStudy, renderMossContactStudy } from '../dist/canvas.js';

function record(scene, profile, time = 3, draw = renderCanvas) {
  const hash = createHash('sha256');
  let fills = 0;
  const ctx = new Proxy({ canvas: { width: 512, height: 240 } }, {
    get(target, key) {
      if (key in target) return target[key];
      return (...args) => {
        if (key === 'fill') fills++;
        for (const n of args) if (typeof n === 'number') assert.ok(Number.isFinite(n));
        hash.update(JSON.stringify([key, ...args]));
      };
    },
    set(target, key, value) {
      hash.update(JSON.stringify([key, value]));
      target[key] = value;
      return true;
    },
  });
  const stats = draw(ctx, scene, { time, profile, paperTexture: 0 });
  return { stats, fills, digest: hash.digest('hex') };
}

const control = { version: 1, controls: [] };
function stroke(options = {}, points = [[10, 24, .2], [76, 61, 1], [224, 24, .1]]) {
  const scene = createInkScene({ width: 256, height: 120, seed: 529 });
  scene.stroke(points.map(([x, y, pressure]) => ({ x, y, pressure })), {
    width: 15, dryness: .48, smoothing: 'catmull-rom', start: 1, duration: 2, ...options,
  });
  return scene.snapshot();
}

test('public canvas profile rejects invalid selections before painting and keeps classic as default', () => {
  const scene = stroke({ brush: control });
  for (const profile of [null, false, 'refine', '']) {
    assert.throws(() => renderCanvas(null, scene, { profile }), /profile/);
  }
  const original = record(scene);
  assert.deepEqual(record(scene, 'classic'), original);
  const refined = record(scene, 'refined');
  assert.deepEqual(refined.stats, original.stats);
  assert.notEqual(refined.digest, original.digest);
  assert.deepEqual(record(scene), original);
  assert.deepEqual(record(scene, 'refined'), refined);
});

test('ordinary dry sweeps and short flat contacts reuse their respective local treatments', () => {
  const sweep = stroke({ dryness: .75 });
  assert.deepEqual(record(sweep, 'refined'), record(sweep, undefined, 3, renderFeibaiStudy));
  assert.notDeepEqual(record(sweep), record(sweep, 'refined'));
  const points = [[22, 11, .2], [25, 12, .8], [29, 14, 1], [32, 15, .3], [37, 15, .05]];
  const flat = stroke({ nib: 'flat', tipAngle: 1.32, width: 5 }, points);
  const moss = (ctx, source, options) => renderMossContactStudy(ctx, source, options, 'both');
  assert.deepEqual(record(flat, 'refined'), record(flat, undefined, 3, moss));
  assert.notDeepEqual(record(flat), record(flat, 'refined'));
  points[2][2] = 0;
  const lifted = stroke({ nib: 'flat', tipAngle: 1.32, width: 5 }, points);
  assert.deepEqual(record(lifted), record(lifted, 'refined'));
});

test('refined does not reinterpret authored side strokes, narrow contours, or long flat strokes', () => {
  const side = { version: 1, controls: [{ at: .3, side: .6 }, { at: .8, side: 0 }] };
  for (const options of [{ brush: side }, { brush: control, width: 2 }, { nib: 'flat' }]) {
    const scene = stroke(options);
    assert.deepEqual(record(scene, 'refined'), record(scene));
  }
});

test('refined cannot restore ink at zero pressure or zero supply', () => {
  for (const zero of [{ pressure: 0 }, { inkLoad: 0 }]) {
    const brush = { ...control, controls: [{ at: 0, ...zero }, { at: 1, ...zero }] };
    for (const dryness of [0, .45, 1]) {
      const scene = stroke({ brush, dryness });
      assert.equal(record(scene, 'refined').fills, 0);
    }
  }
});

test('profile changes and absolute seeks respect mutable JSON and do not contaminate later draws', () => {
  const scene = stroke({ brush: control, dryness: .66 });
  const json = JSON.parse(JSON.stringify(scene));
  const partial = record(scene, 'refined', 2);
  const full = record(scene, 'refined');
  assert.equal(record(json, 'refined', .9).stats.visibleMarks, 0);
  assert.deepEqual(record(json, 'refined', 2), partial);
  assert.notDeepEqual(full, partial);
  assert.deepEqual(record(json, 'refined'), full);
  assert.deepEqual(json, scene);
  json.marks[0].points[1].x += 12;
  assert.notDeepEqual(record(json, 'refined'), full);
  assert.deepEqual(record(scene, 'refined', 2), partial);
});
