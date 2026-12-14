import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRockDocument, compileRockRecipe, compileStrokeGroupRecipe, reviseStrokeGroupDocument,
} from '../dist/index.js';
import {
  createBrushOrganizationStudies, organizeRockDocument,
} from '../examples/brush-organization-fixtures.mjs';
import { createBrushOrganizationScene } from '../examples/brush-organization-scene.mjs';

const clone = value => JSON.parse(JSON.stringify(value));
const rect = (x, y, width, height) => [
  { x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height },
];

function assertFiniteData(value, label) {
  if (typeof value === 'number') assert.ok(Number.isFinite(value), label);
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) assertFiniteData(child, `${label}.${key}`);
  }
}

function assertOrdinaryDocument(document, label) {
  assert.equal(document.recipe.generator, 'ink-stroke-groups-v1', label);
  const groups = document.recipe.groups;
  const count = groups.reduce((sum, group) => sum + group.strokes.length, 0);
  assert.ok(count > 0 && count <= 512, `${label}: bounded editable stroke count`);
  assert.equal(document.result.marks.length, count, label);
  assert.equal(new Set(groups.map(group => group.id)).size, groups.length, `${label}: unique group identities`);
  assert.equal(new Set(document.result.marks.map(mark => mark.id)).size, count, `${label}: unique playback identities`);
  const groupIds = new Set(groups.map(group => group.id));
  for (const group of groups) {
    assert.equal(new Set(group.strokes.map(stroke => stroke.id)).size, group.strokes.length,
      `${label}/${group.id}: unique local stroke identities`);
    if (group.parentId !== undefined) assert.ok(groupIds.has(group.parentId), `${label}: parent still exists`);
  }
  assertFiniteData(document, label);
  const saved = clone(document);
  assert.deepEqual(saved, document, `${label}: ordinary JSON data`);
  assert.deepEqual(compileStrokeGroupRecipe(saved.recipe), saved.result, `${label}: rebuild from source`);
}

function documents() {
  const studies = createBrushOrganizationStudies();
  const scene = createBrushOrganizationScene();
  return [
    ...studies.flatMap(study => [
      [`${study.id}/baseline`, study.baseline], [`${study.id}/improved`, study.improved],
    ]),
    ['scene/baseline', scene.baseline], ['scene/improved', scene.improved],
  ];
}

test('brush organization studies and scene repeat without browser state, clocks or ambient randomness', () => {
  assert.equal(typeof globalThis.document, 'undefined');
  const random = Math.random, now = Date.now;
  let studies, scene;
  try {
    Math.random = () => { throw new Error('ambient randomness used'); };
    Date.now = () => { throw new Error('wall clock used'); };
    studies = createBrushOrganizationStudies();
    scene = createBrushOrganizationScene();
    assert.deepEqual(createBrushOrganizationStudies(), studies);
    assert.deepEqual(createBrushOrganizationScene(), scene);
  } finally {
    Math.random = random;
    Date.now = now;
  }
  assert.ok(studies.length >= 3 && studies.length <= 4);
  assert.equal(new Set(studies.map(study => study.id)).size, studies.length);
  for (const study of studies) {
    assert.ok(study.title && study.changes.length && study.limits.length);
    assert.deepEqual(compileRockRecipe(clone(study.originalSemanticRecipe)), study.baseline.result,
      `${study.id}: comparison starts from the saved, unchanged semantic rock`);
    assert.notDeepEqual(study.improved.result, study.baseline.result, `${study.id}: organization changes actual output`);
  }
  assert.ok(scene.description && scene.limits);
  assert.equal(scene.improved.result.width, scene.baseline.result.width);
  assert.equal(scene.improved.result.height, scene.baseline.result.height);
  assert.notDeepEqual(scene.improved.result, scene.baseline.result);
});

test('every comparison and composed scene fits the work budget and rebuilds from ordinary source', () => {
  for (const [label, document] of documents()) assertOrdinaryDocument(document, label);
});

test('organizing caller-authored structure owns its output and preserves semantic input across options', () => {
  const structure = {
    outline: rect(20, 20, 280, 280),
    ridges: [{ id: 'fold', points: [{ x: 40, y: 60, pressure: .3 },
      { x: 150, y: 43, pressure: .8 }, { x: 270, y: 75, pressure: 0 }] }],
    faces: [
      { id: 'open-face', region: rect(30, 65, 120, 220), tone: 'light',
        flow: [{ x: 82, y: 72 }, { x: 90, y: 175 }, { x: 80, y: 280 }],
        reserves: [rect(105, 190, 16, 22)] },
      { id: 'shadow-face', region: rect(165, 65, 125, 220), tone: 'dark',
        flow: [{ x: 180, y: 85 }, { x: 221, y: 170 }, { x: 270, y: 278 }] },
    ],
  };
  const source = clone(structure);
  for (const technique of ['axe', 'jiesuo']) {
    for (const seed of [0, 9137]) {
      const rock = createRockDocument({ width: 360, height: 330, seed, idPrefix: 'caller-rock',
        technique, detail: 2, structure });
      const before = clone(rock);
      for (const options of [{}, { moss: false }, { footFade: false }, { moss: false, footFade: false }]) {
        const organized = organizeRockDocument(rock, options);
        assert.deepEqual(organizeRockDocument(clone(rock), clone(options)), organized,
          'the same saved input and options give the same ordinary result');
        assertOrdinaryDocument(organized, `${technique}/${seed}/${JSON.stringify(options)}`);
        assert.deepEqual(rock, before, 'organization does not mutate its semantic recipe or source groups');
        assert.deepEqual(rock.recipe.structure, source, 'caller regions, flow guides and reserves remain intact');
      }
      assert.deepEqual(compileRockRecipe(clone(rock.recipe)), before.result,
        'the original semantic recipe still reproduces the original rock');
    }
  }
  assert.deepEqual(structure, source, 'the mutable caller source is untouched');
});

test('a local edit in each ordinary comparison leaves every other compiled stroke and saved source intact', () => {
  for (const [label, document] of documents()) {
    const before = clone(document);
    const groups = clone(document.recipe.groups);
    const selectedGroup = Math.floor(groups.length / 2);
    const selectedStroke = Math.floor(groups[selectedGroup].strokes.length / 2);
    const index = groups.slice(0, selectedGroup).reduce((sum, group) => sum + group.strokes.length, 0) + selectedStroke;
    const stroke = groups[selectedGroup].strokes[selectedStroke];
    stroke.points[0].x += 3.25;
    stroke.options = { ...stroke.options, width: document.result.marks[index].width + 1.5 };
    const edited = reviseStrokeGroupDocument(document, { groups });
    assert.deepEqual(document, before, `${label}: local edits preserve the saved document`);
    assert.equal(edited.result.marks.length, document.result.marks.length);
    for (let i = 0; i < document.result.marks.length; i++) {
      if (i === index) {
        assert.equal(edited.result.marks[i].id, document.result.marks[i].id, `${label}: stable editable identity`);
        assert.notDeepEqual(edited.result.marks[i], document.result.marks[i], `${label}: the selected stroke changes`);
      } else assert.deepEqual(edited.result.marks[i], document.result.marks[i], `${label}: unrelated stroke ${i}`);
    }
    assert.deepEqual(compileStrokeGroupRecipe(clone(edited.recipe)), edited.result, `${label}: edited source rebuilds`);
  }
});
