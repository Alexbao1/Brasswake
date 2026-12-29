import { TAU, PI, clamp, lerp, smooth } from '../math.js';
import { Forge, blend, shade, add, mix, sub, unit, cross, GOLD, WOOD, SAIL, LAMP, GLASS, IRON, CLOTH, FLESH, FIN, IVORY, IRIS, LACQUER, BIOLUM, VELLUM } from './forge.js';
import { kit, bezier, path, surface, horn, facets, vec, G, bone, tea, night, ink, jade, fire, teal, aqua, sun } from './sculpt.js';
import { liveryOf } from './regalia.js';
import { FOLIO } from './inlay.js';
import { samples, band, welt, thread, blade, culverin } from './scrollwork.js';
import { marineFrame, ferrule, sockets } from '../game/structure.js';
import {mantle,body,arch,battery} from './symbiosis.js';
import {lantern,deckhouse,stack,deckRail,porthole} from './deckwork.js';
import {pennon,pennantStaff,stay} from './sailmaker.js';
import {keel,flute,prongs} from './carapace.js';
import {berth} from '../game/wellDeck.js';

export function petalBoat(b,l,mid=true){
 const gold=0xffb347,deep=0x10444a,rose=0xf1486f,ivory=0xffecd5,garnet=0x59122e;
 const at=(x,y,z)=>[l*x,l*y,l*z];
 for(const f of [-1,1]){
  const q=(u,t)=>{
   const z=f*(.055+.079*t+.044*arch(t))*arch(u)**.618;
   const h=-.083+.144*t+.129*(1-arch(u)**.423);
   return at((u-.5)*(.61+.418*t),h,z);
  };
  surface(b,mid?18:9,7,q,(u,t)=>blend(deep,0x29aea2,.171+.584*arch(t)),LACQUER,{stamp:FOLIO.wings});
  for(const v of [0,.811,1])welt(b,17,u=>q(u,v),.009*l,gold,GOLD,6);
  surface(b,15,4,(u,t)=>mix(q(u,1),at(u-.5,.043,0),t),0xa55926,WOOD);
  for(const v of [-1,1]){
   const p=at(.185*v,.061,f*.073),tip=at(.118*v,.256,f*.049);
   b.tube(p,tip,.0071*l,gold,GOLD,6);
   b.oval(...p,.019*l,.017*l,.02*l,0xffb329,LAMP,6,4);
  }
  const rail=u=>q(.177+.646*u,1);
  if(mid)deckRail(b,rail,l*.671,gold,ivory,false,l*.031,7);
 }
 const leaves=mid?9:6;
 for(let i=0;i<leaves;i++){
  const petal=(u,t)=>{
   const a=(i+.517+(u-.5)*(.938+.437*arch(t)))*TAU/leaves;
   const r=t*(.896+.139*arch(u));
   return at(.37*r*Math.cos(a),.306+.041*arch(u)*arch(t)-.113*t*t,.157*r*Math.sin(a));
  };
  surface(b,mid?8:4,mid?9:5,petal,(u,t)=>blend(ivory,rose,.247+.583*t-.21*arch(u)),IVORY);
  for(const u of [0,1])welt(b,9,t=>petal(u,t),.005*l,gold,GOLD,5);
  welt(b,9,t=>petal(t,1),.006*l,rose,BIOLUM,5);
 }
 b.oval(0,.314*l,0,.063*l,.043*l,.057*l,0xffd656,LAMP,12,6);
 b.tube(at(-.062,.038,0),at(.113,.038,0),.044*l,ivory,IVORY,8);
}
export function plantWell(k,f){
 const {b,L,M,s,near,mid,skin,gold,ivory,harness,fin,deep}=k;
 const i=f>0?1:0,slot=berth(s,i),r=slot.l;
 const shroud=(t,u)=>{
  const a=TAU*t,x=Math.cos(a)*r*(.702-.056*u),y=Math.sin(a);
  const root=skin(x/L,(1.399-.541*y)*f,M*1.384);
  const tip=add(slot.p,[x,M*.919+M*3.721*y,-f*M*(1.534-.691*y)]);
  return add(mix(root,tip,u),[0,M*.347*arch(u),f*M*.461*arch(u)]);
 };
 surface(b,mid?41:23,7,shroud,(s,t)=>blend(harness,deep,.114+.824*t),LACQUER,{wrapU:true});
 for(const u of [0,.9,1])welt(b,48,t=>shroud(t,u),M*(u===.9?.087:.217),gold,GOLD,6);
 const cove=(a,t)=>{
  const rim=shroud(a,1);
  const p=add(slot.p,[0,M*.592,-2.117*M*f]);
  return mix(p,rim,t);
 };
 surface(b,mid?37:17,6,cove,(u,t)=>blend(deep,0x112737,.573+.329*t),LACQUER,{wrapU:true});
 const light=0xffb949;
 for(const v of [-1,1]){
  const x=v*r*.245;
  const patch=add(slot.p,[x,M*.376,-f*M*1.736]);
  const tip=add(slot.p,[x,-M*.667,M*.051*f]);
  const mount=d=>add(patch,[0,0,f*M*d]);
  b.tube(mount(-.714),mount(.309),M*1.056,gold,GOLD,mid?16:9,.929*M);
  b.tube(mount(.289),mount(.382),M*.773,deep,LACQUER,mid?14:7);
  const offsets=sub(tip,mount(.289)),length=Math.hypot(...offsets);
  for(let j=0;j<9;j++){
   const a=TAU*j/9;
   b.oval(...add(mount(.386),[M*.684*Math.cos(a),M*.684*Math.sin(a),0]),.079*M,.079*M,.091*M,light,LAMP,6,4);
  }
  const arm=new Forge('arm',k.lod);
  const at=t=>[0,0,length*t];
  arm.tube(at(0),at(1),.144*M,ivory,IVORY,10);
  arm.tube(at(-.09),at(.678),.224*M,harness,LACQUER,11);
  for(const r of [.073,.297,.411,.656])arm.tube(at(r-.031),at(r+.031),.262*M,gold,GOLD,9);
  k.moving(arm,mount(.289),{type:'hoistArm',i,s,rise:offsets[1],beam:offsets[2],length});
  const rim=new Forge('shoe',k.lod);
  const center=t=>[0,M*(.87*t*t-.066),M*t*1.448*f];
  const cradle=(t,u)=>add(center(2*t-1),[M*(u-.5)*.604,-M*.076*arch(u),0]);
  surface(rim,mid?14:8,4,cradle,(t,u)=>blend(harness,ivory,arch(u)),IVORY);
  for(const v of [0,1])welt(rim,mid?13:9,t=>cradle(t,v),.072*M,gold,GOLD,6);
  rim.oval(0,0,0,M*.296,M*.217,M*.227,gold,GOLD,8,5);
  k.moving(rim,tip,{type:'hoistShoe',i,s});
 }
 if(mid){
  for(let j=0;j<6;j++){
   const a=.162+.035*j;
   const p=add(cove(a,.813),[0,0,M*.078*f]);
   b.oval(...p,.117*M,.282*M,.152*M,light,LAMP,7,4);
  }
  for(const u of [.47,.919]){
   welt(b,36,t=>add(cove(t,u),[0,0,M*.079*f]),.076*M,gold,GOLD,6);
  }
 }
 const boat=new Forge('petal',k.lod);
 petalBoat(boat,r,mid);
 k.moving(boat,slot.p,{type:'cutter',i,s});
}
