import {summit,ravine} from './heights.mjs'
import {walls,shelves,cascade} from './falls.mjs'
import {shallows,distantTrees,island,shore} from './river.mjs'
import {grove,branches,needles} from './pines.mjs'
import {boat,homes} from './lodge.mjs'
import {inscription,seals} from './verse.mjs'
import {modelling,fissures,stipple,retouch,diffuse} from './relief.mjs'

const order=[shallows,distantTrees,summit,ravine,walls,shelves,cascade,
  boat,island,grove,homes,shore,branches,needles,inscription,modelling,fissures,stipple,seals,retouch]
export const scale=3,width=900*scale,height=2097*scale

export function paint(lib,ratio=scale){
  const expand=({x,y,...rest})=>({x:x*ratio,y:y*ratio,...rest})
  return order.map((fn,i)=>{
    const layer=lib.createInkScene({width:900*ratio,height:2097*ratio,seed:524716+137*i,
      background:fn===retouch?'#808080':'#ffffff'})
    const nib=fn===inscription?1.17:1
    fn({
      stroke:(points,o)=>layer.stroke(points.map(expand),{...o,width:o.width*ratio*nib}),
      wash:(points,o)=>layer.wash(points.map(expand),o)
    },lib)
    return [fn.name,layer.snapshot()]
  })
}
const bound=v=>Math.min(1,Math.max(0,v))
const mix=(a,b,t)=>a+(b-a)*t
function field(rand){
  const noise=Float32Array.from({length:1048576},()=>4*rand()-2)
  return (x,y)=>{
    const X=Math.floor(x),Y=Math.floor(y),a=X&1023,b=(X+1)&1023,c=(Y&1023)*1024,d=((Y+1)&1023)*1024
    return mix(mix(noise[a+c],noise[b+c],x-X),mix(noise[a+d],noise[b+d],x-X),y-Y)
  }
}

