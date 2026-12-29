// Tangled fractures and softer, swept faces are drawn from separate paths.
// Distances and widths throughout this study are in the 900 × 2097 frame.
export function brushes(b,lib,seed){
  const random=lib.createRandom(seed), R=(a=0,z=1)=>a+(z-a)*random(), J=k=>R(-k,k)
  const black='#000000',paper='#ffffff'
  const bound=v=>Math.max(0,Math.min(v,1))
  const point=([x,y])=>({x,y})
  function path(points,w,a,d=.2,ink=black,clip,smooth='catmull-rom'){
    if(points.length<2)return
    const o={ink,opacity:bound(a),dryness:d,smoothing:smooth,width:w}
    if(clip){
      // Keep the editable texture strokes on the visible face. Subdivide
      // before trimming so a gap in a concave outline stays open.
      let part=[]
      for(let k=1;k<points.length;k++){
        const [x,y,v=1]=points[k-1],[u,z,q=1]=points[k]
        const count=Math.max(1,Math.ceil(Math.hypot(u-x,z-y)/3.2))
        for(let j=k===1?0:1;j<=count;j++){
          const t=j/count,X=x+(u-x)*t,Y=y+(z-y)*t
          let inside=false
          for(let i=0,h=clip.length-1;i<clip.length;h=i++){
            const [ax,ay]=clip[i],[bx,by]=clip[h]
            if((ay>Y)!==(by>Y)&&X<ax+(bx-ax)*(Y-ay)/(by-ay))inside=!inside
          }
          if(inside)part.push([X,Y,(v+(q-v)*t)*Math.min(1,.13+part.length*.33)])
          else if(part.length){
            part[part.length-1][2]*=.2
            path(part,w,a,d,ink,null,smooth)
            part=[]
          }
        }
      }
      if(part.length)part[part.length-1][2]*=.25
      path(part,w,a,d,ink,null,smooth)
      return
    }
    b.stroke(points.map(([x,y,v])=>({x,y,pressure:bound(v??1)})),o)
  }
  function wash(p,a,ink=black,roughness=.53){
    b.wash(p.map(point),{ink,opacity:bound(a),roughness,passes:2})
  }
  function ragged(points,t=1,step=4){
    const out=[points[0]]
    function part([x,y],[u,v]){
      const dx=u-x,dy=v-y,L=Math.hypot(dx,dy)
      if(L<=step){out.push([u,v]);return}
      const k=R(.34,.66),r=J(t)*Math.min(.15,.39/Math.sqrt(L))
      const m=[x+k*dx-dy*r,y+k*dy+dx*r]
      part([x,y],m)
      part(m,[u,v])
    }
    for(let i=1;i<points.length;i++)part(points[i-1],points[i])
    return out
  }
  function seam(p,w=1.5,a=.68,t=1,d=.32,ink=black){
    const q=ragged(p,t,3.4)
    let v=.7
    path(q.map(([x,y],i)=>[x,y,(v=.53*v+.47*R(.27,1.23))*(i===0||i===q.length-1?.32:1)]),w,a,d,ink,null,'linear')
    for(let i=0;i<q.length-2;){
      const part=q.slice(i,i+Math.floor(R(3,11)))
      const z=J(w*.74)
      if(R()<.76)path(part.map(([x,y],k)=>[x+z+J(.38),y+z*.44+J(.32),k===0?.08:R(.24,.98)]),
        w*R(.39,1.62),a*R(.43,.94),R(.22,.6),ink)
      i+=part.length
    }
  }
  // Repeated side contacts open towards the rock face. Trailing dry strokes
  // split off at different points along the same fold.
  function fold(p,dx,dy,a,n=18,clip,ink=black){
    const main=ragged(p,.81,4.2),m=main.length
    const pull=(t,k=1)=>main.map(([x,y],i)=>{
      const off=t*(.14+.86*bound(Math.sin(Math.PI*i/(m-1)))**.64)
      return [x+dx*off+J(k),y+dy*off+J(k)]
    })
    if(!clip){
      for(let i=0;i<5;i++)wash([...pull(i*.025),...pull(.32+i*.196,1.6).reverse()],a*.26,ink)
    }else{
      const w=Math.hypot(dx,dy)
      for(let i=0;i<4;i++)path(pull(i*.19,.62).map(([x,y],k)=>[x,y,bound(Math.sin(Math.PI*k/(m-1)))**.67]),w*(.35+.09*i),a*.46,.23,ink,clip)
    }
    for(let i=0;i<n;i++){
      const t=R(-.12,1.02),start=Math.floor(R(0,m*.74)),end=Math.min(m,start+Math.floor(R(3,7+m*.66)))
      const q=pull(t,R(.28,1.2)).slice(start,end)
      const w=R(.62,1.96)*(R()<.22?R(1.5,4.3):1)
      const c=i%7===5&&ink===black?paper:ink
      path(q.map(([x,y],k)=>[x,y,k===0?.05:k===q.length-1?.13:R(.29,1)]),w,
        (.27+.78*a)*R(.25,.89),R(.22,.68),c,clip)
    }
  }
  function daub(x,y,w,h,a,ink=black){
    path([[x-w*.51,y+J(h*.3),R(.1,.55)],[x-w*.15,y-h*.07,1],[x+w*.25,y+J(h*.18),R(.52,1)],[x+w*.57,y+J(h*.36),.09]],h,a,R(.08,.29),ink)
  }
  function moss(p,spread,w,a,n){
    const q=ragged(p,.64,4)
    for(let i=0;i<n;i++){
      const [x,y]=q[Math.floor(R(0,q.length))],k=R(.4,1.3)*w
      daub(x+J(spread),y+J(spread*.67),k*R(1,2.2),k,a*R(.4,1.14),i%8===1?paper:black)
    }
  }
  // A split tip on a rough surface. Slide a broken group of hairs along
  // the master curve, letting successive contacts overlap at the wrinkles.
  function scratch(p,dx,dy,n,a=.52,ink=black){
    const base=ragged(p,.49,3.2)
    for(let i=0;i<n;i++){
      const start=Math.floor(R(0,base.length-3)),end=start+Math.floor(R(4,base.length*.49+5))
      const t=J(1),q=base.slice(start,end),k=R(-.45,.45)
      const c=i%4===0?(ink===paper?black:paper):ink
      path(q.map(([x,y],j)=>{
        const z=t+k*j/q.length
        return [x+z*dx+J(.76),y+z*dy+J(.81),j===0||j===q.length-1?.1:R(.27,1)]
      }),R(.69,2.56),a*R(.47,1.12),R(.18,.49),c,null,'linear')
    }
  }
  // A facet starts with a warm reserve. The tangent changes across the face,
  // so the dry lines turn down as they come around the foot of the rock.
  function crag(out,value=.45,turn=.35,depth=.63,grain=1){
    const p=ragged([...out,out[0]],.69,3.4)
    const xs=out.map(q=>q[0]),ys=out.map(q=>q[1])
    const left=Math.min(...xs),bottom=Math.max(...ys),top=Math.min(...ys)
    const w=Math.max(...xs)-left,h=bottom-top
    const x=t=>left+w*t,y=t=>top+h*t
    wash(p,.95,paper)
    wash(p,value*.46)
    const right=turn>=0
    const bend=Math.abs(turn)
    const bias=t=>right?t:1-t
    const pivot=R(.22,.55)
    const flute=(t,l,u,k)=>{
      const start=pivot+.77*(t-pivot)
      const X=s=>x(bias(start+(t-start)*s+bend*s*(1-s)*1.02))
      return Array.from({length:k},(_,i)=>{
        const s=l+(u-l)*i/(k-1)
        return [X(s)+J(.28+w*.009),y(s)+J(.72),i===0||i===k-1?.18:R(.48,1)]
      })
    }
    for(let i=0;i<7;i++){
      const t=.19+i*.14
      path(flute(t,R(-.12,.3),1.23,9),Math.min(44,w*R(.24,.41)),value*(.16+.43*t),R(.1,.31),black,p)
    }
    for(let i=0;i<5;i++){
      const v=.68+i*.078
      path([[-.1,v-.1],[.25,v],[.68,v+.06],[1.09,v-.1]].map(([s,z])=>[x(s),y(z),R(.35,1)]),
        Math.min(38,h*.33),depth*R(.16,.34),R(.12,.28),black,p)
    }
    const count=Math.ceil((w+h)*.29*grain)
    for(let i=0;i<count;i++){
      const t=R(-.08,1.12),s=R(-.1,.83),l=R(.15,.8)
      path(flute(t,s,s+l,Math.max(4,Math.ceil(l*h/5))),R(.61,Math.min(5,.9+w*.029)),
        R(.19,.85)*(.67+.62*value),R(.15,.51),R()<.33?paper:black,p)
    }
    for(let i=0;i<count*.6;i++){
      const s=R(.06,1),z=R(.44,1.04),span=R(.06,.43)
      path([[x(s),y(z),.1],[x(s-span*.3),y(z)+J(2),.79],[x(s-span),y(z-.069)+J(2),.21]],
        R(.52,3.2),R(.19,.57),R(.15,.61),i%6===0?paper:black,p)
    }
    seam(out,Math.min(3.1,1.04+value*2.14),.32+value*.67,.88,.23)
    return p
  }
  function stone(x,y,w,h,a=.48,turn=.38){
    const p=[[0,.76],[.09,.47],[.21,.39],[.29,.16],[.49,.03],[.64,.1],[.75,.3],[.89,.42],[.98,.81],[.84,.95],[.47,1],[.14,.95],[0,.76]]
    return crag(p.map(([t,v])=>[x+w*(t+J(.056)),y+h*(v+J(.07))]),a,turn,.59,.84)
  }
  return {R,J,black,paper,path,ragged,wash,seam,fold,daub,moss,crag,stone,scratch}
}
