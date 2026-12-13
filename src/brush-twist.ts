/** @internal Cross-section study, not a change to public brush controls. */
export type TwistMode = 'fixed' | 'turn' | 'return';

function ramp(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export function twistFrame(mode: TwistMode, progress: number) {
  const turn = mode === 'fixed' ? 0 : ramp((progress - .18) / .25);
  const undo = mode === 'return' ? ramp((progress - .57) / .25) : 0;
  const phase = turn - undo;
  if (phase === 0) return { across: 1, depth: 0 };
  if (phase === 1) return { across: -1, depth: 0 };
  return { across: Math.cos(Math.PI * phase), depth: Math.sin(Math.PI * phase) };
}

// Spread successive tufts through the disk instead of flattening them all
// onto the centerline at a quarter turn. Ink travels with the original tuft.
export function twistTuft(offset: number, group: number, seedPhase: number) {
  const depth = ((seedPhase + group * .61803398875) % 1) * 2 - 1;
  const load = .06 + .94 * ((1 + offset) * .5) ** 2;
  return { depth, load };
}

export function projectTuft(u: number, depth: number, frame: ReturnType<typeof twistFrame>): number {
  const v = depth * Math.sqrt(Math.max(0, 1 - u * u));
  return u * frame.across + v * frame.depth;
}
