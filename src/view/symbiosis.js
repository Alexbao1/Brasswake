import {CERAMIC} from './shipSurface.js';
import {casemate} from './casemate.js';
import {fitHarness} from './helmGear.js';
import {sideKit} from '../game/structure.js';
import { TAU, PI, clamp, lerp, smooth } from '../math.js';
import { Forge, blend, shade, add, mix, sub, unit, cross, GOLD, WOOD, SAIL, LAMP, GLASS, IRON, CLOTH, FLESH, FIN, IVORY, IRIS, LACQUER, BIOLUM, VELLUM } from './forge.js';
import { kit, bezier, path, surface, horn, facets, vec, G, bone, tea, night, ink, jade, fire, teal, aqua, sun } from './sculpt.js';
import { liveryOf } from './regalia.js';
import { FOLIO } from './inlay.js';
import { samples, band, welt, thread, blade, culverin } from './scrollwork.js';
import { marineFrame, ferrule, sockets } from '../game/structure.js';

export const arch=t=>Math.max(0,Math.sin(t*PI));
const sides=[-1,1];

// Each kind has its own anatomy. A station, not a socket floating above it,
// defines the link between gun, bearing, rib and dorsal structure.
export function mantle(v,mat,lod,colors,shellKind){
 const k=kit(v,mat,lod),{b,L,B,s,C,near,mid,type}=k;
 const frame=marineFrame(s),outfit=sockets(v,s),M=L/65;
 const native=v.paint===s.trait.paint,patron=liveryOf(v);
 const [skin,back,throat,edge,plume,edgeLight,plate,enamel,trim,signal]=colors;
 const deep=blend(skin,C.hull,native?.044:.21),pale=blend(throat,C.canvas,native?.033:.229);
 const dorsal=blend(back,C.trim,native?.028:.31);
 const gold=blend(trim,C.accent,patron?.786:native?.038:.39);
 const light=patron?outfit.livery.hue:signal;
 const ivory=blend(plate,patron?.edge||C.canvas,patron?.534:native?.042:.419);
 const fin=blend(plume,patron?.vane||C.flag,patron?.771:native?0:.66);
 const tip=blend(edgeLight,patron?.edge||C.flag,patron?.512:native?0:.517);
 const harness=blend(enamel,patron?.dark||C.hull,patron?.713:native?.027:.369);
 const bead=blend(edge,light,.233);
 const shell={...k,...frame,shellKind,outfit,M,native,patron,deep,pale,dorsal,gold,light,ivory,fin,tip,harness,bead,n:near?47:mid?26:14,m:near?26:mid?15:9};
 fitHarness(shell);
 return shell;
}
export function body(k,pattern,ridges=()=>0){
 const {b,M,skin,near,mid}=k;
 const xOf=u=>.5-Math.pow(1-u,1.724);
 const theta=t=>(.5-Math.abs(t-.5))*TAU;
 const p=(u,t)=>skin(xOf(u),t*TAU,M*ridges(xOf(u),theta(t)));
 surface(b,near?108:mid?56:29,near?88:mid?44:22,p,(u,t)=>pattern(xOf(u),theta(t)),k.shellKind??FLESH,{wrapV:true,fixed:true});
}


