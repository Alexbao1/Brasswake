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
import {feather,DISPLAY} from '../game/festival.js';
import {PEARL} from './forge.js';
const plum=0x5c1546,nightshade=0x190e34;
export function phoenix(v,mat,lod){
 const k=keel(v,mat,lod,{r:.462,gate:.304});
 const {b,M,L,B,s,n,m,mid,near,harness,ivory,fin,tip,skin,gold,C,outfit,deep,light}=k;
 const upper=[-.174*L,L*.158,0];
 for(const f of [-1,1]){
  court(k,f);
  bill(k,f);
  tail(k,f);
 }
 const house=deckhouse(k,upper,L*.151,B*.441,L*.072,{roof:harness,windows:16,cap:.416,skirt:.871});
 const loft=deckhouse(k,add(house,[M*.493,-M*1.034,0]),L*.104,B*.321,L*.053,{roof:harness,color:fin,windows:14,cap:.304});
 const lamp=deckhouse(k,add(loft,[M*.669,-M*.821,0]),L*.063,B*.233,L*.039,{roof:fin,windows:11,cap:.314});
 pennantStaff(k,lamp,add(lamp,[-.031*L,.138*L,0]),.244,.297,0xf92521);
 for(const j of DISPLAY.racks)plume(k,j);
 return k.finish();
}

