export const soot='#201e1b', ash='#302d2a', paper='#f9f2e2'

export function hand(b,{createRandom,sampleStrokePath},seed){
  const rng=createRandom(seed), R=(a,c)=>a+(c-a)*rng(), J=a=>R(-a,a)
  const pts=p=>p.map(([x,y,d])=>({x,y,pressure:d/200}))
  function pen(p,a=.9,d=.1,c=soot){
    const w=Math.max(...p.map(q=>q[2]))
    b.stroke(p.map(([x,y,s])=>({x,y,pressure:s/w})),{width:w,ink:c,opacity:a,dryness:d,smoothing:'catmull-rom'})
  }
  function plane(p,a,c=ash,t=2){
    const outline=[]
    for(let i=0;i<p.length;i+=2){
      const x=p[i],y=p[i+1],u=p[(i+2)%p.length]-x,v=p[(i+3)%p.length]-y
      const n=Math.ceil(Math.hypot(u,v)/3)
      for(let k=0;k<n;k++)outline.push({x:x+u*k/n+J(t),y:y+v*k/n+J(t)})
    }
    b.wash(outline,{ink:c,opacity:c===ash?a*.59:a,roughness:.6,passes:2})
  }
  // Successively narrower contacts with unequal offsets give a wet core and broken edges.
  function pool(p,a,c=ash,fray=.19,n=5){
    const path=sampleStrokePath(pts(p),{smoothing:'catmull-rom',spacing:3.2})
    const flow=1-(1-a)**(1/(n*(c===ash?3.35:2.12)))
    for(let i=0;i<n;i++){
      const scale=1.08-(i+.5)/n*.52,shift=J(.18)
      function side(k){
        let run=0
        return path.map(({x,y,nx,ny,pressure})=>{
          run=run*.78+J(fray*.56)
          const w=100*pressure
          const d=w*(k*scale+shift+run)+J(1.7)
          return {x:x+nx*d+J(1),y:y+ny*d+J(1)}
        })
      }
      b.wash([...side(-1),...side(1).reverse()],{opacity:flow,ink:c,roughness:.73,passes:1})
    }
  }
  function sweep(p,a=.88,d=.35,n=14,c=soot){
    const path=sampleStrokePath(pts(p),{smoothing:'catmull-rom',spacing:4})
    pen(p,a,d,c)
    for(let i=0;i<n;i++){
      const q=J(1),bend=J(2.5),start=Math.floor(R(0,.36)*path.length)
      const end=Math.min(path.length,Math.ceil(R(.59,1.08)*path.length))
      const run=path.slice(start,end)
      if(run.length<2)continue
      const w=R(.7,3.5)
      pen(run.map(({x,y,nx,ny,pressure},k)=>{
        const t=k/(run.length-1),s=Math.sin(Math.PI*t)
        const v=q*(pressure*87+3)+bend*s+J(.67)
        return [x+nx*v,y+ny*v,w*(.12+s**.37)*R(.61,1.18)]
      }),a*R(.4,1),R(.11,.52),c)
    }
  }
  function scuff(x,y,dx,dy,w,a,count,c=soot){
    const len=Math.hypot(dx,dy)
    for(let i=0;i<count;i++){
      const pos=R(.03,.98),cross=J(w)*.48
      const u=x+pos*dx-cross*dy/len,v=y+pos*dy+cross*dx/len
      const size=R(.04,.22),r=R(4,Math.min(32,w*.4))
      pen([[u-dx*size+J(4),v-dy*size+J(4),r*R(.02,.73)],[u,v,r],[u+dx*size+J(5),v+dy*size+J(5),r*R(.05,.6)]],R(a*.26,a),R(.02,.54),c)
    }
  }
  return {pen,plane,pool,sweep,scuff}
}
