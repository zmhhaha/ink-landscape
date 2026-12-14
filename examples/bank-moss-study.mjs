import { renderCanvas, renderMossContactStudy } from '../dist/canvas.js';
import { shapeMoss } from '../dist/moss-touch.js';
import { bankPainter } from './bank-depth.mjs';
import { mossStudy, mossReading, mossCoverage, mossDifference } from './bank-moss.mjs';
import { touchReading } from './moss-touch-metrics.mjs';

const form = document.querySelector('form');
const output = document.querySelector('output');
const button = document.querySelector('button');
const figures = document.querySelectorAll('figure');
const mode = form.elements.mode;
const comparison = new URLSearchParams(location.search).get('study');
const contact = comparison === 'contact';
const touch = comparison === 'touch';
const baseLabel = contact ? '五轮底稿' : touch ? '四轮底稿' : '三轮底稿';
if (touch || contact) {
  const title = contact ? '苔点轮廓与毫束' : '苔点起收';
  document.title = '松風溪釣 · ' + title;
  document.querySelector('h1 small').textContent = title;
  figures[0].querySelector('figcaption').textContent = 'A · ' + baseLabel;
  mode.setAttribute('aria-label', contact ? '接触' : '点形');
  if (contact) {
    mode.replaceChildren(new Option('接触合试', 'both'), new Option('只调轮廓', 'edge'), new Option('只调毫束', 'tufts'));
    for (const figure of figures) {
      const detail = document.createElement('canvas');
      detail.setAttribute('aria-label', '最宽三笔放大');
      figure.append(detail);
    }
  } else {
    mode.replaceChildren(new Option('点形合试', 'all'), new Option('只调提按', 'press'),
      new Option('只用斜扁锋', 'tilt'), new Option('只调枯湿', 'moisture'));
  }
  form.elements.guide.checked = false;
  const heading = document.querySelector('thead th:nth-child(2)');
  heading.textContent = '起收差';
  heading.after(...[contact ? '纹带反差' : '起重/收重', '分笔墨色'].map(label => {
    const cell = document.createElement('th');
    cell.textContent = label;
    return cell;
  }));
}
const labels = new Map(Array.from(mode.options, o => [o.value, o.text]));
const results = new Map();
let paint, scene, reference, current;

function drawDots(canvas, study, marks, draw = renderCanvas) {
  const [x, y, width, height] = study.box;
  canvas.width = width * 8;
  canvas.height = height * 8;
  const ctx = canvas.getContext('2d');
  const local = marks.map(mark => ({ ...mark, points: mark.points.map(p => ({ ...p, x: p.x - x, y: p.y - y })) }));
  draw(ctx, { ...scene, marks: local, width, height }, { time: 8, paperTexture: 0 });
  if (!form.elements.guide.checked) return;
  ctx.scale(8, 8);
  ctx.translate(-x, -y);
  ctx.strokeStyle = '#ae492e';
  ctx.lineWidth = .22;
  ctx.beginPath();
  for (const point of study.guide) ctx.lineTo(point.x, point.y);
  ctx.stroke();
}

function drawDetail(canvas, marks, draw = renderCanvas) {
  const widest = [...marks].sort((a, b) => b.width - a.width).slice(0, 3);
  const local = widest.map((mark, i) => {
    const xs = mark.points.map(p => p.x), ys = mark.points.map(p => p.y);
    const dx = 9 + i * 18 - (Math.max(...xs) + Math.min(...xs)) / 2;
    const dy = 5 - (Math.max(...ys) + Math.min(...ys)) / 2;
    return { ...mark, points: mark.points.map(p => ({ ...p, x: p.x + dx, y: p.y + dy })) };
  });
  canvas.width = 54 * 24;
  canvas.height = 10 * 24;
  draw(canvas.getContext('2d'), { ...scene, marks: local, width: 54, height: 10 }, { time: 8, paperTexture: 0 });
}

