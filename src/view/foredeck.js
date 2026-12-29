import {supports,socketAt,SWEEP,payOut,rehearsal,FUMA,KEDGE} from '../game/auxiliary.js';
import {TAU,PI,smooth,clamp,lerp} from '../math.js';
import {Forge,shade,blend,GOLD,BRUSHED,CORD,LACQUER,IRON,WOOD,LAMP,GLASS,SILVER} from './forge.js';
import {surface,bezier} from './sculpt.js';
import {welt,blade} from './scrollwork.js';
import {recoveryBrake} from './workboatGear.js';

const brass=0xf5bf6b,copper=0xad5829,black=0x181729,lapis=0x17314a,glass=0x177c94,opal=0xbffafa;
// The shoe grows out of the sheer strake. The mounting flange stays level
// and its underside thickens where the deck curves away under it.
function shoe(k,seat){
 const {s,b,C,lod}=k,{pivot:[x,y,z],A,f}=seat;
 const p=(i,j,l)=>[x+A*i,y+A*j,z+f*A*l],near=!lod,fit=s.mount;
 const brass=C.accent;
 const T=fit?1.71:1.218;
 const hip=(u,t)=>{
  const r=u*2-1,d=1-r*r,c=socketAt(s,f,r*T*A).pivot;
  return [c[0],lerp(c[1]-(fit?.771:.434)*A,fit?y:c[1]-.107*A,t),
   c[2]+f*A*((fit?.193:.114)*d-.241+.095*t)];
 };
 const crown=(u,t)=>{
  const r=2*u-1,q=hip(u,1);
  q[2]+=A*f*lerp(-.966,fit?.808:.17,t)*Math.max(.001,1-r*r)**.284;
  return q;
 };
 const skin=(u,t)=>{
  const a=hip(u,0),c=crown(u,1);
  return c.map((n,i)=>lerp(a[i],n,t));
 };
 const n=near?24:lod===1?11:6;
 surface(b,n,2,skin,(u,t)=>blend(black,C.hull,.4+t*.6),LACQUER);
 surface(b,n,3,crown,(u,t)=>blend(fit?lapis:C.trim,black,t*.551),IRON);
 if(lod<2)for(const g of [1,.119])welt(b,n,t=>skin(t,g),A*(g===1?.071:.044),brass,GOLD);
 if(near){
  welt(b,n,t=>crown(t,0),A*.046,brass,GOLD);
  for(let i=0;i<8;i++)b.oval(...skin((i+.5)/8,.518),A*.04,A*.05,A*.061,brass,GOLD,6,4);
 }
 if(!fit){
  if(lod<2)for(const h of [-.381,.381]){
   const a=socketAt(s,f,h*A).pivot;
   b.cyl(a[0],a[1]-.069*A,a[2]-f*.18*A,.156*A,A*.104,copper,GOLD,8,.12*A);
   if(near)b.cyl(a[0],a[1],a[2]-f*.18*A,.081*A,A*.064,brass,GOLD,6);
  }
  return;
 }
 b.cyl(...p(0,.032,.23),A*.88,A*.242,black,IRON,near?24:10,.813*A);
 b.cyl(...p(0,.154,.23),A*.817,A*.08,brass,GOLD,near?24:10);
 for(const d of [-1,1]){
  const foot=socketAt(s,f,d*A*.924).pivot;
  b.tube([foot[0],foot[1]-.659*A,foot[2]-.33*A*f],p(d*.861,.05,1.049),A*.245,C.trim,LACQUER,7,A*.147);
  b.tube(p(d*.896,.018,.98),p(d*.806,.584,.375),A*.178,copper,GOLD,7,A*.209);
  b.tube(p(d*.712,.642,.398),p(d*.944,.642,.398),A*.311,brass,GOLD,12,A*.297);
  if(near){
   b.tube(p(d*.942,.642,.398),p(d*1.037,.642,.398),A*.216,black,IRON,12,A*.181);
   b.tube(p(d*1.02,.642,.398),p(d*1.066,.642,.398),A*.139,brass,GOLD,6);
   b.pipe([p(d*1.03,.013,-.21),p(d*1.145,.354,-.19),p(d*.923,.532,.214)],A*.069,brass,GOLD,7);
  }
 }
}
function winding(k,seat){
 const {A,f,pivot:[x,y,z]}=seat,{C,lod}=k,d=new Forge(2700,lod);
 const pin=[x,y+A*.642,z+f*A*.398];
 const axis=i=>[i*A,0,0],n=lod?9:20;
 d.tube(axis(-.804),axis(.804),A*.442,lapis,IRON,n);
 for(const a of [-1,1]){
  d.tube(axis(a*.54),axis(a*.647),A*.612,C.accent,GOLD,n,.561*A);
  d.tube(axis(a*.656),axis(a*.679),A*.496,C.trim,IRON,n,.46*A);
  if(!lod){
   for(let i=0;i<12;i++){
    const h=i/12*TAU;
    d.oval(a*.682*A,.403*Math.cos(h)*A,.403*Math.sin(h)*A,.052*A,.053*A,.053*A,C.accent,GOLD,6,3);
   }
   d.arc(axis(a*.683),[0,.33*A,0],[0,0,.33*A],0,TAU,.031*A,C.accent,GOLD,20);
  }
 }
 if(!lod)welt(d,157,t=>[A*(t-.5),A*.429*Math.cos(t*TAU*10),A*.429*Math.sin(t*TAU*10)],.067*A,0x754536,CORD,6);
 if(C.working&&k.s.frame==='swift'&&k.s.mount===1)recoveryBrake(d,A,lod);
 k.moving(d,pin,{type:'reel',part:'drum',f,A});
}
function kedge(k,seat){
 const {b,lod,C}=k,{f,A,pivot:[x,y,z]}=seat;
 const p=(i,j,l)=>[x+A*i,y+A*j,z+f*A*l];
 winding(k,seat);
 for(const d of [-1,1]){
  const arm=[p(d*.713,.513,.422),p(d*.787,.839,.912),p(d*.421,.731,1.566)];
  blade(b,arm,A*.128,copper,GOLD,9,6,A*.13);
  if(!lod)blade(b,arm.map(([i,j,l])=>[i,j+.096,l]),A*.04,C.accent,GOLD,7);
  b.tube(p(d*.222,.642,1.493),p(d*.453,.642,1.493),A*.216,C.accent,GOLD,10);
 }
 b.tube(p(-.287,.64,1.491),p(.287,.64,1.491),A*.184,black,IRON,10);
 if(lod<2)for(let i=0;i<8;i++){
  const t=i/7,q=p(0,1.082-.335*t*t,.614+.931*t);
  b.arc(q,[i%2?.108*A:0,i%2?0:A*.101,0],[0,-A*.036*t,A*f*.137],0,TAU,.039*A,brass,GOLD,9);
 }
 const a=new Forge(907,lod);
 const r=(i,j,l)=>[i*A,j*A,f*l*A];
 const T=blend(lapis,C.trim,.365);
 a.tube(r(0,0,.038),r(0,-1.73,.231),.119*A,T,BRUSHED,10,.161*A);
 a.tube(r(0,-.237,.069),r(0,-.392,.079),.206*A,C.accent,GOLD,10);
 a.tube(r(-.661,-.485,.101),r(.661,-.485,.101),.084*A,brass,GOLD,8);
 a.oval(...r(0,-1.511,.204),A*.276,A*.193,A*.212,C.accent,GOLD,12);
 for(const d of [-1,1]){
  a.oval(...r(d*.627,-.48,.095),A*.122,A*.128,A*.117,T,IRON,9);
  const curve=[r(0,-1.54,.23),r(d*.587,-1.863,.31),r(d*1.125,-1.194,.392),r(d*1.221,-.689,.156)];
  blade(a,curve,.24*A,T,LACQUER,13,8,A*.012,.549);
  blade(a,curve.map(([i,j,l])=>[i,j,l+f*A*.117]),.059*A,C.accent,GOLD,11);
  blade(a,[curve[2],r(d*1.35,-.838,.343),r(d*1.071,-.543,.08)],.239*A,brass,GOLD,9,7,A*.006,.33);
 }
 k.moving(a,p(0,.637,1.493),{type:'reel',part:'anchor',A,f});
}
function fumarole(k,seat){
 const {b,lod,C}=k,{f,A,pivot:[x,y,z]}=seat;
 const p=(i,j,l)=>[x+A*i,y+A*j,z+f*A*l];
 const a=new Forge(1291,lod),r=(i,j,l)=>[i*A,j*A,f*l*A];
 const n=lod?10:24;
 b.tube(p(-.88,.645,.398),p(.88,.645,.398),A*.218,black,IRON,n);
 for(const d of [-1,1]){
  b.tube(p(d*.744,.642,.398),p(d*.489,.642,.398),A*.459,C.trim,LACQUER,n);
  b.tube(p(d*.766,.642,.398),p(d*.709,.642,.398),A*.457,C.accent,GOLD,n);
  if(!lod)for(let i=0;i<6;i++){
   const t=i/6*TAU;
   b.oval(...p(d*.77,.642+.389*Math.cos(t),.398+.384*Math.sin(t)),A*.054,A*.051,A*.056,copper,GOLD,7,4);
  }
 }
 const l=t=>r(0,0,t);
 a.oval(...l(-.223),A*.47,A*.47,A*.451,C.trim,LACQUER,n);
 a.tube(l(-.236),l(.397),A*.47,lapis,IRON,n,A*.581);
 a.tube(l(.341),l(1.635),A*.535,blend(0x562e31,C.trim,.29),BRUSHED,n,A*.476,false);
 for(const [o,w,R,c] of [[-.28,.1,.487,C.accent],[.201,.136,.571,brass],[.404,.084,.538,C.accent],[1.25,.075,.512,C.accent],[1.43,.187,.591,copper],[1.61,.054,.58,brass]]){
  a.tube(l(o),l(o+w),A*R,c,GOLD,n,A*R,o<.49);
  if(o>=.49)for(const h of [o,o+w])surface(a,n,1,(t,u)=>r(R*(1-u*.247)*Math.cos(t*TAU),R*(1-u*.247)*Math.sin(t*TAU),h),c,GOLD,{wrapU:true});
 }
 a.tube(l(.405),l(1.665),A*.425,black,IRON,n,A*.435,false);
 a.tube(l(.648),l(.861),A*.421,0x372736,IRON,n);
 a.tube(l(1.511),l(1.538),A*.42,copper,BRUSHED,n,.421*A,false);
 if(!lod)for(let j=0;j<8;j++){
  const i=j/8*TAU;
  a.tube(r(.532*Math.cos(i),.532*Math.sin(i),.45),r(.491*Math.cos(i),.491*Math.sin(i),1.28),A*.059,j%2?glass:brass,j%2?GLASS:GOLD,8);
 }
 a.oval(...r(0,.458,.356),A*.142,A*.115,A*.14,opal,LAMP,9);
 k.moving(a,p(0,.642,.398),{type:'reel',part:'cup',f,A});
}

