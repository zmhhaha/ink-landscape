import { createBrushDocument } from '../dist/brush-document.js';

export function scene(path, width, dryness, seed = 261119) {
  const points = path.map(([x, y, pressure]) => ({ x, y, pressure }));
  const { result } = createBrushDocument(points, {
    width, seed, dryness, opacity: .94, ink: '#20251f', start: 0, duration: 2,
    smoothing: points.length === 2 ? 'linear' : 'catmull-rom',
  });
  return { version: 1, width: 560, height: 240, background: '#f5f2e9', seed, marks: [result] };
}

export function tuftSamples() {
  const horizontal = [[50, 120, .8], [510, 120, .8]];
  return [
    { label: 'S1  恒压', scene: scene(horizontal, 42, .47), detail: [152, 79] },
    { label: 'S2  藤线', scene: scene([
      [46, 158, .16], [158, 82, .68], [300, 146, .88], [416, 91, .67], [516, 68, .04],
    ], 32, .43), detail: [190, 94] },
    { label: 'P1  湿笔', scene: scene(horizontal, 42, .14), detail: [152, 79] },
  ];
}

export function tuftHoldout() {
  return {
    label: 'H1  竹叶', detail: [197, 40],
    scene: scene([
      [84, 184, .13], [190, 105, .78], [316, 78, .97], [423, 92, .48], [498, 135, 0],
    ], 58, .48, 7127),
  };
}
