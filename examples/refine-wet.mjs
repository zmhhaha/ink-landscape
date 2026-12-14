import { createInkProcessDocument } from '../dist/ink-process.js';
import { renderPaperStudy, renderRefinedWet } from '../dist/ink-canvas.js';

const stroke = (width, dryness, points) => ({
  points: points.map(([x, y, pressure]) => ({ x, y, pressure })),
  options: { width, dryness, opacity: .94, smoothing: 'catmull-rom' },
});
const layer = (id, at, concentration, mark) => ({
  id, at, concentration, water: .94, dryAfter: 2, mode: at === 0 ? 'glaze' : 'wet-mix', strokes: [mark],
});
const make = (width, height, layers) => createInkProcessDocument(layers, {
  width, height, seed: 40213, background: '#f5f1e6', ink: '#18221e', wetModel: 'settling-v1',
}).result;

const sweep = stroke(64, .44, [[24, 103, .08], [87, 64, .75], [170, 55, .96], [241, 73, .8], [339, 47, .04]]);
const base = stroke(62, .13, [[23, 99, .1], [108, 76, .96], [200, 70, .85], [325, 44, .04]]);
const cross = stroke(47, .2, [[103, 17, .1], [150, 65, .9], [221, 107, .58], [296, 114, .04]]);
const breakInk = stroke(44, .27, [[115, 115, .05], [148, 82, .77], [204, 38, .94], [252, 17, .08]]);
export const wetFixtures = {
  mixing: [make(360, 140, [layer('sweep', 0, .68, sweep)])],
  uptake: [.1, 1, 2].map(at => make(144, 144, [
    layer('ridge', 0, .54, stroke(45, .16, [[13, 93, .22], [67, 77, 1], [133, 48, .09]])),
    layer('cut', at, .86, stroke(41, .2, [[39, 14, .14], [75, 75, .94], [119, 131, .05]])),
  ])),
  depth: [make(360, 140, [layer('base', 0, .82, base), layer('cross', .25, .95, cross),
    layer('break', .55, .71, breakInk)])],
};

function study(id, title, sample, mode) {
  const sources = wetFixtures[mode];
  const width = sources[0].width * 2, height = sources[0].height * 2;
  return { id, title, sample, width: width * sources.length, height,
    draw(ctx, revised) {
      const tile = document.createElement('canvas');
      tile.width = width;
      tile.height = height;
      for (const [index, process] of sources.entries()) {
        const render = revised ? renderRefinedWet : renderPaperStudy;
        render(tile.getContext('2d'), process, { time: 8, cellSize: 1 }, mode);
        ctx.drawImage(tile, index * width, 0);
      }
    },
  };
}

export const wetStudies = [
  study(1, '墨色交融', '宽毫弧扫', 'mixing'),
  study(2, '宣纸吸墨', '趁湿 · 半干 · 干叠', 'uptake'),
  study(11, '积墨与破墨', '三层交叠', 'depth'),
];
