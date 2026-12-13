import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrushStroke } from '../dist/brushwork.js';
import { compileMixedTurns } from '../examples/mixed-turns.mjs';

const style = { width: 28, seed: 19 };
const path = [
  { x: 20, y: 60, pressure: .2 },
  { x: 140, y: 60, pressure: .9 },
  { x: 148, y: 145, pressure: .55 },
  { x: 260, y: 120, pressure: .7 },
  { x: 320, y: 190, pressure: .1 },
];
const source = round => ({ ...style, round, points: path.map((p, i) => ({ ...p, id: 'p' + i })) });
const corner = i => createBrushStroke(path.slice(i - 1, i + 2), {
  ...style, gestureModel: 'local-v1', turn: 'round',
}).points.slice(1, -1);

test('B01 A: no selected turns preserves the authored points without source IDs', () => {
  const mark = compileMixedTurns(source([]));
  assert.equal(mark.kind, 'stroke');
  assert.deepEqual(mark.points, path);
});

test('B01 B: only the selected corner is replaced by the local round gesture', () => {
  const input = source(['p2']);
  const mark = compileMixedTurns(input);
  assert.ok(corner(2).length > 1);
  assert.deepEqual(mark.points, [path[0], path[1], ...corner(2), path[3], path[4]]);
  assert.deepEqual(input, source(['p2']));
});

test('B01 adjacent turns use original neighbors regardless of selection order or JSON replay', () => {
  const input = source(['p2', 'p1']);
  const mark = compileMixedTurns(input);
  assert.deepEqual(mark.points, [path[0], ...corner(1), ...corner(2), path[3], path[4]]);
  assert.deepEqual(compileMixedTurns(source(['p1', 'p2'])), mark);
  assert.deepEqual(compileMixedTurns(JSON.parse(JSON.stringify(input))), mark);
});

test('B01 a selected lift stays at the original position with zero pressure', () => {
  const input = source(['p2']);
  input.points[2].pressure = 0;
  assert.deepEqual(compileMixedTurns(input).points, path.map((p, i) => i === 2 ? { ...p, pressure: 0 } : p));
});

test('B01 keeps a selected ID on its source corner after insertion, and undo restores the baseline', () => {
  const input = source(['p2']);
  const baseline = compileMixedTurns(source([]));
  const edited = compileMixedTurns(input);
  input.points.unshift({ id: 'lead', x: 0, y: 40, pressure: 0 });
  assert.deepEqual(compileMixedTurns(input).points.slice(1), edited.points);
  input.points.shift();
  input.round = [];
  assert.deepEqual(compileMixedTurns(input), baseline);
});

test('B01 requires a list of distinct, known interior IDs', () => {
  for (const round of [undefined, 'p1', ['missing'], ['p1', 'p1'], ['p0'], ['p4']]) {
    assert.throws(() => compileMixedTurns(source(round)), String(round));
  }
});

test('B01 rejects duplicate node IDs and coincident neighbors even without rounding', () => {
  const duplicate = source([]);
  duplicate.points[3].id = 'p1';
  assert.throws(() => compileMixedTurns(duplicate));
  const coincident = source([]);
  Object.assign(coincident.points[2], { x: path[1].x, y: path[1].y });
  assert.throws(() => compileMixedTurns(coincident));
});
