import {stump,bole} from './winter-wood.mjs'
import {coldBark} from './bark.mjs'
import {socket,glances} from './finishing.mjs'
import {leftFork,perch,thorn} from './limbs.mjs'
import {crown,pendent} from './crown.mjs'
import {footing} from './footing.mjs'
import {backCrow,frontCrow} from './pair.mjs'
import {highCrow,leftCrow} from './upper.mjs'
import {signature,seals} from './colophon.mjs'
import {finish} from './sizing.mjs'

export const scale=5,width=438*scale,height=839*scale
const P=({x,y,...a})=>({x:x*scale,y:y*scale,...a})
const original={highCrow,leftCrow,backCrow,frontCrow,details:glances}
export function paint(lib,birds=original){
  const steps=[
    [footing,0],[stump,1],[leftFork,2],[bole,3],[perch,4],[thorn,5],[crown,6],[pendent,7],
    [coldBark,15],[socket,16],[birds.highCrow,8],[birds.leftCrow,9],[birds.backCrow,10],[birds.frontCrow,11],
    [birds.details,17],[signature,12],[seals,13]
  ]
  if(birds.accents)steps.push([birds.accents,18])
  return steps.map(([fn,id])=>{
    const scene=lib.createInkScene({width,height,seed:81201+id*71,background:'#ffffff'})
    fn({
      stroke:(path,o)=>scene.stroke(path.map(P),{...o,width:o.width*scale}),
      wash:(outline,o)=>scene.wash(outline.map(P),o)
    },lib)
    return [fn.name,scene.snapshot()]
  })
}

export function render(ctx,lib,layers=paint(lib)){
  const W=ctx.canvas.width,H=ctx.canvas.height
  function run(a,z){
    for(let i=a;i<z;i++)lib.renderCanvas(ctx,layers[i][1],{profile:'classic',time:8,clear:i===a,paperTexture:0})
    const raw=ctx.getImageData(0,0,W,H).data,matte=new Float32Array(W*H)
    for(let i=0;i<matte.length;i++)matte[i]=1-raw[4*i+1]/255
    return matte
  }
  const tree=run(0,10),birds=run(10,16),red=run(16,17)
  let dry
  if(layers[17]){
    ctx.clearRect(0,0,W,H)
    lib.renderCanvas(ctx,layers[17][1],{profile:'classic',time:8,clear:false,paperTexture:0})
    dry=ctx.getImageData(0,0,W,H).data
  }
  finish(ctx,lib,tree,birds,red,dry)
}