function knives(k,seat){
 const {b,lod,C,s}=k,{A,f,pivot:[x,y,z]}=seat;
 const p=(i,j,l)=>[x+A*i,y+A*j,z+f*A*l],a=new Forge(431,lod);
 winding(k,seat);
 for(const d of [-1,1]){
  const arm=[p(.755*d,.718,.521),p(1.196*d,.711,1.728),p(1.031*d,-.093,1.813),p(1.081*d,.466,2.186)];
  blade(b,arm,A*.135,C.trim,LACQUER,11,7,A*.085);
  if(!lod)blade(b,arm.map(([i,j,l])=>[i+.086*d*A,j,l]),A*.042,C.accent,GOLD,10);
 }
 const width=t=>Math.sin(PI*t)**.66*(1.289-t*.565)*A;
 const hull=(u,t)=>{
  const d=width(u),h=t*TAU;
  return [(u-.5)*4.018*A,d*.421*Math.sin(h)+u**4*.327*A,d*.598*Math.cos(h)];
 };
 surface(a,lod?10:28,lod?7:13,hull,(u,t)=>Math.sin(t*TAU)<0?lapis:u<.75?C.trim:0xff662c,LACQUER,{wrapV:true});
 for(const d of [-1,1]){
  welt(a,18,t=>hull(t,d*.026+(d<0?.5:0)),A*.059,brass,GOLD,6);
  blade(a,[hull(.634,d<0?.5:0),[1.31*A,.218*A,d*1.092*A],[1.965*A,.471*A,d*.638*A]],A*.121,brass,GOLD,10,7,A*.018,.423);
 }
 a.oval(-.19*A,.237*A,0,A*.846,A*.393,A*.421,glass,GLASS,15);
 a.oval(-.263*A,.6*A,0,A*.192,A*.156,A*.194,opal,LAMP,8,5);
 a.tube([-1.137*A,0,0],[-2.007*A,0,0],A*.217,copper,GOLD,10,A*.343);
 a.tube([-2.007*A,0,0],[-2.041*A,0,0],A*.28,black,IRON,10);
 a.tube([-2.041*A,0,0],[-2.079*A,0,0],A*.174,opal,LAMP,10);
 if(!lod)for(const t of [.147,.279,.532,.723,.77])welt(a,18,u=>hull(t,u),.043*A,C.accent,GOLD);
 k.moving(a,p(0,.579,1.659),{type:'reel',part:'runner',A,f,s});
}
export function mountDeck(k){
 const {s,lod}=k;
 if(!supports(s)||lod>0&&!s.mount)return;
 for(const f of [-1,1]){
  const seat=socketAt(s,f);
  shoe(k,seat);
  if(s.mount===1)kedge(k,seat);
  if(s.mount===2)fumarole(k,seat);
  if(s.mount===3)knives(k,seat);
 }
}
export function animateDeck(part,u,t,haul=null){
 const {mesh,action:p,p:pos}=part;
 const q=u.reelDemo?{...rehearsal(u.mount,u.reelDemo.t),side:u.reelDemo.side}:u.aux;
 const f=p.f,on=!!q&&(u.mount===3||q.side===f),age=on?q.age:0,A=p.A;
 const out=u.mount===3?payOut(age):smooth(age/KEDGE.cast);
 switch(p.part){
  case 'storage':mesh.rotation.z=haul?-haul.travel/(1.01*A):0;break;
  case 'drum':mesh.rotation.x=haul?.side===f?f*haul.travel/(.442*A):f*(u.mount===3?-16*out:-32*out);break;
  case 'cup':{
   const fire=age-FUMA.cast;
   const aim=smooth(age/.476)*(1-smooth((fire-.3)/.828));
   const recoil=fire<0?0:.442*Math.exp(-fire*6.421)*Math.sin(fire*9.337+.563);
   mesh.rotation.x=-f*(.161+aim*.733);
   mesh.position.y=pos[1]-A*recoil*Math.sin(.898);
   mesh.position.z=pos[2]-A*recoil*f*Math.cos(.898);break;
  }
  case 'anchor':
   mesh.visible=age<KEDGE.cast&&haul?.side!==f;
   mesh.rotation.x=f*(.086-.7*out);
   mesh.position.z=pos[2]+f*(27*out);
   mesh.position.y=pos[1]*(1-out)+Math.sin(out*PI)*5.617;
   mesh.position.x=pos[0]+2.1*out;
   if(on&&mesh.visible&&q.from){
    const v=lerp(q.from.x,q.at.x,out)-u.x,w=lerp(q.from.z,q.at.z,out)-u.z;
    mesh.position.x=v*Math.cos(u.h)+w*Math.sin(u.h);mesh.position.z=w*Math.cos(u.h)-v*Math.sin(u.h);
   }
   break;
  case 'runner':{
   const {s}=p;
   mesh.position.x=lerp(pos[0],s.length*.5+18,out);
   mesh.position.z=lerp(pos[2],f*(s.beam*.5+SWEEP.spread),out);
   mesh.position.y=lerp(pos[1],1.22,out)+Math.sin(PI*out)*2.38+out*.271*Math.sin(t*3.94+f);
   mesh.rotation.y=-f*.682*Math.sin(out*PI);
   mesh.rotation.z=out*Math.sin(5*t+f)*.133;
   break;
  }
 }
}
