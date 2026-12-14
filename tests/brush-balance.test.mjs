import test from 'node:test';
import assert from 'node:assert/strict';
import { createStrokeGroupDocument, compileStrokeGroupRecipe, sampleBrushContact } from '../dist/index.js';
import { balanceBrushGroups } from '../dist/brush-balance.js';
import { makeBalanceStudy } from '../examples/brush-balance-fixtures.mjs';
import { measureBudget, measureInk } from '../examples/brush-balance-metrics.mjs';

const paper = { width: 120, height: 100, seed: 6307, opacity: .4 };
const guide = [{ x: 5, y: 20 }, { x: 115, y: 20 }];
const plan = { guide, radius: 6, pools: [['face']] };
const line = (id, y, options, end = 110) => ({
  id, points: [{ x: 10, y, pressure: 1 }, { x: end, y, pressure: 1 }], options,
});
const group = (id, ...strokes) => ({ id, role: 'mark', strokes });

function nominal(mark) {
  const path = sampleBrushContact(mark);
  let sum = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    sum += (b.distance - a.distance) * (a.halfWidth * a.inkLoad + b.halfWidth * b.inkLoad);
  }
  return mark.opacity * sum;
}

function conserved(before, after, indices) {
  const total = doc => indices.reduce((sum, i) => sum + nominal(doc.result.marks[i]), 0);
  assert.ok(Math.abs(total(after) - total(before)) <= total(before) * 1e-10);
}

test('rock and leaf pools balance contact budgets independently and replay with only opacity changed', () => {
  const doc = createStrokeGroupDocument([
    { ...group('branch', line('bone', 20)), role: 'structure' },
    group('face', line('near', 21, { width: 6, opacity: .7, start: 3, duration: 8,
      controls: [{ at: .3, pressure: .4, side: .5, inkLoad: .25 }] }, 55), line('far', 50, { width: 8 })),
    { ...group('leaf', line('near', 19, { opacity: .65 }, 62)), parentId: 'branch' },
    group('untouched', line('near', 20)),
    { ...group('tips', line('far', 75)), parentId: 'branch' },
  ], paper);
  const original = structuredClone(doc);
  const opts = { ...plan, pools: [['leaf', 'tips'], ['face']] };
  const balanced = balanceBrushGroups(doc, opts);
  const marks = balanced.result.marks;
  for (const i of [1, 3]) assert.ok(marks[i].opacity < doc.result.marks[i].opacity);
  for (const i of [2, 5]) assert.ok(marks[i].opacity > doc.result.marks[i].opacity);
  conserved(doc, balanced, [1, 2]);
  conserved(doc, balanced, [3, 5]);

  const expected = structuredClone(doc.recipe);
  let i = 0;
  for (const g of expected.groups) for (const s of g.strokes) {
    if ([1, 2, 3, 5].includes(i)) s.options = { ...s.options, opacity: marks[i].opacity };
    i++;
  }
  assert.deepEqual(balanced.recipe, expected);
  assert.deepEqual(marks, doc.result.marks.map((m, j) => ({ ...m, opacity: marks[j].opacity })));
  assert.deepEqual(compileStrokeGroupRecipe(JSON.parse(JSON.stringify(balanced.recipe))), balanced.result);
  assert.deepEqual(balanceBrushGroups(doc, opts), balanced);
  assert.deepEqual(doc, original);
});

test('two tips equally far from the guide balance according to their displaced side contacts', () => {
  const side = { axis: 'side', width: 16 };
  const doc = createStrokeGroupDocument([group('face', line('in', 12, side), line('out', 28, side))], paper);
  const balanced = balanceBrushGroups(doc, { ...plan, radius: 2 });
  const [inside, outside] = balanced.result.marks;
  assert.ok(inside.opacity < paper.opacity && outside.opacity > paper.opacity);
  conserved(doc, balanced, [0, 1]);
});

test('the reserve follows every segment but stops at the authored ends', () => {
  const doc = createStrokeGroupDocument([group('face', line('near', 40, {}, 50),
    line('beyond', 80))], paper);
  const path = [{ x: 30, y: 5 }, { x: 30, y: 56 }, { x: 5, y: 56 }];
  assert.deepEqual(balanceBrushGroups(doc, { ...plan, guide: path.slice(1) }), doc);
  const balanced = balanceBrushGroups(doc, { ...plan, guide: path });
  const [near, beyond] = balanced.result.marks;
  assert.ok(near.opacity < paper.opacity && beyond.opacity > paper.opacity);
  assert.deepEqual(balanceBrushGroups(doc, { ...plan, guide: [...path].reverse() }), balanced);
});

