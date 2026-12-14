import { createInkScene, createInkProcessDocument, createRandom } from '../dist/index.js';

const ink = '#152420', stone = '#314a48', haze = '#486b74', paper = '#f5f1e6';
const points = path => path.map(([x, y, pressure = .8]) => ({ x, y, pressure }));
const brush = { version: 1, controls: [] };

// Both studies use the same materials but different authored ridges and reserves.
function landscape(width, height, seed) {
  const settings = { width, height, seed, background: paper };
  const random = createRandom(seed);
  const jitter = n => (random() * 2 - 1) * n;
  const air = createInkScene(settings), ground = createInkScene({ ...settings, seed: seed + 1 });
  const line = (path, size, opacity, dryness = .28, extra = {}) =>
    ground.stroke(points(path), { width: size, opacity, dryness, ink, smoothing: 'catmull-rom', ...extra });

  function crags(path) {
    const out = [path[0]];
    for (let i = 1; i < path.length; i++) {
      const [x, y] = path[i - 1], [u, v] = path[i];
      const steps = Math.ceil(Math.hypot(u - x, v - y) / 4);
      for (let j = 1; j < steps; j++) {
        out.push([x + (u - x) * j / steps + jitter(1.6), y + (v - y) * j / steps + jitter(2.6)]);
      }
      out.push(path[i]);
    }
    return out;
  }

  function distance(path, floor, opacity) {
    const ridge = crags(path);
    for (let i = 0; i < 7; i++) {
      const toe = ridge.filter((_, j) => j % 6 === 0).reverse().map(([x, y]) =>
        [x, Math.max(y + 4, floor + 12 * Math.sin(x / 63) - i * 11 + jitter(5))]);
      const top = ridge.map(([x, y]) => [x, y + jitter(1 + .8 * i)]);
      air.wash(points([...top, ...toe]), { ink: haze, opacity: opacity / 7, roughness: .54, passes: 2 });
    }
  }

  function cliff(path, foot, strength) {
    const ridge = crags(path);
    const outline = points([...ridge, ...foot]);
    ground.wash(outline, { ink: paper, opacity: .82, roughness: .1 });
    ground.wash(outline, { ink: stone, opacity: strength * .32, roughness: .5, passes: 4 });
    line(ridge, 2.3, strength * .83, .56);
    for (let i = 0; i < ridge.length; i += 5) {
      const [x, y] = ridge[i], bend = jitter(27), length = 48 + random() * 136;
      const tone = .11 + random() * .29;
      const cut = [[x, y, .05], [x + bend, y + 22, .92], [x + bend - 10, y + length * .65, .36],
        [x + bend * 2 - 20, y + length, .01]];
      line(cut, 8 + random() * 22, tone * strength, .38 + random() * .32,
        { brush, clip: outline, ink: i % 3 ? stone : '#885833' });
      line(cut, 2.8, strength * .62, .56, { clip: outline });
    }
    ground.cun(outline, { technique: 'pima', count: 118, length: 76, direction: { x: -.34, y: 1 },
      width: 3.7, opacity: strength * .48, ink, dryness: .62 });
  }

  function pine(x, y, scale, lean) {
    const trunk = [[x, y, 1], [x + lean * .2, y - 52 * scale, .75],
      [x + lean * .71, y - 92 * scale, .59], [x + lean, y - 164 * scale, .06]];
    line(trunk, 16 * scale, .93, .44, { brush });
    for (let i = 0; i < 11; i++) {
      const t = i / 11, side = i % 2 ? 1 : -1;
      const u = x + lean * (.54 + .46 * t), v = y - (80 + t * 82) * scale;
      const tx = u + side * scale * (68 - 46 * t + jitter(16)), ty = v - scale * (15 + jitter(15));
      line([[u, v, 1], [u + (tx - u) * .45, v + jitter(8) * scale, .62], [tx, ty, .02]],
        5.5 * scale, .91, .27);
      for (let j = 0; j < 36; j++) {
        const a = tx + jitter(26) * scale, b = ty + jitter(8) * scale;
        line([[a, b, .18], [a + jitter(4) * scale, b - 4 * scale, 1],
          [a + jitter(11) * scale, b - (9 + jitter(5)) * scale, .03]],
        (1.2 + random() * 3.4) * scale, .32 + random() * .55, .26, { ink: j % 4 ? ink : '#49615a' });
      }
    }
  }

  function wet(paths) {
    const layers = paths.map((path, i) => ({
      id: 'rock-' + i, at: .5 + i * .46, concentration: .44, water: .87, dryAfter: 2,
      mode: i ? 'wet-mix' : 'glaze', strokes: [{ points: points(path),
        options: { width: 56 - i * 7, dryness: .34, opacity: .77, smoothing: 'catmull-rom' } }],
    }));
    return createInkProcessDocument(layers, { ...settings, ink: stone, wetModel: 'settling-v1' }).result;
  }
  return { air, ground, line, distance, cliff, pine, wet, jitter };
}

