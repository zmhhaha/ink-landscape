const black='#000000',white='#ffffff'
export function tools(b,lib,seed){
  const rand=lib.createRandom(seed),r=(a,z)=>a+rand()*(z-a),j=v=>r(-v,v)
  function line(path,a=.5,d=.18,c=black){
    const width=Math.max(...path.map(p=>p[2]))
    const pts=path.map(([x,y,v])=>({x,y,pressure:v/width}))
    b.stroke(pts,{ink:c,width,opacity:Math.min(1,a),dryness:d,smoothing:'catmull-rom'})
  }
  function wash(out,a,c=black){
    b.wash(out,{opacity:Math.min(a,1),ink:c,roughness:.42,passes:2})
  }
  // A broad load broken across two uneven edges, with a drifting outer tuft.
  function lay(path,a=.32,d=.18,c=black){
    const m=Math.max(...path.map(p=>p[2]))
    const p=lib.sampleStrokePath(path.map(([x,y,v])=>({x,y,pressure:v/m})),{smoothing:'catmull-rom',spacing:.85})
    function side(s){
      let o=0
      return p.map(({x,y,pressure,nx,ny})=>{
        o=.74*o+j(.104+d*.16)
        const v=(s*.46+o)*m*pressure+j(.37)
        return {x:x+nx*v+j(.24),y:y+ny*v+j(.24)}
      })
    }
    wash([...side(-1),...side(1).reverse()],a*(.5-d*.42),c)
    line(path,a*.72,d,c)
    for(let i=0;i<Math.min(10,2+m*.27);i++){
      const u=j(.58),e=r(.6,1.04),s=r(.01,.32),phase=j(3)
      const q=p.slice(Math.floor(s*p.length),Math.ceil(e*p.length))
      if(q.length<2)continue
      line(q.map(({x,y,pressure,nx,ny,distance},k)=>{
        const v=m*pressure*(u+.05*Math.sin(phase+distance/5))+j(.34)
        return [x+nx*v,y+ny*v,(.25+Math.sin(Math.PI*k/(q.length-1))*.88)*r(.37,Math.max(.69,.15*m))]
      }),a*r(.32,.89),r(.24,.59),c)
    }
  }
  function dot(x,y,dx,dy,w,a,d=.3,c=black){
    const l=Math.max(.1,Math.hypot(dx,dy)),q=j(.14*w)
    const path=[[x,y,w*r(.1,.67)],[x+dx*.28,y+dy*.28,w*r(.7,1.13)],
      [x+dx*.64-q*dy/l,y+dy*.64+q*dx/l,w],[x+dx,y+dy,w*r(.05,.52)]]
    line(path,a,d,c)
    for(let k=0;k<3;k++){
      const off=j(w*.48)
      line(path.map(([u,v,h])=>[u+off*dy/l+j(.4),v-off*dx/l+j(.32),h*r(.06,.29)]),.84*a,r(.26,.62),c)
    }
  }
  // Dabs follow a fault, with shorter contacts at the broken ends.
  function bark(x,y,u,v,spread,dx,dy,w,a,n,d=.31,c=black){
    for(let i=0;i<n;i++){
      const q=(i+rand())/n,t=r(.46,1.31)
      const X=x+(u-x)*q+j(spread),Y=y+(v-y)*q+j(spread)
      dot(X,Y,dx*t+j(w*.58),dy*t+j(w*.49),w*r(.37,1.23),a*r(.44,1.2),Math.min(.8,d+j(.13)),c)
    }
  }
  function pull(x,y,u,v,w,a,d=.45,c=black){
    lay([[x,y,w*.21],[x*.72+u*.28+j(.7),y*.72+v*.28+j(.7),w],[x*.32+u*.68+j(.8),y*.32+v*.68+j(.8),w*.76],[u,v,.08]],a,d,c)
  }
  return {r,j,line,lay,dot,bark,pull,white,black}
}
