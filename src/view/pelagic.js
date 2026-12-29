import { TAU, PI, clamp, lerp, smooth } from '../math.js';
import { Forge, blend, shade, add, mix, sub, unit, cross, GOLD, WOOD, SAIL, LAMP, GLASS, IRON, CLOTH, SMOKED, FLESH, FIN, IVORY, IRIS, LACQUER, BIOLUM, VELLUM } from './forge.js';
import { kit, bezier, path, surface, horn, facets, vec, G, bone, tea, night, ink, jade, fire, teal, aqua, sun } from './sculpt.js';
import { liveryOf } from './regalia.js';
import { FOLIO } from './inlay.js';
import { samples, band, welt, thread, blade, culverin } from './scrollwork.js';
import { marineFrame, ferrule, sockets } from '../game/structure.js';

import {mantle,body,arch,battery,lens} from './symbiosis.js';
import {chorale} from './singer.js';

const seaGlass=[0x092d53,0x087eb6,0x80e0da,0x065683,0x005ab4,0x55f3e3,0xffdecc,0x352054,0xffbe58,0x41fff4];
const hyacinth=[0x9975b5,0xffeed7,0xf8d2ae,0xc48ee9,0x733cc1,0x43c1db,0xffedd6,0x542671,0xffb169,0xffe7b2];
export function pelagic(v,mat,lod){
 const k=mantle(v,mat,lod,v.frame==='ray'?seaGlass:hyacinth);
 if(v.frame==='ray')soarer(k);else chorale(k);
 return k.finish();
}

function soarer(k){
 const {b,M,s,L,skin,harness,near,mid,deep,dorsal,pale,gold,light,ivory,tip,fin,n,m,outfit}=k;
 const lip=x=>1.93-.311*smooth((x-.265)*4.172)+.046*Math.sin(31*x);
 body(k,(x,a)=>{
  const ripple=.321+.144*Math.cos(x*34+3*a)+.112*Math.sin(x*79-5*a)+.11*Math.sin(x*121-7*a);
  const upper=blend(deep,dorsal,.12+ripple);
  return blend(shade(upper,.67+.612*ripple),pale,smooth((a-lip(x)-.033)*6.1));
 },(x,a)=>.093*Math.cos(28*a+.874*x)*smooth((x-.18)*5)*smooth((a-2)*3));
 for(const f of [-1,1]){
  const cheek=(x,a,r=0)=>skin(x,a*f,r*M);
  const q=(t,u)=>{const x=.5-.238*(1-t)**1.536;return cheek(x,lip(x)+u,.103)};
  welt(b,n,t=>q(t,0),t=>M*(.014+.174*arch(t)),ink,IRON,6);
  welt(b,n,t=>q(t,.094),t=>M*(.016+.141*arch(t)),pale,FLESH,6);
  for(let j=0;j<(mid?5:2);j++){
   const vein=(u,t)=>{
    const x=.489-j*.014-(.257+.113*Math.sin(j*.677))*(1-u);
    const y=lip(x)-.016-j*.066+(.197*Math.sin(14*u+j*.918)-.152)*arch(u);
    return cheek(x,y+.055*arch(u)*(t-.5),.171);
   };
   surface(b,n,2,vein,(u,t)=>shade(light,.71+.261*Math.cos(18*u+j)),BIOLUM);
  }
  for(let i=0;i<(near?73:mid?14:0);i++){
   const x=b.R(.223,.488),a=lip(x)-.141*b.R(-1,4);
   const r=b.R(.024,.086)*M;
   b.oval(...cheek(x,a,.097),2.61*r,r,r,i%6?light:tip,BIOLUM,6,4);
  }
  lens(k,f,.397,1.296,.733,0xffaf64,{spike:1.821});
  battery(k,f,{r:.493,plate:false,rake:-.049,gate:.375,sag:.216,style:1,peak:.09});
  crest(k,f); cephalic(k,f);sweep(k,f);
 }
 barb(k);
}