export function battery(k,f,{r=.547,size=1,plate=true,rake=-.021,peak=.081,sag=.17,reach=.806,style=0,gate=.36}={}){
 k=sideKit(k,f);
 const {b,L,M,s,guns,banks,bearing,near,mid,skin,gold,light,harness,ivory,outfit,C,moving,deep,fin}=k;
 const N=s.guns/s.rows,h=k.placements?.length?k.placements[1]-k.placements[0]:(banks[1]-banks[0])/(N-1||1),a=banks[0]-.5*h,d=banks[1]+.5*h;
 const n=near?18:mid?11:6,m=near?14:mid?8:5;
 const p=(x,v,e=0)=>skin(x,v*f,M*e);
 const bind=(u,t,e=0)=>{
  const x=lerp(a-peak,d+peak,u);
  const limit=smooth(Math.min(1,(x-a+peak)/peak,(d+peak-x)/peak));
  return p(x,bearing-.114+(t-.5)*gate*2.6*limit,.084+(1.12+.144*arch(t))*limit+e);
 };
 surface(b,n*3,m,bind,(s,t)=>blend(deep,harness,.31+.57*arch(t)),LACQUER);
 for(const t of [.03,.967])welt(b,n*3,u=>bind(u,t,.017),u=>M*.126*arch(u)**.42,t>.5?gold:light,t>.5?GOLD:BIOLUM,5);
 for(const [i,g] of guns.entries()){
  const x=g.x/L,alpha=bearing+g.row*.327;
  // Bands follow the seam through both faces, taking the loads from the recoil
  // bearings back into a rigid dorsal spine, off the gill slits.
  const saddle=(u,t,e=0)=>{
   const nv=(t-.5)*gate*2,q=sag*(1-Math.abs(nv))*(1-arch(u)**.433);
   const angle=alpha+nv+(nv<0?q:-q)*.77;
   return p(x+h*(u-.5)+rake*arch(t)*.163,angle,1.121+.211*arch(t)+e);
  };
  surface(b,n,m,saddle,(u,v)=>shade(blend(harness,0x0d0b28,.357+.43*arch(v)),.62+.69*arch(u)),CERAMIC);
  if(plate){
   const cap=(u,t,e=0)=>{
    const phi=.196+(alpha-.207-gate*.48-.219*arch(u)**.691)*t;
    const sweep=rake*(1-t)**1.77-.0045*t;
    return p(x+h*(u-.5)+sweep,phi,1.137+.626*arch(t)+.39*arch(u)+.31*(1-t)+e);
   };
   surface(b,n,m,cap,(u,v)=>shade(blend(ivory,style?fin:gold,(.097+.21*v*(style?1:0))),.64+.332*arch(u)),IVORY,{stamp:C.motif||FOLIO.ginkgo,remap:(s,t)=>[s,1-t]});
   welt(b,n,u=>cap(u,1,.063),u=>M*(.113+.031*arch(u)),gold,GOLD,6);
   for(const u of i===N-1||k.placements&&k.placements[i+1]-x>h*1.01?[0,1]:[0])welt(b,m,t=>cap(u,t),t=>M*(.153+.089*t),gold,GOLD,6);
   surface(b,n,3,(u,t)=>cap(u,1,-.736*t),(u,t)=>blend(gold,harness,t),GOLD);
  }
  for(const u of i===N-1?[0,1]:[0]){
   const trace=t=>p(x+h*(u-.5)+rake*(.286-t)*.44,alpha-.391+t*(.739+(outfit.armor===2?.19:0)),1.373+.239*arch(t));
   welt(b,n,trace,t=>M*(.048+.176*arch(t)**.75),gold,GOLD,6);
   if(mid)thread(b,[trace(.829),saddle(u?.978:.022,.97,.533),saddle(u?.578:.422,.848,.371),saddle(u?.773:.227,.656,.27)],.096*M,gold,GOLD,near);
  }
  const reachM=ferrule(s),rad=M*(r+.0034*(s.bore-12)),nozzle=reachM-.547*M;
  const muzzle=[g.x,g.y,g.lateral*f],dir=[0,0,f],tube=t=>add(muzzle,dir,t*M-reachM);
  const count=near?21:mid?13:7;
  b.tube(tube(-1.634),tube(.193),rad*2.094,harness,LACQUER,count,rad*1.846);
  b.tube(tube(.178),tube(.346),rad*1.868,gold,GOLD,count,rad*1.801);
  b.tube(tube(.346),tube(.467),rad*1.722,ink,IRON,count,rad*1.414);
  if(near){
   b.tube(tube(.461),tube(.493),rad*1.582,gold,GOLD,count);
   b.tube(tube(.491),tube(.529),rad*1.398,ink,IRON,count);
   for(let j=0;j<8;j++){
    const p=add(tube(.332),[Math.cos(j*TAU/8),Math.sin(j*TAU/8),0],1.68*rad);
    b.oval(...p,.084*M,.084*M,.147*M,j%2===1||outfit.battery===3?light:gold,j%2===1?BIOLUM:GOLD,6,3);
   }
  }
  if(outfit.armor){
   const w=outfit.armor===2?.412:.246;
   const lamina=(u,t)=>p(x+h*(u-.5)+rake*.68*t,alpha+.2+t*(w+.126*arch(u))+.037*u,1.417+.267*arch(u)-.184*t);
   surface(b,n,8,lamina,outfit.armor===1?ivory:outfit.armor===2?C.trim:harness,outfit.armor===1?IVORY:LACQUER,{stamp:outfit.armor===2?FOLIO.lashed:FOLIO.wings});
   for(const v of [0,1])band(b,n,u=>lamina(u,v),.112*M,gold);
  }else{
   const s=t=>saddle(t,.935,.094);
   welt(b,n,s,u=>M*.119*arch(u)**.417,gold,GOLD,6);
  }
 }
 casemate(k,f,{living:true,radius:M*(r+.0034*(s.bore-12)),retract:['nautilus','diver'].includes(s.frame)?ferrule(s)+.416*M:0});
}

