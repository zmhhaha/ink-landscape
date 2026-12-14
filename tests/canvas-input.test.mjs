import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  renderCanvas, renderCohesionStudy, renderDepletionStudy, renderDipStudy, renderFeibaiStudy, renderMixStudy,
  renderIntegratedStudy, renderCoreReserveStudy, renderPressureReleaseStudy, renderReboundStudy, renderTuftStudy, renderTwistStudy,
} from '../dist/canvas.js';
import { joinedCenter, releaseHalfWidths, tuftContact, tuftOffset, tuftRelease } from '../dist/canvas-contact.js';
import { sampleBrushContact } from '../dist/brush-contact.js';
import { createInkScene } from '../dist/core.js';
import { createBrushDocument } from '../dist/brush-document.js';
import { depletionSamples, depletionScene } from '../examples/brush-depletion-fixtures.mjs';
import { pressureSamples } from '../examples/pressure-release-fixtures.mjs';

const stroke = {
  kind: 'stroke', id: 'stroke-1', ink: '#171b18', opacity: 0.8,
  width: 9, dryness: 0.6, nib: 'flat', tipAngle: 0.6, seed: 37,
  points: [{ x: 10, y: 10, pressure: 0.2 }, { x: 40, y: 23, pressure: 1 }, { x: 76, y: 58, pressure: 0.1 }],
  start: 1, duration: 2,
};
const wash = {
  kind: 'wash', id: 'wash-1', ink: '#171b18', opacity: 0.2,
  seed: 83, start: 0, duration: 0, roughness: 0.3, passes: 3,
  outline: [{ x: 10, y: 5 }, { x: 80, y: 10 }, { x: 65, y: 72 }, { x: 5, y: 50 }],
};
const scene = { version: 1, width: 100, height: 80, seed: 12, background: '#eee9dc', marks: [wash, stroke] };

function context() {
  const calls = [];
  const stack = [];
  const state = {
    fillStyle: '#aabbcc', globalAlpha: 0.4, globalCompositeOperation: 'multiply',
    shadowBlur: 7, shadowOffsetX: 2, shadowOffsetY: 3, filter: 'blur(2px)',
    transform: [1, 0, 0, 1, 11, 13],
  };
  const initial = structuredClone(state);
  const target = { canvas: { width: 200, height: 160 }, calls, state, initial };
  const ctx = new Proxy(target, {
    get(object, property) {
      if (property in object) return object[property];
      if (property in state) return state[property];
      if (property === 'save') return () => { stack.push(structuredClone(state)); calls.push(['save']); };
      if (property === 'restore') return () => {
        assert.ok(stack.length, 'balanced Canvas save/restore');
        Object.assign(state, stack.pop());
        calls.push(['restore']);
      };
      if (property === 'setTransform') return (...args) => { state.transform = args; calls.push(['setTransform', ...args]); };
      return (...args) => {
        if (object.failOn === property) throw new Error('simulated Canvas failure');
        for (const argument of args) if (typeof argument === 'number') assert.ok(Number.isFinite(argument));
        calls.push([property, ...args]);
      };
    },
    set(object, property, value) {
      if (property in state) state[property] = value;
      else object[property] = value;
      calls.push(['set', property, value]);
      return true;
    },
  });
  return ctx;
}

test('absolute timing shows instant marks at their start and hides unrevealed paths', () => {
  assert.deepEqual(renderCanvas(context(), scene, { time: -1, paperTexture: 0 }), {
    visibleMarks: 0, strokeCount: 0, washCount: 0,
  });
  assert.deepEqual(renderCanvas(context(), scene, { time: 0, paperTexture: 0 }), {
    visibleMarks: 1, strokeCount: 0, washCount: 1,
  });
  assert.equal(renderCanvas(context(), scene, { time: 1, paperTexture: 0 }).strokeCount, 0);
  assert.equal(renderCanvas(context(), scene, { time: 1.001, paperTexture: 0 }).strokeCount, 1);
  assert.equal(renderCanvas(context(), scene).visibleMarks, 2);
});

test('seeking backwards reproduces the same drawing commands and leaves scene data unchanged', () => {
  for (const smoothing of ['linear', 'catmull-rom']) {
    const input = { ...scene, marks: [wash, { ...stroke, smoothing }] };
    const before = structuredClone(input);
    const ctx = context();
    renderCanvas(ctx, input, { time: 1.5 });
    const first = [...ctx.calls];
    ctx.calls.length = 0;
    renderCanvas(ctx, input, { time: 3 });
    ctx.calls.length = 0;
    renderCanvas(ctx, JSON.parse(JSON.stringify(input)), { time: 1.5 });
    assert.deepEqual(ctx.calls, first, smoothing);
    assert.deepEqual(input, before);
    assert.deepEqual(ctx.state, ctx.initial);
  }
});

function sceneCommands(render, input, time = 2) {
  const ctx = context();
  render(ctx, input, { time, paperTexture: 0 });
  assert.deepEqual(ctx.state, ctx.initial);
  return ctx.calls;
}