function plume(k,j){
 const {M,L,B,C,s,n,m,near,mid,light,fin,gold,deep,tip,ivory,dorsal,harness,outfit}=k;
 const index=Math.abs(j),p=feather(s,j,1),f=Math.sign(j);
 const base=p.hinge,root=t=>add(base,[.129*t*M,-2.981*M*t,-t*f*M*.261]);
 const ink=blend(harness,0x220638,.87),silk=blend(fin,j===0?0x5c19aa:j<0?0x9b1b52:0xba193a,.543);
 k.b.tube(root(0),root(1),M*1.412,harness,LACQUER,14,M*1.754);
 k.b.oval(...base,1.591*M,1.474*M,1.514*M,gold,GOLD,mid?12:8,8);
 k.joint(k,base,{type:'display',s,j,tube:p.tip},q=>{
  const b=q.b;
  const tangent=t=>unit(sub(p.shaft(t+.001),p.shaft(t-.001)));
  const normal=t=>{
   const [x,y]=tangent(t);
   return [y,-x,0];
  };
  const root=(t,u,h=0)=>{
   const w=2*u-1;
   const c=p.shaft(t);
   const width=L*(.053+.006*index)*(.04+.96*arch(t**1.465)**1.367);
   const r=.157+.479*(1-t)+.116*arch(t);
   const section=width*(1.091-.197*t)*w;
   const spine=add(c,normal(t),M*(r*.423+h+r*arch(u)*.627-w*w*.967));
   return add(spine,[0,0,section]);
  };
  const z=near?36:mid?18:9;
  const pad=(t,u)=>root(t,u,-.427);
  surface(b,z,m,pad,(s,t)=>blend(harness,fin,.163+.607*arch(t)),LACQUER,{stamp:FOLIO.wings});
  for(const v of [0,1]){
   const lip=(t,u)=>root(t,v,-.427*u);
   surface(b,z,3,lip,gold,GOLD);
   welt(b,z,t=>root(t,v,.072),t=>M*(.039+.117*arch(t)),gold,GOLD,6);
  }
  surface(b,z,m,root,(s,t)=>blend(ink,silk,.184+.794*arch(t)**.673),LACQUER,{stamp:FOLIO.branch});
  // Each hollow quill ends in a short burnished muzzle, with separate
  // featherlets shielding the flare tube. The tip is clear of the trailing edge.
  for(let e=0;e<2;e++){
   const v=e?1:-1;
   for(let a=0;a<4;a++){
    const blade=(t,u,h=0)=>{
     const x=clamp(.059+.137*a+.434*t-.146*(1-u)*arch(t));
     const pt=root(x,.5+v*u*.451,.124+h);
     const w=(1.026+.151*a)*M;
     return add(add(pt,normal(x),M*(1.113+.854*arch(u))*arch(t)+h),[0,0,v*w*arch(t)**.748*(u+.714*arch(u))]);
    };
    surface(b,mid?15:7,mid?9:4,blade,(s,t)=>blend(harness,blend(silk,tip,.544*arch(s)**2),.271+.592*arch(t)),FIN);
    welt(b,14,t=>blade(t,1,.031),t=>M*(.036+.109*arch(t)),a%2===1?gold:tip,a%2===1?GOLD:BIOLUM,6);
   }
  }
  for(const v of [-1,1]){
   const down=(u,t,h=0)=>{
    const x=clamp(.141+.757*t+.046*arch(t)*u);
    const q=root(x,.5+v*(.19+.24*u),.172);
    const w=.089+.91*arch(t)**.684;
    const end=add(p.tip,[-.057*L,.046*L,(index?.081:.057)*L*v]);
    const r=add(add(q,normal(x),M*(.129+u*.692+1.202*arch(t)*u+.871*Math.sin(3*PI*(t-.511)))*w),[0,0,v*M*w*(.31+1.089*u)]);
    return add(mix(r,end,t**5.416),normal(x),M*(.477*arch(u)*arch(t)+h));
   };
   surface(b,mid?14:7,n,down,(u,t)=>blend(ink,silk,.271+.537*arch(u)),LACQUER,{stamp:FOLIO.branch,remap:(u,t)=>[t,u]});
   welt(b,n,t=>down(1,t,.031),t=>M*(.024+.089*arch(t)),tip,BIOLUM,6);
   welt(b,n,t=>down(0,t,.031),t=>M*(.023+.106*arch(t)),gold,GOLD,5);
   if(mid)for(let j=0;j<3;j++){
    const vein=t=>down(t,.103+j*.133+.271*t,.044);
    welt(b,12,vein,t=>M*.091*arch(t),gold,GOLD,5);
   }
  }
  // A tear-shaped bioluminescent ocellus follows the curve, echoed below.
  for(const under of [false,true]){
   const mark=(u,t,h=0)=>{
    const a=TAU*u;
    const x=.703+.154*Math.cos(a)*t;
    const w=.5+ .211*t*Math.sin(a)*(1+.473*Math.cos(a));
    return root(x,w,(under?-.713:1.628)+(under?-1:1)*(.277*(1-t**2)+h));
   };
   surface(b,mid?24:12,10,mark,(u,t)=>blend(0xffaf1a,silk,.143+.839*t),BIOLUM,{wrapU:true});
   for(const v of [.63,1]){
    welt(b,mid?25:12,t=>mark(t,v,.061),M*(v===1?.121:.064),gold,GOLD,6);
   }
   b.oval(...mark(.3,.015,.084),M*.436,M*.541,M*.528,ivory,PEARL,mid?11:7,6);
   for(const v of [-1,1]){
    const barb=t=>root(.189+.482*t,.5+.212*v*t,(under?-1:1)*(.833+.543*arch(t)));
    welt(b,19,barb,t=>M*(.027+.073*arch(t)),gold,GOLD,6);
   }
  }
  const r=M*(outfit.rig===1?.676:.46);
  const wrap=(t,u,h=0)=>{
   const a=TAU*u,radius=r*(1.617-.817*t+h);
   return add(add(p.shaft(t),normal(t),radius*Math.cos(a)+L*(.024*arch(t))*(1-smooth((t-.22)*5))),[0,0,radius*Math.sin(a)]);
  };
  surface(b,n,mid?15:9,wrap,(u,t)=>blend(plum,fin,.233+.704*arch(t)),LACQUER,{wrapV:true});
  for(const t of [.034,.071,.189,.217,.351,.573,.894,.976]){
   welt(b,mid?15:8,u=>wrap(t,u,.069),r*(t<.5?.269:.184),gold,GOLD,6);
  }
  const cap=t=>add(p.tip,tangent(1),r*t);
  b.tube(cap(-.823),cap(0),r*1.063,gold,GOLD,13,r*.961);
  b.tube(cap(.004),cap(.06),r*.772,nightshade,IRON,13);
  b.tube(cap(.06),cap(.069),r*.432,light,LAMP,11);
 });
}

