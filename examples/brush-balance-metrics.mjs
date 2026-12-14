import { sampleBrushContact } from '../dist/brush-contact.js';

function inBand(x, y, guide, radiusSquared) {
  for (let i = 1; i < guide.length; i++) {
    const a = guide[i - 1], b = guide[i];
    const dx = b.x - a.x, dy = b.y - a.y, lengthSquared = dx * dx + dy * dy;
    const u = x - a.x, v = y - a.y;
    const t = lengthSquared ? Math.max(0, Math.min(1, (u * dx + v * dy) / lengthSquared)) : 0;
    if ((u - t * dx) ** 2 + (v - t * dy) ** 2 <= radiusSquared) return true;
  }
  return false;
}

// Integrate rendered green loss in scene units, including both round caps.
export function measureInk({ data, width, height }, scale, guide, radius, paperGreen) {
  let inside = 0, outside = 0;
  for (let row = 0; row < height; row++) {
    const y = (row + .5) / scale;
    for (let col = 0; col < width; col++) {
      const weight = Math.max(0, paperGreen - data[(row * width + col) * 4 + 1]);
      if (!weight) continue;
      if (inBand((col + .5) / scale, y, guide, radius * radius)) inside += weight;
      else outside += weight;
    }
  }
  const area = 1 / (scale * scale);
  return { inside: inside * area, outside: outside * area, total: (inside + outside) * area };
}

// Nominal contact, before clipping and compositing; each source stroke owns one mark.
export function measureBudget(document, groupIds) {
  const selected = new Set(groupIds);
  let index = 0, total = 0;
  for (const group of document.recipe.groups) {
    const end = index + group.strokes.length;
    if (!selected.has(group.id)) { index = end; continue; }
    while (index < end) {
      const mark = document.result.marks[index++];
      const samples = sampleBrushContact(mark);
      for (let i = 1; i < samples.length; i++) {
        const a = samples[i - 1], b = samples[i];
        // The trapezoid's factor of 1/2 cancels the full width's factor of 2.
        total += (a.halfWidth * a.inkLoad + b.halfWidth * b.inkLoad) * (b.distance - a.distance) * mark.opacity;
      }
    }
  }
  return total;
}
