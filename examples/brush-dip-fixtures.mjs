import { scene } from './tuft-spread-fixtures.mjs';

export function dipSamples() {
  const straight = [[50, 120, .82], [510, 120, .82]];
  return [
    { label: 'S1  恒压', detail: [155, 75], scene: scene(straight, 58, .37) },
    { label: 'S2  叶面', detail: [155, 49], scene: scene([
      [76, 173, .22], [165, 106, .75], [289, 83, .99], [419, 104, .57], [496, 149, .04],
    ], 74, .27, 37) },
    { label: 'P1  湿笔', detail: [155, 75], scene: scene(straight, 58, .14) },
    { label: 'H1  反向石面', detail: [215, 44], scene: scene([
      [493, 158, .16], [363, 77, .89], [265, 106, .88], [127, 140, .74], [56, 108, .21],
    ], 60, .42, 7127) },
  ];
}
