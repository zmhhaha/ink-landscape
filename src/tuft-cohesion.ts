export interface BandPoint {
  readonly x: number;
  readonly y: number;
  readonly nx: number;
  readonly ny: number;
  readonly left: number;
  readonly right: number;
  readonly distance: number;
}

/** @internal Pull the root of each detached run towards its own wet edge.
 * Work after clipping: translation cannot restore a clipped-away branch. */
export function cohereTuft(points: readonly BandPoint[], body: readonly BandPoint[],
  active: readonly boolean[], width: number): BandPoint[] {
  let root = -Infinity;
  return points.map((p, i) => {
    const wet = body[i]!;
    const center = (p.x - wet.x) * p.nx + (p.y - wet.y) * p.ny;
    const edge = center < 0 ? wet.right : wet.left;
    const gap = Math.abs(center) - (center < 0 ? p.left : p.right) - edge;
    const touching = p.left + p.right > 1e-8;
    if (!active[i] || edge <= 0 || gap <= 0) {
      root = -Infinity;
      return p;
    }
    const previous = points[i - 1];
    if (touching && (!previous || previous.left + previous.right <= 1e-8)) root = p.distance;
    // The zero-width point before a root is also the cap of the new ribbon.
    const next = points[i + 1];
    const cap = !touching && next && next.left + next.right > 1e-8 && active[i + 1];
    const travel = cap ? 0 : p.distance - root;
    // A distant strand needs more travel to peel away without a sharp barb.
    const t = Math.max(0, (travel - width * .16) / (width * .52 + 3 * gap));
    if (t >= 1) return p;
    const overlap = Math.min(gap, edge * .25, width * .015);
    const shift = Math.sign(center) * (gap + overlap) * (1 - t * t * (3 - 2 * t));
    return { ...p, x: p.x - p.nx * shift, y: p.y - p.ny * shift };
  });
}
