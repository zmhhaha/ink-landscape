import {reef} from './reef.mjs'
import {title} from './title.mjs'
import {isles} from './isles.mjs'
export const width=1800,height=1080,paper='#f6f2e8'
const sea='#286c71', ice='#c1e3d4',dark='#113743', jade='#328d80', indigo='#134e60', frost='#fffdf3',ink='#10282d'
const clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i/(n-1),i))
const curve=(points,t)=>{
  const u=clamp(t)*(points.length-1),i=Math.min(Math.floor(u),points.length-2),k=u-i
  const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(points.length-1,i+2)]
  return b.map((v,j)=>v+.5*k*(c[j]-a[j]+k*(2*a[j]-5*v+4*c[j]-d[j]+k*(3*(v-c[j])+d[j]-a[j]))))
}
export function paint(lib){
  const layers=[],noise=lib.getFractalNoise2D
  let b,r
  const R=(a=0,z=1)=>a+(z-a)*r(),J=k=>R(-k,k),pick=ls=>ls[Math.floor(r()*ls.length)]
  function layer(name,seed,fn){
    b=lib.createInkScene({width,height,background:paper,seed});r=lib.createRandom(seed)
    fn(); layers.push([name,b.snapshot()])
  }
  function line(p,w,a,c=ink,d=.19){
    if(a<.005)return
    b.stroke(p.map(([x,y,h=.88])=>({x,y,pressure:clamp(h)})),{ink:c,opacity:clamp(a),dryness:d,width:w,smoothing:'catmull-rom'})
  }
  function wash(p,a,c,roughness=.46){
    b.wash(p.map(([x,y])=>({x,y})),{opacity:clamp(a),ink:c,roughness,passes:1})
  }
  function dab(x,y,w,h,c,a,j=.18){
    wash(seq(10,t=>{
      const ang=2*Math.PI*t,k=1+J(j)
      return [x+w*k*Math.cos(ang),y+h*k*Math.sin(ang)]
    }),a,c,.49)
  }
  function glaze(p,w,c,a,n=7,scatter=.12){
    for(let i=0;i<n;i++) {
      const k=R(.47,1.1), d=J(w*scatter)
      line(p.map(([x,y,h])=>[x+J(w*scatter*.54),y+d+J(w*scatter*.53),h]),w*k,a*R(1.1,2.1)/n,c,R(.02,.21))
    }
  }
  layer('morning air',486,()=>{
    for(let j=0;j<22;j++){
      const h=R(18,332),t=R(0,5)
      const edge=seq(51,u=>[u*1900-40,h+noise(u*9,t,123,4)*116+J(15)])
      wash([[-55,-50],[1870,-50],...edge.reverse()],.007,pick(['#96b1ac','#8cacab','#c3cec4']),.82)
    }
    for(let i=0;i<95;i++){
      const x=R(0,1700), y=R(211,415), w=R(45,460)
      line([[x-w,y+J(13),0],[x,y,.98],[x+w,y+J(12),0]],R(11,84),R(.03,.18),x<880?'#ecc69a':'#b5c5c2',.16)
    }
    const sx=671,sy=234
    for(let j=0;j<6;j++){
      wash(seq(81,t=>[sx+(47+J(.6))*Math.cos(6.283*t),sy+(47+J(.6))*Math.sin(6.283*t)]),.31,j<3?'#ea7346':'#d45135',.24)
    }
    for(let i=0;i<23;i++){
      const x=sx+J(175),y=R(239,322)
      line([[x-210,y+J(9),0],[x,y,.93],[x+225,y+J(6),0]],R(1,13),R(.11,.42),i%2?paper:'#ffe0b8',.19)
    }
  })
  layer('horizon',713,()=>{
    for(let j=0;j<31;j++){
      const y=394+R(-7,8)+345*(j/31)**2
      const pts=seq(37,t=>[1890*t-41,y+noise(t*12,j/5,100,4)*(3+j*.72)+J(3)])
      wash([...pts,[1870,1160],[-50,1160]],.031,j%3?sea:indigo,.82)
    }
    glaze([[131,420,0],[508,405,.57],[840,402,.64],[1110,420,.52],[1596,407,0]],21,indigo,.18)
    for(let i=0;i<860;i++){
      const t=r()**1.7,y=396+t*327,x=R(-50,1797),w=R(6,104)*(.59+t)
      line([[x-w,y+J(1+t*7),0],[x,y,.8],[x+w,y+J(1+t*6),0]],R(.55,3+t*9),R(.11,.57),r()<.5?frost:sea,R(.12,.56))
    }
    for(let i=0;i<210;i++){
      const y=R(392,614),x=666+J(85+(y-390)*.4)*r(),w=R(6,84)
      line([[x-w,y+J(3),0],[x,y,.92],[x+w,y+J(1.5),0]],R(1,8),R(.33,.83),i%5?'#fff6dd':'#edb17e',R(.05,.31))
    }
  })
  layer('sea gates',481,()=>isles(b,lib))
  // Each rail runs from the turning lip to the trough. Interpolating across
  // rails keeps the ink, broken filaments and glints in the same flow.
  const face=[
    [[912,369],[1019,387],[1047,463],[958,559],[780,636],[543,698],[203,737]],
    [[1004,322],[1108,350],[1129,466],[1030,601],[862,696],[599,753],[325,776]],
    [[1119,300],[1194,341],[1226,485],[1141,639],[957,762],[730,835],[391,891]],
    [[1220,320],[1283,380],[1304,540],[1229,695],[1085,811],[817,909],[459,967]],
    [[1370,375],[1412,477],[1438,605],[1382,750],[1221,884],[1005,970],[650,1073]],
    [[1526,455],[1567,547],[1597,679],[1531,833],[1389,978],[1212,1077],[988,1150]],
    [[1660,499],[1707,591],[1749,717],[1722,875],[1615,993],[1464,1098],[1222,1187]],
    [[1837,509],[1919,606],[2015,721],[1990,885],[1922,1024],[1831,1110],[1678,1161]]
  ]
  const at=(u,v,rough=1)=>{
    const [x,y]=curve(face.map(p=>curve(p,v)),u)
    const f=rough*(.5+Math.sin(v*Math.PI)*.56)
    return [x+f*noise(x/124,y/155,48,4)*36,y+f*noise(x/127,y/92,67,4)*31]
  }
  function swell(){
    const across=(v,n=76)=>seq(n,u=>at(u,v))
    const boundary=[...across(0),[2020,1140],[85,1155],...seq(63,t=>at(0,1-t))]
    wash(boundary,.95,'#78bd9f')
    for(let j=0;j<38;j++){
      const t=R(.023,.63),t2=R(.7,1.03)
      const ribbon=seq(59,u=>at(u,t+J(.024)+.062*Math.sin(u*13+j*2)))
      wash([...ribbon,...seq(12,v=>at(1,mix(t,t2,v))),...across(t2).reverse(),...seq(21,v=>at(0,mix(t2,t,v)))],.044,j%3?indigo:dark,.7)
    }
    for(let i=0;i<298;i++){
      const u=r(),start=R(.01,.7),end=Math.min(start+R(.17,.64),.99)
      const lean=J(.022),a=R(.095,.48)
      const path=seq(12,t=>[...at(u+t*lean,mix(start,end,t),R(.89,1.12)),Math.sin(Math.PI*t)**.7*R(.5,1)])
      line(path,6+r()**2*103,a,pick(start<.19?[ice,'#94cfb3',jade,sea,indigo]:[dark,indigo,ink,sea,ice,jade]),R(.08,.48))
    }
    for(let i=0;i<590;i++){
      const u=r(),start=R(.02,.88),end=Math.min(start+.03+.47*r()**2,.995),lean=J(.016)
      line(seq(10,t=>[...at(u+t*lean,mix(start,end,t),.96),Math.sin(Math.PI*t)**.76]),R(.9,5.2),R(.17,.65),
        i%3?pick([dark,indigo,ink]):pick([ice,paper]),R(.1,.38))
    }
  }
  const spume='#e0eee3',milk='#fbfcf1',hollow='#7eaeaa'
  function broken(p,w,a,c,n=40,rough=1) {
    const phase=r()*80
    const pts=seq(n,t=>{
      const [x,y,h]=curve(p,t), k=rough*(2+w*.21)
      return [x+J(.26*k)+noise(t*10,phase,521,4)*k,y+J(.23*k)+noise(t*8,phase,573,5)*k,
        clamp(h*(.87+.71*noise(t*14,phase,215,4)+J(.21)))]
    })
    line(pts,w,a,c,.14)
  }
  function flake(x,y,k,c,a,stretch=1){
    if(k<1.7) line([[x-k*.55,y+k*.26,.08],[x,y,1],[x+k*.85*stretch,y-k*.51,0]],k*1.5,a,c,.08)
    else dab(x,y,k*stretch,k,c,a,.4)
  }
  function boil(x,y,w,h,power=1){
    const edge=seq(33,t=>{
      const a=t*6.283,k=.88+noise(2.76*Math.cos(a),2.73*Math.sin(a),Math.round(x),4)*.49+J(.17)
      return [x+Math.cos(a)*k*w, y+Math.sin(a)*k*h]
    })
    wash(edge,.62*power,spume,.89)
    for(let i=0;i<15;i++){
      const t=R(-3.76,.43),k=R(.09,.48),amp=R(.55,1.27)
      const u=x+Math.cos(t)*w*amp,v=y+Math.sin(t)*h*amp
      dab(u,v,w*k,h*k*R(.61,1.19),i%4?milk:spume,R(.39,.93)*power,.49)
      if(i%3===1)flake(u+J(w*.37),v-R(.12,.56)*h,R(.025,.13)*h,frost,.89*power)
    }
  }
  function ribbon(p,w,n){
    broken(p,w*1.36,.58,hollow,n,1.5)
    broken(p,w,.91,spume,n,1.2)
    broken(p,w*.61,.97,milk,n,1.16)
    for(let i=0;i<n;i++){
      const [x,y,h]=curve(p,r())
      if(h<.12)continue
      const k=w*R(.07,.33)*h
      flake(x+J(w*.44)*h,y+J(w*.59)*h,k,pick([frost,milk,spume]),R(.4,.93),R(.62,1.43))
    }
  }
  function plume(x,y,dx,dy,fall,w,power=1) {
    const arm=t=>[x+t*dx,y+t*dy+t*t*fall]
    for(let i=0;i<4;i++){
      const q=seq(9,t=>{
        const [u,v]=arm(t*R(.86,1.02))
        return [u+J(w*.26),v+J(w*.35),Math.pow(1-t,.76)*R(.4,1)]
      })
      line(q,R(.14,.74)*w,R(.49,.97)*power,i===3?spume:frost,R(.14,.49))
    }
    for(let k=0;k<48;k++){
      const t=r()**1.45,[u,v]=arm(t),s=w*(.31+1.27*t)
      flake(u+J(s),v+J(s),(.52+R(0,.21)*w*(1-t*.72)),frost,R(.49,.98)*power)
    }
  }
  function sheet(x,y,dx,dy,thick,age=1){
    const p=[[x,y,.03],[x+.26*dx,y+.15*dy,.93],[x+dx*.66,y+.39*dy,.63],[x+dx,y+dy,.04]]
    broken(p,thick*1.72,.33,ice,28)
    broken(p,thick,.78,spume,28)
    for(let i=0;i<12;i++){
      const offset=J(thick*.65)
      const stroke=seq(10,t=>{
        const [a,b,h]=curve(p,t*(.64+r()*.045+i*.029))
        return [a+offset+J(2.3),b-offset*.3+J(3),h*R(.31,1)]
      })
      line(stroke,R(1.4,thick*.33),R(.36,.92),i%4?milk:hollow,R(.12,.44))
    }
    for(let j=0;j<40*age;j++){
      const [u,v,h]=curve(p,r())
      flake(u+J(thick*.98),v+J(thick*.74),.65+r()**3*h*thick*.25,frost,R(.54,.99))
    }
  }
  layer('salt haze',466,()=>{
    for(let i=0;i<58;i++){
      const x=R(-30,1860),w=R(87,630),y=R(362,446)
      line([[x-w,y+J(10),0],[x,y,.92],[x+w,y+J(12),0]],R(5,52),R(.045,.19),i%4?paper:ice,.23)
    }
  })
  layer('rising lines',128,()=>{
    for(const [x,y,w,h] of [[135,501,384,36],[420,603,300,34],[799,553,214,24],[1690,461,230,37],[259,651,332,53]]){
      for(let j=0;j<36;j++){
        const t=r(),a=x+J(w*.21),v=y+h*t
        line([[a-w*.85,v+h*.35,0],[a-w*.33,v,.47],[a,v-h*.29,.87],[a+w*.35,v,.45],[a+w*.75,v-h*.16,.01]],
          R(2,20),R(.17,.56),j%4===0?ice:pick([sea,indigo,jade]),R(.1,.52))
      }
      const p=[[x-w*.92,y+h*.54,0],[x-w*.18,y,.67],[x,y-h*.25,1],[x+w*.29,y,.41],[x+w*.67,y,0]]
      broken(p,h*.46,.8,ice,48)
      broken(p,h*.24,.9,frost,49,2.2)
    }
  })
  layer('sail beyond the surf',28626,()=>{
    function junk(x,y,s,a){
      const f=p=>p.map(([u,v,h])=>[x+s*u,y+s*v,h])
      const pen=(p,w,c=ink,opacity=.98)=>line(f(p),w*s,opacity*a,c,.12)
      const fill=(p,c,opacity)=>wash(f(p),opacity*a,c,.18)
      for(let i=0;i<16;i++){
        const u=J(50),v=R(2,19)
        pen([[u-45,v+J(3),0],[u,v,.86],[u+50,v+J(2),0]],R(1,6),i%2?ink:paper,R(.22,.79))
      }
      fill([[-63,-12],[-32,-6],[27,-7],[48,-15],[54,-14],[38,-1],[18,2],[-39,2],[-51,-3]],ink,.98)
      pen([[-66,-14,.02],[-45,-8,.86],[-11,-6,.81],[33,-10,.77],[56,-18,.08]],3.6)
      pen([[-49,0,.28],[-22,0,.79],[42,-3,.12]],2.3,'#874323')
      pen([[-55,-9,.21],[-42,-6,.97],[-8,-4,.59],[29,-7,0]],1.6,'#f0bc7c')
      pen([[-28,-8,.21],[-21,-16,.93],[-7,-16,.75],[4,-8,.11]],5)
      fill([[-29,-9],[-21,-15],[-7,-15],[4,-8]],'#957247',.92)
      for(const [u,v,k] of [[-35,-10,.45],[6,-12,1]]){
        const h=k*89, col='#9d3822'
        pen([[u,v+8,.96],[u-3*k,v-h-9,.28]],2.8)
        fill([[u-16*k,v-3],[u-22*k,v-.44*h],[u-18*k,v-.82*h],[u-3*k,v-h],[u+12*k,v-h*.9],
          [u+23*k,v-h*.64],[u+26*k,v-h*.27],[u+25*k,v-13*k]],'#b95529',.95)
        for(let j=0;j<7;j++){
          const t=j/7, yy=v-t*h
          pen([[u+(-16-6*Math.sin(t*3.6))*k,yy-4,.86],[u+1,yy-9,.72],[u+(25-16*t**3)*k,yy-13*k,.33]],1.8,col)
          pen([[u-12*k,yy-6,.14],[u-4*k,yy-9*k,.85],[u+(23-13*t**3)*k,yy-15*k,.15]],5,'#e29e54',.53)
        }
        pen([[u-17*k,v-2,.44],[u-22*k,v-h*.5,.9],[u-17*k,v-h*.88,.53],[u-2*k,v-h,.08]],2.7,col)
        pen([[u-3*k,v-h,.05],[u,v-1,.89]],2.2)
        pen([[u-3*k,v-h-6,.19],[u-16*k,v-h-9,.98],[u-30*k,v-h-5,.05]],4,col)
      }
      pen([[4,-102,.25],[26,-53,.97],[54,-15,.08]],1.3)
      pen([[-47,3,.1],[-6,3,.91],[29,2,.68],[62,-6,0]],3,frost)
    }
    junk(322,427,.225,.65);junk(502,471,.83,.99)
    for(const [x,y,s,k] of [[359,243,16,.5],[388,221,22,-.12],[435,233,14,.42],[467,205,12,-.32],[507,181,8,-.15],[526,175,5,.29]]){
      const fly=p=>line(p.map(([u,v,h])=>[x+s*u,y+s*(v+u*k),h]),s*.175,.88,ink,.18)
      fly([[-1,-.11,.02],[-.4,-.21,.74],[0,.08,.93],[.25,.26,0]])
      fly([[-.08,.16,.03],[.23,-.18,.95],[.61,-.32,.53],[1,-.21,0]])
    }
  })
  layer('wall of jade',422,swell)
  function lace(p,w,side=1){
    broken(p,w*2.4,.39,ice,46)
    broken(p,w,.86,spume,52)
    for(let i=0;i<17;i++){
      const t=r()*.85,[x,y,h]=curve(p,t),t2=t+R(.04,.19)
      const bend=J(1)*.23+side
      const q=seq(8,u=>{
        const [a,b,c]=curve(p,mix(t,t2,u)),k=Math.sin(u*Math.PI)
        return [a+w*bend*k*R(.78,1.5),b+w*bend*k*R(1.1,2.5),Math.sqrt(clamp(c))*R(.45,1)]
      })
      line(q,w*R(.12,.69),R(.43,.88),milk,R(.12,.43))
      if(i%3===0)dab(x,y,R(.44,1.9)*w*h,w*R(.29,1.2)*h,spume,.53,.58)
    }
  }
  layer('rivulets',747,()=>{
    for(const [p,w,k] of [
      [[[940,347,.05],[1030,368,.87],[1073,419,.46],[1066,490,.85],[1027,533,.57],[953,562,0]],11,-1],
      [[[1112,312,.04],[1183,402,.76],[1176,497,.92],[1141,589,.24],[1099,631,.82],[974,683,.28],[898,687,0]],7,1],
      [[[1219,338,0],[1286,403,.64],[1306,472,.92],[1292,577,.49],[1244,686,.74],[1160,730,0]],6,-1],
      [[[1397,407,.02],[1502,527,.73],[1499,609,.48],[1441,678,.87],[1424,718,.44],[1332,788,0]],12,1],
      [[[1578,504,.1],[1657,564,.74],[1692,641,.76],[1655,755,.27],[1556,864,0]],9,1],
      [[[1250,699,.06],[1095,796,.48],[914,820,.74],[785,845,.48],[596,836,.26],[421,876,.08]],13,-1],
      [[[977,684,.04],[858,730,.93],[756,747,.62],[604,773,.66],[536,808,.08]],8,1],
      [[[754,921,.11],[1056,881,.86],[1173,836,.58],[1286,808,.94],[1362,752,0]],7,1],
      [[[1256,1015,.02],[1485,978,.69],[1634,873,.68],[1699,776,.36],[1827,705,.1]],12,-1]
    ])lace(p,w,k)
    for(let i=0;i<120;i++){
      const u=r(),v=R(.11,.88),s=R(.028,.19),a=J(.026)
      const path=seq(7,t=>[...at(u+Math.sin(Math.PI*t)*a,v+t*s),Math.sin(t*Math.PI)**.6])
      broken(path,R(1.3,6),R(.4,.96),pick([ice,frost,spume,sea]),23,.85)
    }
  })
  layer('turn of the lip',8016,()=>{
    glaze([[826,636,0],[1001,543,.94],[1047,443,.81],[967,371,.43],[894,363,0]],51,'#154958',.72)
    glaze([[907,361,0],[1005,340,.82],[1103,384,.71],[1132,488,.23],[1094,601,0]],71,'#61bf9c',.7)
    for(let i=0;i<35;i++){
      const u=R(0,.24),a=R(.036,.16),v=R(.25,.53)
      line(seq(12,t=>[...at(u,mix(a,v,t)),Math.sin(t*Math.PI)*R(.63,1)]),R(1,9),R(.34,.79),i%4?ice:frost,.35)
    }
    ribbon([[889,419,.07],[932,362,.75],[1046,304,1],[1138,280,.81],[1277,325,.62],[1401,387,.48],[1492,438,.39],[1588,481,.74],[1656,501,.28],[1846,531,.51]],59,162)
    for(const [u,v,w,h] of [[934,364,53,31],[978,327,41,33],[1030,299,67,45],[1098,272,53,32],[1147,275,47,29],[1200,302,55,24],[1272,326,30,21],[1383,375,33,15],[1550,458,38,21],[1600,483,36,23],[1728,502,49,13]]){
      boil(u,v,w,h)
    }
    sheet(966,307,-105,136,43)
    sheet(945,349,-97,60,19)
    sheet(984,369,-51,78,15)
    sheet(1120,268,108,141,30)
    sheet(1235,324,118,165,24)
    sheet(1335,364,122,88,14)
    sheet(1520,452,126,101,33)
    for(const q of [[948,355,-100,-98,157,16],[994,314,-139,-108,136,24],[1022,283,-81,-155,169,29],[1063,264,-6,-140,88,17],[1086,264,85,-127,65,21],[1156,279,145,-131,92,16],[1202,305,130,-81,67,14],[932,353,-103,-63,86,13],[1553,463,62,-128,96,14]])plume(...q)
    for(let i=0;i<650;i++){
      const x=R(811,1430),y=281+.00096*(x-1102)**2+J(31)-r()**3*104
      flake(x,y,.43+r()**4*3.2,frost,R(.49,.99),R(.64,1.49))
    }
  })
  layer('wind torn crest',504,()=>{
    const lip=[[837,470,.03],[884,395,.69],[958,359,.84],[1002,314,.67],[1067,313,.87],[1136,280,.21]]
    for(let j=0;j<11;j++){
      const y=J(13)+j*2
      broken(lip.map(([u,v,k])=>[u+J(22),v+y+J(17),k]),R(5,32),R(.36,.81),pick([spume,ice,milk]),52,2)
    }
    for(let i=0;i<22;i++){
      const [x,y,k]=curve(lip,R(.12,.97)),w=R(9,31)
      boil(x,y,w,w*.64,.89)
    }
    for(const a of [[929,376,-87,-43,119,16],[1004,380,-42,-27,130,15],[1031,349,-47,-14,93,10],[1073,326,50,38,82,15],[1212,304,112,-69,99,14],[1342,352,85,-82,108,13],[1616,491,117,-38,83,19]])plume(...a)
    for(const [x,y,k] of [[948,354,1.16],[911,350,1.3],[992,382,1],[1051,345,.66],[1078,317,.8],[1229,324,.76],[1552,462,1]]){
      for(let j=0;j<65;j++){
        const t=r(),s=.61+r()**3*2.7
        flake(x+J(k*51)+t*(x<1035?-42:36),y+k*t*t*134+J(19),s,milk,R(.53,.97),.85)
      }
    }
    for(const p of [
      [[1090,322,.04],[1129,368,.78],[1162,477,.36],[1110,589,.03]],
      [[1274,323,.06],[1356,412,.8],[1403,578,.51],[1352,662,.04]],
      [[1511,451,.07],[1629,514,.87],[1692,585,.58],[1703,653,.04]]
    ])lace(p,5)
    for(let i=0;i<67;i++){
      const u=R(.16,.89),v=R(.2,.67),k=R(.056,.21),a=J(.017)
      const p=seq(6,t=>[...at(u+a*Math.cos(3*t),v+t*k),Math.sin(Math.PI*t)])
      broken(p,R(.7,3.9),R(.39,.82),pick([ice,paper,jade]),17,.71)
    }
  })
  layer('undertow',869,()=>{
    const tide=[
      [[348,826,.1],[514,826,.95],[642,878,.87],[760,870,.62],[950,820,.08]],
      [[412,989,.44],[537,961,.79],[628,1000,.61],[764,967,.92],[883,920,.09]],
      [[577,1160,.1],[813,1046,.57],[925,990,.93],[1080,987,.82],[1307,892,0]],
      [[1013,1151,.23],[1154,1041,.66],[1288,965,.91],[1420,933,.87],[1547,842,.51],[1661,695,.02]],
      [[1500,1076,.1],[1579,994,.66],[1670,951,.96],[1764,867,.88],[1850,861,.13]]]
    for(const [idx,p] of tide.entries()){
      for(let i=0;i<47;i++){
        const d=R(0,172)
        const q=p.map(([x,y,h])=>[x+J(27)+d*.44,y+d+J(17),h])
        line(q,R(16,93),R(.2,.65),pick(d<59?[sea,jade,ice]:[indigo,dark,ink]),R(.14,.34))
      }
      ribbon(p,idx<2?43:28,77)
      lace(p,12)
      const [x,y,h]=p[2]
      boil(x,y,36,19,.95)
      plume(x,y,-80,-91,77,16,.92)
    }
  })
  layer('impact',995,()=>{
    for(let i=0;i<5;i++){
      const x=439+i*81,y=675+i*19
      glaze([[x-129,y-53,0],[x-61,y,.8],[x+35,y+39,.92],[x+189,y+44,0]],138,ice,.77,6,.26)
    }
    for(const [x,y,w,h] of [[352,656,87,69],[444,700,86,63],[498,746,94,73],[470,810,64,57],[574,766,74,54],[583,813,93,33],[699,778,54,29],[826,747,69,22],[525,919,98,45],[626,942,78,26]]){
      boil(x,y,w,h,.79)
    }
    for(let i=0;i<21;i++){
      const x=R(350,657),y=659+(x-350)*.36+J(39)
      plume(x,y,J(132),-R(124,274),R(84,194),R(13,44),R(.64,1))
    }
    plume(344,668,-162,-278,131,27)
    plume(381,683,71,-320,134,23)
    plume(561,801,218,-243,134,23)
    ribbon([[465,762,.16],[568,769,.73],[667,747,.88],[760,751,.76],[862,705,.61],[998,658,0]],33,89)
    ribbon([[494,927,.19],[557,902,.97],[675,914,.82],[757,893,.38],[871,892,.03]],33,79)
    for(let i=0;i<390;i++){
      const x=R(260,870),y=679+(x-330)*.3-r()**1.4*204
      flake(x,y,R(.75,3),milk,R(.28,.97))
    }
  })
  layer('eddies',4267,()=>{
    for(let j=0;j<58;j++){
      const x=R(415,785),y=R(717,968),k=R(14,99)
      const p=[[x-k,y+J(18),0],[x,y+J(17),.83],[x+k*.5,y+J(11),.69],[x+k,y-R(4,29),0]]
      broken(p,R(3,13),R(.23,.52),pick([hollow,ice,jade,spume]),22,2)
    }
    for(let i=0;i<240;i++){
      const x=R(346,870),y=686+J(53)+.28*(x-350)
      flake(x,y,R(1,4),i%5?frost:hollow,R(.35,.96))
    }
    for(const a of [[356,643,69,-280,185,18],[392,673,-86,-206,131,23],[521,722,94,-214,90,17],[445,659,82,-151,112,13],[511,745,158,-146,135,22]])plume(...a)
  })
  layer('reef',4961,()=>reef(b,lib))
  layer('backwash',4811,()=>{
    // The main surge parts on the low tip and doubles back through a tidal cut.
    const threads=[
      [[[179,674,0],[219,671,.58],[260,677,.33],[313,693,.64],[343,709,.3],[413,698,.51],[474,687,0]],16],
      [[[244,728,0],[315,728,.38],[355,724,.71],[401,718,.67],[444,717,.46],[512,702,.04]],16],
      [[[338,746,0],[408,755,.86],[466,747,.56],[521,772,.37],[610,782,0]],21],
      [[[328,783,.07],[367,786,.54],[431,782,.87],[496,805,.5],[603,777,.06]],23],
      [[[185,805,.03],[242,801,.61],[303,816,.69],[386,821,.35],[455,839,.86],[528,874,.35],[610,836,.01]],19],
      [[[151,827,.02],[198,825,.45],[236,840,.67],[309,835,.85],[368,861,.71],[425,856,.28],[540,884,0]],14],
      [[[159,890,0],[222,894,.51],[270,902,.58],[332,885,.94],[428,905,.67],[536,882,.08]],20],
      [[[327,923,0],[398,917,.53],[439,927,.76],[455,956,.83],[510,961,.98],[585,986,.21]],26],
      [[[444,948,0],[482,970,.44],[519,1009,.51],[563,1036,.77],[623,1041,.01]],18]]
    for(const [p,w] of threads) ribbon(p,w,56)
    for(const p of [
      [[244,785,.11],[206,800,.41],[232,819,.6],[280,821,.88],[358,848,.18]],
      [[174,834,.01],[230,844,.93],[300,834,.68],[365,868,.81],[437,869,.14]],
      [[255,913,.11],[281,896,.84],[327,905,.85],[378,887,.75],[467,905,.02]],
      [[373,774,.04],[414,758,.84],[493,748,.87],[569,733,.09]],
      [[359,878,.03],[439,870,.92],[501,893,.58],[576,915,0]],
      [[424,960,.06],[475,985,.63],[508,986,.71],[539,1021,.72],[637,1033,0]]
    ])lace(p,R(4,9))
    for(const p of [
      [[225,791,.02],[241,806,.6],[303,821,.9],[386,824,.62],[481,851,.23]],
      [[238,900,.02],[296,884,.47],[363,877,.87],[462,886,.93],[540,846,.02]]
    ]) {
      for(let i=0;i<17;i++){
        const q=p.map(([x,y,h])=>[x+J(16),y+J(16),h])
        broken(q,R(2,14),R(.3,.81),pick([spume,hollow,frost,ice]),35,1)
      }
    }
    for(const [x,y,w,h] of [[229,661,32,20],[319,690,23,14],[379,718,18,9],[389,764,21,12],[451,765,27,13],[469,829,31,26],[368,863,25,13],[428,900,35,18],[496,957,39,28],[538,1028,42,32]])boil(x,y,w,h,.82)
    // Thin curtains left by the receding lip over three distinct drops.
    for(const [x,y,dx,dy] of [[338,729,-22,33],[387,747,14,29],[432,799,22,35],[213,870,-18,24],[395,918,36,42],[477,970,16,48]]){
      for(let i=0;i<12;i++){
        const a=x+J(12),v=y+J(3)
        line([[a-8,v,.03],[a,v+3,.8],[a+dx*.4+J(5),v+dy*.46,.54],[a+dx*.63,v+dy*.79,.23],[a+dx,v+dy,0]],
          R(1.3,6.3),R(.29,.82)*(x===395?.46:1),i%4?ice:frost,R(.19,.47))
      }
    }
    for(const q of [[278,680,-85,-109,65,21],[343,702,-49,-154,95,19],[426,783,-61,-146,84,22],[466,819,-68,-106,73,17],[475,933,-74,-147,98,21],[517,979,50,-122,76,27],[569,810,148,-98,77,15]])plume(...q)
    for(let j=0;j<10;j++){
      const x=R(493,686),y=R(675,1001)
      lace([[x-50,y-28,0],[x+3,y,.78],[x+115,y+34,.63],[x+202,y+8,0]],R(3,10))
    }
    for(const [x,y,w,h] of [[262,688,27,11],[388,742,21,8],[195,812,18,6],[437,893,44,12],[520,1049,35,18]]){
      boil(x,y,w,h,.63)
      for(let k=0;k<33;k++) flake(x+J(w*2),y+J(h*2),R(.4,2.6),milk,R(.41,.89))
    }
    lace([[98,820,0],[148,828,.36],[204,843,.69],[258,830,.26],[326,847,.14]],6)
    lace([[327,831,.02],[394,816,.62],[449,846,.8],[484,861,.35],[560,841,.09]],8)
  })
  layer('title',796,()=>title(b))
  return layers
}
export function paperTooth(ctx,{createRandom}){
  const {width:w,height:h}=ctx.canvas, s=w/width,r=createRandom(1045)
  const field=k=>{
    const step=k*s,n=Math.ceil(w/step)+3,a=Float32Array.from({length:n*(Math.ceil(h/step)+3)},()=>r()*2-1)
    return (x,y)=>{
      const u=x/step,v=y/step,l=u|0,t=v|0,i=t*n+l
      return mix(mix(a[i],a[i+1],u-l),mix(a[i+n],a[i+n+1],u-l),v-t)
    }
  }
  const cloud=field(32), wash=field(9), fibre=field(2.7),tooth=field(1.18)
  const img=ctx.getImageData(0,0,w,h),d=img.data,src=d.slice()
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=cloud(x,y),b=wash(x,y),c=fibre(x,y),t=tooth(x,y),g=(r()+r()-1),i=(x+y*w)*4
    const u=Math.min(w-1,Math.max(0,x+Math.round((c*.76+b*.85+t*.51+.44*g)*s)))
    const v=Math.min(h-1,Math.max(0,y+Math.round((t*.55-c*.63+a*.71+.38*g)*s)))
    const p=4*(v*w+u),q=1-src[p+1]/244
    const adj=(a*2+b*1.8+c*1.6+t*2.3+g*6)+(a*10+b*8+c*6+t*3+g*6)*Math.max(0,4*q*(1-q))
    for(let j=0;j<3;j++)d[i+j]=src[p+j]+adj
  }
  ctx.putImageData(img,0,0)
}