function tail(k,f){
 const {b,M,L,B,s,n,m,mid,near,harness,ivory,fin,tip,skin,gold,C,outfit,deep,light}=k;
 for(let j=0;j<2;j++){
  const hook=[-.812+j*.083,.072+.086*j, .129+.068*j];
  const root=skin(-.231-.033*j,f*1.116,.833*M);
  const tipL=[L*hook[0],L*hook[1],L*hook[2]*f];
  const wave=(u,t,h=0)=>{
   const ridge=[root,add(root,[-.273*L,L*(-.167+j*.113),B*.646*f]),add(tipL,[.178*L,L*(.127-.062*j),-.869*B*f]),tipL];
   const p=bezier(ridge,u);
   const width=arch(u)**.713,x=(t-.5);
   return add(p,[L*x*.074*width,M*(4.391*x+.317*arch(t)+h)*width,f*M*(5.144*x+.939*arch(t)+h)*width]);
  };
  surface(b,n,m,wave,(s,t)=>blend(harness,fin,.243+.73*arch(t)),LACQUER,{stamp:FOLIO.branch});
  for(const t of [0,.47,1])welt(b,n,u=>wave(u,t,.076),u=>M*(.036+.126*arch(u)),t===.47?tip:gold,t===.47?BIOLUM:GOLD,6);
  if(mid)for(const u of [.24,.48,.643,.776])b.oval(...wave(u,.47,.177),.231*M,.224*M,.244*M,light,LAMP,7,5);
 }
}

function court(k,f){
 const {b,M,L,B,s,n,m,mid,near,harness,ivory,fin,tip,skin,gold,C,outfit,deep,light}=k;
 const rail=u=>skin(-.321+.569*u,f*.684,M*(1.696+.491*arch(u)));
 deckRail(b,rail,L*.617,gold,deep,near,M*.831,mid?19:10);
 const table=(u,t)=>mix(rail(u),skin(-.321+.569*u,.011,1.137*M),t);
 surface(b,n,m,table,(u,t)=>blend(deep,harness,t),LACQUER,{stamp:FOLIO.scales});
 for(const t of [0,.413,.961])welt(b,n,u=>table(u,t),M*.144,gold,GOLD,6);
 const root=(u,t)=>{
  const x=-.371+.678*u;
  return add(mix(rail(u),skin(x,1.23*f,.697*M),t),[0,.374*arch(t)*M,M*f*1.074*arch(t)]);
 };
 surface(b,n,m,root,(s,t)=>blend(harness,fin,arch(t)),LACQUER,{stamp:FOLIO.wings});
 for(const v of [.09,.826,1])welt(b,n,u=>root(u,v),M*.111,gold,GOLD,6);
 for(const u of [.153,.267,.401,.544,.707,.889]){
  const end=add(rail(u),[0,M*2.927,0]);
  b.tube(rail(u),end,M*.076,gold,GOLD,7);
  lantern(b,end,M*.393,gold,light,near);
 }
 for(let i=0;i<4;i++){
  const x=-.217+.152*i;
  const cheek=(u,t,h=0)=>{
   const r=x+(u-.5)*.149+.123*(1-t)-.037*t;
   const a=.391+t*(.824-.337*arch(u)**.493);
   return skin(r,a*f,M*(1.399+.611*arch(u)+1.073*arch(t)+h));
  };
  surface(b,mid?22:9,m,cheek,(s,t)=>blend(harness,fin,.221+.743*arch(s)),LACQUER,{stamp:FOLIO.ginkgo});
  for(const v of [0,1]){
   welt(b,m,u=>cheek(u,v,.061),M*.155,gold,GOLD,7);
   welt(b,m,u=>cheek(v,u,.029),M*.111,gold,GOLD,6);
  }
 }
 const flare=(u,t)=>{
  const x=-.416+.854*u;
  return skin(x,(1.672+.429*t+.093*arch(t))*f,M*((.119+1.298*arch(u)**.36+.393*arch(t))));
 };
 surface(b,n,11,flare,(s,t)=>blend(harness,deep,.117+.412*arch(t)),LACQUER,{stamp:FOLIO.branch});
 for(const t of [0,.852,1])welt(b,n,u=>flare(u,t),M*.127,t===.852?tip:gold,t===.852?BIOLUM:GOLD,6);
}