test('the internal feibai study changes dry wide contact without changing paint or polluting legacy replay', () => {
  const builder = createInkScene({ width: 560, height: 240, seed: 261119 });
  builder.stroke([{ x: 60, y: 120, pressure: .85 }, { x: 500, y: 120, pressure: .85 }],
    { seed: 261119, width: 36, dryness: .9, opacity: .94, duration: 2 });
  const input = builder.snapshot(), json = JSON.parse(JSON.stringify(input));
  const original = sceneCommands(renderCanvas, input);
  // Pre-study straight stroke, rounded to 0.001 scene units to ignore floating-point noise.
  const path = calls => calls.filter(([op]) => op === 'moveTo' || op === 'lineTo')
    .map(([op, x, y]) => [op, Math.round(x * 1000), Math.round(y * 1000)]);
  assert.equal(createHash('sha256').update(JSON.stringify(path(original))).digest('hex'),
    '431339180881bad0b9cf7e70fb537ee463fc92a56ca69acb6d171a5502ef1640');
  const partial = sceneCommands(renderFeibaiStudy, input, 1.25);
  const candidate = sceneCommands(renderFeibaiStudy, input);
  assert.notDeepEqual(path(candidate), path(original));
  const paint = calls => calls.filter(([op]) => op === 'set');
  assert.deepEqual(paint(candidate), paint(original));
  assert.notDeepEqual(partial, candidate);
  assert.deepEqual(sceneCommands(renderCanvas, input), original);
  assert.deepEqual(sceneCommands(renderFeibaiStudy, input, 1.25), partial);
  assert.deepEqual(sceneCommands(renderFeibaiStudy, json), candidate);
  assert.deepEqual(json, input);
});

test('feibai leaves wet strokes, thin strokes, controlled contact and washes untouched', () => {
  const wide = { ...stroke, width: 36, dryness: .9 };
  const controlled = createBrushDocument(stroke.points, { width: 36, dryness: .9, seed: 37 }).result;
  for (const mark of [{ ...wide, dryness: .1 }, { ...wide, width: 2 }, controlled, wash]) {
    const input = { ...scene, marks: [mark] };
    assert.deepEqual(sceneCommands(renderFeibaiStudy, input, 3), sceneCommands(renderCanvas, input, 3));
  }
});

test('feibai preserves light lifts even when a reveal ends between two samples', () => {
  const builder = createInkScene({ width: 560, height: 240, seed: 261119 });
  builder.stroke([{ x: 60, y: 120, pressure: .2 }, { x: 500, y: 120, pressure: .2 }],
    { seed: 261119, width: 36, dryness: .74, duration: 2 });
  const input = builder.snapshot();
  for (const t of [1.25, .21, .73, 2]) {
    assert.deepEqual(sceneCommands(renderFeibaiStudy, input, t), sceneCommands(renderCanvas, input, t));
  }
});

test('public entrypoints expose only the default Canvas renderer for scenes', async () => {
  for (const api of [await import('../dist/index.js'), await import('../dist/entrypoints/canvas.js')]) {
    assert.equal(api.renderCanvas, renderCanvas);
    assert.equal('renderFeibaiStudy' in api, false);
    assert.equal('renderTuftStudy' in api, false);
    assert.equal('renderTwistStudy' in api, false);
    assert.equal('renderDipStudy' in api, false);
    assert.equal('renderMixStudy' in api, false);
    assert.equal('renderDepletionStudy' in api, false);
    assert.equal('renderCohesionStudy' in api, false);
    assert.equal('renderIntegratedStudy' in api, false);
    assert.equal('renderCoreReserveStudy' in api, false);
  }
});

test('release spread follows the authored press, lags over distance and resets on lift', () => {
  const [arch, , , lift] = pressureSamples();
  for (const { scene } of [arch, lift]) {
    const mark = scene.marks[0];
    const samples = sampleBrushContact(mark);
    const widths = releaseHalfWidths(samples, mark.width);
    assert.deepEqual(samples, sampleBrushContact(mark));
    for (const [i, sample] of samples.entries()) {
      const { distance, halfWidth } = sample;
      assert.ok(widths[i] >= halfWidth && widths[i] <= 1.25 * halfWidth);
      if (scene === arch.scene ? distance <= 220 : distance <= 110 || distance >= 220) {
        assert.equal(widths[i], halfWidth);
      }
    }
    const at = distance => widths[samples.findIndex(s => s.distance === distance)];
    if (scene === arch.scene) {
      assert.equal(at(220), 18);
      assert.ok(at(330) > at(110));
      assert.equal(at(440), 0);
    } else {
      assert.equal(at(220), 0);
    }
  }
});

const pressureRenderers = [renderPressureReleaseStudy, renderReboundStudy];

test('pressure studies isolate both cache orders and replay absolute times on JSON', () => {
  const first = pressureSamples()[0].scene;
  const a = sceneCommands(renderCanvas, first);
  const [b, c] = pressureRenderers.map(render => sceneCommands(render, first));
  assert.notDeepEqual(b, a);
  assert.notDeepEqual(c, a);
  assert.notDeepEqual(c, b);
  assert.deepEqual(sceneCommands(renderCanvas, first), a);
  assert.deepEqual(sceneCommands(renderPressureReleaseStudy, first), b);
  for (const [render, expected] of [[renderPressureReleaseStudy, b], [renderReboundStudy, c]]) {
    const fresh = pressureSamples()[0].scene, json = JSON.parse(JSON.stringify(first));
    assert.deepEqual(sceneCommands(render, fresh), expected);
    assert.deepEqual(sceneCommands(renderCanvas, fresh), a);
    const late = sceneCommands(render, first, 1.5);
    assert.notDeepEqual(sceneCommands(render, first, .5), late);
    assert.deepEqual(sceneCommands(render, first, 1.5), late);
    assert.deepEqual(sceneCommands(render, json, 1.5), late);
  }
});

test('pressure studies preserve constant pressure, pure presses, side contact, ordinary strokes and washes', () => {
  const [arch, constant, press] = pressureSamples();
  const side = structuredClone(arch.scene);
  // Side contact only at the beginning still excludes the entire stroke.
  side.marks[0].brush.controls[0].side = .4;
  for (const input of [constant.scene, press.scene, side, scene]) {
    const original = sceneCommands(renderCanvas, input, 3);
    for (const render of pressureRenderers) assert.deepEqual(sceneCommands(render, input, 3), original);
  }
});

