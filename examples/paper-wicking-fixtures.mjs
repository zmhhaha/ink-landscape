import { createInkProcessDocument } from '../dist/ink-process.js';

const paths = {
  cross: {
    seed: 261119, widths: [72, 48],
    base: [[42, 110, .24], [157, 107, .85], [282, 101, 1], [416, 97, .68], [516, 90, .04]],
    top: [[210, 32, .28], [266, 89, .94], [308, 132, .82], [346, 171, 0]],
  },
  reverse: {
    seed: 73103, widths: [64, 54],
    base: [[512, 130, .2], [358, 82, .89], [216, 116, 1], [46, 76, .06]],
    top: [[214, 164, .26], [287, 93, .96], [363, 38, .03]],
  },
};

export function paperScene(shape, at) {
  const { seed, widths, base, top } = paths[shape];
  const stroke = (path, width) => ({
    points: path.map(([x, y, pressure]) => ({ x, y, pressure })),
    options: { width, dryness: .12, opacity: .94, smoothing: 'catmull-rom' },
  });
  const layers = [
    { id: 'base', at: 0, dryAfter: 2, concentration: .52, water: .94, strokes: [stroke(base, widths[0])] },
  ];
  if (at !== undefined) layers.push({
    id: 'cross', at, dryAfter: 2, mode: 'wet-mix', concentration: .92, water: .9, strokes: [stroke(top, widths[1])],
  });
  return createInkProcessDocument(layers, {
    width: 560, height: 200, ink: '#20251f', background: '#f5f2e9', wetModel: 'settling-v1', seed,
  }).result;
}
