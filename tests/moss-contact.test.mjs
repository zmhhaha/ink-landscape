import test from 'node:test';
import assert from 'node:assert/strict';
import { renderCanvas, renderMossContactStudy } from '../dist/canvas.js';
import { createInkScene } from '../dist/core.js';
import { shapeMoss } from '../dist/moss-touch.js';

const modes = ['edge', 'tufts', 'both'];
const builder = createInkScene({ width: 48, height: 32, seed: 92 });
const initial = builder.stroke([
  { x: 12, y: 16, pressure: .045 }, { x: 18, y: 15, pressure: 1 }, { x: 26, y: 16, pressure: .05 },
], { seed: 18, width: 5.3, opacity: .76, dryness: .4, smoothing: 'catmull-rom', start: 1, duration: 2 });
const [dot] = shapeMoss([initial]);
const scene = { ...builder.snapshot(), marks: [{ ...dot, dryness: .4 }] };

// Record filled paths separately so a tuft change cannot hide a changed body.
function draw(input, mode, time = 3) {
  const fills = [];
  let path = [];
  const ctx = new Proxy({ canvas: { width: 384, height: 256 } }, {
    get(target, key) {
      if (key in target) return target[key];
      return (...args) => {
        for (const n of args) if (typeof n === 'number') assert.ok(Number.isFinite(n));
        if (key === 'beginPath') path = [];
        if (key === 'moveTo' || key === 'lineTo' || key === 'quadraticCurveTo') path.push(args);
        if (key === 'fill') fills.push({ path, ink: target.fillStyle, alpha: target.globalAlpha });
      };
    },
  });
  const render = mode ? renderMossContactStudy : renderCanvas;
  const stats = render(ctx, input, { time, paperTexture: 0 }, mode);
  return { fills, stats };
}

test('moss edge and tuft studies isolate body shape from fibre contact', () => {
  const [body, ...fibres] = draw(scene).fills;
  const [rounded, ...edgeFibres] = draw(scene, 'edge').fills;
  const [unchanged, ...broken] = draw(scene, 'tufts').fills;
  const [combined, ...bothFibres] = draw(scene, 'both').fills;
  assert.ok(fibres.length && edgeFibres.length && broken.length && bothFibres.length);
  assert.notDeepEqual(rounded.path, body.path);
  assert.deepEqual(unchanged, body);
  assert.deepEqual(combined, rounded);
  assert.notDeepEqual(broken.map(f => f.path), fibres.map(f => f.path));
  assert.notDeepEqual(bothFibres.map(f => f.path), edgeFibres.map(f => f.path));
});

test('moss contacts replay JSON and absolute seeks without affecting the source or ordinary rendering', () => {
  const input = structuredClone(scene);
  const ordinary = draw(input);
  for (const mode of modes) {
    assert.equal(draw(input, mode, 1).stats.visibleMarks, 0);
    const partial = draw(input, mode, 2);
    const completed = draw(input, mode);
    assert.equal(partial.stats.strokeCount, 1);
    assert.deepEqual(completed.stats, ordinary.stats);
    assert.notDeepEqual(partial.fills, completed.fills);
    const copy = JSON.parse(JSON.stringify(input));
    assert.deepEqual(draw(copy, mode, 2), partial);
    assert.deepEqual(draw(copy, mode), completed);
  }
  assert.deepEqual(input, scene);
  assert.deepEqual(draw(input), ordinary);
});

test('moss contact modes reject invalid input and leave unrelated marks alone', () => {
  for (const mode of [undefined, null, 'all', 'feibai']) {
    assert.throws(() => renderMossContactStudy(null, scene, {}, mode), RangeError);
  }
  const wash = builder.wash([{ x: 5, y: 5 }, { x: 38, y: 8 }, { x: 20, y: 24 }]);
  const input = { ...scene, marks: [wash, { ...initial, nib: 'flat' }, { ...dot, nib: 'round' },
    { ...dot, brush: { version: 1, controls: [{ at: 0, side: .45 }, { at: 1, side: .1 }] } }] };
  const ordinary = draw(input);
  assert.equal(ordinary.stats.visibleMarks, 4);
  for (const mode of modes) assert.deepEqual(draw(input, mode), ordinary);
});