export function lens(k,f,x0,a0,r,c=0xff9938,{rise=.271,upper=.74,spike=0}={}){
 const {b,L,M,skin,gold,pale,near,mid,fin,deep,dorsal,moving}=k;
 const u0=skin(x0,a0*f),R=r*M;
 const h=k.ht*k.factor(x0),p=(x,y,z=0)=>skin(x0+R*x/L,(a0-y*R/h)*f,z*R);
 const sclera=new Forge(135,k.lod);
 const n=near?27:mid?13:7;
 const face=(u,t)=>{
  const x=(u-.5)*4.42,y=.04+rise*Math.sin((u-.5)*PI)+1.019*(1-2*t)*arch(u)**.741;
  return sub(p(x,y,.157+arch(u)**.691*(.1+.82*arch(t)**.613)),u0);
 };
 surface(sclera,n,mid?13:7,face,(s,t)=>blend(0x070b20,0x2e0a1d,.69*t),0);
 const orbit=(a,r)=>sub(p(.079+Math.cos(a)*r,.081+Math.sin(a)*r*.92,1.315-.338*r*r),u0);
 for(const [inner,outer,one,two,material] of [[.012,.537,0x06071c,0x120d18,CLOTH],[.536,.873,c,blend(c,fin,.47),IRIS],[.872,1.034,c,ink,IRIS]]){
  surface(sclera,n*2,4,(u,t)=>orbit(TAU*u,lerp(inner,outer,t)),(u,t)=>shade(blend(one,two,t),1-.227*Math.sin(u*TAU)+.113*Math.cos(98*u)),material,{wrapU:true});
 }
 if(mid)welt(sclera,n,t=>orbit(t*TAU,.832),R*.043,c,IRIS,5);
 sclera.oval(...sub(p(.39,.414,1.294),u0),.186*R,.172*R,.127*R,0xfffada,LAMP,7,5);
 moving(sclera,u0,{type:'blink'});
 for(const j of [-1,1]){
  const lid=(u,t)=>{
   const x=(u-.5)*(4.42+5.36*t)-spike*t;
   const y=rise*Math.sin((u-.5)*PI)+j*((j>0?upper:.811)+(1.814-.496*j)*t)*arch(u)**.734;
   return p(x,y,.083+(.677+.133*arch(t))*arch(u)**.534*(1-t)**.516);
  };
  surface(b,n,mid?9:4,lid,(u,t)=>blend(0x1d1231,dorsal,.207+.653*t+.138*arch(t)),FLESH);
  welt(b,n,u=>lid(u,.039),u=>R*(.046+.19*arch(u)),ink,FLESH,6);
 }
}
