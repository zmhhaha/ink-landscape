export function isles(b, {createRandom, getFractalNoise2D: noise}) {
  const random = createRandom(672154), R=(lo,hi)=>lo+random()*(hi-lo), j=n=>R(-n,n)
  const ink='#172f32', pine='#233836', stone='#345352', jade='#46716e', sky='#67858a', paper='#f6f2e8'
  const points=q=>q.map(([x,y,pressure=.82])=>({x,y,pressure}))
  const stroke=(p,width,opacity,color=ink,dryness=.28)=>b.stroke(points(p),
    {width,opacity,dryness,ink:color,smoothing:'catmull-rom'})
  const wash=(p,opacity,color=stone,roughness=.61)=>b.wash(points(p),{ink:color,opacity,roughness,passes:1})

  // Break the crest before laying the washes: the later pools share its ledges.
  function breakEdge(path,rough=1,step=2.3) {
    const edge=[path[0]]
    function segment([x,y],[u,v]) {
      const d=Math.hypot(u-x,v-y)
      if(d<step){edge.push([u,v]);return}
      const t=R(.34,.66),s=j(rough)*Math.min(.22,.57/Math.sqrt(d))
      const mid=[x+t*(u-x)-s*(v-y), y+t*(v-y)+s*(u-x)]
      segment([x,y],mid);segment(mid,[u,v])
    }
    path.slice(1).forEach((p,i)=>segment(path[i],p))
    return edge
  }
  function range(path,base,depth,tone,color) {
    const edge=breakEdge(path,1.12), last=path.at(-1)[0]
    for(let i=0;i<15;i++) {
      const k=i/14, blur=.28+.94*k
      const head=[],foot=[]
      for (const [x,y] of edge) {
        const bottom=base+depth*(k-.5+noise(x/65,base/30,31)*.58)+j(2)
        const v=Math.min(y+j(blur),bottom)
        const u=x+j(blur)
        head.push([y>bottom?x:u,v])
        foot.push([x,bottom])
      }
      wash([...head,...foot.reverse()],i<4?.27:tone/11,i<4?paper:color,.37)
    }
    for(let i=1;i<edge.length-4;){
      const track=edge.slice(i,i+Math.floor(R(4,17)))
      if(random()<.61 && track[0][1]<base-depth*.2 && track[0][0]<last-35)
        stroke(track.map(([x,y])=>[x,y,R(.2,.99)]),R(.5,2.2),tone*R(.24,.73),stone,.48)
      i+=track.length
    }
    return edge
  }
  function flecks(x,y,k,n,shade,slope=0){
    for(let i=0;i<n;i++){
      const w=R(.45,1.5)*k,u=x+j(3*k),v=y+j(k*1.5)+(u-x)*slope
      stroke([[u-w*.64,v+j(.8),.03],[u,v,1],[u+w*.74,v+j(.65),.01]],w*R(.5,1.07),shade*R(.37,1),pine,R(.04,.41))
    }
  }
  function fissure(path,width,tone) {
    const edge=breakEdge(path,.96,2.4)
    const contour=edge.map(([x,y],i)=>[x,y,width*(.07+.93*Math.sin(i/(edge.length-1)*Math.PI)**.62)*R(.89,1.09)])
    for(let i=0;i<9;i++) {
      const cut=a=>contour.map(([x,y,h])=>[x+a*h+j(.9),y+j(1.4)+Math.abs(h)*a*.21])
      wash([...cut(R(-.18,.04)),...cut((i+1)/9).reverse()],tone*.105,i%3?stone:jade)
    }
    for(let i=0;i<19;i++){
      const u=Math.floor(R(0,edge.length*.72)),k=i%5===0?R(-.32,-.07):R(-.04,.83)
      const part=contour.slice(u,u+Math.floor(R(4,edge.length*.83)))
      stroke(part.map(([x,y,h],s)=>[x+k*h+j(.54),y+k*Math.abs(h)*.2+j(.63),
        R(.3,1)*Math.sin(s/(part.length-1)*Math.PI)**.45]),R(.54,3.8),tone*R(.36,.89),k<-.04?paper:ink,R(.27,.71))
    }
    for(let i=0;i<2;i++)flecks(...edge[Math.floor(R(0,edge.length*.62))],R(.86,2.1),7,tone)
  }
  function crest(path,side,tone) {
    const z=breakEdge(path,1.31,1.74)
    for(let k=0;k<12;k++){
      const span=R(-.3,1),dx=side*span
      stroke(z.map(([x,y],i)=>[x+dx*(.5+noise(x/16,y/24,79)*.54)+j(.87),y+j(1.55)+Math.abs(dx)*.38,
        R(.17,.99)*Math.sin(i/(z.length-1)*Math.PI)**.37]),R(.7,4.4),tone*R(.29,.82),span<0?paper:ink,R(.31,.65))
    }
    const [x,y]=z[Math.floor(R(0,.78)*z.length)]
    flecks(x,y,R(.94,1.87),11,tone,-.41)
  }
  function mist(x,y,w,h,tilt,shade) {
    for(let i=0;i<15;i++) {
      const span=w*R(.52,1), height=h*R(.39,1), offset=j(h*.35)
      wash(Array.from({length:63},(_,n)=>{
        const t=2*Math.PI*n/63,dx=Math.cos(t)*span,dy=Math.sin(t)*height
        return [x+dx,y+dy+offset+dx*tilt+h*.49*noise(dx/23,dy/13,23)]
      }),shade*.08,paper,.89)
    }
  }
  function pines(edge,lo,hi,height,tone) {
    for(let i=0;i<edge.length;i+=Math.floor(R(1,5))){
      const [x,y]=edge[i]
      if (x<lo || x>hi || noise(x/17,y/19,39)>.25)continue
      const h=height*R(.32,1.27),lean=j(h*.15)
      stroke([[x,y+1,.99],[x+lean*.5,y-h*.68,.52],[x+lean,y-h,.08]],R(.32,.67),tone)
      for(let s=0;s<6;s++){
        const k=R(.1,.79),w=h*(.14+k*.23)*R(.6,1.08),u=x+lean*(1-k),v=y-h*(1-k)
        stroke([[u-w,v+j(.65),.09],[u+j(.63),v-.4,.99],[u+w,v+j(.8),.08]],
          R(.6,1.74),tone*R(.53,1),pine,.19)
      }
    }
  }
  function tower(x,y) {
    const wall='#d6cbb1'
    stroke([[x,y-39,0],[x,y-35,.86],[x,y-29,.98]],.97,.78)
    flecks(x,y-34,.57,3,.55)
    for(let i=4;i>=0;i--){
      const v=y-6*i,w=7.3-i*.62
      wash([[x-w*.63,v+.6],[x-w*.57,v-6],[x+w*.57,v-6],[x+w*.68,v+.6]],.91,wall,.18)
      for(const dx of [-.57,-.22,.24,.57])
        stroke([[x+w*dx,v+.7,.58],[x+w*dx*.93,v-5,.98]],.74,.78,pine,.09)
      wash([[x-w*.57,v+.5],[x-w*.55,v-5],[x+.7,v-5],[x+.84,v]],.38,ink,.15)
      wash([[x-w,v-6],[x-w*.55,v-6.5],[x,v-(i===4?10:8.7)],[x+w*.62,v-6.3],[x+w,v-6.2],
        [x+w*.68,v-4.8],[x,v-4.4],[x-w*.63,v-4.9]],.87,ink,.08)
      stroke([[x-w*1.18,v-7.2,0],[x-w*.7,v-5.78,.79],[x,v-5.4,.7],[x+w*.68,v-5.6,1],[x+w*1.19,v-7.6,.13]],.99,.82)
    }
    stroke([[x-10,y+.7,.05],[x-6,y,.97],[x+6,y,.87],[x+8,y+.48,0]],1.7,.88)
  }

  range([[-14,289],[43,252],[63,248],[83,273],[103,260],[140,244],[213,302],[259,285],[281,261],
    [298,256],[319,280],[333,286],[346,303],[367,296],[389,307],[425,342],[447,335],[485,367],[507,373],[532,389]],371,32,.138,sky)
  range([[145,341],[204,295],[218,290],[233,279],[248,284],[271,315],[295,326],[305,317],[329,325],[361,353],
    [386,343],[400,349],[409,365],[471,385]],378,26,.17,jade)
  fissure([[228,284],[221,301],[217,325],[196,354]],16,.15)
  fissure([[244,287],[251,316],[265,333],[273,357]],18,.12)
  mist(279,353,142,22,-.1,.84)
  const summit=range([[-29,293],[12,286],[17,264],[39,255],[57,262],[69,280],[88,271],[91,251],
    [103,238],[113,242],[117,247],[132,242],[138,226],[155,219],[163,215],[172,220],[183,220],
    [194,240],[199,262],[213,282],[215,295],[241,321],[259,335],[281,343],[296,365],[344,377]],357,44,.256,'#355b60')
  for(const [path,w,t] of [
    [[[164,219],[157,231],[157,252],[152,258],[155,272],[144,296],[130,313],[111,326]],33,.41],
    [[[180,224],[185,244],[181,259],[187,276],[179,308],[151,341]],24,.31],
    [[[141,231],[131,256],[114,274],[111,293],[78,330]],12,.23],
    [[[102,242],[110,257],[96,281],[81,294],[60,339]],-17,.25],
    [[[153,269],[139,280],[123,322],[116,349]],-22,.27],
    [[[197,263],[199,293],[190,312],[187,338]],19,.27],
    [[[43,259],[41,275],[24,304],[20,322]],22,.29],
    [[[215,302],[227,319],[231,337],[249,360]],18,.19]
  ])fissure(path,w,t)
  for(const [path,w,t] of [
    [[[147,225],[133,255],[113,280],[93,294]],-12,.21],
    [[[120,270],[121,285],[114,293],[91,310]],19,.17],
    [[[164,220],[168,239],[162,247],[162,266]],13,.28],
    [[[173,249],[170,278],[158,295],[156,315]],15,.31],
    [[[191,253],[202,283],[199,296],[198,315]],-7,.27],
    [[[99,248],[92,267],[78,281],[72,297]],9,.24],
    [[[34,258],[22,281],[24,296],[5,320]],-12,.23],
    [[[54,266],[55,278],[68,297],[59,315]],16,.31],
    [[[203,286],[209,306],[212,320],[226,332]],14,.22],
    [[[126,262],[148,249],[150,241]],7,.34]
  ])crest(path,w,t)
  for(let n=0;n<summit.length;n+=9){
    const [x,y]=summit[n]
    if(y<322)flecks(x,y,1.35,8,.38)
  }
  mist(82,329,211,28,-.19,.97)
  mist(193,356,242,32,-.03,1.38)
  mist(364,376,169,17,-.046,.97)

  const bank=range([[-17,307],[7,311],[20,328],[34,327],[52,344],[70,347],[91,361],[126,367],[156,356],[180,334],
    [205,327],[233,341],[239,339],[262,335],[272,340],[286,361],[311,370],[334,387],[365,390],[385,398]],394,12,.28,stone)
  fissure([[8,314],[6,334],[18,347],[26,374]],23,.29)
  fissure([[203,330],[188,342],[181,358],[157,372],[139,387]],19,.33)
  fissure([[209,336],[208,354],[216,363],[204,387]],16,.26)
  fissure([[259,338],[250,353],[230,377],[225,392]],20,.37)
  crest([[266,338],[265,350],[258,361],[234,376]],15,.33)
  crest([[195,337],[194,352],[181,370],[175,385]],12,.34)
  crest([[224,343],[219,354],[224,359],[214,372]],11,.31)
  crest([[179,339],[161,360],[140,368],[111,381]],-11,.29)
  crest([[31,331],[38,345],[53,358],[63,374]],20,.31)
  tower(260,337)
  pines(bank,-5,76,13,.51)
  pines(bank,142,245,9.1,.37)
  pines(bank,266,324,10,.48)
  for(const [x,y,s] of [[250,338,-.32],[262,339,.09],[269,342,.4],[215,334,.44],[199,329,-.27],[187,338,-.32]]){
    for(let i=0;i<4;i++)flecks(x+j(2.6),y+j(2.3),2.1,6,.61,s)
  }
  mist(169,388,219,16,-.03,.79)
  mist(57,373,98,14,.034,.69)
  const reef=range([[-11,363],[11,356],[23,358],[39,369],[58,371],[75,381],[105,382],[136,393],
    [157,390],[191,396],[220,391],[244,392],[280,400]],399,5,.42,stone)
  pines(reef,-4,97,11,.58)
  fissure([[20,361],[15,376],[1,393]],20,.37)
  fissure([[43,373],[36,386],[29,397]],13,.4)
  crest([[72,381],[63,388],[68,395]],17,.39)
  crest([[90,385],[83,391],[84,397]],10,.4)
  crest([[45,376],[51,382],[48,399]],8,.47)
  crest([[2,372],[15,386],[9,395]],9,.34)
  for(let i=0;i<63;i++){
    const x=R(-4,270),h=R(3,12)*(1-x/299),y=397+j(1.3)
    stroke([[x+h*.5,y-h,.03],[x,y-h*.45,.98],[x-h*.37,y,.13]],R(.6,4),R(.18,.49),i%5?ink:paper,.43)
  }
  for(let n=0;n<reef.length;n+=6)flecks(...reef[n],1.88,5,.41)
  for(let n=0;n<89;n++){
    const x=R(-12,366),y=398+R(0,1)**1.9*24,w=R(13,65)
    stroke([[x-w,y,.02],[x-w*.45,y+j(.8),.76],[x+w*.19,y+j(.57),.55],[x+w,y,0]],
      R(.41,2.9),R(.065,.26)*(1-(y-398)/31),n%4===1?paper:stone,.43)
  }
}
