import { TAU, PI, clamp, lerp, smooth } from '../math.js';
import { Forge, blend, shade, add, mix, sub, unit, cross, GOLD, WOOD, SAIL, LAMP, GLASS, IRON, CLOTH, FLESH, FIN, IVORY, IRIS, LACQUER, BIOLUM, VELLUM } from './forge.js';
import { kit, bezier, path, surface, horn, facets, vec, G, bone, tea, night, ink, jade, fire, teal, aqua, sun } from './sculpt.js';
import { liveryOf } from './regalia.js';
import { FOLIO } from './inlay.js';
import { samples, band, welt, thread, blade, culverin } from './scrollwork.js';
import { marineFrame, ferrule, sockets } from '../game/structure.js';

import {mantle,body,arch,battery} from './symbiosis.js';
import {lantern,deckRail} from './deckwork.js';
import {pennon,pennantStaff} from './sailmaker.js';

const family={
 garden:[0x182839,0x3a8078,0x105853,0xa5d66e,0xf74666,0xffb7ad,0xfffcde,0x24535a,0xfcb356,0xffb143],
 revel:[0x170f37,0x851642,0x3d1945,0x5921ac,0xde1834,0xff7034,0xffe3c3,0x281336,0xffb347,0xff9127],
 crab:[0x120f22,0x56214d,0x6f2633,0xcf412b,0xc51127,0xfa6253,0xffd39c,0x231736,0xffbb51,0xff8c26],
 diver:[0x0d1e46,0x087093,0x072655,0x1e687c,0x279bb6,0x85edeb,0xffe8da,0x13254d,0xf3b247,0x98faf1],
 nautilus:[0x12182c,0x0c5067,0x13314d,0x047286,0x9a2c17,0xeae4bc,0xffedcb,0x173149,0xe9a452,0xff9f31],
 hive:[0x0e1739,0x1c3d54,0x0d3547,0x27a8ae,0x067f88,0x99eedc,0xfff4de,0x142742,0xf5b652,0xff9e32]
};
export function keel(v,mat,lod,opts={}){
 const k=mantle(v,mat,lod,family[v.frame],opts.shellKind);
 const {L,M,b,outfit,near,mid,n,skin,deep,fin,pale,dorsal,harness,light,ivory,gold,C}=k;
 Object.assign(k,{A:M,paint:harness,trim:fin,dark:deep,glow:0xffb339,pennant:fin});
 body(k,(x,a)=>{
  const y=clamp((a-1.177)*1.43);
  return blend(blend(dorsal,deep,.416+.534*arch(x+.5)+.071*Math.sin(a*26+5*x)),pale,smooth(y));
 });
 for(const f of [-1,1]){
  const flank=(u,t,h=0)=>{
   const x=.948*u-.474,v=arch(u)**.56;
   return skin(x,f*(1.281+.911*t-.41*arch(u)),M*(.069+.316*arch(t)+h)*v);
  };
  surface(b,n*2,mid?17:8,flank,(u,t)=>shade(blend(ink,harness,.361+.553*arch(u)),.618+.377*arch(t)),LACQUER,{stamp:FOLIO.branch});
  for(const t of [.875,1])welt(b,n*2,u=>flank(u,t,.023),u=>M*(.013+.136*arch(u)),t===1?gold:light,t===1?GOLD:BIOLUM,6);
  battery(k,f,{plate:false,r:.507,rake:-.027,gate:.324,...opts});
 }
 return k;
}
export function flute(k,f,a,d,alpha,theta,{mass=1.579,scar=0,drop=.081,rise=.074,spread=.079,color=k.harness,material=LACQUER,stamp=FOLIO.feather,clasp=true}={}){
 const {b,skin,M,n,m,gold,ivory,near}=k;
 const body=(s,t,h=0)=>{
  const x=lerp(a,d,s)+scar*arch(s)*t+rise*t*t-(1-t)**2*drop;
  const angle=(alpha+(theta-alpha)*t+spread*arch(t)*arch(s));
  return skin(clamp(x,-.499,.499),angle*f,M*(.186+(mass+.427*arch(t))*arch(s)**.716+h));
 };
 surface(b,n,m,body,(s,t)=>shade(color,.546+.351*arch(s)+.209*arch(t)),material,{stamp});
 for(const u of [0,1]){
  welt(b,n,t=>body(t,u,.073),t=>M*(.031+.163*arch(t)**.813),gold,GOLD,7);
  if(near)welt(b,n,t=>body(t,lerp(.044,.953,u),.038),t=>M*.054*arch(t),ivory,IVORY,5);
  if(clasp)surface(b,n,4,(s,t)=>body(s,u,-mass*t*arch(s)),(s,t)=>blend(gold,color,t),GOLD);
 }
 return body;
}
// The two fore-and-aft cutwaters bolt into the front edge of a shell. A profile
// can be opened into a pair of cheeks or closed at the fine point of a ram.
export function prongs(k,f,{at=.241,tipX=.555,tipY=.106,tipZ=0,yScale=1,depth=.054,hue=k.ivory,material=IVORY,stamp=FOLIO.feather,thin=false}={}){
 const {b,L,M,B,skin,center,deep,harness,gold,near,mid,n,m,light}=k;
 const point=[tipX*L,tipY*L,tipZ*f*B];
 const line=t=>skin(at+.082*t,f*(.083+t*1.136),M*1.521);
 const prow=(s,t,h=0)=>{
  const a=line(t);
  const v=lerp(1,.547,t),extent=yScale*L;
  const ridge=[a,add(a,[L*(.091+.03*t),extent*(.138*v),B*f*(.047+.171*t)]),add(point,[-.176*L,extent*(.114-.016*t),B*f*.714*t]),point];
  const edge=[a,add(a,[.117*L,-L*depth,B*.119*f]),add(point,[-L*.126,L*(.043-.176*depth),B*.377*t*f]),point];
  const q=mix(bezier(ridge,s),bezier(edge,s),t**1.084);
  return add(q,[0,M*(h+1.318*arch(t)*arch(s)),f*M*.36*arch(t)*arch(s)]);
 };
 surface(b,n,m,prow,(s,t)=>shade(hue,.623+.334*arch(t)+.133*arch(s)),material,{stamp});
 for(const t of [0,1])welt(b,n,u=>prow(u,t,.091),u=>M*(.056+.251*arch(u)**.574),gold,GOLD,7);
 if(near)welt(b,n,u=>prow(u,.954,.127),u=>M*.069*arch(u),gold,GOLD,5);
 const belly=(u,t)=>{
  const p=prow(u,1);
  const v=skin(.27+.23*u,f*1.633,-M*.011);
  const q=mix(v,point,u**2.38);
  return add(mix(p,q,t),[0,-L*depth*arch(t)*arch(u),M*f*.716*arch(u)*arch(t)]);
 };
 surface(b,n,mid?13:7,belly,(u,t)=>blend(harness,deep,.084+.677*arch(t)),LACQUER,{stamp:FOLIO.wings});
 welt(b,n,u=>belly(u,.166),u=>M*.111*arch(u),light,BIOLUM,5);
 welt(b,n,u=>belly(u,.906),u=>M*.119*arch(u),gold,GOLD,5);
 if(!thin){
  const cut=(u,t)=>{
   const p=belly(u,1),v=skin(.238+.262*u,f*2.241,-.039*M);
   return mix(p,add(mix(v,[.481*L,-.711,0],u),[.024*L*arch(u),0,0]),t);
  };
  surface(b,n,m,cut,(s,t)=>blend(deep,hue,.144+.201*arch(s)),LACQUER,{stamp:FOLIO.scales});
  for(const t of [.267,.406])welt(b,n,u=>cut(u,t),u=>M*.171*arch(u),gold,GOLD,5);
  welt(b,n,u=>cut(1,u),u=>M*(.139+.398*arch(u)),gold,GOLD,7);
 }
 return prow;
}
