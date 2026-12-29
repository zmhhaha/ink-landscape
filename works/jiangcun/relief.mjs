import {ground,turns,tips,lift} from './accents.mjs'

// Keep the footprint and the path separate. Each stroke has a slightly
// asymmetric belly, a turn at the shoulder, and a finer outgoing point.
function lay(b,lib,contacts,seed,gain,dry){
  const r=lib.createRandom(seed)
  for(const [x,y,u,v,width,charge] of contacts){
    const dx=u-x,dy=v-y
    const bend=(r()-.5)*.136
    const point=(t,p,c)=>({
      x:x+dx*t-dy*c*bend,y:y+dy*t+dx*c*bend,pressure:p
    })
    const lift=r()
    b.stroke([point(0,.16+.32*lift,0),point(.18,.87+.12*r(),.55),
      point(.47,1,1),point(.82,.74+.21*r(),.67),point(1,.1+.21*r(),0)],
      {ink:charge>0?'#000000':'#ffffff',opacity:Math.min(1,Math.abs(charge)*gain/100),
        width:width*(1.03+.09*lift),dryness:dry*(.45+r()),smoothing:'catmull-rom'})
  }
}
export function modelling(b,lib){lay(b,lib,ground,453221,1.05,.064)}
export function fissures(b,lib){lay(b,lib,turns,343541,1.09,.084)}
export function stipple(b,lib){lay(b,lib,tips,89917,1.16,.114)}
export function retouch(b,lib){lay(b,lib,lift,27316,1.07,.096)}

// Let the first strokes diffuse before setting down the finer marks.
// Work in ink coverage so no background colour leaks into the silk.
export function diffuse(ctx,radius){
  const {width,height}=ctx.canvas
  const im=ctx.getImageData(0,0,width,height),px=im.data
  const coverage=new Uint8ClampedArray(width*height),temp=new Uint8ClampedArray(width*height)
  for(let i=0;i<coverage.length;i++)coverage[i]=px[4*i+1]
  const n=2*radius+1
  function pass(src,dst,rows,cols,stride,step){
    for(let i=0;i<rows;i++){
      const row=i*step
      let sum=src[row]*(radius+1)
      for(let j=1;j<=radius;j++)sum+=src[row+j*stride]
      for(let j=0;j<cols;j++){
        dst[row+j*stride]=sum/n
        sum+=src[row+Math.min(cols-1,j+radius+1)*stride]-src[row+Math.max(0,j-radius)*stride]
      }
    }
  }
  for(let repeat=0;repeat<2;repeat++){
    pass(coverage,temp,height,width,1,width)
    pass(temp,coverage,width,height,width,1)
  }
  for(let i=0;i<coverage.length;i++)px[4*i]=px[4*i+1]=px[4*i+2]=coverage[i]
  ctx.putImageData(im,0,0)
}
