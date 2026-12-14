import { redistributeGroups } from '../dist/refine-groups.js';
import { makeBankBalance } from './integrated-balance.mjs';
import { drawLayer, scale, surface } from './integrated-scene.mjs';

async function prepareBank() {
  const response = await fetch('/works/songwind/layers.json.gz');
  if (!response.ok) throw new Error('未能读取松風溪釣');
  const layers = await response.json();
  if (layers.length !== 11 || layers[6][0] !== 'pine bank') throw new Error('松岸图层次序不符');
  const { balanced, pools, guide, radius } = makeBankBalance(layers[6][1]);
  const refined = redistributeGroups(balanced, pools, guide, radius);
  // Both arms use the identical underpainting and transparent foreground.
  const under = surface(balanced.width, balanced.height);
  const over = surface(balanced.width, balanced.height);
  for (const [i, [, layer]] of layers.entries()) {
    if (i !== 6) await drawLayer(i < 6 ? under : over, layer, i === 0);
  }
  return async (ctx, revised) => {
    const work = surface(balanced.width, balanced.height);
    work.drawImage(under.canvas, 0, 0);
    await drawLayer(work, revised ? refined : balanced);
    work.drawImage(over.canvas, 0, 0);
    ctx.drawImage(work.canvas, 0, -880 * scale);
    work.canvas.width = 0;
  };
}

let painter;
export const groupStudy = {
  id: 12, title: '笔群组织', sample: '松風溪釣 · 近岸皴叶', width: 840, height: 400,
  async draw(ctx, revised) {
    painter ??= prepareBank();
    const draw = await painter;
    await draw(ctx, revised);
  },
};
