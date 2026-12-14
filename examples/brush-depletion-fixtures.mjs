import { createBrushDocument } from '../dist/brush-document.js';

const horizontal = [[50, 120], [510, 120]];
export const depletionSamples = [
  { label: '横行', path: horizontal, width: 44, dryness: .25 },
  { label: '湿笔', path: horizontal, width: 44, dryness: .10 },
  { label: '短笔', path: [[226, 120], [306, 120]], width: 44, dryness: .25, region: [278, 296], detail: 145 },
  { label: '转弧', path: [[48, 145], [154, 84], [266, 99], [384, 136], [510, 91]],
    width: 48, dryness: .32, seed: 9417 },
];

export function depletionScene({ path, width, dryness, seed = 261119 }, pressure) {
  const { result } = createBrushDocument(path.map(([x, y]) => ({ x, y, pressure: 1 })), {
    width, dryness, seed, opacity: .94, ink: '#20251f', start: 0, duration: 2,
    smoothing: path.length === 2 ? 'linear' : 'catmull-rom',
    controls: [
      { at: 0, pressure: .18 }, { at: .06, pressure: .56 },
      { at: .12, pressure }, { at: .40, pressure },
      { at: .48, pressure: .78 }, { at: .9, pressure: .78 }, { at: 1, pressure: 0 },
    ],
  });
  return { version: 1, width: 560, height: 240, background: '#f5f2e9', seed, marks: [result] };
}
