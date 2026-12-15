const sat=t=>t<0?0:t>1?1:t
const blend=(x,y,t)=>x+(y-x)*t
function field(rand){
  const w=1024, n=new Float32Array(w*w)
  for(let i=0;i<n.length;i++)n[i]=(rand()-.5)*4
  return (x,y)=>{
    const u=Math.floor(x),v=Math.floor(y),i=u&1023,j=(u+1)&1023,k=(v&1023)*w,m=((v+1)&1023)*w
    const a=x-u,b=y-v
    return blend(blend(n[i+k],n[j+k],a),blend(n[i+m],n[j+m],a),b)
  }
}
function soften(src,w,h,r){
  const dst=new Float32Array(src.length),tmp=new Float32Array(src.length)
  const q=1/(1+r*2)
  for(let y=0;y<h;y++){
    const row=y*w
    let s=src[row]*(r+1)
    for(let i=1;i<=r;i++)s+=src[row+i]
    for(let x=0;x<w;x++){
      tmp[row+x]=s*q
      s+=src[row+Math.min(x+r+1,w-1)]-src[row+Math.max(x-r,0)]
    }
  }
  for(let x=0;x<w;x++){
    let s=tmp[x]*(r+1)
    for(let i=1;i<=r;i++)s+=tmp[x+i*w]
    for(let y=0;y<h;y++){
      dst[y*w+x]=s*q
      s+=tmp[x+w*Math.min(y+r+1,h-1)]-tmp[x+w*Math.max(y-r,0)]
    }
  }
  return dst
}

// Restrict lateral bleed to the middle tones. Solid soot needs a much crisper contact.
export function sizePaper(ctx,lib){
  const w=ctx.canvas.width,h=ctx.canvas.height,r=w/1600
  const img=ctx.getImageData(0,0,w,h),px=img.data
  const rand=lib.createRandom(379712),N=field(rand)
  const raw=new Float32Array(w*h)
  for(let j=0;j<raw.length;j++)raw[j]=px[4*j]*.26+px[4*j+1]*.54+px[4*j+2]*.2
  const damp=soften(raw,w,h,Math.max(1,Math.round(r*1.3)))
  const halo=soften(damp,w,h,Math.max(2,Math.round(r*3.8)))
  function sample(a,x,y){
    x=Math.min(w-1.001,Math.max(0,x)); y=Math.min(h-1.001,Math.max(0,y))
    const u=x|0,v=y|0,i=u+v*w
    return blend(blend(a[i],a[i+1],x-u),blend(a[i+w],a[i+w+1],x-u),y-v)
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=x+y*w, X=x/r,Y=y/r
    const fiber=N(X*1.8,Y*2.1), grain=N(Y*.82+9,X*.83), small=N(X*.43,Y*.44+231)
    const lump=N(X*.17+754,Y*.17), sheet=N(Y/78+143,X/77), fine=(rand()-.5)*2
    const tint=sheet*1.4+N(X/20,Y/19)*.8+small*.35+grain*.44+fine*.58
    let v=242.7
    if(halo[i]<240.95||raw[i]<240){
      const base=sat((halo[i]-24)/215),moist=4*base*(1-base)
      const contact=sat((Math.abs(halo[i]-raw[i])+Math.abs(damp[i]-raw[i]))/80)
      const tooth=(.19+.4*moist)*(1-.58*contact)
      const u=x+r*(tooth*(.87*fiber+.57*small+.3*grain+.34*fine)+moist*(.65*lump+.64*N(X/13,Y/12)))
      const z=y+r*(tooth*(.88*N(Y*1.41+74,X*1.72)+.61*grain+.35*N(X*.53,Y*.5+50))+moist*(.64*N(Y/7,X/6)+.61*N(Y/16+60,X/13)))
      const du=blend(u,x,.72*contact),dv=blend(z,y,.72*contact)
      const mid=sample(raw,du,dv),wet=sample(damp,du,dv),soft=sample(halo,du,dv)
      const edge=sat(Math.abs(wet-mid)/52)
      const paint=blend(mid,wet,(.08+.35*moist)*(1-.93*edge))
      const m=blend(paint,soft,.18*moist*(1-edge))
      const t=sat((m-29)/212)
      const body=4*t*(1-t), breakup=small*4.2+lump*6.7+grain*3.8+fiber*2+fine*3.3+N(X/14,Y/13+58)*9.5+N(Y/23+320,X/19)*5
      const noise=body*breakup+(1-t)*(grain*1.7+fiber*1.3+fine*.75)
      v=34.5+208.2*t+body*14+noise*.89+Math.min(0,m-29)*.21
    }
    const a=sat((v-32)/211)
    v+=tint*(.4+.6*a)
    px[i*4]=v+2+5.5*a+1.2*Math.sin(3*a)
    px[i*4+1]=v
    px[i*4+2]=v-4.8-11.4*a+.6*sheet
  }
  ctx.putImageData(img,0,0)
}
