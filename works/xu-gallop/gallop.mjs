import {ground} from './ground.mjs'
import {far,near} from './legs.mjs'
import {head} from './head.mjs'
import {neck} from './neck.mjs'
import {barrel} from './barrel.mjs'
import {haunch} from './haunch.mjs'
import {mane} from './mane.mjs'
import {tail} from './tail.mjs'
import {paper} from './brush.mjs'
import {sizePaper} from './paper.mjs'
import {accents} from './accents.mjs'

export function paint(lib) {
  return [ground,far,tail,neck,haunch,barrel,near,head,mane,accents].map((fn,i)=>{
    const b=lib.createInkScene({width:1600,height:1200,background:paper,seed:10485+i*13})
    fn(b,lib)
    return [fn.name,b.snapshot()]
  })
}

export function render(ctx,lib,layers=paint(lib),{texture=true}={}){
  layers.forEach(([,scene],i)=>lib.renderCanvas(ctx,scene,{
    time:8, paperTexture:texture ? .025 : 0, profile:'classic', clear:!i
  }))
  if(texture) sizePaper(ctx,lib)
}
