import { createInkScene, createRandom } from '../dist/core.js';
import { renderCanvas, renderMossContactStudy } from '../dist/canvas.js';
import { shapeMoss } from '../dist/moss-touch.js';
import { inflectDab, followRock, seatBranch, weatherBark, finishLine } from '../dist/refine-subjects.js';

const page = { width: 400, height: 160, background: '#f5f1e6', seed: 3067 };
const points = coords => coords.map(([x, y, pressure = 1]) => ({ x, y, pressure }));
const line = (builder, coords, width, dryness = .34, opacity = .82) =>
  builder.stroke(points(coords), { width, dryness, opacity, smoothing: 'catmull-rom' });

function dabs(builder, revised) {
  const main = line(builder, [[17, 123, .2], [72, 97], [132, 88], [178, 62, .1]], 3.8);
  const twig = line(builder, [[220, 129], [265, 92, .76], [317, 73, .62], [357, 40, 0]], 4);
  const fork = line(builder, [[268, 92], [294, 103, .5], [350, 99, 0]], 2.8);
  const random = createRandom(page.seed);
  const marks = [];
  for (const [x, y, subject] of [[52, 96, 'moss'], [113, 73, 'moss'], [161, 50, 'moss'],
    [264, 87, 'leaf'], [317, 72, 'leaf'], [346, 52, 'leaf'], [313, 105, 'leaf']]) {
    const count = subject === 'moss' ? 7 : 4;
    for (let i = 0; i < count; i++) {
      const moss = subject === 'moss';
      const angle = moss ? random() * .86 - .67 : i * .79 - 1.41;
      const size = moss ? 10 + random() * 18 : 28 + random() * 16;
      const ax = moss ? x + random() * 40 - 25 : x + random() * 9;
      const ay = moss ? y + random() * 29 - 13 : y + random() * 6;
      const dx = size * Math.cos(angle), dy = size * Math.sin(angle);
      const dot = line(builder, [[ax, ay, .05], [ax + dx * .44, ay + dy * .44 - 1], [ax + dx, ay + dy, .01]],
        moss ? size * .49 : size * .31, random() * .37, .46 + random() * .53);
      const [base] = shapeMoss([dot]);
      marks.push(revised ? inflectDab(base, subject) : base);
    }
  }
  return [main, twig, fork, ...marks];
}

function stone(builder, revised) {
  const crest = [[22, 130], [57, 74], [123, 30], [189, 19], [279, 39], [308, 69], [371, 91], [384, 129]];
  const slope = [[189, 19], [168, 50], [184, 86], [148, 115], [136, 143]];
  const left = points([...crest.slice(0, 3), ...slope, [64, 144]]);
  const right = points([...crest.slice(3), [252, 145], ...slope.slice(1).reverse()]);
  const shared = [builder.wash(left, { opacity: .07 }), builder.wash(right, { opacity: .18 }),
    line(builder, crest, 4.7, .56), line(builder, slope, 3.2, .45)];
  const marks = [left, right].flatMap((region, i) => [
    ...builder.cun(region, { count: 36 + i * 21, width: 2.4, length: 72, opacity: .62, dryness: .48,
      direction: { x: -.43, y: 1 }, smoothing: 'catmull-rom' }),
    ...builder.cun(region, { technique: 'axe', count: 13 + i * 7, length: 67, width: 14, opacity: .47,
      dryness: .57, tipAngle: 0, direction: { x: -.43, y: 1 } }),
  ]);
  return [...shared, ...(revised ? followRock(marks, points(slope)) : marks)];
}

function tree(builder, revised) {
  const trunk = [[26, 130], [105, 108, .94], [180, 83, .83], [244, 91, .63], [313, 50, .34], [381, 30, 0]];
  const body = line(builder, trunk, 36, .32, .49);
  const bark = [];
  for (const offset of [-16, -11, -8, -3, 3, 7, 13, 16]) {
    bark.push(line(builder, trunk.map(([x, y, p = 1]) => [x, y + p * offset, p]),
      Math.abs(offset) === 16 ? 5 : 3.2, .39, .73));
  }
  const branches = [
    line(builder, [[105, 108], [90, 66, .88], [107, 32, .52], [143, 15, 0]], 13),
    line(builder, [[180, 83], [197, 43, .72], [242, 22, 0]], 10),
    line(builder, [[244, 91], [288, 115, .55], [343, 124, .47], [377, 111, 0]], 11),
    line(builder, [[313, 50], [303, 29, .6], [310, 13, 0]], 6),
  ];
  return revised ? [body, ...bark.map(weatherBark), ...branches.map(mark => seatBranch(mark, body.points))]
    : [body, ...bark, ...branches];
}

function endings(builder, revised) {
  return ['expose', 'hide', 'press'].map((type, i) => {
    const y = i * 47 + 34;
    const mark = builder.stroke(points([[29, y + 7, .08], [75, y - 5, .73], [165, y + 2, .6],
      [249, y - 2, .69], [306, y + 2, .68], [366, y - 1, .04]]),
    { width: 23, opacity: .88, seed: 7234, dryness: .29, smoothing: 'catmull-rom' });
    return revised ? finishLine(mark, type) : mark;
  });
}

function study(id, title, sample, make) {
  return { id, title, sample, width: page.width * 2, height: page.height * 2, draw(ctx, revised) {
    const builder = createInkScene(page);
    const marks = make(builder, revised);
    const scene = { ...builder.snapshot(), marks };
    const options = { time: 8, paperTexture: .03 };
    if (id === 7) renderMossContactStudy(ctx, scene, options, 'both');
    else renderCanvas(ctx, scene, options);
  } };
}

export const subjectStudies = [
  study(7, '点苔与点叶', '石苔与枝叶', dabs),
  study(8, '山石皴擦', '折坡石面', stone),
  study(9, '树枝与树皮', '横干分杈', tree),
  study(10, '勾勒与收锋', '露锋、藏锋、顿收', endings),
];
