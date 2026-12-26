const bound=a=>Math.min(1,Math.max(0,a))
const mix=(x,y,t)=>x+(y-x)*t
function field(rand){
  const n=Float32Array.from({length:1048576},()=>4*(rand()-.5))
  return (x,y)=>{
    const u=Math.floor(x),v=Math.floor(y),i=u&1023,j=(u+1)&1023,k=(v&1023)*1024,m=((v+1)&1023)*1024
    return mix(mix(n[i+k],n[j+k],x-u),mix(n[i+m],n[j+m],x-u),y-v)
  }
}
function diffuse(data,w,h,r){
  const v=new Float32Array(w*h),out=new Float32Array(w*h),s=1/(2*r+1)
  for(let k=0;k<h*w;k+=w){
    let a=data[k]*(r+1)
    for(let j=1;j<=r;j++)a+=data[k+j]
    for(let i=0;i<w;i++){
      v[k+i]=a*s
      a+=data[k+Math.min(w-1,i+r+1)]-data[k+Math.max(0,i-r)]
    }
  }
  for(let k=0;k<w;k++){
    let a=v[k]*(r+1)
    for(let j=1;j<=r;j++)a+=v[k+j*w]
    for(let i=0;i<h;i++){
      out[k+i*w]=a*s
      a+=v[k+Math.min(h-1,i+r+1)*w]-v[k+Math.max(0,i-r)*w]
    }
  }
  return out
}

export function finish(ctx,lib,wood,bird,red,dry){
  const w=ctx.canvas.width,h=ctx.canvas.height,r=w/438
  const rand=lib.createRandom(174490),noise=field(rand)
  const image=ctx.createImageData(w,h),px=image.data
  const ink=wood
  for(let i=0;i<w*h;i++){
    const a=wood[i],b=bird[i]
    const Y=i/w/r
    const strength=.617-.045*bound((Y-735)/30)+.043*bound((Y-590)/50)*bound((114-i%w/r)/30)
    ink[i]=(.812*b-.018*b*b)+(1-b)*strength*(1.46*a-.46*a*a)
  }
  const wet=diffuse(ink,w,h,Math.max(1,Math.round(r*.36)))
  const blur=diffuse(wet,w,h,Math.max(1,Math.round(r*.86)))
  function sample(d,x,y){
    const u=Math.floor(x),v=Math.floor(y),i=u+v*w
    return mix(mix(d[i],d[i+1],x-u),mix(d[i+w],d[i+w+1],x-u),y-v)
  }
  // The last, drier layer still picks up the paper grain. White lifts back
  // to the paper tone and a full black contact can deepen the wet soot.
  function contact(i,a){
    return mix(a,1.2-1.24*dry[4*i+1]/255,dry[4*i+3]/255)
  }
  const soot=[58,55,51],seal=[167,95,78]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const X=(x+.5)/r,Y=(y+.5)/r,i=y*w+x
    const fine=rand()-.5, tooth=noise(X*2.6,Y*2.32),grit=noise(X*.86+150,Y*.91)
    const flow=noise(X*.24,Y*.29+132),sheen=noise(X/11+129,Y/14),cloud=noise(X/29,Y/32)
    const silk=noise(X*3.67,Y*.16)*.48+noise(X*.24,Y*3.9)*.53
    const delta=Math.min(X-9.4,427-X,Y-13,828.45-Y)+.08*grit+.035*tooth
    const on=bound(.5+delta*1.85)
    const rim=bound(1-Math.abs(delta)/2)
    const light=8*Math.exp(-(((Y-358)/245)**2+((X-156)/272)**2))
    const v=cloud*1.45+sheen*.93+flow*.72+grit*.92+fine*5.35+tooth*.83+silk
    const base=185.8+light+v+noise(X/86+24,Y/96)*2.65-1.6*rim+8.7*Y/839+noise(X/27,Y/28+167)*1.15
    const margin=213+v*.81+light*.42-2.9*rim+noise(Y/4+820,X/2)*.72
    let a=0
    if(on>0&&blur[i]+ink[i]>0){
      const f=1.03-.7*bird[i]
      const u=x+r*f*(.15*grit+.105*tooth+.33*flow+.31*noise(X*.096,Y*.11))
      const z=y+r*f*(.16*noise(Y*1.31,X*2)+.16*noise(X*.87,Y*1.1)+.37*noise(Y*.36+37,X*.39)+.32*noise(Y*.11,X*.103))
      const q=sample(ink,u,z),m=sample(wet,u,z),s=sample(blur,u,z)
      a=mix(mix(q,m,.48*f),s,.245*f)
      a=bound(a+.087*a*(1-a)*(tooth*.39+grit*.62+flow*1.1+sheen*.71)) * on
    }
    if(dry && on>0){
      const u=x+r*(.061*tooth+.075*flow),v=y+r*(.065*grit-.052*tooth)
      const dx=u-Math.floor(u),dy=v-Math.floor(v),j=Math.floor(u)+Math.floor(v)*w
      const p=mix(contact(j,a),contact(j+1,a),dx)
      const q=mix(contact(j+w,a),contact(j+w+1,a),dx)
      a=mix(a,mix(p,q,dy),on)
    }
    const vermilion=bound(red[i]*(.92+.064*grit+.11*tooth))*on
    const tone=mix(margin,base,on)
    const stain=noise(X/5+702,Y/5)*.71
    const shade=cloud*1.1+sheen*1.25+flow*1.45+fine*4+tooth*1.04+grit*.51
    for(let ch=0;ch<3;ch++){
      const paper=tone-(ch===0?0:ch===1?mix(11,13.1,on):mix(24,28.7,on)+stain)
      px[4*i+ch]=mix(mix(paper,soot[ch]+shade,a),seal[ch]+shade*1.7,vermilion)
    }
    px[4*i+3]=255
  }
  ctx.putImageData(image,0,0)
}
