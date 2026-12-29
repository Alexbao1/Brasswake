import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';

import {bastions,legDepth,deflection,KEEP,ageAt} from '../game/foundation.js';
import {eaves} from './imperial.js';
import {culverin} from './scrollwork.js';

export function palace(v,mat,lod){
 const k=prepare(v,mat,lod,[0x0e205c,0x9e1124,0xffdec1,0xff7b15,0xffd38c,0xf52c0c,0xf1a23f,0xff962b]);
 const {s,L,B,H,A,near,mid,b,deck,sheer,gold,light,trim,paint}=k;
 for(const f of sides){
  plating(k,f,{edge:trim,white:false,under:0x180e24,mantlet:trim,walk:false,shaft:-.391,boat:.015,dim:1.043,wood:0x924523});
  scallop(k,f,{start:-.499,end:-.333,ht:.828,sink:.037,accent:trim,stamp:FOLIO.wreath});
  scallop(k,f,{start:.498,end:.349,ht:.856,sink:.026,accent:trim,stamp:FOLIO.storm});
  promenade(k,f);gildedBow(k,f);
  if(mid){
   const walk=t=>deck(-.467+.934*t,f*.972);
   deckRail(b,walk,L,gold,trim,near,1.019,52);
   for(const t of [.033,.153,.431,.607,.84,.929])lantern(b,add(walk(t),[0,1.349,0]),.443,gold,light,near);
  }
 }
 ends(k);
 for(const p of bastions(s))redoubt(k,p);
 hall(k);
 return k.finish();
}
function promenade(k,f){
 const {s,A,L,H,b,near,mid,deck,rim,trim,dark,gold,glow,paint}=k;
 const base=(u,v)=>{
  const x=u*.793-.402,p=rim(x,f);
  const arch=wave(u)**.416;
  const h=1.871+5.084*arch+Math.sin(PI*u*3)*1.123;
  return [p[0],p[1]+h*v,p[2]*.837+f*(.427*wave(v)-1.675*v)];
 };
 surface(b,mid?44:21,7,base,(u,t)=>shade(paint,.536+.812*t),LACQUER);
 const n=mid?31:16;
 for(let j=0;j<n;j++){
  const arcade=(u,t,off=0)=>{
   const x=(j+.132+u*.737)/n;
   const p=base(x,.077+(.446+.23*wave(u)**.681)*t);
   p[2]+=f*(.087+off);return p;
  };
  surface(b,mid?8:3,4,arcade,(u,t)=>blend(0x821721,glow,.319+.683*wave(t)),CABIN);
  if(mid){
   welt(b,8,t=>arcade(t,1),.142,gold,GOLD,6);
   for(const u of [0,1])b.line(arcade(u,0),arcade(u,1),.121,trim,LACQUER);
   if(near)b.line(arcade(.5,0,.096),arcade(.5,1,.096),.073,dark,IRON);
  }
 }
 const tier=(u,t)=>{
  const x=base(u,1);
  x[1]+=.281+2.622*wave(u)**2*(1.0-t);
  x[2]*=t*1.266;
  return x;
 };
 surface(b,mid?39:19,6,tier,trim,LACQUER);
 welt(b,mid?41:19,t=>tier(t,1),.184,gold,GOLD);
 for(const h of [0,.828,1])welt(b,mid?38:18,t=>base(t,h),.154,gold,GOLD,6);
 if(mid){
  deckRail(b,u=>tier(u,1),L*.73,gold,dark,near,.871,36);
  for(let i=1;i<24;i++){
   const p=tier(i/24,1),a=base(i/24,.416);
   b.tube(a,p,.168,gold,GOLD,6,.249);
  }
 }
}
function hall(k){
 const {A,L,H,b,deck,near,mid,trim,dark,gold,glow,paint,pale}=k;
 const floor=[-.063*L,H+8.576,0];
 const jade=0x133255;
 const lift=k.outfit.drive===3?1.062:1;
 deckhouse(k,add(floor,[0,-3.36,0]),18.932,8.31,4.918,{color:trim,roof:paint,windows:36,cap:.247,lanterns:false,skirt:1.177});
 let top=floor;
 for(let j=0;j<3;j++){
  top=eaves(k,top,[18.743,15.13,11.846][j],[10.311,8.596,6.401][j],[6.873,5.526,4.362][j]*lift,
   {n:[32,28,20][j],roof:j===1?jade:paint,wall:trim,lift:j===2?.918:.611,ornate:true});
  top[1]-=j===2?.082:1.134;
 }
 const crest=add(top,[0,5.323,0]);
 spire(k,top,5.317);
 const peak=add(crest,[0,3.853,0]);
 pennantStaff(k,crest,peak,.243,.14);
 for(const m of [1,2])pennon(k,add(peak,[0,-1.329*m,0]),(32-3*m),1.03,trim,false);
 for(const f of sides){
  const r=3.531,x=floor[0]+1.13,y=H+13.051,z=f*11.621;
  const p=[x,y,z];
  b.tube(add(p,[0,0,-3.92*f]),p,r*.898,paint,IRON,28,r*.931);
  b.tube(p,add(p,[0,0,.59*f]),r,trim,LACQUER,28);
  const face=add(p,[0,0,.73*f]);
  b.tube(add(p,[0,0,.58*f]),face,r*.984,0x932531,LACQUER,28);
  wheel(b,add(face,[0,0,.229*f]),r,{...k,trim:gold,paint:0x641012},near,mid,{sectors:10,cap:.237,spoke:.143,lantern:true});
  const ramp=[add(floor,[5.724,.338,f*.513]),[L*.145,H+10.447,f*5.666],[L*.25,H+1.794,f*7.879],[L*.345,H+2.679,f*4.422]];
  const p0=u=>bezier(ramp,u);
  surface(b,mid?28:14,4,(u,t)=>add(p0(u),[0,-.13,f*3.4*t]),0x941f29,LACQUER);
  if(mid){
   deckRail(b,u=>add(p0(u),[0,0,f*3.21]),32,gold,dark,near,.849,21);
   for(let i=0;i<24;i++)b.line(p0(i/24),add(p0(i/24),[0,0,f*3.39]),.065,gold,GOLD);
  }
  for(const end of sides){
   const p=[end<0?-L*.318:L*.223,H+(end<0?7.724:7.037),f*4.075];
   const pos=eaves(k,p,6.737,4.381,end<0?5.339:4.429,{n:16,lift:.821,roof:jade,wall:trim});
   spire(k,pos,3.23);
  }
 }
 const q=deck(-.418,0,.277);
 const end=deckhouse(k,q,5.912,6.161,5.298,{color:trim,roof:paint,windows:19,cap:.56});
 pennantStaff(k,end,add(end,[0,6.445,0]),.162,.103);
 const aft=deck(.401,0,.391);
 grate(b,aft,3.17,4.922,gold,near);
}
function spire(k,p,h){
 const {b,gold,trim}=k,q=t=>add(p,[0,h*t,0]);
 b.tube(q(-.05),q(1),h*.221,gold,GOLD,10,h*.017);
 for(let i=0;i<4;i++)b.tube(q(.067+.195*i),q(.176+.195*i),h*(.262-.042*i),i%2?gold:trim,GOLD,10,h*(.207-i*.042));
 b.oval(...q(.927),h*.109,h*.177,h*.109,gold,GOLD,9);
}
function gildedBow(k,f){
 const {s,L,B,H,A,b,gold,trim,paint,deck,rim,mid,near}=k;
 const foot=deck(.481),nose=add(foot,[L*.042,1.13,0]);
 const plume=(u,t)=>{
  const x=.495-.241*u,y=deck(x,f*.8),growth=wave(u)**.731;
  y[1]+=lerp(-.11,4.214*growth+2.11*(1-u),t);
  y[2]+=f*(1.175*growth+1.51*(1-u))*wave(t);
  return y;
 };
 surface(b,mid?26:13,mid?11:7,plume,(u,t)=>blend(trim,paint,.744*t),LACQUER,{stamp:FOLIO.storm});
 for(const t of [0,1])welt(b,26,u=>plume(u,t),u=>.043+.144*wave(u),gold,GOLD);
 for(let i=0;i<4;i++){
  const p=add(nose,[0,1.311+i*.412,f*.434]);
  const out=add(foot,[-L*(.067+.027*i),L*(.076-.017*i),f*(3.416+i*.87)]);
  const curve=[p,add(p,[-4,6.169-i*.394,f*1.142]),add(out,[6,-3,f*-2]),out];
  blade(b,curve,1.751-.211*i,i%2?0xbd6a29:gold,GOLD,12,7,.041,.443);
  if(mid)thread(b,curve.map(a=>add(a,[0,.431,f*.544])),.147,0xffdf91,GOLD,near);
 }
 const base=add(foot,[-L*.075,-2.239,f*2.141]);
 const stalk=[base,add(base,[3.08,4.63,f*.528]),add(nose,[-1.07,.473,f*1.231]),add(nose,[1.371,.619,f*.237])];
 blade(b,stalk,2.611,trim,LACQUER,16,11,1.429,.742);
 for(const g of [-1,1]){
  const edge=stalk.map(a=>add(a,[0,g*1.43,f*1.391]));
  blade(b,edge,.39,gold,GOLD,16,8,.133,.878);
 }
 const beak=[add(nose,[-3.57,.914,0]),add(nose,[2.616,2.204,0]),add(nose,[4.133,.563,0]),add(nose,[3.116,-1.613,0])];
 blade(b,beak,2.368,gold,GOLD,18,11,.023,.816);
 const eye=add(nose,[-.89,.803,f*1.857]);
 b.oval(...eye,1.397,.49,.41,paint,LACQUER,12);
 b.oval(...add(eye,[.267,0,.313*f]),.694,.287,.32,k.light,LAMP,10);
 blade(b,[add(eye,[.96,.04,0]),add(eye,[.07,.631,f*.395]),add(eye,[-1.193,.616,f*.391]),add(eye,[-3.117,1.311,f*.616])],.369,gold,GOLD,8);
}
function redoubt(k,p){
 const {b,A,L,H,gold,paint,trim,dark,pale,light,near,mid,lod,moving}=k;
 const {x,y,z,radius:r,side:f}=p;
 const n=near?39:mid?24:12;
 const at=(u,h,width)=>[x+Math.cos(TAU*u)*width*r,h,z+Math.sin(TAU*u)*width*r];
 const ring=(height,width,gauge,color=gold)=>welt(b,n,t=>at(t,height,width),gauge,color,GOLD,6);
 const tube=(h,d,q,col,m=GOLD,v=q)=>b.cyl(x,(h+d)/2,z,r*q,d-h,col,m,n,r*v);
 const low=5.562;
 const trunk=(u,t)=>at(u,lerp(low,y-3.721,t),.843+.062*Math.cos(2*PI*t)+.048*wave(t));
 surface(b,n,mid?14:8,trunk,(u,t)=>shade(paint,.827+.221*Math.cos(25*u)+.29*wave(t)),LACQUER,{wrapU:true,stamp:FOLIO.banner});
 tube(low-.816,low+.598,1.051,trim,LACQUER,.942);
 for(const h of [low-.744,low+.31,y-3.917,y-3.111])ring(h,h>y-4?.958:1.008,.226);
 tube(y-3.799,y-3.162,.878,paint,LACQUER,1.052);
 tube(y-3.223,y-1.88,.936,0xffa03d,CABIN);
 for(const h of [y-3.09,y-1.91])ring(h,.987,.117);
 for(let j=0;j<3;j++){
  const eye=[x,8.53+j*1.223,z+f*r*.883];
  b.oval(...eye,2.047,.511,.447,gold,GOLD,mid?12:7);
  b.oval(...add(eye,[0,0,f*.311]),1.849,.374,.308,light,CABIN,mid?12:7);
 }
 const count=mid?20:10;
 for(let i=0;i<count;i++){
  const u=i/count;
  b.tube(at(u,y-3.4,.946),at(u,y-1.572,.975),.128,trim,LACQUER,5);
  if(i%2)continue;
  if(mid)welt(b,11,t=>trunk(u,t),u=>.074+.073*wave(u),gold,GOLD,5);
  if(near)b.tube(at(u,y-3.075,.988),at(u,y-1.912,.995),.051,gold,GOLD,5);
 }
 tube(y-1.89,y-1.62,1.163,gold,GOLD,1.098);
 if(mid)deckRail(b,t=>at(t,y-1.68,1.099),r*6.44,gold,trim,near,.653,21);
 // Coloured depth marks live on the moving sleeve below the gate.
 const leg=new Forge(7241,lod);
 const cyl=(h,d,q,col,k=IRON,v=q)=>leg.cyl(0,(h+d)/2,0,r*q,d-h,col,k,n,r*v);
 cyl(.864,13.61,.844,0x152340,IRON,.821);
 cyl(.018,1.36,1.034,paint,LACQUER,.936);
 for(let j=0;j<7;j++){
  const h=1.439+1.593*j;
  cyl(h,h+.228,.869,gold,GOLD);
  if(mid)cyl(h+.264,h+.414,.861,light,LAMP);
 }
 cyl(0,.132,1.056,gold,GOLD);
 if(mid)for(let i=0;i<10;i++){
  const d=i/10;
  const pt=h=>[Math.cos(TAU*d)*r*.866,h,Math.sin(TAU*d)*r*.866];
  leg.tube(pt(.597),pt(11.318),.117,trim,LACQUER,6);
 }
 moving(leg,[x,1.034,z],{type:'pile',index:p.k});
 const gun=new Forge(7641,lod);
 gun.cyl(0,-1.126,0,r*.858,.879,trim,LACQUER,n,r*.701);
 gun.cyl(0,-.737,0,r*.733,.241,gold,GOLD,n);
 gun.oval(0,-.694,0,3.291,2.99,3.087,paint,LACQUER,n,mid?9:6);
 for(const d of sides){
  const cover=(u,t)=>[lerp(-3.171,1.428,u),-1.617+t*(1.021+2.128*wave(u)**.489),d*(1.13+1.686*wave(u)**.529+.131*wave(t))];
  surface(gun,mid?17:8,mid?7:4,cover,trim,LACQUER,{stamp:FOLIO.wings});
  welt(gun,mid?19:9,t=>cover(t,1),.136,gold,GOLD,6);
 }
 culverin(gun,[2.046,0,0],[1,0,0],.704,p.length-2.046,gold,near,mid,1);
 gun.cyl(0,2.198,0,1.138,.419,gold,GOLD,n,.637);
 lantern(gun,[0,2.761,0],.602,gold,light,near);
 moving(gun,[x,y,z],{type:'keepGun',index:p.k,rest:p.rest,side:f,end:p.end});
}
export function animateKeep(item,part,t,preview,active){
 const {mesh,action:p,p:origin}=part,u=item.v;
 if(!active)part.start=null;
 if(preview&&active)part.start??=t;
 const age=preview?active?(t-part.start)%(KEEP.life+2):KEEP.life:ageAt(u);
 if(p.type==='pile'){
  mesh.position.y=origin[1]-7.146*legDepth(age,p.index);
  if(p.index===0)item.keepAge=age;
 }else{
  const a=u.redoubts?.[p.index];
  const delta=preview&&active?deflection(age,p.side,p.end)*smooth((KEEP.life-age)/3):0;
  const h=a?.heading??p.rest+delta;
  const recoil=a?.shot>=0?.572*Math.exp(-3.716*Math.max(0,item.clock-a.shot)):0;
  mesh.rotation.y=-h;
  mesh.position.x=origin[0]-recoil*Math.cos(h);mesh.position.z=origin[2]-recoil*Math.sin(h);
 }
}