test('pressure release re-evaluates mutable JSON controls after editing and undo', () => {
  const input = pressureSamples()[3].scene, json = JSON.parse(JSON.stringify(input));
  const replay = source => sceneCommands(renderPressureReleaseStudy, source);
  const original = replay(input);
  assert.deepEqual(replay(json), original);
  const peak = json.marks[0].brush.controls.find(control => control.at === .25);
  const before = peak.pressure;
  peak.pressure = .6;
  const edited = replay(json);
  assert.notDeepEqual(edited, original);
  assert.deepEqual(edited, replay(structuredClone(json)));
  peak.pressure = before;
  assert.deepEqual(replay(json), original);
  assert.deepEqual(json, input);
});

test('pressure studies are not exported by public entrypoints', async () => {
  for (const api of [await import('../dist/index.js'), await import('../dist/entrypoints/canvas.js')]) {
    assert.equal('renderPressureReleaseStudy' in api, false);
    assert.equal('renderReboundStudy' in api, false);
  }
});

test('tufts stay on their own side, spread in order and close back over the same distance', () => {
  assert.equal(tuftOffset(0, .3, 0, true), 0);
  const inner = tuftOffset(.25, 0, 0, false), outer = tuftOffset(.9, 0, 0, false);
  assert.ok(inner > 0 && inner < outer && outer < .9);
  assert.notEqual(inner / .25, outer / .9);
  for (const shift of [-.035, 0, .035]) {
    const positions = [0, .1, .24, .36, .5, .64, .76, .9, 1].map(t => {
      const value = tuftOffset(.9, t, shift, true);
      assert.equal(tuftOffset(-.9, t, shift, true), -value);
      assert.ok(value >= outer && value <= .9);
      return value;
    });
    assert.deepEqual(positions.slice(0, 2), [outer, outer]);
    assert.deepEqual(positions.slice(-2), [outer, outer]);
    assert.equal(positions[4], .9);
    assert.ok(positions[2] < positions[3] && positions[5] > positions[6]);
  }
});

test('outer groups open and close in order, with no movement at the core or ends', () => {
  for (const count of [7, 8, 9]) for (const reach of [.1, .4]) {
    const run = (group, shift) => {
      const active = [];
      for (let i = 0; i <= 1000; i++) {
        const release = tuftRelease(group, count, i / 1000, shift, reach);
        assert.ok(release >= 0 && release <= 1);
        if (release) active.push(i);
      }
      return active;
    };
    for (let group = 2; group < count - 2; group++) assert.deepEqual(run(group, 0), []);
    for (const rank of [0, 1]) for (const shift of [-.035, .035]) {
      const first = run(rank, shift), second = run(count - 1 - rank, -shift);
      assert.ok(first[0] > 150 && first[0] < second[0]);
      assert.ok(second.at(-1) < 850 && second.at(-1) > first.at(-1));
      assert.ok(first.length <= Math.ceil(2000 * reach));
    }
  }
});

test('gathered fibers follow their own ink edge and never cross the brush axis', () => {
  for (const sign of [-1, 1]) {
    const center = (edge, release) => sign * joinedCenter(sign * 12, edge, 20, release);
    assert.ok(center(7, 0) >= 7 && center(7, 0) < 8);
    assert.ok(center(7, 0) < center(9, 0));
    assert.equal(center(14, 0), 12);
    assert.equal(center(0, 0), 12);
    assert.ok(center(7, 1) > 12 && center(7, 1) <= 20);
    assert.ok(Math.abs(joinedCenter(sign * 1e-6, 7, 20, 1)) <= 2e-6);
  }
  assert.equal(joinedCenter(0, 0, 0, 1), 0);
});

function tuftScene(options = {}) {
  const points = [{ x: 30, y: 50, pressure: .8 }, { x: 350, y: 50, pressure: .8 }];
  const { result } = createBrushDocument(points, {
    axis: 'center', width: 42, dryness: .47, duration: 2, seed: 37, ...options,
  });
  return { ...scene, width: 380, height: 100, marks: [result] };
}

const tuftRenderers = ['wrapped', 'spread', 'joined', 'split-return', 'lift-together', 'lift-staggered'].map(mode =>
  (ctx, input, options) => renderTuftStudy(ctx, input, options, mode));

test('tuft layouts isolate their caches and replay from JSON at absolute times', () => {
  const input = tuftScene(), before = structuredClone(input);
  const original = sceneCommands(renderCanvas, input);
  const variants = tuftRenderers.map(render => {
    const candidate = sceneCommands(render, input);
    assert.notDeepEqual(candidate, original);
    assert.deepEqual(sceneCommands(renderCanvas, input), original);
    const fresh = tuftScene(), json = JSON.parse(JSON.stringify(input));
    assert.deepEqual(sceneCommands(render, fresh), candidate);
    assert.deepEqual(sceneCommands(renderCanvas, fresh), original);
    assert.deepEqual(sceneCommands(render, json), candidate);
    const late = sceneCommands(render, input, 1.5);
    assert.notDeepEqual(sceneCommands(render, input, .5), late);
    assert.deepEqual(sceneCommands(render, input, 1.5), late);
    assert.deepEqual(json, before);
    return candidate;
  });
  const [wrapped, spread, joined, split, together, staggered] = variants;
  assert.notDeepEqual(wrapped, spread);
  assert.notDeepEqual(joined, wrapped);
  assert.notDeepEqual(split, joined);
  assert.notDeepEqual(split, spread);
  assert.notDeepEqual(together, split);
  assert.notDeepEqual(staggered, split);
  assert.notDeepEqual(staggered, together);
  assert.deepEqual(input, before);
});

test('split and return moves only the middle of a joined stroke without adding paint', () => {
  const input = tuftScene({ dryness: .5 });
  const [, , joined, split] = tuftRenderers;
  const a = sceneCommands(joined, input), b = sceneCommands(split, input);
  assert.notDeepEqual(b, a);
  // On the horizontal fixture, x directly measures distance from the authored start.
  const [start, end] = input.marks[0].points;
  const margin = (end.x - start.x) * .15;
  const protectedCalls = calls => calls.filter(([op, x]) =>
    !['moveTo', 'lineTo', 'quadraticCurveTo'].includes(op) || x <= start.x + margin || x >= end.x - margin);
  assert.deepEqual(protectedCalls(b), protectedCalls(a));
  assert.deepEqual(sceneCommands(split, input, .25), sceneCommands(joined, input, .25));
});

