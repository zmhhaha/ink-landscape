import { brushRhythmAt } from '../dist/brush-rhythm.js';
import { createBrushDocument } from '../dist/brush-document.js';
import { renderCanvas } from '../dist/canvas.js';

const duration = 2.4;
const studies = [
  {
    title: 'B08  疾徐相间', variant: '先徐后疾',
    timing: { kind: 'accelerate', from: 0, to: 1 },
    paths: [
      ['长横', 261119, [[50, 120, .30], [184, 120, .85], [365, 120, .70], [510, 120, .10]]],
      ['长弧', 7127, [[50, 172, .30], [173, 90, .85], [340, 77, .70], [510, 162, .10]]],
    ],
  },
  {
    title: 'B09  顿驻与再行', variant: '折前顿驻',
    timing: { kind: 'pause', from: .4, to: .65 },
    paths: [
      ['直角折', 37, [[217, 33, .28], [343, 33, .93], [343, 207, .15]]],
      ['斜折', 9301, [[149, 175, .28], [249, 100, .93], [389, 205, .15]]],
    ],
  },
];

function sceneFor([name, seed, path]) {
  const { result } = createBrushDocument(path.map(([x, y, pressure]) => ({ x, y, pressure })), {
    width: path.length === 4 ? 40 : 36, smoothing: name === '长弧' ? 'catmull-rom' : 'linear',
    seed, duration, dryness: .36, ink: '#20251f', opacity: .94,
  });
  return { version: 1, width: 560, height: 240, seed, background: '#f5f2e9', marks: [result] };
}

function view(pair, scene, name, timing) {
  const figure = document.createElement('figure');
  const canvas = document.createElement('canvas');
  canvas.width = scene.width;
  canvas.height = scene.height;
  const caption = document.createElement('figcaption');
  const value = document.createElement('output');
  caption.append(name, value);
  figure.append(caption, canvas);
  pair.append(figure);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  function draw(time) {
    const frame = brushRhythmAt(scene.marks[0], time, timing);
    renderCanvas(ctx, scene, { time: frame.time, clear: true, paperTexture: 0 });
    const held = timing?.kind === 'pause' && time >= timing.from * duration && time <= timing.to * duration;
    value.textContent = (held ? '驻锋 · ' : '笔程 ') + (frame.progress * 100).toFixed(1) + '%';
  }
  function pixels(time) {
    draw(time);
    return ctx.getImageData(0, 0, scene.width, scene.height).data;
  }
  return { draw, pixels };
}

function studyPair({ title, variant, timing, paths }, index) {
  const scene = sceneFor(paths[index]);
  const group = document.createElement('section');
  const heading = document.createElement('h2');
  heading.textContent = title + ' · ' + paths[index][0];
  const pair = document.createElement('div');
  pair.className = 'pair';
  const a = view(pair, scene, 'A  匀速');
  const b = view(pair, scene, 'B  ' + variant, timing);

  // Read the actual canvases, including repeated seeks on one rendering context.
  const same = (x, y) => x.every((byte, i) => byte === y[i]);
  const mid = b.pixels(1.2);
  const checks = [
    ['中段有别', !same(a.pixels(1.2), mid)],
    ['末帧一致', same(a.pixels(duration), b.pixels(duration))],
    ['乱序重播一致', same(mid, b.pixels(1.2))],
  ];
  if (timing.kind === 'pause') {
    const from = timing.from * duration, to = timing.to * duration;
    checks.push(['0.96 至 1.56 秒驻锋不叠墨', same(mid, b.pixels(from)) && same(mid, b.pixels(to))],
      ['恢复行笔', !same(mid, b.pixels(1.8))]);
  }
  const status = document.createElement('p');
  if (checks.some(([, ok]) => !ok)) status.className = 'failed';
  status.textContent = checks.map(([label, ok]) => ok ? label : label + '（未通过）').join(' · ');
  group.append(heading, pair, status);
  document.querySelector('#sheets').append(group);
  return time => { a.draw(time); b.draw(time); };
}

const slider = document.querySelector('#time');
const clock = document.querySelector('#clock');
const play = document.querySelector('#play');
const tabs = document.querySelectorAll('nav button');
let views, animation;

function seek(seconds) {
  slider.value = String(seconds);
  const time = slider.valueAsNumber;
  clock.textContent = time.toFixed(2) + ' / 2.40 s';
  for (const draw of views) draw(time);
}

function pause() {
  cancelAnimationFrame(animation);
  animation = undefined;
  play.textContent = '\u25b6\ufe0e';
  play.title = play.ariaLabel = '播放';
}

play.addEventListener('click', () => {
  if (animation !== undefined) return pause();
  if (slider.valueAsNumber >= duration) seek(0);
  const initial = slider.valueAsNumber;
  let origin;
  play.textContent = '\u23f8\ufe0e';
  play.title = play.ariaLabel = '暂停';
  function step(timestamp) {
    origin ??= timestamp;
    seek(Math.min(duration, initial + (timestamp - origin) / 1000));
    if (slider.valueAsNumber >= duration) pause();
    else animation = requestAnimationFrame(step);
  }
  animation = requestAnimationFrame(step);
});
slider.addEventListener('input', () => { pause(); seek(slider.valueAsNumber); });

function select(index) {
  pause();
  tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === index)));
  document.querySelector('#sheets').replaceChildren();
  views = studies.map(study => studyPair(study, index));
  seek(slider.valueAsNumber);
}

tabs.forEach((tab, index) => tab.addEventListener('click', () => select(index)));
select(0);