const icy=[.621,1.184,1.493],spray=[.489,.743,.964],amber=[2.923,1.212,.228];
export function discharge(ship,fx,lines,t,distance){
 if(!ship?.model.visible||ship.v.disabled||distance>733||!(ship.keepAge<KEEP.life))return;
 const s=ship.s;
 for(const mast of bastions(s)){
  const depth=legDepth(ship.keepAge,mast.k);
  if(depth<=.017)continue;
  const d=depth*(.273+Math.sin(depth*PI)*.741);
  const m=ship.model,convert=(x,y,z)=>m.position.clone().set(x,y,z).applyQuaternion(m.quaternion).add(m.position).toArray();
  const {x,z,side:f,radius:r}=mast;
  if(depth>.89){
   for(let j=0;j<3;j++){
    const pos=convert(x,8.53+j*1.223,z+f*r*.9);
    fx.flare.put(...pos,3.104,1.917,0,2,amber,1.357);
   }
  }
  const count=distance>391?5:15;
  for(let i=0;i<count;i++){
   const a=.241+i/(count-1)*(PI-.482),dx=Math.cos(a),dz=f*Math.sin(a);
   const strength=(.7+.3*Math.cos(7*a+t*3.621))*depth;
   const position=u=>{
    const rad=r*1.019+Math.sqrt(u)*(.773+strength*2.19)+u*.24*Math.sin(t*9+i*1.271);
    return convert(x+rad*dx,4.886*(1-u)+.358,z+rad*dz);
   };
   let last=position(0);
   for(let j=1;j<=6;j++){
    const p=position(j/6);
    lines.put(last,p,j%3?icy:spray);last=p;
   }
   const drift=(t*1.224+.379*i)%1;
   fx.mist.put(...position(drift),.91,1.863+.343*strength,drift,1,icy,.174+d*.481);
   fx.mist.put(...last,1.441+d*2.262,1.561+d*1.783,t+i,1,spray,.413+strength*.38);
  }
 }
}
