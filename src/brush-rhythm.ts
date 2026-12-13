import type { StrokeMark } from './types.js';

/** @internal An interval in fractions of one mark's original duration. */
export interface BrushTiming {
  readonly kind: 'accelerate' | 'pause';
  readonly from: number;
  readonly to: number;
}

/** Map one stroke's absolute time to the existing linear renderer's clock. */
export function brushRhythmAt(mark: Pick<StrokeMark, 'start' | 'duration'>, time: number, timing?: BrushTiming) {
  const { start, duration } = mark;
  if (!Number.isFinite(start) || !Number.isFinite(duration) || !Number.isFinite(time)) {
    throw new TypeError('Stroke timing and time must be finite');
  }
  if (start < 0 || duration < 0) throw new RangeError('Stroke timing must be nonnegative');
  if (timing) {
    const { kind, from, to } = timing;
    if ((kind !== 'accelerate' && kind !== 'pause') || !Number.isFinite(from) || !Number.isFinite(to)
      || from < 0 || from >= to || to > 1 || (kind === 'pause' && to === 1)) {
      throw new RangeError('Invalid brush timing interval');
    }
  }
  const elapsed = time < start ? 0 : duration === 0 ? 1 : Math.min(1, (time - start) / duration);
  let progress = elapsed;
  if (timing && elapsed > timing.from && elapsed < 1) {
    const { kind, from, to } = timing;
    if (kind === 'pause') {
      progress = elapsed <= to ? from : from + (1 - from) * ((elapsed - to) / (1 - to));
    } else if (elapsed < to) {
      const v = (elapsed - from) / (to - from);
      progress = from + (to - from) * v * (.4 + .6 * v);
    }
  }
  return { progress, time: progress === elapsed ? time : start + progress * duration };
}
