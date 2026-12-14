import { renderCanvas, renderReboundStudy, renderCohesionStudy, renderCoreReserveStudy,
  renderRefinedBrushStudy } from '../dist/canvas.js';
import { reboundSamples, reboundScene } from './brush-rebound-fixtures.mjs';
import { depletionSamples, depletionScene } from './brush-depletion-fixtures.mjs';

function pair(id, title, sample, mode, baseline, first, second) {
  const marks = [first, second].map(({ marks: [mark] }, index) => ({
    ...mark, id: mode + index, points: mark.points.map(p => ({ ...p, y: p.y - 54 + index * 94 })),
  }));
  const scene = { ...first, width: 560, height: 210, marks };
  return { id, title, sample, width: 896, height: 336, draw(ctx, revised) {
    const draw = revised ? renderRefinedBrushStudy : baseline;
    draw(ctx, scene, { time: 2, paperTexture: 0 }, mode);
  } };
}

const turn = depletionSamples[3];
const reverse = { ...turn, path: [...turn.path].reverse(), seed: 12453 };
export const brushStudies = [
  pair(3, '笔锋受力', '短按与持续重按', 'cushion', renderReboundStudy,
    reboundScene(reboundSamples[0], .15), reboundScene(reboundSamples[0], 1)),
  pair(4, '毫束聚散', '转弧与反扫', 'seat', renderCohesionStudy,
    depletionScene(turn, .94), depletionScene(reverse, .72)),
  pair(5, '飞白生成', '枯横与枯弧', 'broken', renderCanvas,
    depletionScene({ ...depletionSamples[0], dryness: .71 }, .93),
    depletionScene({ ...turn, dryness: .77 }, .86)),
  pair(6, '笔内墨量分布', '重按后横行与转弧', 'feed', renderCoreReserveStudy,
    depletionScene(depletionSamples[0], .98), depletionScene(turn, .94)),
];