test('only the outermost tufts leave the paper, with fine branches lifting and returning first', () => {
  for (const count of [7, 8, 9]) {
    for (const group of [0, count - 1]) {
      const run = branch => Array.from({ length: 201 }, (_, i) => tuftContact(group, count, i / 200, .02, .2, branch));
      const traces = [run(1), run(2), run(0)];
      assert.deepEqual(run(), traces[1]);
      let previousOff = -1, previousOn = -1;
      for (const trace of traces) {
        const off = trace.indexOf(0), on = trace.lastIndexOf(0) + 1;
        assert.ok(off > previousOff && on > previousOn);
        assert.ok(on - off >= 2 && trace.slice(off, on).every(x => x === 0));
        assert.ok(trace[off - 1] > 0 && trace[off - 1] < 1);
        assert.ok(trace[on] > 0 && trace[on] < 1);
        assert.ok(trace.every((x, i) => x >= 0 && x <= 1 && (tuftRelease(group, count, i / 200, .02, .2) > 0 || x === 1)));
        previousOff = off;
        previousOn = on;
      }
    }
    for (let group = 1; group < count - 1; group++) {
      for (let i = 0; i <= 100; i++) assert.equal(tuftContact(group, count, i / 100, 0, .2, 0), 1);
    }
  }
});

test('tuft lifts protect both ends of the split stroke and fall back for dry or undersampled contact', () => {
  const [, , , split, ...lifts] = tuftRenderers;
  const input = tuftScene({ dryness: .5 }), baseline = sceneCommands(split, input);
  const [start, end] = input.marks[0].points;
  const margin = (end.x - start.x) * .15;
  // A lift can split a ribbon into two fills, changing the order between ends.
  for (const atEnd of [x => x <= start.x + margin, x => x >= end.x - margin]) {
    const points = calls => calls.filter(([op, x]) =>
      ['moveTo', 'lineTo', 'quadraticCurveTo'].includes(op) && atEnd(x));
    const expected = points(baseline);
    assert.ok(expected.length > 0);
    for (const render of lifts) assert.deepEqual(points(sceneCommands(render, input)), expected);
  }
  for (const options of [{ dryness: .76 }, { dryness: 1 }, { width: 8 }, { controls: [{ at: .5, inkLoad: 0 }] }]) {
    const protectedScene = tuftScene(options), expected = sceneCommands(split, protectedScene);
    for (const render of lifts) assert.deepEqual(sceneCommands(render, protectedScene), expected);
  }
});

const dipRenderers = ['even', 'positive', 'negative'].map(mode =>
  (ctx, input, options) => renderDipStudy(ctx, input, options, mode));
const mixRenderer = (dip, mixing) => (ctx, input, options) => renderMixStudy(ctx, input, options, dip, mixing);
const mixRenderers = ['exchange', 'blend'].map(mixing => mixRenderer('positive', mixing));

test('tuft, dip and depletion studies never restore paint at zero pressure or zero load', () => {
  for (const zero of [{ pressure: 0 }, { inkLoad: 0 }]) {
    const empty = tuftScene({ controls: [{ at: 0, ...zero }, { at: 1, ...zero }] });
    for (const render of [...tuftRenderers, ...dipRenderers, ...mixRenderers, renderDepletionStudy, renderCohesionStudy, renderIntegratedStudy]) {
      assert.equal(sceneCommands(render, empty).some(([op]) => op === 'fill'), false);
    }
  }
});

const twistRenderers = ['fixed', 'turn', 'return'].map(mode =>
  (ctx, input, options) => renderTwistStudy(ctx, input, options, mode));

test('twist modes share an opening but replay distinct paths independently of the default cache', () => {
  const input = tuftScene(), original = sceneCommands(renderCanvas, input);
  const opening = sceneCommands(twistRenderers[0], input, .25);
  const variants = twistRenderers.map(render => {
    const full = sceneCommands(render, input);
    assert.notDeepEqual(full, original);
    assert.deepEqual(sceneCommands(render, input, .25), opening);
    assert.deepEqual(sceneCommands(render, input), full);
    assert.deepEqual(sceneCommands(renderCanvas, input), original);
    const fresh = tuftScene(), json = JSON.parse(JSON.stringify(input));
    assert.deepEqual(sceneCommands(render, fresh), full);
    assert.deepEqual(sceneCommands(renderCanvas, fresh), original);
    assert.deepEqual(sceneCommands(render, json), full);
    assert.deepEqual(json, input);
    return full;
  });
  const [fixed, turn, back] = variants;
  assert.notDeepEqual(turn, fixed);
  assert.notDeepEqual(back, fixed);
  assert.notDeepEqual(back, turn);
});

const isAlpha = ([op, key]) => op === 'set' && key === 'globalAlpha';
const geometry = calls => calls.filter(call => !isAlpha(call));

test('opposite dips redistribute opacity around even loading without changing any contact geometry', () => {
  const input = tuftScene({ dryness: .37 });
  const original = geometry(sceneCommands(renderCanvas, input));
  const [even, positive, negative] = dipRenderers.map(render => {
    const calls = sceneCommands(render, input);
    assert.deepEqual(geometry(calls), original);
    return calls.filter(isAlpha).map(call => call[2]);
  });
  assert.equal(positive.length, even.length);
  assert.equal(negative.length, even.length);
  assert.ok(positive.some((alpha, i) => alpha > even[i]));
  assert.ok(positive.some((alpha, i) => alpha < even[i]));
  for (const [i, alpha] of even.entries()) {
    assert.ok(Math.abs(positive[i] + negative[i] - 2 * alpha) < 1e-12);
  }
});

