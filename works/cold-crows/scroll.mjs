import {bank,hollow} from './scroll-bank.mjs'
import {oldFork,trunk,antler,reach,crown,pendant,rind} from './scroll-wood.mjs'
import {highCrow,leftCrow,backCrow,frontCrow,eyes} from './scroll-birds.mjs'
import {inscription,stamps} from './scroll-marks.mjs'

export const width=2580,height=4800
const double=({x,y,...other})=>({x:x*2,y:y*2,...other})
const wood=[bank,hollow,oldFork,trunk,antler,reach,crown,pendant,rind]
const crows=[highCrow,leftCrow,backCrow,frontCrow]

export function paint(lib){
  return [...wood,...crows,eyes,inscription,stamps].map((fn,i)=>{
    const scene=lib.createInkScene({width,height,seed:108969+i*509,background:'#ffffff'})
    fn({
      stroke:(path,o)=>scene.stroke(path.map(double),{...o,width:2*o.width}),
      wash:(outline,o)=>scene.wash(outline.map(double),o)
    },lib)
    return [fn.name,scene.snapshot()]
  })
}

const clamp=v=>Math.max(0,Math.min(1,v))
const mix=(a,b,t)=>a+(b-a)*t
function fibreField(random){
  const values=Float32Array.from({length:1024*1024},()=>4*random()-2)
  return (x,y)=>{
    const X=Math.floor(x),Y=Math.floor(y),i=X&1023,j=(X+1)&1023
    const u=(Y&1023)*1024,v=((Y+1)&1023)*1024
    return mix(mix(values[i+u],values[j+u],x-X),mix(values[i+v],values[j+v],x-X),y-Y)
  }
}

// A warm, slightly uneven sheet within a woven mounting. The fields are
// evaluated in the same half-size drawing space as the strokes.
function mount(ctx,lib,tree,birds,sharp,script,seal){
  const w=ctx.canvas.width,h=ctx.canvas.height,s=w/1290
  const rand=lib.createRandom(256117),noise=fibreField(rand)
  const out=ctx.createImageData(w,h),rgb=out.data
  const ink=[84,79,74],red=[170,96,79]
  function sample(data,x,y){
    const u=Math.floor(x),v=Math.floor(y),i=u+v*w
    return mix(mix(data[i],data[i+1],x-u),mix(data[i+w],data[i+w+1],x-u),y-v)/255
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,k=4*i,X=(x+.5)/s,Y=(y+.5)/s
    const dust=rand()-.5,grit=noise(X*1.28,Y*1.14),tooth=noise(X*.45,Y*.43)
    const fibre=noise(X*.15,Y*.16),cloud=noise(X/83,Y/77)
    const weave=noise(X*.79,Y*.048)+noise(X*.051,Y*.82)
    const distance=Math.min(X-62.3-.0004*Y,1222.2-X, Y-65.6-X*.0019,2331.7-Y)
    const edge=distance+.21*tooth+.19*fibre
    const inside=clamp(.5+edge*.79)
    const fold=clamp(1-Math.abs(edge)/5)
    const light=10.8*Math.exp(-(((X-637)/703)**2+((Y-1280)/1030)**2))
    const shade=noise(X/233+90,Y/274)*1.5+cloud*1.1+noise(X/26,Y/30)*.84
    const grain=.7*grit+.76*tooth+.81*fibre+4.46*dust
    const center=184.2+light+shade+grain+.29*weave-3.8*fold
    const margin=211.4+shade*.63+grain*.71+weave*.98-14*clamp((64-Y)/65)-3*fold
    const tone=mix(margin,center,inside)
    let density=0,vermilion=0
    if(inside>0){
      const dx=.29*grit+.57*tooth+.82*fibre+.84*noise(X/18+43,Y/21)
      const dy=.31*noise(Y,X)+.61*noise(X*.47,Y*.48+51)+.83*noise(Y/8,X/7)+.89*noise(Y/18,X/19)
      const u=x+dx*s,v=y+dy*s
      let t=sample(tree,u,v)
      const z=Math.max(1,Math.round(s*1.33))
      const j=Math.floor(v+.5)*w+Math.floor(u+.5)
      t=.69*t+.31*(tree[j+z]+tree[j-z]+tree[j+z*w]+tree[j-z*w])/1020
      const body=sample(birds,x+.32*s*dx,y+.32*s*dy)
      const dry=sharp[k+3]/255
      const letter=sample(script,x+.084*s*dx,y+.084*s*dy)
      const faded=clamp((Y-2050)/100)*clamp((X-261)/200)
      const woodGrain=noise(X/26+340,Y/11)*.025+.019*cloud+.019*fibre
      const trunk=t*(.827-.052*t-.096*faded+woodGrain)
      density=mix(trunk,.92,body)
      density=mix(density,1.29*(1-sharp[k+1]/255),dry)
      density=mix(density,.94,letter)
      density=(density+.094*density*(1-Math.min(1,density))*(fibre+.44*grit+.67*tooth+cloud*.4))*inside
      vermilion=clamp(seal[i]/255*(.96+.13*grit+.09*tooth))*inside
    }
    const mottling=grain+.9*cloud+noise(X/14+51,Y/11)*1.23
    for(let c=0;c<3;c++){
      const paper=tone-(c===0?0:c===1?10.7+2.5*inside:24.5+5.2*inside)
      rgb[k+c]=mix(mix(paper,ink[c]+mottling,density),red[c]+mottling*1.52,vermilion)
    }
    rgb[k+3]=255
  }
  ctx.putImageData(out,0,0)
}

export function render(ctx,lib,layers=paint(lib)){
  const {width:w,height:h}=ctx.canvas
  const byName=new Map(layers)
  function matte(steps,transparent=false){
    ctx.clearRect(0,0,w,h)
    for(const fn of steps){
      lib.renderCanvas(ctx,byName.get(fn.name),{profile:'classic',time:8,clear:!transparent&&fn===steps[0],paperTexture:0})
    }
    const pixels=ctx.getImageData(0,0,w,h).data
    if(transparent)return pixels
    const ink=new Uint8Array(w*h)
    for(let i=0;i<ink.length;i++)ink[i]=255-pixels[i*4+1]
    return ink
  }
  mount(ctx,lib,matte(wood),matte(crows),matte([eyes],true),matte([inscription]),matte([stamps]))
}
