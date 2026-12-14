import { depletionScene } from './brush-depletion-fixtures.mjs';

const form = document.querySelector('form');
const strokes = document.querySelector('#strokes');
const readings = document.querySelector('tbody');

function canvas(width, height) {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  return el.getContext('2d', { willReadFrequently: true });
}

function draw(sample, variants, read, { makeScene = depletionScene, pressures = [['轻行', .2], ['重按', 1]] }) {
  document.querySelector('figcaption b').textContent = sample.label + ' · ' + sample.width;
  strokes.replaceChildren();
  readings.replaceChildren();
  for (const [mode, render] of variants) {
    let light;
    for (const [press, pressure] of pressures) {
      const scene = makeScene(sample, pressure);
      const ctx = canvas(scene.width, scene.height);
      render(ctx, scene, { time: 2, paperTexture: 0 });
      const original = canvas(560, 158), detail = canvas(500, 158);
      original.drawImage(ctx.canvas, 0, -41);
      detail.drawImage(ctx.canvas, sample.detail ?? 270, sample.detailY ?? 81, 250, 79, 0, 0, 500, 158);
      const row = document.createElement('div');
      row.className = 'row';
      const title = document.createElement('strong');
      title.textContent = mode + ' · ' + press;
      row.append(title, original.canvas, detail.canvas);
      strokes.append(row);

      const values = read({ sample, ctx, mark: scene.marks[0], render, light });
      const line = readings.insertRow();
      for (const value of [title.textContent, ...values]) {
        line.insertCell().textContent = value;
      }
      light ??= ctx;
    }
  }
}

export function pressureSheet(samples, variants, read, options = {}) {
  for (const [index, sample] of samples.entries()) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'sample';
    input.checked = index === 0;
    input.addEventListener('change', () => draw(sample, variants, read, options));
    label.append(input, sample.label);
    form.append(label);
  }
  draw(samples[0], variants, read, options);
}
