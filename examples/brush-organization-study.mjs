import { renderCanvas } from '../dist/canvas.js';
import { compileStrokeGroupRecipe } from '../dist/stroke-group-document.js';
import { createBrushOrganizationStudies } from './brush-organization-fixtures.mjs';
import { createBrushOrganizationScene } from './brush-organization-scene.mjs';

const time = 8, records = [], status = document.querySelector('#status');
let scene;
const clone = value => JSON.parse(JSON.stringify(value));
const equal = (a, b) => a.length === b.length && a.every((value, index) => value === b[index]);
const yieldFrame = () => new Promise(resolve => setTimeout(resolve, 0));
function paint(documentData, canvas = document.createElement('canvas'), at = time) {
  canvas.width = documentData.result.width; canvas.height = documentData.result.height;
  renderCanvas(canvas.getContext('2d', { willReadFrequently: true }), documentData.result, { time: at, paperTexture: 0 });
  return canvas;
}
function pixels(canvas) { return canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height).data; }
function figure(canvas, label) {
  const node = document.createElement('figure'), caption = document.createElement('figcaption');
  caption.textContent = label; canvas.setAttribute('aria-label', label); node.append(caption, canvas); return node;
}
function download(blob, name) {
  if (!blob) throw new Error('未生成导出文件');
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function comparisonSheet(selected = records, title = '笔法组合 · 同一石形的前后对照') {
  const width = selected[0].baseline.result.width, height = selected[0].baseline.result.height;
  const margin = 24, gap = 24, heading = 112, rowHeight = height + 82;
  const output = document.createElement('canvas'); output.width = width * 2 + margin * 2 + gap;
  output.height = heading + selected.length * rowHeight + 16;
  const ctx = output.getContext('2d'); ctx.fillStyle = '#f5f2e9'; ctx.fillRect(0, 0, output.width, output.height);
  ctx.fillStyle = '#30372d'; ctx.font = '27px sans-serif'; ctx.fillText(title, margin, 37);
  ctx.font = '15px sans-serif'; ctx.fillText('固定形状与种子 · 比较勾线、薄染、皴擦与浓点的组合', margin, 67);
  ctx.fillText('原组合', margin, 97); ctx.fillText('优化组合', margin + width + gap, 97);
  selected.forEach((record, index) => {
    const y = heading + index * rowHeight;
    ctx.font = '19px sans-serif'; ctx.fillText(record.title, margin, y + 25);
    ctx.drawImage(record.canvases.baseline, margin, y + 36); ctx.drawImage(record.canvases.improved, margin + width + gap, y + 36);
    ctx.font = '13px sans-serif'; ctx.fillText('薄染连接体面，皴笔顺势，局部重墨，基脚留白。', margin, y + height + 65);
  });
  return output;
}
async function verify() {
  const checks = [];
  for (const record of [...records, scene]) {
    for (const key of ['baseline', 'improved']) {
      const original = record[key], source = clone(original.recipe), rebuilt = { result: compileStrokeGroupRecipe(source) };
      const canvas = paint(original), before = pixels(canvas);
      checks.push({ name: record.id + '/' + key + ': JSON像素重建', passed: equal(before, pixels(paint(rebuilt))) });
      paint(original, canvas, -1); paint(original, canvas, time);
      checks.push({ name: record.id + '/' + key + ': 绝对时间乱序重放', passed: equal(before, pixels(canvas)) });
    }
    checks.push({ name: record.id + ': 前后画面存在差异', passed: !equal(pixels(record.canvases.baseline), pixels(record.canvases.improved)) });
    await yieldFrame();
  }
  const chosen = records[0].improved, edited = clone(chosen.recipe);
  const stroke = edited.groups.flatMap(group => group.strokes).find(stroke => (stroke.options?.opacity ?? 1) > .2);
  if (!stroke) throw new Error('没有可编辑笔迹');
  stroke.options = { ...stroke.options, width: (stroke.options?.width ?? 3) * 1.6 };
  checks.push({ name: '局部改笔可见', passed: !equal(pixels(paint(chosen)), pixels(paint({ result: compileStrokeGroupRecipe(edited) }))) });
  const report = { passed: checks.every(check => check.passed), checks, render: { backend: 'Canvas 2D', time, paperTexture: 0 }, userAgent: navigator.userAgent };
  document.querySelector('#report').textContent = JSON.stringify(report, null, 2);
  document.body.dataset.verifyStatus = report.passed ? 'passed' : 'failed';
  status.textContent = `${checks.filter(check => check.passed).length}/${checks.length} 项工程检查通过 · 画面待评价`;
  return report;
}
async function initialize() {
  document.body.dataset.status = 'loading';
  for (const study of createBrushOrganizationStudies()) {
    const section = document.createElement('section'), heading = document.createElement('h2'), pair = document.createElement('div');
    heading.textContent = study.title; pair.className = 'pair';
    const record = { ...study, canvases: {} };
    for (const [key, label] of [['baseline', '原组合'], ['improved', '优化组合']]) {
      record.canvases[key] = paint(record[key]); pair.append(figure(record.canvases[key], study.title + ' · ' + label)); await yieldFrame();
    }
    const note = document.createElement('p'); note.className = 'note';
    note.textContent = Array.isArray(study.changes) ? study.changes.join('；') : study.changes;
    section.append(heading, pair, note); document.querySelector('#studies').append(section); records.push(record);
  }
  scene = { id: 'composition', title: '山水中的笔法组合', ...createBrushOrganizationScene(), canvases: {} };
  for (const [key, label] of [['baseline', '原组合'], ['improved', '优化组合']]) {
    scene.canvases[key] = paint(scene[key]); document.querySelector('#scene-pair').append(figure(scene.canvases[key], label)); await yieldFrame();
  }
  document.querySelector('#scene-description').textContent = scene.description;
  document.querySelector('#scene-limits').textContent = scene.limits;
  document.querySelectorAll('button').forEach(button => { button.disabled = false; });
  document.body.dataset.status = 'ready'; await verify();
}
document.querySelector('#save-comparison').addEventListener('click', () => comparisonSheet().toBlob(blob => download(blob, 'brush-organization-comparison.png')));
document.querySelector('#save-scene').addEventListener('click', () => scene.canvases.improved.toBlob(blob => download(blob, 'brush-organization-landscape.png')));
document.querySelector('#save-scene-pair').addEventListener('click', () => comparisonSheet([scene], '山水组合 · 同布局前后对照').toBlob(blob => download(blob, 'brush-organization-landscape-comparison.png')));
document.querySelector('#save-source').addEventListener('click', () => {
  const source = { version: 1, study: 'brush-organization-v1', render: { time, paperTexture: 0 },
    cases: [...records, scene].map(({ canvases, ...record }) => ({ ...record,
      baseline: { version: 1, recipe: record.baseline.recipe }, improved: { version: 1, recipe: record.improved.recipe } })) };
  download(new Blob([JSON.stringify(source, null, 2)], { type: 'application/json' }), 'brush-organization-sources.json');
});
document.querySelector('#verify').addEventListener('click', () => verify().catch(error => { status.textContent = error.message; }));
initialize().catch(error => { status.textContent = error.message; document.body.dataset.status = 'failed'; document.querySelector('#report').textContent = error.stack; });
