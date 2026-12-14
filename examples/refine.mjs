import { wetStudies } from './refine-wet.mjs';
import { brushStudies } from './refine-brush.mjs';
import { subjectStudies } from './refine-subjects.mjs';
import { groupStudy } from './refine-groups.mjs';

const studies = [...wetStudies, ...brushStudies, ...subjectStudies, groupStudy].sort((a, b) => a.id - b.id);
const links = Array.from(document.querySelectorAll('nav a'));
const pages = new Map();

function compare(a, b, replay) {
  const read = ctx => ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data;
  const before = read(a), after = read(b), repeated = read(replay);
  const rgb = data => new Uint32Array(data.buffer);
  const left = rgb(before), right = rgb(after), again = rgb(repeated);
  let diff = 0, unstable = 0, lightest = 0, original = 0, revised = 0;
  for (let i = 0; i < left.length; i++) {
    if (left[i] !== right[i]) diff++;
    if (right[i] !== again[i]) unstable++;
    const g = i * 4 + 1;
    lightest = Math.max(lightest, before[g], after[g]);
    original += before[g];
    revised += after[g];
  }
  const ink = lightest * left.length - original;
  if (!ink || !diff) throw new Error('无有效对照');
  const change = 100 * (original - revised) / ink;
  return '变化 ' + (100 * diff / left.length).toFixed(2) + '% · 墨色 ' +
    (change > 0 ? '+' : '') + change.toFixed(2) + '% · 重绘差异 ' + unstable + ' 像素';
}

async function draw(study, row) {
  const output = row.querySelector('output');
  const { id, title, sample, width, height } = study;
  row.querySelector('h2').textContent = String(id).padStart(2, '0') + '  ' + title;
  row.querySelector('span').textContent = sample;
  const [a, b, replay] = [...row.querySelectorAll('canvas'), document.createElement('canvas')].map((canvas, i) => {
    canvas.width = width;
    canvas.height = height;
    canvas.setAttribute('aria-label', title + (i ? '修订' : '原处理'));
    return canvas.getContext('2d', { willReadFrequently: true });
  });
  try {
    await study.draw(a, false);
    await study.draw(b, true);
    await study.draw(replay, true);
    output.textContent = compare(a, b, replay);
  } catch (error) {
    output.className = 'error';
    output.textContent = error.message;
    console.error(error);
  } finally {
    replay.canvas.width = 0;
  }
}

function show() {
  const index = Math.max(0, links.findIndex(link => link.hash === location.hash));
  for (const link of links) link.removeAttribute('aria-current');
  links[index].setAttribute('aria-current', 'page');
  if (!pages.has(index)) {
    const sheet = document.createElement('section');
    pages.set(index, sheet);
    for (const study of studies.slice(index * 3, index * 3 + 3)) {
      const row = document.querySelector('template').content.firstElementChild.cloneNode(true);
      sheet.append(row);
      draw(study, row);
    }
  }
  document.querySelector('#sheets').replaceChildren(pages.get(index));
}

window.addEventListener('hashchange', show);
show();
