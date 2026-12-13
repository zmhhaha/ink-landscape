import test from 'node:test';
import assert from 'node:assert/strict';
import { compileThread, compileOutline } from '../examples/brush-pairs.mjs';
import { bamboo, leaves, outlineVariants, petal, threadVariants, vine } from '../examples/brush-pairs-fixtures.mjs';

const replay = source => JSON.parse(JSON.stringify(source));

test('B11 a thread is opt-in and editing or removing it preserves both primary strokes', () => {
  for (const fixture of [vine(), leaves()]) {
    const original = structuredClone(fixture);
    const [open, linked, altered] = threadVariants(fixture).map(([, source]) => compileThread(source));
    assert.equal(open.length, 2);
    for (const marks of [linked, altered]) {
      const [a, thread, b] = marks;
      assert.equal(marks.length, 3);
      assert.deepEqual([a, b], open);
      assert.deepEqual(thread.points[0], a.points.at(-1));
      assert.deepEqual(thread.points.at(-1), b.points[0]);
      assert.ok(thread.width < Math.min(a.width, b.width));
      assert.ok(thread.opacity < Math.min(a.opacity, b.opacity));
    }
    assert.notDeepEqual(linked[1].points, altered[1].points);
    assert.deepEqual(compileThread(replay(fixture.source)), linked);
    assert.deepEqual(fixture, original);
    const edited = replay(fixture.source);
    edited.lead.points.at(-1).x -= 9;
    const [a, thread, b] = compileThread(edited);
    assert.deepEqual(thread.points[0], a.points.at(-1));
    assert.deepEqual(b, open[1]);
    delete edited.thread;
    assert.deepEqual(compileThread(edited), [a, b]);
  }
});

test('B11 rejects an overpowering thread, timing overlap, or conflicting ID', () => {
  const { source } = vine();
  const withThread = patch => () => compileThread({ ...source, thread: { ...source.thread, ...patch } });
  assert.throws(withThread({ width: source.follow.width }), /finer/);
  assert.throws(withThread({ opacity: source.lead.opacity }), /paler/);
  assert.throws(withThread({ start: .79 }), /between/);
  assert.throws(withThread({ duration: .41 }), /between/);
  assert.throws(withThread({ id: source.follow.id }), /Duplicate/);
});

test('B12 shared endpoints survive independent waist edits without joining hidden segments', () => {
  for (const fixture of [bamboo(), petal()]) {
    const original = structuredClone(fixture);
    const variants = outlineVariants(fixture);
    const [base, edited, moved] = variants.map(([, source]) => compileOutline(source));
    assert.notDeepEqual(moved, base);
    for (const side of fixture.source.sides) {
      const marks = group => group.filter(mark => side.some(run => run.id === mark.id));
      if (side.length === 1) assert.notDeepEqual(marks(base), marks(edited));
      else assert.deepEqual(marks(base), marks(edited));
      for (const [, source] of variants) {
        const parts = marks(compileOutline(replay(source)));
        assert.equal(parts.length, side.length);
        assert.deepEqual(parts[0].points[0], source.origin);
        assert.deepEqual(parts.at(-1).points.at(-1), source.tip);
        if (side.length === 2) {
          assert.deepEqual(parts[0].points.at(-1), side[0].points.at(-1));
          assert.deepEqual(parts[1].points[0], side[1].points[0]);
        }
      }
    }
    assert.deepEqual(compileOutline(replay(fixture.source)), base);
    assert.deepEqual(fixture, original);
  }
});
