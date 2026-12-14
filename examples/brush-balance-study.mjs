import { renderCanvas } from '../dist/canvas.js';
import { makeBalanceStudy } from './brush-balance-fixtures.mjs';
import { measureInk } from './brush-balance-metrics.mjs';

const form = document.querySelector('form');
const scale = 4;
const layers = { both: '合图', stone: '皴擦', leaves: '点叶' };
const studies = new Map();

function paint(doc, study, layer) {
  const { guide, radius } = study;
  const scene = doc.result;
  const canvas = document.createElement('canvas');
  canvas.width = scene.width * scale;
  canvas.height = scene.height * scale;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const ids = study.layers[layer];
  const visible = doc.recipe.groups.flatMap(group => group.strokes.map(() => !ids || ids.includes(group.id)));
  const marks = scene.marks.filter((_, i) => visible[i]);
  renderCanvas(ctx, { ...scene, marks }, { time: 8, paperTexture: 0 });
  const paperGreen = parseInt(scene.background.slice(3, 5), 16);
  const ink = measureInk(ctx.getImageData(0, 0, canvas.width, canvas.height), scale, guide, radius, paperGreen);
  return { canvas, ink };
}

function show(target, source, study, detail) {
  const { guide, radius } = study;
  const x = detail ? Math.round(guide[1].x - 82) : 0;
  const y = detail ? Math.round(guide[1].y - 39) : 0;
  target.width = detail ? 164 * scale : source.width;
  target.height = detail ? 78 * scale : source.height;
  const ctx = target.getContext('2d');
  ctx.drawImage(source, -x * scale, -y * scale);
  if (!form.elements.band.checked) return;
  ctx.scale(scale, scale);
  ctx.translate(-x, -y);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(168,63,36,.16)';
  ctx.lineWidth = radius * 2;
  ctx.beginPath();
  for (const point of guide) ctx.lineTo(point.x, point.y);
  ctx.stroke();
}

function refresh() {
  const shape = form.elements.shape.value;
  const layer = form.elements.layer.value;
  if (!studies.has(shape)) {
    const study = makeBalanceStudy(shape === 'transfer');
    const views = {};
    for (const key of Object.keys(layers)) {
      views[key] = [study.original, study.balanced].map(doc => paint(doc, study, key));
    }
    studies.set(shape, { study, views });
  }
  const { study, views } = studies.get(shape);
  document.querySelectorAll('figure').forEach((figure, i) => {
    const [full, detail] = figure.querySelectorAll('canvas');
    show(full, views[layer][i].canvas, study, false);
    show(detail, views[layer][i].canvas, study, true);
  });
  const tbody = document.querySelector('tbody');
  tbody.replaceChildren();
  for (const [key, label] of Object.entries(layers)) {
    const [a, b] = views[key].map(view => view.ink);
    const row = tbody.insertRow();
    if (key === layer) row.setAttribute('aria-current', 'true');
    const change = field => a[field] ? ((b[field] / a[field] - 1) * 100).toFixed(2) + '%' : 'N/A';
    for (const text of [label, Math.round(a.inside), Math.round(b.inside), change('inside'), change('outside'), change('total')]) {
      row.insertCell().textContent = text;
    }
  }
}

form.addEventListener('change', refresh);
refresh();
