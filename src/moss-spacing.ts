import { contactOverlap, reserveBand } from './brush-balance.js';
import { sampleBrushContact } from './brush-contact.js';
import type { StrokeMark, Vec2 } from './types.js';

type MossMode = 'ridge' | 'cluster' | 'both';

/** @internal Short moss contacts in one authored cluster. Never move the anchors. */
export function spaceMoss(marks: readonly StrokeMark[], guide: readonly Vec2[], radius: number,
  mode: MossMode = 'both'): StrokeMark[] {
  if (!['ridge', 'cluster', 'both'].includes(mode)) throw new RangeError('Unknown moss spacing mode');
  if (new Set(marks.map(m => m.id)).size !== marks.length) throw new RangeError('Moss marks require distinct IDs');
  const inside = reserveBand(guide, radius);
  const dots = marks.map(mark => {
    const samples = sampleBrushContact(mark);
    const { weight, overlap } = contactOverlap(samples, inside);
    return { mark, samples, weight, ridge: weight > 0 ? overlap / weight : 0, mass: weight * mark.opacity };
  });
  // The priority order is independent of paint order. A stronger dot counts
  // only once even if multiple contacts cover the same part of its neighbour.
  const ranked = [...dots].sort((a, b) => b.mass - a.mass ||
    (a.mark.id === b.mark.id ? 0 : a.mark.id < b.mark.id ? -1 : 1));
  return dots.map(dot => {
    const { mark, samples, mass, weight } = dot;
    if (!mass || dot === ranked[0]) return mark;
    const stronger = ranked.slice(0, ranked.indexOf(dot));
    const crowded = mode === 'ridge' ? 0 : contactOverlap(samples, (x, y) => stronger.some(other =>
      other.samples.some(p => p.inkLoad > 0 && (x - p.centerX) ** 2 + (y - p.centerY) ** 2 < p.halfWidth ** 2)
    )).overlap / weight;
    // Let incidental touches stand; suppress overlapping secondary dots most.
    const ridge = mode === 'cluster' ? 0 : Math.sqrt(Math.max(0, dot.ridge - .08) / .92);
    const cluster = Math.sqrt(Math.max(0, crowded - .12) / .88);
    if (!ridge && !cluster) return mark;
    return { ...mark, width: mark.width * (1 - Math.min(.52, .28 * ridge + .45 * cluster)),
      opacity: mark.opacity * (1 - Math.min(.60, .58 * ridge + .32 * cluster)) };
  });
}
