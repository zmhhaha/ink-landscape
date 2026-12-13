const point = ([x, y, pressure]) => ({ x, y, pressure });
const path = tuples => tuples.map(point);
const part = (id, seed, width, opacity, start, duration, points, dryness = .24) =>
  ({ id, seed, width, opacity, start, duration, points: path(points), dryness });

export function threadVariants({ source, alternate }) {
  const { thread, ...open } = source;
  return [['A  留白', open], ['B  牵丝', source],
    ['C  改势', { ...source, thread: { ...thread, points: alternate } }]];
}

export function outlineVariants({ source, waist, anchor }) {
  const sides = source.sides.map(runs => runs.length === 1 ? [{ ...runs[0], points: waist }] : runs);
  return [['A  原形', source], ['B  改腰', { ...source, sides }], ['C  移锚', { ...source, ...anchor }]];
}

export function vine() {
  return {
    label: 'S1  藤线', detail: [151, 77], probe: [253, 83, 46, 80],
    source: {
      lead: part('vine-in', 510, 13, .93, 0, .8, [
        [42, 161, .24], [102, 96, .72], [152, 83, .98], [178, 107, .5],
        [157, 134, .46], [134, 114, .36], [169, 83, .79], [232, 111, .15],
      ], .32),
      follow: part('vine-out', 630, 12, .9, 1.2, .8, [
        [322, 139, .16], [392, 150, .89], [435, 116, .56], [470, 80, .63], [520, 72, .08],
      ], .3),
      thread: part('vine-silk', 720, 1.65, .42, .8, .4, [
        [260, 129, .83], [283, 136, .53], [303, 136, .71],
      ], .15),
    },
    alternate: path([[253, 119, .83], [280, 115, .53], [302, 127, .71]]),
  };
}

export function leaves() {
  return {
    label: 'H1  邻叶', detail: [151, 59], probe: [260, 63, 35, 80],
    source: {
      lead: part('leaf-in', 7218, 28, .92, 0, .8, [
        [42, 193, .1], [93, 119, .57], [154, 83, .92], [209, 80, .52], [243, 87, .10],
      ]),
      follow: part('leaf-out', 419, 31, .89, 1.2, .8, [
        [308, 124, .08], [351, 149, .46], [416, 146, .86], [476, 107, .58], [520, 45, .02],
      ]),
      thread: part('leaf-silk', 142, 1.8, .41, .8, .4, [
        [264, 92, .55], [284, 104, .79], [297, 115, .55],
      ], .14),
    },
    alternate: path([[261, 96, .55], [278, 120, .79], [296, 125, .55]]),
  };
}

export function bamboo() {
  return {
    label: 'S2  竹叶', detail: [155, 82], probe: [269, 120, 27, 34],
    source: {
      origin: point([51, 183, .58]), tip: point([507, 51, .28]),
      sides: [
        [part('upper', 2301, 5.8, .91, 0, .9, [
          [126, 136, .74], [206, 104, .94], [317, 82, .68], [423, 69, .48],
        ])],
        [part('lower-a', 2302, 4.7, .84, .9, .5, [[144, 161, .52], [214, 151, .77], [250, 143, .28]]),
          part('lower-b', 2303, 4.7, .84, 1.4, .6, [[316, 128, .21], [367, 113, .9], [439, 88, .56]])],
      ],
    },
    waist: path([[126, 136, .74], [206, 88, .94], [317, 54, .68], [423, 62, .48]]),
    anchor: { tip: point([501, 85, .28]) },
  };
}

export function petal() {
  return {
    label: 'H2  花瓣', detail: [146, 18], probe: [252, 32, 29, 48],
    source: {
      origin: point([71, 181, .42]), tip: point([475, 80, .56]),
      sides: [
        [part('petal-a', 938, 4.3, .8, 0, .45, [[128, 127, .67], [184, 85, .88], [231, 65, .29]]),
          part('petal-b', 762, 4.3, .8, .45, .55, [[301, 41, .28], [382, 34, .84], [447, 49, .6]])],
        [part('petal-lip', 289, 6.8, .93, 1, 1, [
          [163, 168, .62], [270, 177, .94], [398, 170, .69], [467, 130, .51],
        ])],
      ],
    },
    waist: path([[163, 168, .62], [270, 214, .94], [398, 187, .69], [467, 130, .51]]),
    anchor: { origin: point([91, 128, .42]) },
  };
}
