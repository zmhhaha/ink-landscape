import { landscapePainter, compareFrames } from './integrated-scene.mjs';

const form = document.querySelector('form');
const select = form.elements.left;
const output = document.querySelector('output');
const button = document.querySelector('button');
const figures = document.querySelectorAll('figure');
const tones = new URLSearchParams(location.search).get('study') === 'tones';
const proofs = tones ? [] : undefined;
const first = tones ? 'all' : 'base';
const last = tones ? 'tones' : 'all';
if (tones) {
  document.title = '松風溪釣 · 长皴与湿叠';
  document.querySelector('h1 small').textContent = '长皴与湿叠';
  select.replaceChildren(new Option('首轮联合稿', 'all'), new Option('关闭续墨', 'response'), new Option('关闭透光', 'core'));
  const label = document.createElement('label');
  const radio = document.createElement('input');
  Object.assign(radio, { type: 'radio', name: 'view', value: 'tails' });
  label.append(radio, '长皴分笔');
  form.querySelector('fieldset').append(label);
  figures[1].querySelector('figcaption').textContent = 'B · 续墨与透光';
  document.querySelector('th:last-child').textContent = '二轮墨色变化';
}
const labels = new Map(Array.from(select.options, option => [option.value, option.text]));
const results = new Map();
const pause = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
let paint, baseline, combined, comparison;

function show() {
  if (!comparison || !combined) return;
  const wet = form.elements.view.value === 'wet';
  const isolated = form.elements.view.value === 'tails';
  const [x, y, w, h] = wet ? [1345, 650, 176, 96] : tones ? [135, 984, 176, 96] : [40, 888, 352, 192];
  figures[0].querySelector('figcaption').textContent = 'A · ' + select.selectedOptions[0].text;
  if (tones) figures[1].querySelector('figcaption').textContent = 'B · 续墨与透光';
  for (const [i, source] of [comparison, combined].entries()) {
    const [whole, detail] = figures[i].querySelectorAll('canvas');
    whole.width = source.width / 2;
    whole.height = source.height / 2;
    const ctx = whole.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, whole.width, whole.height);
    if (isolated) {
      const proof = proofs[i || select.value === 'core' ? 1 : 0];
      detail.width = proof.canvas.width;
      detail.height = proof.canvas.height;
      detail.getContext('2d').drawImage(proof.canvas, 0, 0);
      figures[i].querySelector('figcaption').textContent += ' · 笔尾墨色（上 / 下）' + proof.rows.join(' / ');
    } else {
      detail.width = w * 2;
      detail.height = h * 2;
      detail.getContext('2d').drawImage(source, -x * 2, -y * 2);
    }
  }
}

function record(mode, image) {
  if (!results.has(mode)) results.set(mode, compareFrames(image, combined));
  const body = document.querySelector('tbody');
  body.replaceChildren();
  for (const [key, label] of labels) {
    if (!results.has(key)) continue;
    const { bank, wet, far, full } = results.get(key);
    const row = body.insertRow();
    if (key === select.value) row.setAttribute('aria-current', 'true');
    for (const value of [label, bank.changed, wet.changed, far.changed, full.peak,
      (100 * full.delta / full.original).toFixed(4) + '%']) row.insertCell().textContent = value;
  }
}

async function run(action) {
  select.disabled = button.disabled = true;
  try {
    await action();
    output.textContent = '';
  } catch (error) {
    output.textContent = error.message;
    console.error(error);
  } finally {
    select.disabled = button.disabled = !combined;
  }
}

select.addEventListener('change', () => run(async () => {
  const mode = select.value;
  output.textContent = '绘制' + labels.get(mode);
  await pause();
  comparison = mode === first ? baseline : await paint(mode);
  if (mode !== first && mode !== 'original') {
    form.elements.view.value = mode === 'paper' || mode === 'core' ? 'wet' : 'bank';
  }
  record(mode, comparison);
  show();
}));
form.elements.view.forEach(radio => radio.addEventListener('change', show));

button.addEventListener('click', () => run(async () => {
  for (const [mode, name] of labels) {
    if (mode === last || mode === first) continue;
    output.textContent = '复核 · ' + name;
    await pause();
    results.delete(mode);
    const test = await paint(mode);
    record(mode, test);
    test.width = 0;
  }
  labels.set(last, tones ? '二轮重绘' : '联合重绘');
  results.delete(last);
  output.textContent = '复核 · ' + labels.get(last);
  record(last, await paint(last));
}));

run(async () => {
  const response = await fetch('/works/songwind/layers.json.gz');
  if (!response.ok) throw new Error('未能读取松風溪釣固定笔迹');
  const layers = await response.json();
  output.textContent = '绘制山水底稿';
  await pause();
  paint = await landscapePainter(layers, proofs);
  output.textContent = '绘制' + labels.get(first);
  await pause();
  comparison = baseline = await paint(first);
  output.textContent = tones ? '绘制二轮稿' : '绘制联合稿';
  combined = await paint(last);
  record(first, baseline);
  show();
  document.querySelector('section').hidden = document.querySelector('footer').hidden = false;
});