function show() {
  const { study, render, renderMoss } = current;
  figures[1].querySelector('figcaption').textContent = 'B · ' + labels.get(mode.value);
  for (const [i, arm] of [reference, render].entries()) {
    const [bank, dots, detail] = figures[i].querySelectorAll('canvas');
    bank.width = 320;
    bank.height = 160;
    bank.getContext('2d').drawImage(arm.canvas, -(1352 + study.shift) * 2, -1308);
    const marks = i ? study.marks : study.original;
    drawDots(dots, study, marks, i ? renderMoss : renderCanvas);
    if (detail) drawDetail(detail, marks, i ? renderMoss : renderCanvas);
  }
  const body = document.querySelector('tbody');
  body.replaceChildren();
  for (const [key, label] of [['base', baseLabel], ...labels]) {
    const reading = results.get(key);
    if (!reading) continue;
    const row = body.insertRow();
    if (key === mode.value) row.setAttribute('aria-current', 'true');
    const details = touch || contact ? [reading.imbalance.toFixed(2) + '%',
      contact ? reading.stripes.toFixed(2) + '%' : reading.entries + '/' + reading.exits, reading.ink] : [reading.edited];
    for (const text of [label, ...details, reading.dark.toFixed(2) + '%', reading.loss.toFixed(2), reading.outside]) {
      row.insertCell().textContent = text;
    }
  }
}

async function sample(key) {
  const study = mossStudy(scene, form.elements.group.value === 'next', touch || contact ? 'both' : key);
  let renderMoss;
  if (contact) {
    study.original = study.marks = shapeMoss(study.marks);
    renderMoss = (ctx, source, options) => renderMossContactStudy(ctx, source, options, key);
  } else if (touch) {
    study.original = study.marks;
    study.marks = shapeMoss(study.original, key);
  }
  if (!results.has('base')) {
    output.textContent = '绘制 · ' + baseLabel;
    if (touch || contact || !reference) reference = await paint('calibrated', touch || contact ? study.original : []);
    results.set('base', { ...mossReading(reference, study), edited: 0, outside: 0,
      ...(touch || contact) && touchReading(scene, study.original, renderCanvas, contact) });
  }
  output.textContent = '绘制 · ' + labels.get(key);
  const render = await paint('calibrated', study.marks, renderMoss);
  const { outside } = mossDifference(reference.canvas, render.canvas, mossCoverage(scene, study, renderMoss));
  const edited = study.marks.filter((m, i) => m !== study.original[i]).length;
  results.set(key, { ...mossReading(render, study), edited, outside,
    ...(touch || contact) && touchReading(scene, study.marks, renderMoss, contact) });
  return { study, render, renderMoss };
}

async function run(action) {
  const controls = [...form.querySelectorAll('fieldset, select, input'), button];
  for (const c of controls) c.disabled = true;
  try {
    await action();
    output.textContent = '';
    show();
  } catch (error) {
    output.textContent = error.message;
    console.error(error);
  } finally {
    for (const c of controls) c.disabled = !reference;
  }
}

form.addEventListener('change', event => {
  if (event.target.name === 'guide') return show();
  if (event.target.name === 'group') results.clear();
  document.querySelector('#replay').textContent = '';
  run(async () => {
    current = await sample(mode.value);
  });
});

button.addEventListener('click', () => run(async () => {
  for (const key of labels.keys()) {
    const check = await sample(key);
    if (key === mode.value) {
      const diff = mossDifference(current.render.canvas, check.render.canvas);
      document.querySelector('#replay').textContent = '重绘差异 · ' + diff.changed + ' 像素';
    }
    check.render.canvas.width = 0;
  }
}));

run(async () => {
  const response = await fetch('/works/songwind/layers.json.gz');
  if (!response.ok) throw new Error('未能读取固定笔迹');
  const layers = await response.json();
  scene = layers.find(([name]) => name === 'beyond the ferry')[1];
  output.textContent = '绘制 · ' + baseLabel;
  paint = await bankPainter(layers);
  current = await sample(mode.value);
  document.querySelector('section').hidden = document.querySelector('footer').hidden = false;
});