test('exchange redistributes only opacity, while blending also changes the brush deposit', () => {
  const input = tuftScene({ dryness: .27 });
  const [even, positive] = dipRenderers;
  const [exchange, blend] = mixRenderers;
  assert.deepEqual(sceneCommands(mixRenderer('even', 'exchange'), input), sceneCommands(even, input));
  const original = sceneCommands(positive, input), mixed = sceneCommands(exchange, input);
  assert.notDeepEqual(mixed.filter(isAlpha), original.filter(isAlpha));
  assert.deepEqual(geometry(mixed), geometry(original));
  assert.notDeepEqual(geometry(sceneCommands(blend, input)), geometry(original));
});

test('dry mixing falls back to the selected dip rather than the default renderer', () => {
  for (const dryness of [.76, 1]) {
    const input = tuftScene({ dryness });
    const negative = sceneCommands(dipRenderers[2], input);
    for (const method of ['exchange', 'blend']) {
      assert.deepEqual(sceneCommands(mixRenderer('negative', method), input), negative);
    }
  }
});

test('ink studies replay JSON and absolute seeks without changing the source or default plan', () => {
  const input = tuftScene(), before = structuredClone(input);
  const original = sceneCommands(renderCanvas, input);
  for (const render of [...dipRenderers, ...mixRenderers, renderDepletionStudy, renderCohesionStudy, renderIntegratedStudy]) {
    const json = JSON.parse(JSON.stringify(input));
    const late = sceneCommands(render, input, 1.5);
    assert.notDeepEqual(sceneCommands(render, input, .5), late);
    assert.deepEqual(sceneCommands(render, input, 1.5), late);
    assert.deepEqual(sceneCommands(render, json, 1.5), late);
    assert.deepEqual(json, before);
    assert.deepEqual(sceneCommands(renderCanvas, input), original);
  }
  assert.deepEqual(input, before);
});

test('depletion changes long wet strokes, resets per mark and never seeds the default cache', () => {
  const wet = () => tuftScene({ dryness: .1 });
  const input = wet(), original = sceneCommands(renderCanvas, wet());
  const single = sceneCommands(renderDepletionStudy, input);
  assert.notDeepEqual(single, original);
  assert.deepEqual(sceneCommands(renderCanvas, input), original);
  const pair = { ...input, marks: [input.marks[0], { ...wet().marks[0], id: 'second' }] };
  const paths = calls => calls.filter(([op]) => ['moveTo', 'lineTo', 'quadraticCurveTo', 'fill'].includes(op));
  assert.deepEqual(paths(sceneCommands(renderDepletionStudy, pair)), [...paths(single), ...paths(single)]);
});

test('depletion preserves a saturated short stroke, ordinary marks and any side contact', () => {
  const short = createBrushDocument([{ x: 15, y: 40 }, { x: 85, y: 40 }], { width: 42, seed: 37 }).result;
  const side = tuftScene({ controls: [{ at: .5, side: .4 }] });
  for (const input of [scene, side, { ...scene, marks: [short] }]) {
    assert.deepEqual(sceneCommands(renderDepletionStudy, input, 3), sceneCommands(renderCanvas, input, 3));
  }
});

test('cohesion moves curved deposits without changing ribbon widths, paint or the other plans', () => {
  // Each ribbon returns along its opposite edge after the first quadratic cap.
  function widths(calls) {
    const result = [], edge = [];
    let returning = false;
    for (const [op, x, y, endX, endY] of calls) {
      if (op === 'moveTo') returning = false;
      if (op === 'quadraticCurveTo') {
        if (returning) continue;
        returning = true;
      } else if (op !== 'lineTo' && op !== 'moveTo') continue;
      if (!returning) edge.push([x, y]);
      else {
        const [u, v] = edge.pop();
        result.push(Math.hypot(u - (endX ?? x), v - (endY ?? y)));
      }
    }
    assert.equal(edge.length, 0);
    return result;
  }
  for (const pressure of [.2, 1]) {
    const input = depletionScene(depletionSamples[3], pressure);
    const original = sceneCommands(renderCanvas, input);
    const a = sceneCommands(renderDepletionStudy, input), b = sceneCommands(renderCohesionStudy, input);
    assert.notDeepEqual(b, a);
    assert.deepEqual(b.map(([op]) => op), a.map(([op]) => op));
    const paint = calls => calls.filter(([op]) => op === 'set');
    assert.deepEqual(paint(b), paint(a));
    const expected = widths(a);
    assert.ok(widths(b).every((w, i) => Math.abs(w - expected[i]) < 1e-9));
    assert.deepEqual(sceneCommands(renderDepletionStudy, input), a);
    assert.deepEqual(sceneCommands(renderCanvas, input), original);
    assert.deepEqual(sceneCommands(renderCohesionStudy, JSON.parse(JSON.stringify(input))), b);
  }
});

test('cohesion keeps wet, short, side, ordinary and dry-body-free deposits unchanged', () => {
  const [, wet, short] = depletionSamples;
  const side = tuftScene({ controls: [{ at: .5, side: .4 }] });
  for (const input of [scene, side, depletionScene(wet, 1), depletionScene(short, 1), tuftScene({ dryness: .8 })]) {
    assert.deepEqual(sceneCommands(renderCohesionStudy, input, 3), sceneCommands(renderDepletionStudy, input, 3));
  }
});

test('the integrated brush uses all four effects on one curved stroke without a diagnostic dip', () => {
  const input = depletionScene(depletionSamples[3], 1);
  const full = sceneCommands(renderIntegratedStudy, input);
  const bodyAlpha = input.marks[0].opacity * .94;
  assert.ok(full.some(call => isAlpha(call) && call[2] === bodyAlpha));
  for (const omit of ['mixing', 'depletion', 'cohesion', 'rebound']) {
    const result = sceneCommands((ctx, data, options) => renderIntegratedStudy(ctx, data, options, omit), input);
    assert.notDeepEqual(geometry(result), geometry(full), omit);
  }
  assert.deepEqual(sceneCommands(renderIntegratedStudy, input), full);
});

