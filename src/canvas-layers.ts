import { renderCanvas } from './canvas.js';
import { renderInkProcess } from './ink-canvas.js';
import type { InkProcess } from './ink-process.js';
import type { InkScene, RenderOptions } from './types.js';

export type CanvasLayer = InkScene | InkProcess;
type Target = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface CanvasLayerOptions extends Omit<RenderOptions, 'clear'> {
  /** Scene units per wet-ink grid cell, default 2. */
  readonly cellSize?: number;
}

export interface PreparedCanvasLayers {
  readonly width: number;
  readonly height: number;
  /** Retained RGBA8 backing pixels, excluding the source snapshot and transient work. */
  readonly cacheBytes: number;
  clearCache(): void;
  render(ctx: Target, options?: CanvasLayerOptions): { readonly cacheHit: boolean };
}

function copyFrame(ctx: Target, frame: HTMLCanvasElement | OffscreenCanvas): void {
  ctx.save();
  try {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = ctx.shadowOffsetX = ctx.shadowOffsetY = 0;
    ctx.filter = 'none';
    ctx.clearRect(0, 0, frame.width, frame.height);
    ctx.drawImage(frame, 0, 0);
  } finally { ctx.restore(); }
}

/**
 * Snapshot same-size layers in paint order. Only the first supplies paper.
 * The cache belongs to this snapshot; prepare again after editing the source.
 * Retain up to four frames within maxCacheBytes (32 MiB by default, 0 disables).
 */
export function prepareCanvasLayers(layers: readonly CanvasLayer[],
  { maxCacheBytes = 32 * 1024 * 1024 }: { readonly maxCacheBytes?: number } = {}): PreparedCanvasLayers {
  if (!Number.isSafeInteger(maxCacheBytes) || maxCacheBytes < 0) throw new RangeError('Invalid frame cache budget');
  if (!Array.isArray(layers) || !layers[0]) throw new RangeError('Canvas layers cannot be empty');
  const { width, height } = layers[0] as CanvasLayer;
  if (!(width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height))) {
    throw new RangeError('Invalid layer dimensions');
  }
  for (const layer of layers) {
    if (!layer || layer.version !== 1 || layer.width !== width || layer.height !== height ||
        ('marks' in layer) === ('layers' in layer) ||
        !Array.isArray('marks' in layer ? layer.marks : layer.layers)) {
      throw new RangeError('Expected same-size scenes or ink processes');
    }
  }
  // Keep the private copy mutable: per-mark frozen-object caches would otherwise
  // retain every tessellated contact alongside the compact whole-frame cache.
  const sources: readonly CanvasLayer[] = structuredClone(layers);
  const frames = new Map<string, HTMLCanvasElement | OffscreenCanvas>();
  let bytes = 0;
  function evict(key: string) {
    const frame = frames.get(key)!;
    bytes -= frame.width * frame.height * 4;
    frames.delete(key);
    frame.width = 0;
  }
  return {
    width, height,
    get cacheBytes() { return bytes; },
    clearCache() {
      for (const key of frames.keys()) evict(key);
    },
    render(ctx, options = {}) {
      for (const key of Object.keys(options)) {
        if (!['profile', 'time', 'paperTexture', 'cellSize'].includes(key)) {
          throw new RangeError('Unsupported canvas layer option: ' + key);
        }
      }
      const { width: w, height: h } = ctx.canvas;
      if (!w || !h) throw new RangeError('Expected nonempty target canvas');
      const { profile = 'classic', time, paperTexture = .06, cellSize = 2 } = options;
      if (profile !== 'classic' && profile !== 'refined') throw new RangeError('Invalid render profile');
      if (time !== undefined && !Number.isFinite(time)) throw new RangeError('time must be finite');
      if (!Number.isFinite(paperTexture) || paperTexture < 0 || paperTexture > 1) throw new RangeError('Invalid paperTexture');
      if (!Number.isFinite(cellSize) || cellSize <= 0) throw new RangeError('Invalid cellSize');
      const key = [w, h, profile, time, paperTexture, cellSize].join(':');
      const hit = frames.get(key);
      if (hit) {
        frames.delete(key);
        frames.set(key, hit);
        copyFrame(ctx, hit);
        return { cacheHit: true };
      }

      const size = w * h * 4;
      if (size <= maxCacheBytes) {
        while (bytes + size > maxCacheBytes || frames.size >= 4) evict(frames.keys().next().value!);
      }
      const owner = 'ownerDocument' in ctx.canvas ? ctx.canvas.ownerDocument : undefined;
      const frame = owner?.createElement('canvas') ?? new OffscreenCanvas(w, h);
      frame.width = w;
      frame.height = h;
      const target = frame.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | null;
      if (!target) throw new Error('Unable to create Canvas 2D layer surface');
      for (const [index, source] of sources.entries()) {
        const common = { profile, clear: index === 0, ...(time === undefined ? {} : { time }) };
        if ('marks' in source) renderCanvas(target, source, { ...common, paperTexture });
        else renderInkProcess(target, source, { ...common, cellSize });
      }
      copyFrame(ctx, frame);
      if (size <= maxCacheBytes) {
        frames.set(key, frame);
        bytes += size;
      } else frame.width = 0;
      return { cacheHit: false };
    },
  };
}
