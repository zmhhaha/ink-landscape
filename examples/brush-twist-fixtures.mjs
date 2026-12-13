import { createBrushDocument } from '../dist/brush-document.js';

function sample(label, path, width, dryness, seed = 261119) {
  const points = path.map(([x, y, pressure]) => ({ x, y, pressure }));
  const { result } = createBrushDocument(points, {
    seed, width, dryness, ink: '#20251f', opacity: .94, duration: 2,
    smoothing: path.every(([, y]) => y === 120) ? 'linear' : 'catmull-rom',
  });
  const scene = { version: 1, width: 560, height: 240, background: '#f5f2e9', seed, marks: [result] };
  return { scene, label, detail: [154, 75] };
}

export function twistSamples() {
  const straight = [[50, 120, .8], [510, 120, .8]];
  return [
    sample('S1  恒压', straight, 48, .44),
    sample('S2  提按', [[50, 120, .18], [204, 120, .88], [333, 120, .80], [510, 120, .08]], 40, .40),
    sample('P1  湿笔', straight, 48, .14),
  ];
}

export function twistHoldout() {
  return sample('H1  弧笔', [
    [55, 157, .32], [161, 78, .88], [298, 146, .84], [407, 102, .69], [507, 65, .12],
  ], 38, .45, 7127);
}
