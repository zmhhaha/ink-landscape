import { renderCanvas } from '../dist/canvas.js';
import { sampleStrokePath } from '../dist/path.js';

// Persistent stripes remain visible after averaging aligned, transverse profiles.
function stripeContrast(mark, points, data, stride, zoom, paper) {
  const path = sampleStrokePath(points, { spacing: .04, smoothing: mark.smoothing });
  const profile = new Float64Array(9);
  for (let i = 0; i <= 12; i++) {
    const s = path[Math.round((path.length - 1) * (.25 + i / 24))];
    const angle = mark.tipAngle - Math.atan2(s.ny, s.nx);
    const radius = mark.width * s.pressure * Math.hypot(Math.cos(angle), .16 * Math.sin(angle)) / 2;
    for (let j = 0; j < profile.length; j++) {
      const offset = (j - 4) * .15 * radius;
      const x = Math.floor((s.x + offset * s.nx) * zoom);
      const y = Math.floor((s.y + offset * s.ny) * zoom);
      profile[j] += paper - data[(y * stride + x) * 4 + 1];
    }
  }
  const mean = profile.reduce((a, b) => a + b, 0) / profile.length;
  const variance = profile.reduce((sum, p) => sum + (p - mean) ** 2, 0) / profile.length;
  return mean > 0 ? 100 * Math.sqrt(variance) / mean : 0;
}

// Render one dot at a time so overlaps cannot bias its entry/exit balance.
export function touchReading(scene, marks, draw = renderCanvas, measureStripes = false) {
  const zoom = 8;
  const paper = parseInt(scene.background.slice(3, 5), 16);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let sum = 0, count = 0, ink = 0, entries = 0, exits = 0;
  const contrasts = [];
  for (const mark of marks) {
    const xs = mark.points.map(p => p.x), ys = mark.points.map(p => p.y);
    const pad = Math.ceil(mark.width + 2);
    const x = Math.floor(Math.min(...xs)) - pad, y = Math.floor(Math.min(...ys)) - pad;
    const width = Math.ceil(Math.max(...xs)) + pad - x, height = Math.ceil(Math.max(...ys)) + pad - y;
    const points = mark.points.map(p => ({ ...p, x: p.x - x, y: p.y - y }));
    const start = points[0], end = points.at(-1);
    const dx = end.x - start.x, dy = end.y - start.y;
    const length2 = dx * dx + dy * dy;
    canvas.width = width * zoom;
    canvas.height = height * zoom;
    draw(ctx, { ...scene, width, height, marks: [{ ...mark, points }] }, { time: 8, paperTexture: 0 });
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    if (measureStripes && mark.width >= 3) {
      contrasts.push(stripeContrast(mark, points, data, canvas.width, zoom, paper));
    }
    let head = 0, tail = 0;
    for (let i = 0; i < data.length / 4; i++) {
      const loss = paper - data[4 * i + 1];
      if (loss <= 0) continue;
      ink += loss;
      const u = (i % canvas.width + .5) / zoom - start.x;
      const v = (Math.floor(i / canvas.width) + .5) / zoom - start.y;
      const t = (u * dx + v * dy) / length2;
      if (t < .25) head += loss;
      if (t > .75) tail += loss;
    }
    if (head + tail > 0) {
      sum += Math.abs(head - tail) / (head + tail);
      if (head > tail) entries++;
      if (tail > head) exits++;
      count++;
    }
  }
  const stripes = contrasts.length ? contrasts.reduce((a, b) => a + b, 0) / contrasts.length : 0;
  return { imbalance: count ? 100 * sum / count : 0, entries, exits, ink: Math.round(ink / (zoom * zoom)), stripes };
}
