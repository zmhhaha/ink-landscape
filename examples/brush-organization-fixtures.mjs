import { createRockForm, createRockDocument } from '../dist/entrypoints/subjects.js';
import { createStrokeGroupDocument, pointInPolygon, sampleStrokePath } from '../dist/entrypoints/core.js';
import { createSurfaceCunDocument, createPointTextureDocument } from '../dist/entrypoints/cun.js';

const clamp=(value,low=0,high=1)=>Math.max(low,Math.min(high,value));
const bounds=points=>{
  const left=Math.min(...points.map(p=>p.x)),top=Math.min(...points.map(p=>p.y));
  const width=Math.max(...points.map(p=>p.x))-left,height=Math.max(...points.map(p=>p.y))-top;
  return {left,top,width,height,scale:Math.max(width,height)};
};
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function station(path,fraction){
  const samples=sampleStrokePath(path,{spacing:Math.max(.5,path.length)});
  const distance=samples.at(-1).distance*clamp(fraction);
  let index=0;
  while(index<samples.length-2&&samples[index+1].distance<distance)index++;
  const a=samples[index],b=samples[index+1],t=(distance-a.distance)/(b.distance-a.distance||1);
  const p=mix(a,b,t),nx=a.nx+(b.nx-a.nx)*t,ny=a.ny+(b.ny-a.ny)*t,n=Math.hypot(nx,ny)||1;
  return {...p,nx:nx/n,ny:ny/n};
}
function extendedStation(path,fraction,length){
  const p=station(path,clamp(fraction));
  const extra=fraction<0?fraction:fraction>1?fraction-1:0;
  return {...p,x:p.x+p.ny*extra*length,y:p.y-p.nx*extra*length};
}
function segmentDistance(p,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1));
  return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
}
function cross(a,b,p){return (b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);}
function segmentsMeet(a,b,c,d){
  return cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0
    &&Math.max(Math.min(a.x,b.x),Math.min(c.x,d.x))<=Math.min(Math.max(a.x,b.x),Math.max(c.x,d.x))
    &&Math.max(Math.min(a.y,b.y),Math.min(c.y,d.y))<=Math.min(Math.max(a.y,b.y),Math.max(c.y,d.y));
}
// Added contacts are omitted conservatively near an authored paper opening.
// This is an application composition rule, not a new renderer mask.
function clearsReserves(points,width,reserves){
  for(const region of reserves){
    if(points.some(p=>pointInPolygon(p,region)))return false;
    for(let i=1;i<points.length;i++)for(let j=0;j<region.length;j++){
      const a=points[i-1],b=points[i],c=region[j],d=region[(j+1)%region.length];
      if(segmentsMeet(a,b,c,d)||Math.min(segmentDistance(a,c,d),segmentDistance(b,c,d),
        segmentDistance(c,a,b),segmentDistance(d,a,b))<width*2.2)return false;
    }
  }
  return true;
}
function sceneOptions(rock){
  const {technique,detail,idPrefix,...options}=rock.recipe.options;
  return options;
}
function footprintFade(point,box,enabled){
  if(!enabled)return 1;
  const depth=(point.y-box.top)/box.height;
  return 1-clamp((depth-.68)/.31)**1.35;
}
function loadedControls(stroke,box,enabled){
  const controls=new Map((stroke.options?.controls??[]).map(control=>[control.at,{...control}]));
  for(const at of [0,.25,.5,.7,.86,1]){
    const existing=controls.get(at)??{at};
    const load=footprintFade(station(stroke.points,at),box,enabled);
    controls.set(at,{...existing,inkLoad:(existing.inkLoad??1)*load});
  }
  // Preserve the existing side/pressure/angle organization while lowering ink.
  for(const [at,control] of controls){
    if(![0,.25,.5,.7,.86,1].includes(at))controls.set(at,{...control,
      inkLoad:(control.inkLoad??1)*footprintFade(station(stroke.points,at),box,enabled)});
  }
  return [...controls.values()].sort((a,b)=>a.at-b.at);
}
function contourPieces(stroke,box,enabled){
  const chunks=[];let chunk=[];
  const finish=()=>{if(chunk.length>1)chunks.push(chunk);chunk=[];};
  for(const p of stroke.points){
    const x=(p.x-box.left)/box.width,depth=(p.y-box.top)/box.height;
    const bottom=enabled&&depth>.86+.035*Math.sin(x*7.1+.8);
    if(bottom||(p.pressure??1)<.001){finish();continue;}
    const upperVariation=.93+.26*Math.sin(x*7.1+depth*3.4);
    chunk.push({...p,pressure:clamp((p.pressure??.7)*upperVariation
      *(1-.35*clamp((depth-.55)/.37)))});
  }
  finish();
  return chunks.map((points,index)=>({...stroke,id:stroke.id+'/visible-'+index,points,
    options:{...stroke.options,width:stroke.options.width*.84,opacity:stroke.options.opacity*.9,
      controls:loadedControls({...stroke,points},box,enabled)}}));
}
function facePrelude(face,index,rock,box,enabled){
  const local=bounds(face.region),globalOpacity=rock.recipe.options.opacity??1;
  const ink=rock.recipe.options.ink??'#252820';
  const reserves=rock.recipe.structure.faces.flatMap(source=>source.reserves??[]);
  const dark=face.tone==='dark',light=face.tone==='light';
  const cap=light&&local.height<box.height*.42;
  if(cap)return [];
  // The contacts cross neighboring faces inside the whole-stone silhouette.
  // Authored face guides still determine direction and tone, while broad ink
  // can join across internal boundaries. Foot fading remains independent.
  const layers=light?2:3;
  const bodyWidth=Math.max(local.width*(light?.43:.99),local.scale*(light?.23:.75));
  const offsets=light?[.16,.31]:[-.035,.17,-.2];
  const widthRatios=light?[1,.55]:[1,.63,.38];
  const depthOffsets=[0,.065,-.04];
  const toneOpacity=light?.012:dark?.046:.034;
  const guideLength=sampleStrokePath(face.flow,{spacing:Number.MAX_VALUE}).at(-1).distance;
  const strokes=[];
  for(let layer=0;layer<layers;layer++){
    const width=bodyWidth*widthRatios[layer],points=[];
    for(let i=0;i<=40;i++){
      const t=i/40,at=-.46+depthOffsets[layer]+t*1.97,p=extendedStation(face.flow,at,guideLength);
      const transverseSpan=Math.abs(p.nx)*local.width+Math.abs(p.ny)*local.height;
      const offset=(offsets[layer]+(at-.5)*(layer===1?.027:-.016))*transverseSpan;
      const position={x:p.x+p.nx*offset,y:p.y+p.ny*offset};
      const pressure=(light?.69:.83)*(.975+.025*Math.cos(at*1.7+layer))
        *footprintFade(position,box,enabled);
      points.push({...position,pressure});
    }
    if(!clearsReserves(points,width,reserves))continue;
    strokes.push({id:'slope-glaze-'+layer,points,options:{width,ink,
      opacity:toneOpacity*(layer===0?1:layer===1?.7:.48)*globalOpacity,
      dryness:.05+layer*.013,
      axis:'center',gestureModel:'local-v1',smoothing:'linear',duration:0,clip:rock.recipe.structure.outline,
      controls:[{at:0,inkLoad:.1},{at:.22,inkLoad:.22},{at:.37,inkLoad:1},{at:1,inkLoad:.98}]}});
  }
  return strokes.length?[{id:`${rock.recipe.options.idPrefix}/brush-organization/${index}:${face.id}/glaze`,role:'mark',strokes}]:[];
}
function faceLinks(face,index,rock,box,enabled){
  const local=bounds(face.region),light=face.tone==='light';
  // Three unequal short groups connect broad tone and existing dry texture.
  // They follow the author's face flow, rather than a new global direction.
  const sites=light?[{id:'upper',at:.15,offset:local.width*.08,length:local.scale*.22,width:local.scale*.012,tone:'wash'},
    {id:'lower',at:.5,offset:-local.width*.1,length:local.scale*.15,width:local.scale*.009,tone:'wash'}]
    :[{id:'upper',at:.14,offset:-local.width*.14,length:local.scale*.26,width:local.scale*.025,tone:'wash'},
      {id:'turn',at:.38,offset:local.width*.11,length:local.scale*.19,width:local.scale*.019,tone:'body'},
      {id:'lower',at:.63,offset:-local.width*.03,length:local.scale*.16,width:local.scale*.013,tone:'wash'}];
  const doc=createSurfaceCunDocument([{id:face.id,region:face.region,
    flow:face.flow.map(p=>({...p,pressure:(p.pressure??.75)*footprintFade(p,box,enabled)})),
    reserves:face.reserves,sites}],{...sceneOptions(rock),technique:rock.recipe.options.technique==='axe'?'pima':'jiesuo',
    opacity:(rock.recipe.options.opacity??1)*.46,dryness:.62,idPrefix:`${rock.recipe.options.idPrefix}/brush-organization/${index}/links`});
  return doc.groups.map(group=>({...group,strokes:group.strokes.filter(stroke=>
    clearsReserves(stroke.points,stroke.options.width,face.reserves??[]))})).filter(group=>group.strokes.length);
}