function bill(k,f){
 const {b,n,m,L,M,B,s,skin,near,mid,light,dorsal,fin,gold,harness,ivory,tip,deep,C,outfit}=k;
 const peak=[L*.664,L*.226,0];
 const ridge=(u,t,h=0)=>{
  const root=skin(.154,(.007+.723*t)*f,M*1.361);
  const edge=add(peak,[L*-.067*t,-M*.541*t,0]);
  const p=bezier([root,[L*.317,L*(.172-.051*t),B*f*.691*t],[L*.526,L*(.227-.017*t),B*.343*f*t],edge],u);
  return add(p,[0,M*(h+.527*arch(t)*arch(u)),0]);
 };
 surface(b,n,m,ridge,(s,t)=>blend(harness,fin,.884*arch(t)),LACQUER,{stamp:FOLIO.wings});
 for(const v of [0,.81,1])welt(b,n,t=>ridge(t,v,.027),u=>M*(.036+.177*arch(u)),gold,GOLD,6);
 deckRail(b,t=>ridge(.074+.791*t,.973),L*.34,gold,ivory,near,M*.678,mid?18:8);
 const prow=(u,t,h=0)=>{
  const e=ridge(u,1);
  const seam=skin(.164+.336*u,1.74*f,M*.819*(1-u));
  const q=mix(seam,add(peak,[-L*.183,-L*.26,0]),u**4);
  const a=mix(e,q,t);
  return add(a,[-M*1.957*arch(t)*u,M*(.887*arch(t)+h)*arch(u),f*M*(.673*arch(t)+h)*arch(u)]);
 };
 surface(b,n,m,prow,(s,t)=>blend(ink,fin,smooth(s*1.713)*(.421+.536*arch(t))),LACQUER,{stamp:FOLIO.ginkgo,remap:(s,t)=>[s,1-t]});
 for(const v of [0,.121,.811,1])welt(b,n,t=>prow(t,v,.061),M*(v===0?.184:.123),gold,GOLD,6);
 for(let i=0;i<2;i++){
  const curl=(u,t)=>{
   const p=prow(.314+.479*u,.449+.214*i,.26);
   const r=prow(.666+.33*u,.082+.21*i,.109);
   return add(mix(p,r,t),[-M*arch(t)*1.541,M*arch(t)*.411,f*M*.319*arch(t)]);
  };
  surface(b,m,7,curl,(u,t)=>blend(fin,tip,.418*arch(u)),LACQUER);
  welt(b,m,t=>curl(t,0),t=>M*(.041+.137*arch(t)),gold,GOLD,6);
 }
 const chin=(u,t)=>{
  const a=prow(u,1);
  const q=skin(.211+.289*u,2.394*f);
  const base=mix(q,[L*.473,-.271*M,0],u**2.686);
  return add(mix(a,base,t),[0,-M*3.997*arch(u)*arch(t),f*M*.691*arch(u)*arch(t)]);
 };
 surface(b,n,8,chin,harness,LACQUER,{stamp:FOLIO.wings});
 const dam=(u,t)=>{
  const p=skin(.282+.178*u,(1.764+.374*t)*f,M*(1.171+arch(t)));
  const end=prow(1,.921+.079*t);
  const neck=mix(p,end,u**2.71);
  return add(neck,[0,-M*(1.153*arch(u)*t),M*f*.312*arch(t)*arch(u)]);
 };
 surface(b,n,10,dam,(u,t)=>blend(harness,fin,.099+.267*arch(t)),LACQUER);
 for(const v of [.027,1])welt(b,n,u=>dam(u,v),u=>M*(.062+.109*arch(u)),gold,GOLD,5);
 const spear=(u,t)=>{
  const q=ridge(.631+.369*u,1);
  const p=ridge(.541+.459*u,0);
  return add(mix(q,p,t),[M*4.192*arch(t)*u,M*(.551+arch(t))*u,M*f*.537*arch(t)*u]);
 };
 surface(b,n,7,spear,(s,t)=>blend(fin,ivory,.543*arch(t)),IVORY);
 for(const v of [0,1])welt(b,n,u=>spear(u,v),M*.161,gold,GOLD,6);
 welt(b,n,t=>spear(1,t),t=>M*(.044+.136*arch(t)),gold,GOLD,6);
}