// The fine warp and weft are local to the sheet. No scan, fold lines or
// other damage patterns are sampled when mixing colour into the sized silk.
export function tone(ctx,lib,ink,red,details,dry){
  const w=ctx.canvas.width,h=ctx.canvas.height,s=w/900
  const out=ctx.createImageData(w,h),px=out.data
  const rand=lib.createRandom(167095),noise=field(rand)
  function sample(x,y){
    const u=Math.floor(x),v=Math.floor(y),i=v*w+u
    return mix(mix(ink[i],ink[i+1],x-u),mix(ink[i+w],ink[i+w+1],x-u),y-v)/255
  }
  const reach=Math.max(1,Math.round(s*1.65))
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const X=(x+.5)/s,Y=(y+.5)/s,i=y*w+x
    const grit=noise(X*1.83,Y*1.61),fibre=noise(X*.65+106,Y*.61),fleck=noise(X*.22,Y*.27)
    const flow=noise(X/15,Y/17),grain=rand()-.5
    const weft=noise(X*.086,Y*1.56),warp=noise(X*1.8,Y*.051)
    const weave=(weft+warp)*3.15+noise(X*.21,Y*1.92)*1.51
    const fade=3.6*noise(X/117,Y/146)+1.75*noise(X/43+19,Y/31)+1.2*flow
    const silk=weave+grit*5.4+grain*18+fibre*3.4+fleck*2.1
    const sky=bound((466-Y)/236)
    const text=bound((235-X)/51)*bound((430-Y)/21)
    const paper=128.2+fade+silk+Y*.003+sky*6.7-4.6*bound((67-Y)/67)+2.4*bound((Y-1830)/260)-11.5*text
    const u=Math.max(1.01,Math.min(w-2.01,x+s*(.11*grit+.19*fibre+.21*fleck+.23*flow)))
    const v=Math.max(1.01,Math.min(h-2.01,y+s*(.12*weft+.19*noise(X*.61,Y*.64)+.25*noise(Y/6,X/5)+.2*noise(Y/21,X/16))))
    const a=sample(u,v)*.71+ink[i]/255*.29
    // Keep the fine skeleton legible through successive diluted washes.
    const near=(x<reach||x>=w-reach||y<reach||y>=h-reach)?a:
      (ink[i-reach]+ink[i+reach]+ink[i-w*reach]+ink[i+w*reach])/1020
    const line=a-near
    const grove=bound((Y-1064)/89)*bound((1814-Y)/175)*bound((702-X)/96)
    const ridge=bound((337-Y)/131),wood=bound((274-X)/45)*bound((810-Y)/130)
    const gallery=bound((X-413)/115)*bound((Y-1422)/105)*bound((1930-Y)/100)
    const shore=bound((Y-1645)/132)*bound((2030-Y)/108)
    const bank=bound((X-515)/146)*bound((1316-Y)/142)*bound((Y-507)/117)
    const power=mix(.458+.14*ridge+.089*bound((549-Y)/205)+.22*wood-.034*shore-.06*bank,
      .603,Math.max(grove,gallery))
    // Let ink pool between the threads, breaking the edge of a heavy wash.
    const skip=bound((fibre+.81*grit+.36*weft-.93)*.84)
    const depth=mix(power,.93,text)+.037*flow+.082*fibre+.135*grit+.062*fleck+.092*warp
    const pool=a*(near-.565)*.29
    const frame=a*depth+pool+line*(.39+.09*weft)+.068*near*weft-.16*skip*near
    const contact=details[i]/255
    // Keep the fresh tip strokes separate from the older wet contacts.
    const soaked=(x<reach||x>=w-reach||y<reach||y>=h-reach)?contact:
      (details[i-reach]+details[i+reach]+details[i-w*reach]+details[i+w*reach])/1020
    const thin=contact-soaked
    const edge=thin*.57+line*.35
    const cover=bound((near*.37+soaked*.82)*2)
    const broken=noise(X*.41+Y*.09,Y*1.27)*.061-grit*.108-weft*.036-fibre*.042
    const accent=contact*(.63+.45*contact)+edge+broken*cover*1.49
    const glaze=(dry[i]-127)/255
    // Pale passages on pine bark and spray retain the original reserve.
    const bars=bound((333-X)/52)*bound((Y-604)/53)*bound((852-Y)/61)
    const reserve=bound((.32-near)*3.65)
    const lift=reserve*soaked*(.46+.16*grove)
    const model=mix(frame,accent,(.61-.34*bars)*(1-text))
    const m=bound(model+text*(.049*a+.07*line)+glaze*1.23-lift+.16*bars*a+
      (.099*grove+.053*bank+.096*shore)*(soaked-.3)*cover)
    const stamp=bound(red[i]/255*(.9+.23*grit+.18*fibre))
    const dark=grain*13+weave+grit*1.81+fleck+fibre*2.1+flow
    const cool=bound((Y-343)/513)
    px[i*4]=mix(mix(paper+44.5,33+dark-17*cool,m),119+silk,stamp)
    px[i*4+1]=mix(mix(paper-.8,22+dark,m),51+silk,stamp)
    px[i*4+2]=mix(mix(paper-32-4*sky+1.4*flow,22+dark+20*cool,m),37+silk,stamp)
    px[i*4+3]=255
  }
  ctx.putImageData(out,0,0)
}

export function impressions(ctx,lib,layers){
  const {width:w,height:h}=ctx.canvas
  function matte(steps){
    for(const [i,[name,scene]] of steps.entries()){
      lib.renderCanvas(ctx,scene,{profile:'classic',time:8,clear:i===0,paperTexture:0})
      if(name==='modelling')diffuse(ctx,Math.round(w/900*5))
      if(name==='fissures')diffuse(ctx,Math.round(w/900))
    }
    const data=ctx.getImageData(0,0,w,h).data
    const ink=new Uint8Array(w*h)
    for(let i=0;i<ink.length;i++)ink[i]=255-data[i*4+1]
    return ink
  }
  const glazes=['modelling','fissures','stipple']
  const select=names=>matte(layers.filter(([name])=>names.includes(name)))
  const base=layers.filter(([name])=>!glazes.includes(name)&&name!=='seals'&&name!=='retouch')
  return [matte(base),select(['seals']),select(glazes),select(['retouch'])]
}

export function render(ctx,lib,layers=paint(lib)){
  tone(ctx,lib,...impressions(ctx,lib,layers))
}
