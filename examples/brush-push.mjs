import { createBrushDocument, createNoise1D, sampleStrokePath } from '../dist/index.js';

// Explicit stations make every load and release editable after generation.
export function pushDocuments(points, options, windows = [[.22, .64], [.39, .81]]) {
  const { seed, width, smoothing } = options;
  const length = sampleStrokePath(points, { smoothing }).at(-1).distance;
  const noise = createNoise1D(seed);
  const stations = new Map([[0, 0], [1, 0]]);
  for (const [from, to] of windows) {
    if (!(Number.isFinite(from) && Number.isFinite(to) && 0 <= from && from < to && to <= 1)) {
      throw new RangeError('Expected an increasing push interval in 0..1');
    }
    stations.set(from, 0);
    stations.set(to, 0);
  }
  if (stations.size > 128) throw new RangeError('Too many push intervals');
  const step = Math.max(width * .92, 12, length / 38);
  for (let i = 0, d = 0; d < length && stations.size <= 126; i++) {
    const span = step * (1 + .4 * noise(i * 1.71));
    const press = (d + span * .54) / length, slip = (d + span * .84) / length;
    if (slip >= 1) break;
    if (!stations.has(press)) stations.set(press, .72 + .28 * noise(3.3 + i * .83));
    if (!stations.has(slip)) stations.set(slip, -.66 + .3 * noise(5.7 + i * 1.36));
    d += span;
  }
  const sorted = [...stations].sort(([a], [b]) => a - b);
  return [null, ...windows].map(window => {
    const controls = sorted.map(([at, load]) => {
      const distance = window ? Math.min(at - window[0], window[1] - at) : 0;
      const t = Math.max(0, Math.min(1, distance / .065));
      const force = load * t * t * (3 - 2 * t);
      return { at, pressure: .8 + .11 * force, inkLoad: .88 + (force > 0 ? .12 : .17) * force };
    });
    return createBrushDocument(points, { ...options, controls });
  });
}

export const ridge = {
  label: 'S1  岩棱', detail: [155, 60], width: 32, dryness: .38, seed: 261119,
  path: [[46, 161, .28], [162, 108, .85], [272, 119, .81], [392, 85, .86], [510, 99, .2]],
};

export const bark = {
  label: 'H1  树皮', detail: [155, 75], width: 24, dryness: .44, seed: 7127,
  path: [[62, 75, .20], [174, 108, .73], [282, 94, .94], [398, 141, .76], [498, 175, .13]],
};

export const reverseBark = {
  label: 'H2  反向树皮', detail: [155, 72], width: 27, dryness: .41, seed: 9301,
  path: [[507, 164, .12], [397, 123, .74], [281, 130, .86], [159, 96, .65], [51, 72, .23]],
};

export function pushSample({ path, seed, width, dryness }) {
  return pushDocuments(path.map(([x, y, pressure]) => ({ x, y, pressure })), {
    seed, width, dryness, smoothing: 'catmull-rom', opacity: .94, ink: '#20251f', duration: 2,
  });
}
