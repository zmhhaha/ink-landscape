import { createBrushDocument } from '../dist/brush-document.js';
import { foundationScene } from './foundation-fixtures.mjs';

const straight = [[50, 120], [510, 120]];
export const reboundSamples = [
  { label: '同峰', path: straight, width: 52, detail: 170 },
  { label: '离纸', path: straight, width: 52, detail: 170, lift: true },
  { label: '弯笔', path: [[54, 150], [158, 96], [254, 109], [380, 145], [506, 80]],
    width: 44, detail: 210, detailY: 82, seed: 7329, dryness: .28 },
];

export function reboundScene({ path, width, seed = 261119, dryness = .12, lift }, pressure) {
  const points = path.map(([x, y]) => ({ x, y, pressure: 1 }));
  const controls = [
    { at: 0, pressure: .10 }, { at: .18, pressure: .10 },
    { at: .26, pressure }, { at: .39, pressure }, { at: .42, pressure: 1 },
    { at: .48, pressure: lift ? 0 : .36 },
    ...(lift ? [{ at: .57, pressure: 0 }] : []),
    { at: .66, pressure: .36 }, { at: .76, pressure: .84 },
    { at: .92, pressure: .12 }, { at: 1, pressure: 0 },
  ];
  return foundationScene([createBrushDocument(points, {
    seed, width, dryness, controls, opacity: .94, ink: '#20251f', start: 0, duration: 2,
    smoothing: path.length === 2 ? 'linear' : 'catmull-rom',
  })], seed);
}
