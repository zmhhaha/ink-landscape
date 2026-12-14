import { createRockDocument } from '../dist/entrypoints/subjects.js';
import { createStrokeGroupDocument } from '../dist/entrypoints/core.js';
import { organizeRockDocument } from './brush-organization-fixtures.mjs';

const frame = Object.freeze({ width: 1200, height: 760, seed: 20261125,
  background: '#f5f2e9', ink: '#252820' });
const path = values => values.map(([x, y, pressure = .7]) => ({ x, y, pressure }));
const polygon = values => values.map(([x, y]) => ({ x, y }));
const line = (id, values) => ({ id, points: path(values) });

function placeStructure(source, x, y, width, height) {
  const point = p => ({ ...p, x: x + p.x * width, y: y + p.y * height });
  return {
    outline: source.outline.map(point),
    ridges: source.ridges.map(ridge => ({ ...ridge, points: ridge.points.map(point) })),
    faces: source.faces.map(face => ({ ...face, region: face.region.map(point),
      flow: face.flow.map(point),
      ...(face.fractures ? { fractures: face.fractures.map(fracture => ({ ...fracture,
        points: fracture.points.map(point) })) } : {}),
    })),
  };
}

// A caller-authored peak and broad shoulder share four explicit faces. This is
// an original source mesh, not silhouette inference or a reference tracing.
function peakShoulder() {
  const v = polygon([[0,.98],[.03,.79],[.10,.63],[.18,.58],[.25,.31],
    [.31,.21],[.36,.02],[.40,0],[.46,.20],[.48,.35],[.58,.44],
    [.64,.31],[.70,.28],[.76,.48],[.87,.56],[.94,.72],[1,.96],
    [.73,1],[.47,.97],[.23,1.01]]);
  const [a,b,c,d,e,f] = polygon([[.38,.35],[.36,.60],[.32,.85],
    [.52,.96],[.62,.57],[.76,.74]]);
  return {
    outline: v,
    ridges: [line('main-turn', [[.40,.15,.15],[.38,.35,.7],[.36,.60,.8],[.32,.85,0]]),
      line('shoulder-turn', [[.58,.44,.15],[.62,.57,.75],[.76,.74,.4],[.82,.84,0]]),
      line('lower-ledge', [[.34,.80,.15],[.45,.77,.6],[.50,.81,0]])],
    faces: [
      { id: 'open-left', region: [...v.slice(0,8),a,b,c,v[19]], tone: 'light',
        flow: path([[.30,.29],[.27,.49],[.21,.72],[.18,.92]]) },
      { id: 'main-fold', region: [...v.slice(7,11),e,d,v[18],v[19],c,b,a], tone: 'dark',
        flow: path([[.43,.25],[.44,.48],[.47,.70],[.48,.91]]),
        fractures: [line('upper-notch', [[.44,.41,.2],[.46,.46,.85],[.44,.57,0]]),
          line('lower-notch', [[.43,.68,.2],[.47,.72,.7],[.46,.80,0]])] },
      { id: 'shoulder-light', region: [...v.slice(10,15),f,e], tone: 'light',
        flow: path([[.68,.37],[.68,.52],[.65,.70]]) },
      { id: 'shoulder-fold', region: [e,f,...v.slice(14,19),d], tone: 'middle',
        flow: path([[.80,.55],[.83,.70],[.83,.91]]),
        fractures: [line('shoulder-notch', [[.80,.65,.1],[.83,.70,.75],[.81,.78,0]])] },
    ],
  };
}

function lowShoulder() {
  const v = polygon([[0,.97],[.07,.70],[.19,.56],[.27,.28],[.37,.19],
    [.45,0],[.53,.05],[.64,.26],[.75,.33],[.79,.52],[.91,.62],
    [1,.95],[.72,1],[.38,1.01]]);
  const [a,b,c] = polygon([[.49,.36],[.48,.69],[.52,.98]]);
  return { outline: v,
    ridges: [line('broad-turn', [[.49,.12,.1],[.49,.36,.68],[.48,.69,.8],[.52,.94,0]]),
      line('left-step', [[.18,.61,.12],[.26,.63,.62],[.30,.73,0]])],
    faces: [
      { id: 'open-slope', region: [...v.slice(0,7),a,b,c,v[13]], tone: 'light',
        flow: path([[.38,.23],[.31,.44],[.25,.67],[.21,.88]]) },
      { id: 'low-fold', region: [...v.slice(6,13),c,b,a], tone: 'middle',
        flow: path([[.59,.24],[.64,.47],[.68,.70],[.75,.92]]),
        fractures: [line('short-scar', [[.63,.49,.15],[.67,.55,.7],[.66,.67,0]])] },
    ],
  };
}

