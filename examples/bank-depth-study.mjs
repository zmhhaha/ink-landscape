import { bankPainter } from './bank-depth.mjs';
import { compareFrames } from './integrated-scene.mjs';

const form = document.querySelector('form');
const stage = form.elements.stage;
const mode = form.elements.mode;
const button = document.querySelector('button');
const replay = document.querySelector('#replay');
const output = document.querySelector('output');
const body = document.querySelector('tbody');
const figures = document.querySelectorAll('figure');

async function start() {
  const response = await fetch('/works/songwind/layers.json.gz');
  if (!response.ok) throw new Error('未能读取固定笔迹');
  output.textContent = '绘制山居底稿';
  const paint = await bankPainter(await response.json());
  output.textContent = '绘制二轮湿皴';
  const a = await paint('tones');
  output.textContent = '绘制校准湿皴';
  const arms = { calibrated: await paint('calibrated') };
  for (const [i, step] of a.stages.entries()) stage.add(new Option(step.label, i));
  stage.add(new Option('全画', 'full'));
  stage.selectedIndex = a.stages.length - 1;
  mode.value = 'calibrated';
  function show() {
    const b = arms[mode.value];
    if (!b) return;
    const zone = form.elements.zone.value;
    const full = stage.value === 'full';
    figures[1].querySelector('figcaption').textContent = 'B · ' + mode.selectedOptions[0].text;
    for (const [i, arm] of [a, b].entries()) {
      const source = full ? arm.canvas : arm.stages[stage.selectedIndex].detail;
      const canvas = figures[i].querySelector('canvas');
      canvas.width = full ? 1620 : source.width;
      canvas.height = full ? 1080 : source.height;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    }
    b.diff ??= compareFrames(a.canvas, b.canvas);
    document.querySelector('#changes').textContent = '完稿差异 · 右岸 ' + b.diff.wet.changed
      + ' 像素 · 区外 ' + (b.diff.full.changed - b.diff.wet.changed) + ' 像素';
    body.replaceChildren();
    const percent = r => (100 * r.dark / r.count).toFixed(2) + '%';
    for (const [i, step] of a.stages.entries()) {
      const left = step.readings[zone], right = b.stages[i].readings[zone];
      const row = body.insertRow();
      if (i === (full ? a.stages.length - 1 : stage.selectedIndex)) row.setAttribute('aria-current', 'true');
      for (const text of [step.label, percent(left), percent(right), left.mean.toFixed(1), right.mean.toFixed(1),
        left.deviation.toFixed(1), right.deviation.toFixed(1)]) row.insertCell().textContent = text;
    }
  }
  async function renderAgain(check) {
    mode.disabled = button.disabled = true;
    replay.textContent = '';
    const key = mode.value;
    try {
      if (!arms[key] || check) {
        output.textContent = '绘制' + mode.selectedOptions[0].text;
        const fresh = await paint(key);
        if (check) {
          const diff = compareFrames(arms[key].canvas, fresh.canvas);
          replay.textContent = '重绘差异 · ' + diff.full.changed + ' 像素';
          fresh.canvas.width = 0;
        } else arms[key] = fresh;
      }
      output.textContent = '';
    } catch (error) {
      output.textContent = error.message;
      mode.value = 'calibrated';
    } finally {
      mode.disabled = button.disabled = false;
    }
    show();
  }
  form.addEventListener('change', event => event.target === mode ? renderAgain(false) : show());
  button.addEventListener('click', () => renderAgain(true));
  stage.disabled = mode.disabled = document.querySelector('section').hidden = document.querySelector('footer').hidden = false;
  output.textContent = '';
  show();
}

start().catch(error => { output.textContent = error.message; console.error(error); });
