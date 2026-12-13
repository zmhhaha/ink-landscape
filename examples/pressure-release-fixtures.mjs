import { createBrushDocument } from '../dist/index.js';
import { foundationPath, foundationScene } from './foundation-fixtures.mjs';

const arch = [0, .5, 1, .5, 0];

function sample(label, pressures, curve = false) {
  const points = curve ? foundationPath('curve')
    : [{ x: 60, y: 120, pressure: 1 }, { x: 500, y: 120, pressure: 1 }];
  const seed = curve ? 7127 : 261119;
  const doc = createBrushDocument(points, {
    seed, width: 36, opacity: .94, dryness: .12, ink: '#20251f',
    smoothing: curve ? 'catmull-rom' : 'linear', start: 0, duration: 2,
    controls: pressures.map((pressure, index) => ({ at: index / 4, pressure })),
  });
  return { label, scene: foundationScene([doc], seed) };
}

export function pressureSamples() {
  return [
    sample('S1  轻重轻', arch),
    sample('S2  恒压', [.5, .5, .5, .5, .5]),
    sample('S3  纯按', [0, .25, .5, .75, 1]),
    sample('S4  离纸重落', [0, 1, 0, .5, 1]),
  ];
}

export function pressureHoldout() {
  return sample('H1  曲笔', arch, true);
}