function crest(k,f){
 const {b,s,L,B,M,skin,back,harness,fin,dorsal,gold,ivory,light,tip,C,n,m,near,mid,outfit,banks}=k;
 const radius=outfit.rig===3?1.217:1;
 const p=(x,a,d)=>skin(x,f*a,M*d);
 const dome=(x,t,h=0)=>{
  const z=smooth((x+.478)*5.86)*(1-smooth((x-.231)*3.973));
  // The shell flares above the eyes before converging on the tip of the nose.
  const a=lerp(.236,1.234,z)-.128*smooth((x-.174)*7)*z;
  return p(x,a*t,.038+z*(1.716+.319*arch(t))+.097*arch(x+.5)+h);
 };
 const fore=(s,t,h=0)=>dome(-.459+.954*s,t,h);
 surface(b,n*2,m,fore,(u,t)=>shade(blend(harness,ivory,.113+.287*t*t),.577+.46*arch(t)),LACQUER);
 for(const t of [.021,.914,1])welt(b,n*2,u=>fore(u,t,.061),u=>M*(.017+.121*arch(u)**.473),t===.914?light:gold,t===.914?BIOLUM:GOLD,6);
 surface(b,n*2,5,(u,t)=>fore(u,1,-1.21*t),harness,IRON);
 // A single rose window between the rolling head fins. The leading and trailing
 // spars line up with the engraved arch on the first spine plate.
 const cockpit=(u,t,h=0)=>{
  const x=.125+.333*u,z=arch(u)**.741;
  return [L*x,dome(x,0)[1]+M*(.549+2.887*z*Math.cos(t*1.481)*radius+h),B*f*(.421*z+.024)*Math.sin(t*1.481)];
 };
 const frame=(u,t)=>{
  const x=.125+.333*u,g=arch(u)**.745;
  return add(mix(cockpit(u,1,.061),dome(x,.853+.092*g,.057),t),[-1.228*M*arch(t)*g,.772*M*g*arch(t),.54*f*M*arch(t)]);
 };
 surface(b,n,m,frame,(s,t)=>shade(blend(ivory,harness,.12+.23*arch(t)),.679+.341*arch(t)),IVORY,{stamp:FOLIO.feather});
 for(const v of [0,.924])welt(b,n,u=>frame(u,v),t=>M*(.044+.144*arch(t)),gold,GOLD,7);
 const coaming=(u,t)=>mix(frame(u,.0),dome(.125+.333*u,.0),t);
 surface(b,n,8,coaming,harness,LACQUER);
 for(let j=0;j<(near?16:6);j++){
  const s=.136+.741*(j+.5)/(near?16:6);
  const p=frame(s,.179);
  b.oval(...p,.092*M,.072*M,.09*M,j%5===0?tip:gold,j%5===0?LAMP:GOLD,7,4);
 }
 const nose=(u,t)=>{
  const x=.416+.083*u-.112*(1-u)*t;
  return dome(x,t,.088+.579*arch(t)*(1-u));
 };
 surface(b,n,9,nose,(u,t)=>blend(ivory,harness,.096+.67*t*t),IVORY,{stamp:FOLIO.veil});
 for(const v of [0,.986])welt(b,n,u=>nose(u,v),u=>M*(.064+.116*(1-u)),gold,GOLD,6);
 surface(b,n,m,cockpit,(u,t)=>{
  const glint=blend(0x471053,0xf24e61,.42+.367*Math.cos(18*u+t));
  return blend(0x081641,glint,.041+.886*arch(t)**.776);
 },SMOKED);
 for(const v of [0,.528,1])welt(b,n,u=>cockpit(u,v,.023),M*(v===.528?.097:.181),gold,GOLD,6);
 for(let i=1;i<6;i++){
  const panel=t=>cockpit(i/6-.046*arch(t),t,.053);
  welt(b,m,panel,M*(i%2?.093:.191),gold,GOLD,6);
  if(i===2||i===4)band(b,m,t=>add(panel(t),[-.317*M,.01,0]),.043*M,ivory,IVORY);
 }
 const count=7,scale=outfit.drive===3?1.227:1;
 for(let i=0;i<count;i++){
  const a=i/(count-1),v=.104-.071*i,h=(1-.594*a)*scale;
  const start=dome(v+.061,0,.217),aft=dome(v-.052,.891,.142);
  const point=[L*(v-.056-.064*h),start[1]+L*.084*h,B*f*(.091-.073*a)];
  const top=[start,add(start,[-L*.078,.457,B*f*.105]),add(point,[L*.059,-L*.046*h,0]),point];
  const rear=[aft,add(aft,[-L*.064,L*.024*h,-f*.612*h]),add(point,[.065*L,-.092*L*h,f*.671]),point];
  const fulcrum=t=>add(dome(v+.061-.113*t,.891*t,.163),[0,0,.066*f]);
  const rib=(u,t)=>{
   const q=add(mix(bezier(top,u),bezier(rear,u),t),sub(fulcrum(t),mix(start,aft,t)),(1-u)**2.22);
   return add(q,[M*arch(u)*arch(t)*.542,M*(.811*h*arch(u))*arch(t),M*f*(.074+.766*h*arch(t)*arch(u))]);
  };
  surface(b,mid?22:9,mid?10:6,rib,(x,t)=>blend(harness,ivory,.121+.784*arch(t)**1.127),IVORY,{stamp:outfit.livery.id?C.motif:FOLIO.wings});
  welt(b,18,t=>rib(0,t),t=>M*(.04+.189*arch(t)),gold,GOLD,6);
  for(const t of [0,1])welt(b,22,u=>rib(u,t),u=>M*(.034+h*.327*(1-u)**.84),gold,GOLD,7);
  if(near)welt(b,22,u=>rib(u,.784),u=>M*.071*arch(u),light,BIOLUM,5);
 }
 if(outfit.rig===2||outfit.drive===1){
  const end=p(-.352,1.209,1.16);
  const channel=[p(-.238,.711,1.36),add(end,[3.41,0,0]),add(end,[-1.,.79,.491*f])];
  blade(b,channel,.974*M,harness,LACQUER,21,10,.72*M);
  b.tube(bezier(channel,.888),channel[2],.893*M,gold,GOLD,13);
  b.tube(channel[2],add(channel[2],[-.092,.057,0]),.724*M,ink,IRON,13);
  k.smokestacks.push(channel[2]);
 }
}


