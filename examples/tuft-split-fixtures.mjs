import { scene } from './tuft-spread-fixtures.mjs';

export function splitSamples() {
  const short = [[150, 120, .82], [410, 120, .82]];
  return [
    { label: 'S1  恒压短擦', scene: scene(short, 54, .50), detail: [155, 75] },
    { label: 'S2  斜擦', detail: [155, 70], scene: scene([
      [134, 152, .26], [225, 129, .90], [316, 99, .81], [420, 88, .12],
    ], 48, .54, 37) },
    { label: 'P1  湿笔', scene: scene(short, 54, .14), detail: [155, 75] },
  ];
}

export function splitHoldout() {
  return {
    label: 'H1  长扫', detail: [155, 56], scene: scene([
      [42, 164, .24], [148, 110, .8], [279, 90, .94], [416, 119, .65], [516, 153, .12],
    ], 46, .49, 7127),
  };
}