test('core reserve replays without changing the first combined brush or touching side strokes', () => {
  const input = depletionScene(depletionSamples[3], 1);
  const baseline = sceneCommands(renderIntegratedStudy, input);
  const core = sceneCommands(renderCoreReserveStudy, input);
  assert.notDeepEqual(geometry(core), geometry(baseline));
  sceneCommands(renderCoreReserveStudy, input, 0);
  assert.deepEqual(sceneCommands(renderCoreReserveStudy, JSON.parse(JSON.stringify(input))), core);
  assert.deepEqual(sceneCommands(renderIntegratedStudy, input), baseline);
  const side = tuftScene({ controls: [{ at: .5, side: .4 }] });
  assert.deepEqual(sceneCommands(renderCoreReserveStudy, side), sceneCommands(renderIntegratedStudy, side));
});

test('the integrated brush preserves side strokes, ordinary marks and washes, and rejects invalid omissions', () => {
  const side = tuftScene({ controls: [{ at: .5, side: .4 }] });
  for (const input of [scene, side]) {
    assert.deepEqual(sceneCommands(renderIntegratedStudy, input, 3), sceneCommands(renderCanvas, input, 3));
  }
  const ctx = context();
  assert.throws(() => renderIntegratedStudy(ctx, scene, {}, 'dip'), RangeError);
  assert.deepEqual(ctx.calls, []);
});

test('other contact studies preserve ordinary strokes, washes, mixed side contact and wet strokes', () => {
  const side = tuftScene({ controls: [{ at: .5, side: .4 }] });
  for (const input of [scene, side, tuftScene({ dryness: .14 })]) {
    const original = sceneCommands(renderCanvas, input, 3);
    for (const render of [...tuftRenderers, ...twistRenderers, ...dipRenderers, ...mixRenderers]) {
      assert.deepEqual(sceneCommands(render, input, 3), original);
    }
  }
});

test('legacy sampling reuses deeply frozen paths while validation and time seeking remain live', () => {
  for (const smoothing of ['linear', 'catmull-rom']) {
    let reads = 0;
    const points = stroke.points.map(point => Object.freeze({
      get x() { reads++; return point.x; }, y: point.y, pressure: point.pressure,
    }));
    const mark = Object.freeze({ ...stroke, smoothing, points: Object.freeze(points) });
    const input = { ...scene, marks: [mark] };
    const draw = time => {
      const ctx = context();
      renderCanvas(ctx, input, { time, paperTexture: 0 });
      assert.deepEqual(ctx.state, ctx.initial);
      return ctx.calls;
    };
    // Invisible marks still validate their source coordinates. This is the
    // baseline read count, independent of the sampler's internal read count.
    draw(0); const validationReads = reads; reads = 0;
    assert.ok(validationReads > 0);
    const first = draw(1.7), firstReads = reads; reads = 0;
    assert.ok(firstReads > validationReads, 'the initial visible render samples its source');
    draw(3);
    assert.equal(reads, validationReads, 'the frozen full render only rereads the source for validation');
    reads = 0;
    assert.deepEqual(draw(1.7), first, 'seeking backwards uses the same complete sample geometry');
    assert.equal(reads, validationReads, 'a different time does not resample a frozen path');
    const plain = JSON.parse(JSON.stringify(mark)), expected = context();
    renderCanvas(expected, { ...scene, marks: [plain] }, { time: 1.7, paperTexture: 0 });
    assert.deepEqual(first, expected.calls, 'a cached stroke matches an uncached JSON source');
    assert.deepEqual(Object.keys(mark), Object.keys({ ...stroke, smoothing, points }), 'caching adds no input fields');
  }
});

test('mutable legacy JSON observes point, pressure, width and smoothing edits without acquiring freezes', () => {
  const mark = JSON.parse(JSON.stringify({ ...stroke, smoothing: 'catmull-rom' }));
  const draw = () => {
    const ctx = context();
    renderCanvas(ctx, { ...scene, marks: [mark] }, { time: 2.2, paperTexture: 0 });
    assert.equal(Object.isFrozen(mark), false);
    assert.equal(Object.isFrozen(mark.points), false);
    assert.ok(mark.points.every(point => !Object.isFrozen(point)));
    return ctx.calls;
  };
  const first = draw();
  mark.points[1].x += 16;
  assert.notDeepEqual(draw(), first);
  mark.points[1].x -= 16;
  assert.deepEqual(draw(), first);
  const pressure = mark.points[1].pressure;
  mark.points[1].pressure = .12;
  assert.notDeepEqual(draw(), first);
  mark.points[1].pressure = pressure;
  assert.deepEqual(draw(), first);
  mark.width *= .5;
  assert.notDeepEqual(draw(), first);
  mark.width *= 2;
  assert.deepEqual(draw(), first);
  mark.smoothing = 'linear';
  assert.notDeepEqual(draw(), first);
  mark.smoothing = 'catmull-rom';
  assert.deepEqual(draw(), first);
});