test('saturated and faint receivers cap the transfer and leave excess ink with the donor', () => {
  const doc = createStrokeGroupDocument([group('face', line('near', 20, { opacity: .9 }),
    line('faint', 40, { opacity: .1 }, 20), line('dark', 60, { opacity: .99 }, 20))], paper);
  const balanced = balanceBrushGroups(doc, plan);
  const [near, faint, dark] = balanced.result.marks;
  assert.ok(near.opacity < .9 && near.opacity > .89);
  assert.ok(Math.abs(faint.opacity - .15) < 1e-12);
  assert.ok(Math.abs(dark.opacity - 1) < 1e-12);
  conserved(doc, balanced, [0, 1, 2]);
});

test('transparent, unloaded, lifted, full or separately pooled strokes cannot receive ink', () => {
  const doc = createStrokeGroupDocument([
    group('face', line('near', 20), line('clear', 40, { opacity: 0 }), line('full', 50, { opacity: 1 }),
      line('dry', 60, { controls: [{ at: 0, inkLoad: 0 }, { at: 1, inkLoad: 0 }] }),
      line('lifted', 70, { controls: [{ at: 0, pressure: 0 }, { at: 1, pressure: 0 }] })),
    group('leaf', line('far', 80)),
  ], paper);
  assert.deepEqual(balanceBrushGroups(doc, { ...plan, pools: [['face'], ['leaf']] }), doc);
});

test('invalid guides, radii and ambiguous or structural selections are rejected', () => {
  const doc = createStrokeGroupDocument([group('face', line('near', 20)),
    { ...group('branch', line('bone', 20)), role: 'structure' }], paper);
  for (const radius of [0, -1, NaN, Infinity]) assert.throws(() => balanceBrushGroups(doc, { ...plan, radius }));
  for (const path of [[], [guide[0]], [guide[0], guide[0]], [guide[0], { x: NaN, y: 20 }]]) {
    assert.throws(() => balanceBrushGroups(doc, { ...plan, guide: path }));
  }
  for (const pools of [[['face', 'face']], [['face'], ['face']], [['missing']], [['branch']]]) {
    assert.throws(() => balanceBrushGroups(doc, { ...plan, pools }));
  }
});

test('both study compositions preserve the two budgets and leave the cap, outer sprays and bones alone', () => {
  for (const transfer of [false, true]) {
    const { original, balanced, pools } = makeBalanceStudy(transfer);
    assert.equal(balanced.result.marks.length, 83);
    for (const ids of pools) {
      const before = measureBudget(original, ids);
      assert.ok(before > 0 && Math.abs(measureBudget(balanced, ids) / before - 1) < 1e-10);
      const changes = original.recipe.groups.flatMap((group, i) => ids.includes(group.id)
        ? group.strokes.map((s, j) => balanced.recipe.groups[i].strokes[j].options.opacity / s.options.opacity) : []);
      assert.ok(changes.some(r => r < 1) && changes.some(r => r > 1));
      assert.ok(changes.every(r => r >= .5 && r <= 1.5));
    }
    for (const [i, g] of original.recipe.groups.entries()) {
      if (g.role === 'structure' || g.id.endsWith(':top') || ['leaf-group-0', 'leaf-group-1', 'leaf-group-5'].includes(g.id)) {
        assert.deepEqual(balanced.recipe.groups[i], g);
      }
    }
  }
});

test('the band reading uses pixel centers, round ends, paper green and scene area', () => {
  const image = { width: 5, height: 1, data: [210, 200, 190, 180, 230].flatMap(g => [0, g, 0, 255]) };
  const path = [{ x: .75, y: .25 }, { x: 1.25, y: .25 }];
  assert.deepEqual(measureInk(image, 2, path, .5, 220), { inside: 25, outside: 0, total: 25 });
  assert.deepEqual(measureInk(image, 2, path, .4, 220), { inside: 12.5, outside: 12.5, total: 25 });
});