function distantSlope() {
  const v = polygon([[0,1],[.12,.67],[.23,.60],[.38,.18],[.46,.15],
    [.54,.40],[.65,.32],[.74,.53],[.88,.65],[1,.96],[.70,1.02],[.31,1.01]]);
  const [a,b] = polygon([[.46,.58],[.50,.99]]);
  return { outline: v,
    ridges: [line('distant-turn', [[.43,.29,.12],[.46,.58,.5],[.50,.92,0]])],
    faces: [
      { id: 'pale-left', region: [...v.slice(0,5),a,b,v[11]], tone: 'light',
        flow: path([[.36,.35],[.29,.63],[.24,.87]]) },
      { id: 'pale-right', region: [...v.slice(4,11),b,a], tone: 'middle',
        flow: path([[.57,.48],[.64,.67],[.72,.90]]) },
    ],
  };
}

function stroke(id, values, width, opacity, extra = {}) {
  return { id, points: path(values), options: { width, opacity, dryness: .55,
    ink: frame.ink, smoothing: 'catmull-rom', axis: 'center',
    gestureModel: 'local-v1', duration: 0, ...extra } };
}

function sharedWaterAndGrass() {
  return [
    { id: 'scene/water', role: 'mark', strokes: [
      stroke('left-long', [[190,561,0],[265,559,.48],[338,561,.28],[388,560,0]], 2.1, .31),
      stroke('middle-short', [[447,597,0],[498,596,.4],[563,599,0]], 1.8, .28),
      stroke('right-long', [[758,578,0],[832,575,.45],[937,577,.24],[998,575,0]], 2.0, .33),
      stroke('foreground', [[527,659,0],[621,656,.42],[751,660,.23],[798,658,0]], 2.2, .28),
      stroke('far-right', [[1008,540,0],[1056,539,.3],[1097,540,0]], 1.4, .20),
    ] },
    { id: 'scene/left-grass', role: 'structure', strokes: [
      stroke('leaf-a', [[139,665,.7],[132,634,.52],[117,601,0]], 2.5, .70),
      stroke('leaf-b', [[140,665,.7],[147,625,.55],[158,607,0]], 2.2, .62),
      stroke('leaf-c', [[140,665,.7],[118,645,.5],[101,638,0]], 2.2, .59),
      stroke('leaf-d', [[141,665,.7],[162,646,.48],[175,642,0]], 2.0, .59),
    ] },
    { id: 'scene/right-grass', role: 'structure', strokes: [
      stroke('leaf-a', [[1048,629,.65],[1041,608,.48],[1027,590,0]], 1.9, .54),
      stroke('leaf-b', [[1048,629,.65],[1058,601,.45],[1061,583,0]], 1.8, .54),
      stroke('leaf-c', [[1048,629,.65],[1068,617,.4],[1080,615,0]], 1.8, .50),
    ] },
  ];
}

/** Same authored structures, seeds, positions and shared water/grass in both. */
export function createBrushOrganizationScene() {
  const layouts = [
    { id: 'scene-distant', structure: placeStructure(distantSlope(),375,328,300,110),
      seed: 731, technique: 'jiesuo', detail: 1, opacity: .22, strokeWidth: 1.6 },
    { id: 'scene-left', structure: placeStructure(lowShoulder(),155,345,282,178),
      seed: 9137, technique: 'axe', detail: 1, opacity: .62, strokeWidth: 2.0 },
    { id: 'scene-main', structure: placeStructure(peakShoulder(),605,174,435,351),
      seed: 60421, technique: 'axe', detail: 2, opacity: .84, strokeWidth: 2.5 },
  ];
  const rocks = layouts.map(({ id, ...layout }) => createRockDocument({ ...frame,
    ...layout, idPrefix: id }));
  const shared = sharedWaterAndGrass();
  const compile = groups => createStrokeGroupDocument([...groups,...shared], frame);
  const baseline = compile(rocks.flatMap(rock => rock.groups));
  const improved = compile(rocks.flatMap(rock => organizeRockDocument(rock).recipe.groups));
  for (const document of [baseline, improved]) {
    const groups = document.recipe.groups;
    if (groups.length > 128 || groups.reduce((sum, group) => sum + group.strokes.length, 0) > 512)
      throw new RangeError('The organization scene exceeded its authored work budget');
  }
  return { baseline, improved,
    description: '同一组手作峰肩、低阔次景与远坡，保留相同种子、位置、草和水纹；对照原有石法与薄染、短触、点苔及山脚留白的笔层组合。',
    limits: '原创静态应用例；三组山形的轮廓、分面与坡向均由调用者完整提供，不表示程序能从任意山体推断结构。笔层组合仍是程序近似，画面效果待视觉判断。',
  };
}