/** Recompose an existing rock into editable ordinary groups; no source recipe is mutated. */
export function organizeRockDocument(rock,{moss=true,footFade=true}={}){
  const structure=rock.recipe.structure,box=bounds(structure.outline),options=sceneOptions(rock);
  const prelude=structure.faces.flatMap((face,index)=>facePrelude(face,index,rock,box,footFade));
  const groups=rock.groups.map(group=>({...group,strokes:group.strokes.flatMap(stroke=>{
    if(stroke.id.startsWith('outline-'))return contourPieces(stroke,box,footFade);
    const isTexture=group.role!=='structure'&&!group.id.endsWith('/base')&&!group.id.endsWith('/clefts');
    const isBlade=isTexture&&rock.recipe.options.technique==='axe'&&stroke.options.width>box.scale*.047;
    const isCleft=stroke.id.startsWith('cleft/')||stroke.id.includes('crevice/');
    return [{...stroke,options:{...stroke.options,
      width:stroke.options.width*(isBlade?.66:isTexture?.94:1),
      opacity:stroke.options.opacity*(isBlade?.71:isTexture?.86:isCleft?.84:.85),
      controls:loadedControls(stroke,box,footFade)}}];
  })})).filter(group=>group.strokes.length);
  const links=structure.faces.flatMap((face,index)=>faceLinks(face,index,rock,box,footFade));
  const accents=[];
  if(moss){
    const reserves=structure.faces.flatMap(face=>face.reserves??[]);
    // The point API accepts eight reserves per feature. If this authored source
    // has more openings, omit optional moss instead of ignoring any opening.
    const features=(reserves.length>8?[]:structure.ridges.slice(0,2)).map((ridge,index)=>({
      id:ridge.id,technique:'moss',guide:ridge.points.map(p=>({...p,
        pressure:p.pressure===0?0:Math.max(.35,p.pressure??.7)})),
      side:index%2?-1:1,clip:structure.outline,reserves,
      sites:[{id:'turn',at:index?.41:.23,count:index?2:3,size:box.scale*(index?.008:.01),
        spread:box.scale*.023,opacity:index?.48:.65}],
    }));
    const {strokeWidth,...pointOptions}=options;
    if(features.length)accents.push(...createPointTextureDocument(features,{...pointOptions,
      opacity:rock.recipe.options.opacity??1,idPrefix:rock.recipe.options.idPrefix+'/brush-organization/moss'}).groups);
  }
  const combined=[...prelude,...groups,...links,...accents],ids=new Set(combined.map(group=>group.id));
  return createStrokeGroupDocument(combined.map(group=>{
    if(group.parentId&&!ids.has(group.parentId)){const {parentId,...withoutParent}=group;return withoutParent;}
    return group;
  }),options);
}