test('shallow freezes do not make mutable legacy path data eligible for caching', () => {
  for (const freezeArray of [false, true]) {
    const points = JSON.parse(JSON.stringify(stroke.points));
    const mark = Object.freeze({ ...stroke, smoothing: 'catmull-rom', points: freezeArray ? Object.freeze(points) : points });
    const draw = () => {
      const ctx = context();
      renderCanvas(ctx, { ...scene, marks: [mark] }, { time: 2.2, paperTexture: 0 });
      assert.equal(Object.isFrozen(points), freezeArray);
      assert.ok(points.every(point => !Object.isFrozen(point)), 'rendering does not freeze caller-owned children');
      return ctx.calls;
    };
    const original = draw();
    points[1].x += 13;
    assert.notDeepEqual(draw(), original, `live point edit with frozen array=${freezeArray}`);
    points[1].x -= 13;
    const pressure = points[1].pressure;
    points[1].pressure = .15;
    assert.notDeepEqual(draw(), original);
    points[1].pressure = pressure;
    assert.deepEqual(draw(), original);
    if (!freezeArray) {
      const old = points[1];
      points[1] = { ...old, y: old.y + 12 };
      assert.notDeepEqual(draw(), original, 'a frozen mark can still have a mutable path array');
      points[1] = old;
      assert.deepEqual(draw(), original);
    }
  }
});

test('mutable legacy style remains live with a deeply frozen path and frozen strokes do not alias by id', () => {
  const points = Object.freeze(stroke.points.map(point => Object.freeze({ ...point })));
  const mark = { ...stroke, smoothing: 'catmull-rom', points };
  const draw = current => {
    const ctx = context();
    renderCanvas(ctx, { ...scene, marks: [current] }, { time: 2.2, paperTexture: 0 });
    return ctx.calls;
  };
  const first = draw(mark);
  mark.width *= .5;
  assert.notDeepEqual(draw(mark), first);
  mark.width *= 2;
  mark.smoothing = 'linear';
  assert.notDeepEqual(draw(mark), first);
  mark.smoothing = 'catmull-rom';
  assert.deepEqual(draw(mark), first);
  assert.equal(Object.isFrozen(mark), false);
  const frozen = Object.freeze({ ...mark });
  const other = Object.freeze({ ...mark, points: Object.freeze(points.map(point => Object.freeze({ ...point, x: point.x + 9 }))) });
  assert.equal(other.id, frozen.id);
  assert.notDeepEqual(draw(other), draw(frozen), 'only the same immutable mark object can reuse its cached geometry');
  assert.deepEqual(draw(frozen), first);
});

test('rendering restores caller state, including when the Canvas implementation throws', () => {
  const ctx = context();
  ctx.failOn = 'fill';
  assert.throws(() => renderCanvas(ctx, scene), /simulated Canvas failure/);
  assert.deepEqual(ctx.state, ctx.initial);
});

test('overlay mode preserves the backing pixels and applies polygon clips', () => {
  const ctx = context();
  const clipped = { ...stroke, clip: wash.outline };
  renderCanvas(ctx, { ...scene, marks: [clipped] }, { clear: false });
  assert.equal(ctx.calls.some(call => call[0] === 'clearRect'), false);
  assert.equal(ctx.calls.some(call => call[0] === 'clip'), true);
  assert.deepEqual(ctx.state, ctx.initial);
});

test('invalid render inputs fail before drawing', () => {
  for (const time of [Infinity, -Infinity, NaN]) {
    const ctx = context();
    assert.throws(() => renderCanvas(ctx, scene, { time }), /time must be finite/);
    assert.equal(ctx.calls.length, 0);
  }
  assert.throws(() => renderCanvas(context(), scene, { paperTexture: 1.1 }), /paperTexture/);
  assert.throws(() => renderCanvas(context(), { ...scene, width: 0 }), /dimensions/);
  assert.throws(() => renderCanvas(context(), { ...scene, version: 2 }), /version/);
  assert.throws(() => renderCanvas(context(), { ...scene, marks: [{ ...stroke, dryness: -0.1 }] }), /dryness/);
  assert.throws(() => renderCanvas(context(), { ...scene, marks: [{ ...wash, passes: 0 }] }), /passes/);
  const ctx = context();
  assert.throws(() => renderCanvas(ctx, { ...scene, marks: [{ ...stroke, smoothing: 'bezier' }] }), /smoothing/);
  assert.equal(ctx.calls.length, 0);
});

test('zero-pressure and repeated path vertices never produce non-finite Canvas coordinates', () => {
  const ctx = context();
  const repeated = {
    ...stroke, points: [{ x: 20, y: 20, pressure: 0 }, { x: 20, y: 20, pressure: 0 }, { x: 40, y: 40, pressure: 0.7 }],
  };
  assert.equal(renderCanvas(ctx, { ...scene, marks: [repeated] }).strokeCount, 1);
  assert.deepEqual(ctx.state, ctx.initial);
});

test('controlled contact rendering seeks deterministically and rejects invalid JSON before painting', () => {
  const document = createBrushDocument(stroke.points, { seed: 37, start: 1, duration: 2, controls: [
    { at: 0, dryness: .1, side: 0 }, { at: .5, pressure: .4 }, { at: 1, dryness: .95, side: 1 },
  ] });
  const input = { ...scene, marks: [document.result] };
  const ctx = context();
  renderCanvas(ctx, input, { time: 2 });
  const first = [...ctx.calls];
  renderCanvas(ctx, input, { time: 3 }); ctx.calls.length = 0;
  renderCanvas(ctx, JSON.parse(JSON.stringify(input)), { time: 2 });
  assert.deepEqual(ctx.calls, first);
  assert.deepEqual(ctx.state, ctx.initial);
  const invalid = context();
  assert.throws(() => renderCanvas(invalid, { ...scene, marks: [{ ...document.result, brush: { version: 8, controls: [] } }] }), /brush version/);
  assert.equal(invalid.calls.length, 0);
  const broken = context(); broken.failOn = 'fill';
  assert.throws(() => renderCanvas(broken, input), /simulated Canvas failure/);
  assert.deepEqual(broken.state, broken.initial);
});

