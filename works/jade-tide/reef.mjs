// One bed of dark coastal rock. The long planes share a dip; the joints
// change direction and depth. Only the lips of the fractures are worn down.
export function reef(b,{createRandom,getFractalNoise2D:noise}){
  const rand=createRandom(558341), r=(a,b)=>a+(b-a)*rand(), j=n=>r(-n,n)
  const pick=a=>a[Math.floor(rand()*a.length)],sat=v=>Math.max(0,Math.min(1,v))
  const coal='#0b1315',ink='#121d20',slate='#2a3e40',foam='#f9f9ea'
  const salt='#adbfb3',amber='#b79266',mica='#e2d1ac',tarnish='#67594a',sky='#769698'
  const xy=p=>p.map(([x,y])=>({x,y}))
  function stroke(p,width,c,a,d=.27,clip){
    if(p.length<2)return
    b.stroke(p.map(([x,y,h=.86])=>({x,y,pressure:sat(h)})),{
      width,ink:c,opacity:sat(a),dryness:d,smoothing:'catmull-rom',...(clip?{clip}:{})
    })
  }
  function fill(p,ink,opacity,roughness=.32){
    b.wash(xy(p),{ink,opacity,roughness,passes:2})
  }
  // Short shoulders soften corners without rounding the whole slab.
  function edge(p,wear=.16,rough=1){
    const q=[],pt=(a,c,t)=>a.map((z,k)=>z+(c[k]-z)*t)
    for(let i=0;i<p.length;i++){
      const v=p[i],a=p[i-1],c=p[i+1]
      if(!a||!c)q.push(v)
      else {
        const t=wear*r(.57,1.35)
        q.push(pt(v,a,t),pt(pt(v,a,t*.38),pt(v,c,t*.38),.5),pt(v,c,t))
      }
    }
    const s=[]
    for(let i=1;i<q.length;i++){
      const [x,y]=q[i-1],[u,v]=q[i],n=Math.ceil(Math.hypot(u-x,v-y)/3.4)
      for(let k=0;k<n;k++){
        const [a,c]=pt(q[i-1],q[i],k/n)
        s.push([a+(noise(a/12,c/16,583)*2+j(.55))*rough,c+(noise(a/11,c/12,996)*3+j(.6))*rough])
      }
    }
    return [...s,p.at(-1)]
  }
  function drag(q,w,color,a,d=.39,mask){
    stroke(q.map(([x,y],i)=>[x+j(.8),y+j(.68),sat(Math.sin(Math.PI*i/(q.length-1)))**.43*r(.4,1)]),w,color,a,d,mask)
  }
  function fleck(x,y,l,h,c,a,s=.05){
    stroke([[x-l,y-l*s,.06],[x,y+j(.6),1],[x+l*.81,y+l*s,.09]],h,c,a,r(.05,.49))
  }
  function fissure(p,w,dim=1){
    const q=edge(p,.09,.76)
    for(let i=0;i<11;i++){
      const k=i===0?0:r(-.78,.61)*w
      const z=q.map(([x,y])=>[x+k+j(1),y+k*.47+j(.8)])
      drag(z,w*(i===0?2:r(.18,1.2)),i===2?sky:i===3?tarnish:coal,r(.33,.85)*dim,r(.22,.64))
    }
    drag(q,w*.43+1.3,coal,.99*dim,.12)
  }
  // Each rock has a shoreward rim, an exposed edge and a separate foot.
  // The cap takes short grey-gold brush rubs, the wall takes ink down its joints.
  function slab(back,lip,foot,tone,scale=1,glint=.65){
    const rim=edge(back,.34,scale*.73),front=edge(lip,.32,scale*.8),base=edge(foot,.29,scale)
    const reverse=p=>[...p].reverse()
    const top=[...rim,...reverse(front)],wall=[...front,...reverse(base)]
    const topMask=xy(top),wallMask=xy(wall)
    fill([...rim,...reverse(base)],ink,.997)
    fill(wall,coal,.84)
    fill(top,tone,.93)
    const span=rim.length+front.length
    for(let i=0;i<span*.78;i++){
      const f=r(0,1),[x,y]=front[Math.floor(front.length*f)]
      const [u,v]=base[Math.floor(base.length*f)]
      const drop=(v-y)*r(.59,1.51), drift=(u-x)*.55+drop*r(-.24,.68)
      const w=i%4?r(2,19):r(16,58)
      stroke([[x,y-7,.08],[x+drift*.19,y+5,.95],[x+drift*.69+j(4),y+drop*.57,.67],[x+drift,y+drop,.07]],
        w,pick([coal,coal,slate,ink,sky,tarnish]),r(.13,.49),r(.28,.71),wallMask)
    }
    for(let i=0;i<span*1.54;i++){
      const f=rand(),[x,y]=front[Math.floor(f*front.length)]
      const [u,v]=rim[Math.floor(f*rim.length)],t=r(-.01,1.09)
      const cx=u+(x-u)*t+j(8),cy=v+(y-v)*t
      const len=r(12,77)*scale,k=r(-.38,.08),w=i%3?r(1.4,11):r(10,36)*scale
      const c=pick([slate,tarnish,ink,coal,coal,sky,amber,salt])
      stroke([[cx-len,cy-len*k,.02],[cx-len*.4,cy-len*k*.4+j(2),.67],[cx,cy+j(2),.9],[cx+.45*len,cy+len*k*.49+j(3),.19],[cx+len,cy+len*k,0]],
        w,c,r(.29,.8)*([sky,amber,salt].includes(c)?glint:1),r(.21,.72),topMask)
    }
    // Pockets of reflected sky, interrupted by the grain of the stone.
    for(let m=0;m<2+scale*3;m++){
      const f=r(.08,.86),[x,y]=rim[Math.floor(f*rim.length)],[u,v]=front[Math.floor(f*front.length)]
      const t=r(.02,.8),a=x+(u-x)*t,c=y+(v-y)*t
      for(let i=0;i<19;i++){
        const dx=j(26*scale),dy=j(6*scale)-dx*.15,k=r(1,25)*scale
        stroke([[a+dx-k,c+dy+k*.18,.05],[a+dx,c+dy+j(1),1],[a+dx+k*.7,c+dy-k*.12,.01]],
          r(.8,5)*scale,pick([salt,mica,amber,coal,sky]),r(.28,.95)*glint,r(.09,.57),topMask)
      }
    }
    for(let i=0;i<front.length;i+=Math.floor(r(6,16))){
      const q=front.slice(i,i+Math.floor(r(11,30)))
      if(q.length<4)break
      drag(q.map(([x,y])=>[x,y+r(.5,5)]),r(4,12),coal,.89,.25,wallMask)
      drag(q.map(([x,y])=>[x,y-r(.4,3)]),r(.9,4.2),pick([mica,salt,amber,sky]),r(.24,.76)*glint,.32)
    }
    for(let i=0;i<rim.length;i+=Math.floor(r(5,13))){
      const q=rim.slice(i,i+Math.floor(r(10,23)))
      if(q.length<4)break
      drag(q,r(1.8,5),coal,.92,.17)
      if(i%3)drag(q.map(([x,y])=>[x,y+2]),r(.8,2.7),mica,glint,.22)
    }
    // Rub the turned edge across both planes; keep sheltered sections sharp.
    for(let j0=0;j0<4;j0++){
      const k=Math.floor(r(.06,.69)*front.length),end=k+Math.floor(r(.11,.47)*front.length)
      const q=front.slice(k,end)
      if(q.length<5)continue
      for(let i=0;i<9;i++){
        const shift=i<4?r(-8,5):r(-2,16)
        drag(q.map(([x,y])=>[x+j(3),y+shift+j(3)]),r(8,30)*scale,
          i<4?pick([slate,ink,tarnish]):pick([coal,slate,ink,sky]),r(.35,.68),r(.29,.55))
      }
    }
  }

  // The tidal channel shows through the gaps between the two shelves.
  const pool=edge([[-60,761],[79,744],[179,767],[274,741],[363,799],[425,866],[324,879],[259,924],[411,986],[497,1098],[-42,1125]])
  fill(pool,'#3c6c70',.86)
  for(let j=0;j<108;j++){
    const x=r(36,435),y=r(757,986)
    stroke([[x-84,y+3,0],[x,y+j*.014,.91],[x+100,y-7,.01]],r(2,14),pick([sky,salt,slate,ink,foam]),r(.35,.86),r(.07,.47),xy(pool))
  }

  // Submerged ends of the same bed, seen across the white water.
  slab([[284,713],[314,697],[344,695],[361,689],[402,691],[423,701]],
    [[284,713],[307,708],[340,707],[368,700],[405,699],[423,701]],
    [[274,720],[321,724],[372,717],[401,719],[430,714]],'#4e5550',.58,.82)
  slab([[397,742],[422,729],[436,730],[459,721],[478,725],[491,735]],
    [[397,742],[420,739],[449,736],[471,731],[491,735]],
    [[395,752],[424,749],[454,755],[494,746]],'#465357',.51,.86)

  // The high outcrop breaks in two directions above the waterline.
  slab([[-40,743],[8,713],[66,717],[92,697],[122,693],[145,677],[195,672],[220,681],[230,683],[249,701]],
    [[-40,743],[5,741],[28,745],[68,735],[114,726],[158,711],[209,704],[231,702],[249,701]],
    [[-31,837],[43,811],[83,812],[133,784],[199,781],[237,754],[257,745],[262,738]],'#3d4947',1.04,.88)
  slab([[186,714],[207,690],[237,686],[260,680],[286,681],[299,695],[316,696],[333,707]],
    [[186,714],[205,715],[244,708],[272,699],[311,699],[333,707]],
    [[182,764],[239,759],[298,730],[331,735],[342,723]],'#5b5749',.81,.81)
  fissure([[152,676],[160,687],[172,695],[178,708],[172,721],[181,745],[176,765]],6)
  fissure([[95,701],[113,709],[130,730],[135,755],[143,766]],5,.89)
  fissure([[274,685],[258,699],[259,716],[251,731]],3.2)
  slab([[119,768],[145,741],[173,743],[202,726],[261,721],[280,728],[302,726],[336,737],[375,734],[400,749]],
    [[119,768],[179,766],[195,760],[231,754],[254,758],[283,748],[317,756],[345,751],[382,751],[400,749]],
    [[122,803],[170,791],[201,795],[227,789],[285,794],[321,781],[345,795],[389,782],[414,768]],'#485354',.88,.96)
  fissure([[236,724],[255,740],[258,756],[270,773],[268,793]],4)
  fissure([[306,735],[305,747],[323,753],[328,783]],5,.8)
  slab([[260,794],[295,773],[333,771],[365,778],[387,792],[428,792],[452,798],[464,815]],
    [[260,794],[305,796],[338,801],[362,800],[396,813],[425,809],[464,815]],
    [[273,809],[321,824],[357,816],[402,839],[447,845],[467,835]],'#49595a',.79,.72)
  fissure([[372,787],[368,801],[381,811],[379,823]],4)

  // The near wall projects from the left; a runnel separates it from the low shoal.
  slab([[-32,775],[8,748],[56,740],[93,727],[124,725],[138,739],[162,751],[171,777],[203,788]],
    [[-32,775],[12,778],[38,780],[77,754],[121,757],[140,764],[178,781],[203,788]],
    [[-32,905],[29,852],[63,859],[109,831],[159,835],[211,812],[215,802]],'#494a42',.98,.81)
  fissure([[92,731],[95,744],[117,757],[115,777],[126,798],[119,835]],6)
  slab([[-32,862],[27,813],[65,813],[77,798],[110,792],[143,810],[166,818],[175,836],[202,842],[212,865]],
    [[-32,862],[26,859],[60,855],[92,839],[117,831],[153,844],[165,855],[212,865]],
    [[-35,983],[29,962],[87,948],[159,930],[183,911],[227,896]],'#535044',1,.78)
  fissure([[55,818],[72,846],[72,862],[89,901],[80,929]],8)
  fissure([[129,815],[155,837],[151,860],[178,902]],6)
  slab([[180,876],[195,856],[236,851],[255,837],[287,834],[306,847],[336,852],[344,861]],
    [[180,876],[237,870],[271,856],[303,852],[343,861]],
    [[176,925],[219,911],[239,917],[275,896],[309,893],[359,876]],'#3b4947',.69,.74)

  // Foreground: low continuous rock, with larger surface planes and salt pits.
  slab([[-49,937],[6,909],[39,907],[62,897],[119,883],[169,887],[185,901],[228,908],[246,920]],
    [[-49,937],[12,937],[94,924],[119,917],[152,920],[173,911],[204,918],[246,920]],
    [[-54,1130],[45,1113],[116,1063],[198,1005],[224,1007],[264,959]],'#645849',1.25,.83)
  slab([[138,963],[197,925],[239,915],[268,897],[325,897],[364,914],[385,913],[415,920],[437,941]],
    [[138,963],[193,961],[219,945],[268,939],[309,937],[328,924],[383,933],[421,936],[437,941]],
    [[170,1072],[250,1021],[278,1008],[323,985],[388,984],[433,991],[460,974]],'#434c48',1.13,.88)
  fissure([[74,897],[97,903],[108,919],[132,949],[132,983],[145,997]],8)
  fissure([[242,918],[253,937],[241,955],[258,977],[261,1018]],7)
  fissure([[336,904],[323,912],[325,929],[335,944],[341,974]],4,.94)
  slab([[340,1009],[371,974],[400,966],[430,958],[460,969],[488,966],[515,995],[533,1024]],
    [[340,1009],[391,997],[441,994],[474,993],[505,1008],[533,1024]],
    [[318,1118],[414,1098],[505,1124],[552,1081],[547,1047]],'#344647',1.12,.74)
  slab([[-40,1013],[9,982],[56,972],[94,947],[145,949],[178,967],[200,965],[217,981],[235,1014],[279,1036]],
    [[-40,1013],[13,1032],[45,1049],[75,1024],[128,996],[179,1004],[201,1019],[234,1036],[279,1036]],
    [[-35,1150],[125,1142],[218,1101],[303,1127]],'#514b41',1.4,.79)
  slab([[194,1037],[244,994],[264,997],[309,974],[350,972],[377,978],[391,992],[435,1001],[469,1037],[473,1054]],
    [[194,1037],[246,1043],[284,1026],[334,1015],[377,1017],[411,1031],[433,1052],[473,1054]],
    [[187,1126],[305,1142],[352,1131],[437,1095],[508,1120]],'#434540',1.34,.75)
  fissure([[12,991],[38,995],[62,1023],[63,1044],[97,1089]],8)
  fissure([[156,962],[155,974],[136,985],[146,1003],[144,1040],[162,1089]],9)
  fissure([[204,1041],[257,1027],[258,1013],[311,1009],[362,982]],5)
  fissure([[364,994],[349,1017],[348,1037],[320,1097]],8)
  slab([[61,1090],[105,1061],[152,1035],[171,1031],[191,1038],[216,1058],[240,1077]],
    [[61,1090],[121,1084],[151,1071],[187,1061],[211,1066],[240,1077]],
    [[57,1123],[127,1118],[254,1112]],'#393c35',1.04,.7)
  fissure([[165,1042],[157,1061],[152,1076],[153,1095]],5)
  const sparkle=createRandom(8422)
  for(const [x,y,dx,dy] of [[141,697,34,-6],[180,688,12,1],[79,745,27,-4],[219,738,41,-4],
    [348,744,16,2],[79,816,18,-6],[15,835,23,-2],[313,786,30,3],[255,850,27,-2],
    [58,918,49,-8],[189,915,19,-.7],[266,922,36,-7],[117,969,33,0],[292,1004,29,-5],
    [180,1051,15,1],[426,980,31,4]]){
    for(let i=0;i<24;i++){
      const t=sparkle()*2-1
      fleck(x+dx*t,y+dy*t+j(4),r(.5,6),r(.51,2.6),pick([mica,salt,amber,foam]),r(.35,.96),dy/dx)
    }
  }
  for(const [x,y,k] of [[63,721,7],[148,703,6],[217,739,6],[358,783,5],[389,809,4],[117,820,8],[59,834,6],[247,866,4],[44,926,6],[291,918,9],[407,941,7],[132,969,11],[225,1028,11],[431,980,10],[369,1061,10],[464,1020,8],[33,1071,9]]){
    for(let i=0;i<39;i++){
      const dx=j(k*2.26),u=x+dx,v=y+j(k)-dx*.16
      fleck(u,v,r(.3,.8)*k,r(.11,.64)*k,pick([coal,coal,ink,amber,salt]),r(.32,.95),j(.5))
    }
  }
}
