import { createInkScene } from '../dist/core.js';

// Keep the original six probes separate from the unseen path and seeds.
const straight = [[60,120,.85], [500,120,.85]];
const arc = [[58,168,.19], [146,105,.77], [255,70,.98], [371,109,.86], [504,140,.08]];
const corner = [[60,162,.3], [186,80,.96], [295,159,.87], [418,84,.81], [496,145,.06]];
const crossing = [
  [[106,167,.9], [220,100,.84], [377,74,.28]],
  [[168,75,.16], [285,123,.98], [429,165,.24]],
];

function sample(label, paths, dryness, seed = 261119, style = {}) {
  const builder = createInkScene({ width: 560, height: 240, seed, background: '#f5f2e9' });
  paths.forEach((path, index) => {
    builder.stroke(path.map(([x, y, pressure]) => ({ x, y, pressure })), {
      width: 36, id: 'm' + index, seed: seed + index, dryness, opacity: .94,
      ink: '#161b18', smoothing: 'linear', ...style,
    });
  });
  return { label, scene: builder.snapshot() };
}

export function feibaiSamples() {
  return [
    sample('01  湿笔', [straight], .10),
    sample('02  枯笔', [straight], .90),
    sample('03  按提', [arc], .78, 261119, { smoothing: 'catmull-rom' }),
    sample('04  扁锋', [corner], .78, 261119, { nib: 'flat', tipAngle: 1.35 }),
    sample('05  短擦', crossing, .82),
    sample('06  半干', [straight], .58),
  ];
}

export function feibaiHoldouts() {
  return [7127, 9149].flatMap(seed => [
    sample('反向曲笔  ' + seed, [arc.toReversed()], .78, seed, { smoothing: 'catmull-rom' }),
    sample('相交短擦  ' + seed, crossing, .82, seed),
  ]);
}