const common={width:600,height:480,background:'#f5f2e9',ink:'#252820'};
const forms=[
  {id:'upright-axe',title:'立石 · 淡面承接宽削触',pose:'upright',technique:'axe',size:350,position:{x:163,y:49},seed:20261120},
  {id:'reclining-axe',title:'卧石 · 横展、短触与断脚',pose:'reclining',technique:'axe',size:470,position:{x:60,y:128},seed:20261120},
  {id:'leaning-jiesuo',title:'斜石 · 曲线随面、下部减墨',pose:'leaning',technique:'jiesuo',size:365,position:{x:143,y:62},seed:20261120},
];
export function createBrushOrganizationStudies(){
  return forms.map(({id,title,technique,seed,...form})=>{
    const structure=createRockForm({...form,seed});
    const rock=createRockDocument({...common,seed,structure,technique,detail:2,idPrefix:id});
    return {id,title,baseline:createStrokeGroupDocument(rock.groups,{...common,seed}),
      improved:organizeRockDocument(rock),originalSemanticRecipe:rock.recipe,
      changes:['薄面笔先于骨线和皴笔，连接空亮面与深触；不增加满石灰底。',
        '减窄主要黑刃，保留裂隙与随面皴；增加少量长短不同的结构连接笔。',
        '轮廓分成可编辑的可见段，主动省去底边，下部逐段减墨。',
        '仅沿两条已有骨线安排少量点苔，新增笔触共用作者纸白约束。'],
      limits:['组合同时改变笔量、宽度、墨色和次序，不作单变量材质实验。',
        '保留同一原始结构和种子；普通组编辑不会反写原始结构配方。',
        '独立块石的组合研究，未实现整山造形、真实湿墨扩散或传统皴法艺术验收。']};
  });
}