test('contact material follows stroke identity without mutating paths or caching mutable JSON', () => {
  const document = createBrushDocument([{ x: 20, y: 40, pressure: .35 },
    { x: 80, y: 40, pressure: 1 }], { seed: 87, width: 18, dryness: .55, axis: 'side' });
  const original = structuredClone(document);
  const draw = mark => {
    const ctx = context();
    renderCanvas(ctx, { ...scene, marks: [mark] }, { paperTexture: 0 });
    assert.deepEqual(ctx.state, ctx.initial);
    return ctx.calls;
  };
  const frozen = draw(document.result);
  const mutable = JSON.parse(JSON.stringify(document.result));
  assert.deepEqual(draw(mutable), frozen);
  mutable.seed += 1;
  assert.notDeepEqual(draw(mutable), frozen, 'a changed material seed is evaluated anew');
  mutable.seed -= 1;
  assert.deepEqual(draw(mutable), frozen, 'restoring a seed restores the same deposits');
  mutable.width *= .5;
  assert.notDeepEqual(draw(mutable), frozen, 'mutable imported width cannot reuse a stale deposit plan');
  assert.deepEqual(document, original);
});

test('contact material adds no ink at zero pressure or zero local ink load', () => {
  for (const dry of [0, .45, 1]) for (const axis of ['center', 'side']) {
    for (const lifted of [true, false]) {
      const document = createBrushDocument([{ x: 20, y: 40, pressure: lifted ? 0 : 1 },
        { x: 80, y: 40, pressure: lifted ? 0 : 1 }], { seed: 123, width: 18, dryness: dry, axis,
        ...(lifted ? {} : { controls: [{ at: 0, inkLoad: 0 }, { at: 1, inkLoad: 0 }] }) });
      const ctx = context();
      renderCanvas(ctx, { ...scene, marks: [document.result] }, { paperTexture: 0 });
      assert.equal(ctx.calls.some(call => call[0] === 'fill'), false,
        `no pigment at dryness=${dry}, axis=${axis}, lifted=${lifted}`);
    }
  }
});

function releaseDeposits(ctx) {
  const result = [];
  let alpha = 1, path = [];
  for (const call of ctx.calls) {
    if (call[0] === 'set' && call[1] === 'globalAlpha') alpha = call[2];
    if (call[0] === 'beginPath') path = [];
    if (['moveTo', 'lineTo', 'quadraticCurveTo'].includes(call[0])) {
      for (let i = 1; i < call.length; i += 2) path.push([call[i], call[i + 1]]);
    }
    if (call[0] === 'fill' && alpha > 0 && alpha <= .12) result.push({ alpha, path });
  }
  return result;
}

test('a lifted forward tail reveals only sparse bounded pale filaments at the end', () => {
  const document = createBrushDocument([{ x: 20, y: 40, pressure: 1 },
    { x: 65, y: 40, pressure: .8 }, { x: 100, y: 40, pressure: 0 }], {
    width: 12, opacity: .9, dryness: .18, seed: 19, duration: 2, smoothing: 'linear',
    clip: [{ x: 0, y: 0 }, { x: 110, y: 0 }, { x: 110, y: 80 }, { x: 0, y: 80 }],
  });
  const original = structuredClone(document);
  const draw = (time, mark = document.result) => {
    const ctx = context();
    renderCanvas(ctx, { ...scene, marks: [mark] }, { time, paperTexture: 0 });
    assert.deepEqual(ctx.state, ctx.initial);
    assert.ok(ctx.calls.some(call => call[0] === 'clip'));
    return { calls: ctx.calls, deposits: releaseDeposits(ctx) };
  };
  assert.equal(draw(1.9).deposits.length, 0, 'no complete tail appears before terminal release');
  const partial = draw(1.98), complete = draw(2);
  assert.ok(complete.deposits.length >= 1 && complete.deposits.length <= 2);
  assert.equal(partial.deposits.length, complete.deposits.length);
  const maxX = deposits => Math.max(...deposits.flatMap(deposit => deposit.path.map(point => point[0])));
  assert.ok(maxX(partial.deposits) < maxX(complete.deposits), 'the tail grows with the last progress prefix');
  assert.ok(maxX(complete.deposits) > 100 && maxX(complete.deposits) <= 107.22);
  assert.ok(complete.deposits.every(deposit => deposit.alpha <= .10
    && deposit.path.every(([x, y]) => x >= 97 && Math.abs(y - 40) <= 1.87)));
  assert.deepEqual(draw(1.98, JSON.parse(JSON.stringify(document.result))).calls, partial.calls);
  assert.deepEqual(document, original);
});

test('flat finishes, returning tails and absent pigment do not acquire release filaments', () => {
  const forward = [{ x: 20, y: 40, pressure: 1 }, { x: 65, y: 40, pressure: .8 }, { x: 100, y: 40, pressure: 0 }];
  const options = { width: 12, opacity: .9, dryness: .18, seed: 19, duration: 2, smoothing: 'linear' };
  const cases = [
    createBrushDocument(forward.map(point => ({ ...point, pressure: .7 })), options),
    createBrushDocument(forward.map(point => ({ ...point, pressure: .04 })), options),
    createBrushDocument(forward.map(point => ({ ...point, pressure: 0 })), options),
    createBrushDocument(forward, { ...options, controls: [{ at: 0, inkLoad: 0 }, { at: 1, inkLoad: 0 }] }),
    createBrushDocument(forward, { ...options, controls: [{ at: 0, inkLoad: 1 }, { at: .98, inkLoad: 0 }, { at: 1, inkLoad: 0 }] }),
    createBrushDocument(forward.map(point => ({ ...point, pressure: 1 })), {
      ...options, gestureModel: 'local-v1', finish: 'return', strength: 1,
    }),
    createBrushDocument(forward, { ...options, width: 2 }),
    createBrushDocument(forward, { ...options, width: 24 }),
  ];
  for (const document of cases) {
    const ctx = context();
    renderCanvas(ctx, { ...scene, marks: [document.result] }, { time: 2, paperTexture: 0 });
    assert.equal(releaseDeposits(ctx).length, 0);
  }
});
