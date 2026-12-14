import test from 'node:test';
import assert from 'node:assert/strict';
import * as ink from '../dist/entrypoints/ink.js';
import { createInkProcessDocument, rasterizePaperStudy, rasterizeWetResponseStudy } from '../dist/ink-process.js';

const stroke = (x, y, u, v) => ({
  points: [{ x, y, pressure: .95 }, { x: u, y: v, pressure: .95 }],
  options: { width: 14, opacity: .94, dryness: .12 },
});
const a = { id: 'base', at: 0, dryAfter: 2, water: .9, concentration: .95, strokes: [stroke(5, 24, 59, 24)] };
const b = { ...a, id: 'cross', mode: 'wet-mix', at: .5, strokes: [stroke(32, 4, 32, 44)] };
const scene = layers => createInkProcessDocument(layers,
  { width: 64, height: 48, seed: 121414, wetModel: 'settling-v1' }).result;
const render = (process, time = 8) => rasterizeWetResponseStudy(process, { time, cellSize: 1 });

test('dense wet overlap changes only displayed depth, preserving paper deposits and repeatable seeks', () => {
  const process = scene([a, b]);
  const original = rasterizePaperStudy(process, { cellSize: 1, time: 8 });
  const { displayDensity, ...frame } = render(process);
  assert.deepEqual(frame, original);
  assert.equal(frame.interactions, 1);
  assert.notEqual(displayDensity, frame.density);
  let changed = 0;
  for (const [i, total] of frame.density.entries()) {
    const display = displayDensity[i];
    if (total <= 1) assert.equal(display, total);
    assert.ok(display >= 0 && display <= total);
    if (display === total) continue;
    assert.ok(display >= 1);
    assert.ok(Math.abs(i % frame.columns - 32) < 18 && Math.abs(Math.floor(i / frame.columns) - 24) < 18);
    changed++;
  }
  assert.ok(changed > 0);
  for (const time of [-1, .49]) {
    const early = render(process, time);
    assert.deepEqual(early.displayDensity, early.density);
  }
  assert.deepEqual(render(JSON.parse(JSON.stringify(process))), { ...frame, displayDensity });
  assert.equal('rasterizeWetResponseStudy' in ink, false);
});

test('single strokes, clear water, dry layers and glaze order keep full optical depth', () => {
  for (const layers of [[a], [a, { ...b, at: 2 }], [a, { ...b, water: 0 }],
    [a, { ...b, concentration: 0 }], [a, { ...b, mode: 'glaze' }], [a, { ...b, dryAfter: 0 }]]) {
    const frame = render(scene(layers));
    assert.ok(frame.density.some(d => d > 1));
    assert.deepEqual(frame.displayDensity, frame.density);
  }
});

test('increasing either pigment concentration cannot lighten a wet intersection', () => {
  for (const variable of [0, 1]) {
    let previous;
    for (const concentration of [0, .05, .2, .45, .7, .95, 1]) {
      const process = scene([a, b].map((layer, i) => i === variable ? { ...layer, concentration } : layer));
      const current = render(process).displayDensity;
      if (previous) assert.ok(current.every((d, i) => d + 1e-6 >= previous[i]));
      previous = current;
    }
  }
});