function cephalic(k,f){
 const {b,L,B,M,skin,near,mid,n,light,deep,gold,tip,dorsal,outfit,ivory}=k;
 const coil=(u,d=0)=>{
  const x=.329-.073*u;
  const a=lerp(5.529,-3.741,u),r=1.33-1.179*u;
  return add(skin(x,f*1.283,1.133*M),[M*(Math.cos(a)*2.131*r+.78*u),M*(Math.sin(a)*1.851*r+.733*u),M*f*(1.53*u+d)]);
 };
 welt(b,n,u=>coil(u),u=>M*(.064+.76*(1-u)**.833),u=>blend(dorsal,gold,.931*u),GOLD,9,1.18);
 welt(b,n,u=>coil(u,.862*(1-u)**.87),u=>M*(.026+.192*(1-u)**.971),gold,GOLD,6);
 const flume=t=>add(mix(skin(.476,1.314*f,.42*M),coil(0),t),[M*.92*arch(t),M*(-.617*arch(t)),f*M*(.17+1.18*arch(t))]);
 welt(b,n,flume,u=>M*(.057+.651*u),deep,FLESH,8);
 welt(b,n,t=>add(flume(t),[0,.031,f*M*(.079+.542*t)]),t=>M*(.024+.143*t),light,BIOLUM,6);
 if(outfit.rig===1){
  const p=coil(.471),q=add(p,[7.486,2.771,2.04*f]);
  blade(b,[p,add(p,[2,4,1.046*f]),q],.857*M,ivory,IVORY,18,8,.047);
 }
}
function sweep(k,f){
 const {b,L,M,B,skin,n,m,near,mid,fin,tip,dorsal,ivory,gold,light,harness,deep,outfit,C,joint}=k;
 const y=L*.104;
 const hinge=[L*.024,y,B*.601*f];
 const depth=outfit.drive===2?1.145:1;
 const mount=(u,r=0)=>[L*(.324-.604*u),y+M*r,f*B*(.593+.037*arch(u))];
 welt(b,n,u=>mount(u),u=>M*(.274+.833*arch(u)**.383),harness,LACQUER,9);
 const seat=mount(0),heel=add(seat,[-M*.257,-M*1.968,M*1.178*f]);
 const root=[heel,add(seat,[.474,-1.611,.677*f]),add(seat,[1.873,.116,-f*.218]),seat];
 welt(b,19,u=>bezier(root,u),u=>M*(.281+.662*u),gold,GOLD,8);
 b.oval(...seat,1.362*M,1.019*M,1.187*M,harness,LACQUER,15,9);
 welt(b,24,u=>add(seat,[0,1.077*M*Math.sin(u*TAU),1.199*M*Math.cos(u*TAU)]),.136*M,gold,GOLD,6);
 for(let i=0;i<7;i++){
  const u=.091+.136*i;
  b.tube(mount(u-.018),mount(u+.018),1.204*M,gold,GOLD,mid?14:8);
 }
 // These wings rotate about a spar parallel to the recoil deck. The rear line is
 // scalloped but every fin ray shares one of the bearing blocks on the spar.
 joint(k,hinge,{type:'hydrofoil',side:f},q=>{
  const web=new Forge(71,k.lod),W=q.b;
  const span=L*.566*depth*(.98+.317*(outfit.livery.fin-1));
  const end=[-L*.589,M*5.51,f*span*.944];
  const leading=[sub(mount(0),hinge),[L*.399,M*1.28,f*span*.583],[L*.154,-M*6.114,f*span*1.116],[-L*.142,-3.499*M,f*span*1.38],[-L*.332,M*9.363,f*span*1.122],end];
  const trailing=[sub(mount(1),hinge),[-L*.216,M*2.221,f*span*.112],[-L*.044,-M*2.468,f*span*.619],[-L*.38,M*1.119,f*span*.912],end];
  const edge=(u,t,h=0)=>{
   const p=mix(bezier(leading,u),bezier(trailing,u),t);
   const r=arch(u),w=arch(t);
   return add(p,[-M*(.837*arch(u*8.1)**.82*t**4*r+.91*w*r),M*(h+(.061+3.651*r)*w+.944*Math.sin(31*u-.9*t)*t*t*r),M*f*(.551*Math.sin(16*u)*t*r-.071)]);
  };
  const gradient=(u,t)=>{
   const current=.079+.16*Math.sin(27*u+6.7*t)+.123*Math.cos(61*u-5*t);
   const c=blend(fin,tip,.124+.629*t**2.22+current*arch(t));
   return blend(c,deep,.379*(1-arch(u))+.326*(1-t)**3);
  };
  surface(web,near?86:mid?39:23,m,edge,gradient,FIN,{stamp:C.motif||FOLIO.branch,remap:(s,t)=>[C.motif?s:(s-.173)*1.379,C.motif?t:1.249-1.791*t]});
  q.moving(web,[0,0,0],{type:'skin',film:true});
  welt(W,n,u=>edge(u,0),u=>M*(.019+.746*(1-u)**1.579),u=>blend(deep,gold,.139+.86*u),GOLD,9,.811);
  welt(W,n,u=>edge(u,0,.884*(1-u)**1.951),u=>M*(.099+.273*(1-u)**1.371),gold,GOLD,6);
  welt(W,n,u=>edge(u,.03),u=>M*(.047+.117*arch(u)),light,BIOLUM,6);
  welt(W,65,u=>edge(u,1),u=>M*(.061+.057*arch(u)),gold,GOLD,6);
  const count=mid?8:5;
  for(let j=0;j<count;j++){
   const v=(j+.726)/(count+.184),attach=.014;
   const finray=(u,t=0)=>{
    const a=lerp(.033+.212*v**1.753,v,u)+.113*arch(u)*v+t*arch(u)*(1-.351*v);
    return edge(a,lerp(attach,1,u)-.327*arch(u)*v,.074);
   };
   welt(W,n,t=>finray(t),t=>M*(.034+.189*(1-t)**.884),j%2===0?gold:tip,j%2===0?GOLD:FIN,6,.673);
   if(near&&j>1)welt(W,n,t=>finray(t,.039),t=>.058*M*arch(t),light,BIOLUM,4);
  }
  for(let j=0;j<3;j++){
   const v=.211+.21*j;
   const vein=(u,t=0)=>edge(v*arch(u*.537)+.033*t,.03+.689*(1-u)**.912,.052);
   welt(W,n,t=>vein(t),t=>M*(.011+.163*(1-t)**.776),gold,GOLD,6);
   if(near)for(let l=1;l<10;l++){
    const g=l/10,p=vein(g,.243);
    W.oval(...p,.11*M,.136*M,.112*M,g<.46?light:ivory,BIOLUM,6,4);
   }
  }
  if(near)for(let i=0;i<123;i++){
   const u=W.R(.057,.949),t=W.R(.133,.951);
   const p=edge(u,t,.123),r=W.R(.021,.106)*M;
   W.oval(...p,r*.923,r*.86,r*1.73,i%4===0?light:ivory,i%4===0?LAMP:GOLD,5,3);
  }
  const sensor=new Forge(93,k.lod);
  welt(sensor,near?51:26,u=>edge(.844*u+.043,.104,.039),u=>M*(.061+.099*arch(u)**.618),0xffba27,LAMP,5);
  q.moving(sensor,[0,0,0],{type:'pressure'});
 });
}
function barb(k){
 const {skin,L,M,B,b,near,mid,harness,ivory,pale,fin,tip,light,gold,outfit,C,moving,dorsal}=k;
 const tail=new Forge(0,k.lod),o=skin(-.391,0,-1.183*M);
 const arc=[o,[-L*.474,L*.038,0],[-L*.551,L*.039,0],[-L*.706,L*.177,0],[-L*.851,L*.144,0]];
 const p=t=>sub(bezier(arc,t),o);
 const n=near?49:mid?24:13;
 welt(tail,n,p,t=>M*(.033+1.544*(1-t)**1.162),t=>blend(dorsal,fin,t),FLESH,10);
 for(const f of [-1,1]){
  const point=(u,t)=>add(p(u),[M*(-4.26*arch(u)*t),M*(.719-1.121*t+.632*Math.sin(13*u)*t)*arch(u),M*f*(((outfit.drive===2?5.297:3.671)*arch(u)**1.291+.815)*(1-u**1.756)*t*.83+.249*(1-u))]);
  surface(tail,n,mid?13:6,point,(u,t)=>blend(harness,fin,.069+.71*arch(t)),FIN,{stamp:C.motif||FOLIO.feather});
  for(const t of [0,1])welt(tail,n,u=>point(u,t),u=>M*(.021+.191*(1-u)),gold,GOLD,6);
  welt(tail,n,t=>add(p(t),[0,.433*(1-t),M*f*1.657*(1-t)**1.389]),t=>M*(.043+.126*(1-t)),light,BIOLUM,5);
 }
 moving(tail,o,{type:'tail',phase:.571});
}
