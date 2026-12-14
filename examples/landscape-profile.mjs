import { compositions } from './landscape-profile-fixtures.mjs';

const works = [...compositions, { id: 'songwind', title: '松風溪釣' }];
const nav = document.querySelector('nav');
const output = document.querySelector('output');
const article = document.querySelector('article');
const stats = document.querySelector('dl');
for (const work of works) {
  const link = document.createElement('a');
  link.href = '#' + work.id;
  link.textContent = work.title;
  nav.append(link);
}

let worker;
function show() {
  worker?.terminate();
  const work = works.find(item => item.id === location.hash.slice(1)) ?? works[0];
  for (const link of nav.children) {
    if (link.hash === '#' + work.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  output.textContent = '读取笔迹';
  stats.replaceChildren();
  article.hidden = true;
  const job = new Worker(new URL('./landscape-profile-worker.mjs', import.meta.url), { type: 'module' });
  worker = job;
  job.onerror = event => { if (job === worker) output.textContent = event.message; };
  job.onmessage = ({ data }) => {
    if (job !== worker) return;
    output.textContent = data.error ?? data.status ?? '';
    if (data.left) {
      article.hidden = false;
      for (const [i, canvas] of document.querySelectorAll('canvas').entries()) {
        const image = i ? data.right : data.left;
        canvas.width = image.width;
        canvas.height = image.height;
        canvas.getContext('2d').putImageData(image, 0, 0);
      }
    }
    if (data.report) {
      const r = data.report;
      const ms = t => t.toFixed(1) + ' ms';
      output.textContent = [work.title, r.width + ' × ' + r.height, r.count + ' 层',
        '变化 ' + (100 * r.changed / (r.width * r.height)).toFixed(2) + '%',
        '默认差异 ' + r.legacy, '缓存差异 ' + r.replay, '清缓存差异 ' + r.cold + ' 像素'].join(' · ');
      for (const [label, value] of [['准备', ms(r.prep)], ['原画首绘', ms(r.classic)], ['修订首绘', ms(r.refined)],
        ['缓存复绘', ms(r.warm)], ['清缓存复绘', ms(r.rebuild)], ['双帧占用', (r.bytes / 1048576).toFixed(2) + ' MiB']]) {
        const column = document.createElement('div');
        const dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.textContent = label;
        dd.textContent = value;
        column.append(dt, dd);
        stats.append(column);
      }
      job.terminate();
    }
  };
  job.postMessage(work.id);
}
window.addEventListener('hashchange', show);
show();
