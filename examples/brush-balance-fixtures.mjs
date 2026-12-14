import { createStrokeGroupDocument } from '../dist/stroke-group-document.js';
import { balanceBrushGroups } from '../dist/brush-balance.js';
import { organizedRockAndLeaves } from './jieziyuan-study-fixtures.mjs';

function translate(groups, dx) {
  const move = point => ({ ...point, x: point.x + dx });
  return groups.map(group => ({ ...group, strokes: group.strokes.map(stroke => ({
    ...stroke, points: stroke.points.map(move),
    options: { ...stroke.options, ...(stroke.options.clip && { clip: stroke.options.clip.map(move) }) },
  })) }));
}

export function makeBalanceStudy(transfer = false) {
  const { rock, leaves } = organizedRockAndLeaves(transfer);
  const stone = translate(rock.recipe.groups, transfer ? 0 : 138);
  const tree = translate(leaves.recipe.groups, transfer ? 138 : 0);
  const original = createStrokeGroupDocument([...stone, ...tree], {
    ...rock.recipe.options, width: 492, height: 280, seed: transfer ? 121409 : 121401,
  });
  const ids = groups => groups.filter(g => g.role === 'mark').map(g => g.id);
  const branch = tree.find(g => g.id === 'leaf-branches').strokes.find(s => s.id === 'branch-3');
  const guide = branch.points.slice(1, 4).map(({ x, y }) => ({ x, y }));
  const layers = { stone: ids(stone), leaves: ids(tree) };
  // Only the two vertical faces and the crown, upper and lower adjacent sprays trade ink.
  const pools = [layers.stone.slice(1), ['leaf-group-2', 'leaf-group-3', 'leaf-group-4']];
  const options = { guide, radius: 12, pools };
  const balanced = balanceBrushGroups(original, options);
  return { original, balanced, layers, ...options };
}