function river() {
  const { air, ground, line, distance, cliff, pine, jitter } = landscape(900, 500, 70216);
  distance([[-12, 172], [106, 103], [148, 128], [216, 87], [350, 200], [462, 153],
    [531, 162], [616, 110], [697, 148], [795, 66], [918, 144]], 247, .21);
  distance([[-10, 224], [158, 144], [273, 199], [345, 187], [464, 239], [540, 225],
    [617, 158], [650, 166], [700, 126], [806, 200], [925, 166]], 292, .33);
  cliff([[528, 306], [619, 276], [672, 227], [728, 249], [779, 213], [820, 218], [916, 173]],
    [[916, 327], [718, 318], [645, 313]], .64);
  for (let i = 0; i < 98; i++) {
    const x = 444 + jitter(506), y = 383 + jitter(77);
    line([[x - 39, y, 0], [x, y + jitter(2), .8], [x + 60 + jitter(40), y, 0]], 1.6, .19, .44);
  }
  cliff([[-12, 301], [59, 275], [114, 328], [197, 341], [229, 375], [305, 391], [348, 429], [421, 466]],
    [[310, 482], [250, 521], [-16, 521]], 1);
  pine(206, 375, .76, 35);
  pine(95, 325, 1.27, 55);
  line([[470, 376, .06], [489, 382, .95], [555, 382, 1], [579, 375, .02]], 7, .94, .23, { brush });
  line([[497, 381, .3], [501, 368, .78], [516, 366, 1], [525, 379, .41]], 10, .9);
  line([[542, 379, .93], [546, 367, 1], [550, 353, .54]], 8, .96, .15, { ink: '#a33922' });
  line([[541, 357, .03], [549, 351, 1], [557, 356, .1]], 5, 1);
  line([[539, 364, .3], [553, 368, .88], [596, 387, .22]], 1.8, .88);
  line([[432, 388, 0], [506, 387, .82], [587, 389, 0]], 2, .59);
  return [air.snapshot(), ground.snapshot()];
}

function peak() {
  const { air, ground, distance, cliff, wet } = landscape(500, 720, 36277);
  distance([[-10, 245], [46, 168], [80, 194], [146, 74], [174, 59], [197, 132],
    [273, 174], [356, 123], [414, 184], [512, 99]], 329, .23);
  distance([[-8, 275], [69, 224], [93, 135], [130, 180], [180, 349], [312, 256],
    [424, 219], [510, 263]], 420, .36);
  cliff([[115, 496], [173, 407], [197, 300], [245, 258], [262, 151], [285, 100],
    [332, 128], [349, 211], [389, 239], [431, 345], [515, 387]],
    [[519, 478], [379, 456], [208, 505]], .87);
  const shade = wet([
    [[311, 136, .03], [315, 208, .82], [279, 303, 1], [261, 425, .01]],
    [[364, 259, .06], [316, 314, .9], [295, 407, .07]],
    [[252, 258, .08], [286, 325, .92], [272, 371, .03]],
  ]);
  const mountain = ground.snapshot();
  const front = landscape(500, 720, 37812);
  front.cliff([[-8, 415], [65, 399], [125, 476], [180, 526], [224, 612], [317, 739]],
    [[-8, 742]], 1);
  front.cliff([[225, 737], [309, 653], [330, 608], [388, 555], [408, 489], [512, 436]],
    [[520, 740]], .86);
  front.pine(392, 571, .73, -38);
  front.pine(107, 491, 1.1, -37);
  front.pine(165, 554, .58, 21);
  return [air.snapshot(), mountain, shade, front.ground.snapshot()];
}

export const compositions = [
  { id: 'river', title: '江上晚渡', build: river },
  { id: 'peak', title: '双松夹涧', build: peak },
];
