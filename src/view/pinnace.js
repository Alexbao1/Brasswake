import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';

import {SLIPWAY,slide,flightCheck} from '../game/slipway.js';
import {PEARL,CRYSTAL} from './forge.js';

// The boat in the cradle, the returning launch, and the shipyard trial share one drawing.
export function pinnace(b,l,medic=false,mid=true,near=false,colors){
 const flag=colors?.flag??0xf34021;
 const blue=medic?0x1f7082:0x04758c;
 const c=medic?0xfff9e9:0xe63618,gold=0xffb54f,dark=0x102246,pearl=0xffebc9;
 const n=near?31:mid?18:11;
 const height=u=>l*(.044+.066*u**3);
 const keelform=(u,v)=>{
  const w=wave(u)**.641*(1.211-.421*u);
  const h=TAU*v;
  return [l*(u-.5),height(u)+.117*l*w*Math.sin(h),l*.143*Math.cos(h)*w];
 };
 surface(b,n,mid?12:6,keelform,(u,t)=>Math.sin(t*TAU)>.15?c:Math.sin(t*TAU)<-.56?dark:blue,LACQUER,{wrapV:true});
 const rim=(u,f)=>keelform(u,f>0?.017:.483);
 for(const f of sides){
  welt(b,n,t=>rim(t,f),l*.012,gold,GOLD,6);
  const fin=(u,t)=>{
   const r=wave(u)**.831;
   return [(u*.639-.341-.121*t)*l,(.062+.031*r+.121*t*(1-u)**2)*l,
    f*l*(.091+r*(.171*t+.027))];
  };
  surface(b,mid?17:9,5,fin,(u,t)=>blend(blue,c,wave(t)),LACQUER,{stamp:FOLIO.wave});
  welt(b,mid?17:9,u=>fin(u,1),l*.008,pearl,IVORY);
  const phase=add(fin(.61,.611),[-l*.09,-.029*l,0]);
  const r=medic?.024:.032;
  const pt=t=>add(phase,[l*t,0,0]);
  b.tube(pt(-.194),pt(.214),l*r,dark,IRON,9);
  b.oval(...pt(.217),.068*l,r*l,r*l,medic?blue:0xff9623,GOLD,mid?11:7);
  if(mid)for(const j of [-.161,.062,.163])b.tube(pt(j-.013),pt(j+.013),l*r*1.116,gold,GOLD,9);
  b.oval(...fin(.291,.887),.033*l,.024*l,.021*l,f<0?0xe64222:0x8df5f7,LAMP,7);
 }
 const arch=(u,t)=>{
  const a=t*PI,w=wave(u)**.756;
  return [l*(u*.407-.256),l*(.128+w*.138*Math.sin(a)),l*.117*w*Math.cos(a)];
 };
 surface(b,n,mid?10:5,arch,(u,t)=>blend(dark,blue,wave(t)),GLASS);
 for(const u of [.253,.531,.763])welt(b,12,t=>arch(u,t),l*.008,gold,GOLD,5);
 for(const t of [0,1])welt(b,17,u=>arch(u,t),l*.011,gold,GOLD,5);
 if(medic){
  b.cyl(-.147*l,.278*l,0,.018*l,.144*l,gold,GOLD,7);
  b.oval(-.147*l,.362*l,0,.031*l,.063*l,.032*l,0xa6fbfb,LAMP,9);
  b.box(.207*l,.176*l,0,.153*l,.069*l,.119*l,pearl,IVORY);
  b.box(.207*l,.214*l,0,.031*l,.016*l,.123*l,flag,LACQUER);
 }else{
  const vent=[-.323*l,.174*l,0];b.oval(...vent,.119*l,.057*l,.083*l,blue,LACQUER,11);
  for(const f of sides){
   const p=[-.311*l,.178*l,.051*l*f];
   const q=add(p,[-.092*l,.043*l,0]);
   b.tube(p,q,.037*l,blue,IRON,9,.031*l);
   b.tube(q,add(q,[-.014*l,.007*l,0]),.034*l,gold,GOLD,10);
  }
 }
}

export function skiff(v,mat,lod){
 const k=prepare(v,mat,lod,[0x093558,0x067a8f,0xf7f7ec,0x37eff6,0xfff4d6,0xff371b,0xf2ac42,0xffac34]);
 const {s,b,L,A,H,near,mid,base,extension,paint,trim,pale,light,gold,glow,dark,outfit}=k;
 const W=s.beam*.5;
 // Inner displacement hull and keel fairing remain centred while the outer
 // batteries and their slipways move outboard. Each slider is a single body.
 const spine=(u,v)=>{
  const h=v*TAU,r=wave(u)**.432,w=r*(.837+.129*Math.sin(h));
  return [(u-.5)*L*1.031,L*(.094+.078*r*Math.sin(h)+.042*u**4),W*w*Math.cos(h)];
 };
 surface(b,mid?49:27,mid?21:12,spine,(u,v)=>blend(paint,trim,.33+.47*wave(u)),LACQUER,{wrapV:true});
 for(const f of sides){
  const i=f>0?1:0;
  for(const d of [-.326,-.171,.16,.316]){
   const x=d*L,y=H+.471;
   b.tube([x,y,f*W*.443],[x,y,f*(base+extension*.339)],.824*A,dark,IRON,12);
   for(const j of [.39,.49])b.tube([x,y,f*s.beam*j],[x,y,f*s.beam*(j+.031)], .917*A,gold,GOLD,12);
   b.tube([x,.356*H,f*W*.417],[x,.43*H,f*base],.739*A,trim,IRON,8);
  }
  k.joint(k,[0,0,base*f],{type:'railHull',span:f*extension},d=>rail(d,i,f));
  const q=new Forge('runner'+i,lod);
  pinnace(q,L*SLIPWAY.length,false,mid,near,k.C);
  k.moving(q,slide(s,i,0,0).p,{type:'cutter',i,s});
 }
 const quarters=add([0,L*.128,0],[-.072*L,.049*L,0]);
 const tier=deckhouse(k,quarters,L*.284,W*.873,L*.069,{roof:trim,color:paint,cap:.387,windows:36,lanterns:true,skirt:.611});
 const wheelhouse=deckhouse(k,add(tier,[L*.061,-1.466*A,0]),L*.176,W*.611,L*.049,{roof:paint,glass:glow,cap:.354,windows:21});
 const cab=deckhouse(k,add(wheelhouse,[-L*.012,-.735*A,0]),L*.091,W*.412,L*.041,{color:paint,roof:trim,cap:.264,windows:14});
 const aerial=add(cab,[-1.092*A,L*(outfit.drive===3?.164:.121),0]);
 pennantStaff(k,cab,aerial,.232,.241);
 pennon(k,add(aerial,[0,-1.963*A,0]),.186*L,1.131*A,trim);
 for(const f of sides){
  const p=[-.24*L,H+4.921*A,f*W*.561];
  stay(k,add(wheelhouse,[0,0,f*W*.413]),aerial,.057,.316);
  stack(k,p,11.412*A,1.662*A,.332,{color:paint});
  const aft=[-.364*L,.15*L,f*W*.522];
  blade(b,[aft,add(aft,[-1.23,6.532,.4*f]),add(aft,[-7.671,8.188,1.741*f]),add(aft,[-11.54,7.741,2.119*f])],2.988*A,trim,LACQUER,15,9,.083,.341);
  thread(b,[aft,add(aft,[-3.614,8.299,2.534*f]),add(aft,[-11.69,7.841,2.27*f])],.173*A,gold,GOLD,near);
  forecastle(k,spine,f);
 }
 return k.finish();
}

function rail(k,i,f){
 const {s,A,L,H,B,b,deck,mid,near,pale,glow,paint,trim,gold,dark,base}=k;
 plating(k,f,{edge:trim,mantlet:paint,boat:-.303,shaft:-.41,walk:[.263,.841],dim:1.063});
 plating(k,-f,{inside:true,walk:false,main:paint});
 ends(k);
 scallop(k,f,{start:.494,end:.368,ht:.88,sink:.096,accent:trim,stamp:FOLIO.lily});
 scallop(k,f,{start:-.494,end:-.375,ht:.91,sink:.057,accent:trim,stamp:FOLIO.wings});
 // Both rails use exactly the same curve as the dispatch and recovery logic.
 const lane=(t,v)=>{
  const r=slide(s,i,t,0),p=r.p;
  const breadth=A*(1.98+.442*t);
  p[0]-=f*v*breadth*Math.sin(r.yaw);
  p[2]+=f*(v*breadth*Math.cos(r.yaw)-base);
  p[1]+=A*(-.614+.986*v**4);
  return p;
 };
 const hinge=.312,origin=lane(hinge,0);
 // Two-axis knuckles keep the entire lower ramp out of the sea at rest.
 // The upper bed is part of the sponson and never moves relative to it.
 function section(b,origin,a,c){
  const n=Math.ceil((near?49:mid?32:19)*(c-a));
  const rail=(t,v)=>sub(lane(lerp(a,c,t),v),origin);
  surface(b,n,9,(u,t)=>rail(u,2*t-1),(u,t)=>blend(trim,paint,.271+.658*wave(t)),LACQUER,{stamp:FOLIO.feather});
  for(const d of sides){
   const edge=u=>rail(u,d);
   const wall=(u,t)=>add(edge(u),[0,-A*1.689*t,-f*d*.331*A*t]);
   surface(b,n,5,wall,trim,LACQUER,{stamp:FOLIO.feather});
   for(const t of [0,1])welt(b,n,u=>wall(u,t),A*.122,gold,GOLD);
   if(mid)deckRail(b,edge,.407*L*(c-a),gold,paint,near,.541*A,Math.ceil(19*(c-a)));
   welt(b,n,u=>rail(u,.58*d),A*.163,gold,GOLD);
   welt(b,n,u=>rail(u,.425*d),A*.071,pale,IVORY);
   const fair=(u,t)=>add(wall(u,t),[0,0,f*d*.445*A*wave(u)*wave(t)]);
   surface(b,n,5,fair,paint,LACQUER,{stamp:FOLIO.lily});
  }
  for(let j=0;j<21;j++){
   const t=((j+.5)/21-a)/(c-a);
   if(t>0&&t<1)b.tube(rail(t,-.619),rail(t,.619),.119*A,shade(paint,.58),IRON,8);
  }
 }
 section(b,[0,0,0],0,hinge);
 k.joint(k,origin,{type:'railFluke',side:f},d=>{
  section(d.b,origin,hinge,1);
  const point=add(lane(.858,1),vec(origin,-1));
  const tip=add(lane(1,1),vec(origin,-1));
  blade(d.b,[point,add(point,[3.382,1.232,1.126*f]),add(tip,[-1.043,.414,.521*f]),tip],.687*A,trim,LACQUER,18,8,.051,.612);
  for(const h of [-1,1]){
   const a=add(lane(.995,h),vec(origin,-1));
   lantern(d.b,add(a,[0,.31,0]),.331*A,gold,h===f?glow:0xffc071,near);
  }
 });
 for(const u of [.088,hinge]){
  const target=lane(u,.891),a=deck(lerp(-.212,.172,u),f*.919);
  const p=add(a,[0,-A*.485,.059*f]);
  const ribs=[p,add(a,[.006*L,4.719*A,1.319*f]),add(target,[-1.721,-1.81,-1.049*f]),add(target,[0,-1.13,-.25*f])];
  blade(b,ribs,1.257*A,trim,LACQUER,12,8,.533*A);
  thread(b,ribs.map(p=>add(p,[0,-.034,.463*f])),A*.129,gold,GOLD,near);
 }
 const socket=add(origin,[0,-.677*A,0]);
 b.tube(add(socket,[0,-1.219*A,0]),socket,1.66*A,paint,IRON,14,1.976*A);
 b.tube(add(socket,[0,-.175*A,0]),socket,1.998*A,gold,GOLD,14);
 for(const d of sides){
  const q=lane(hinge,1.127*d);
  b.tube(socket,q,.663*A,dark,IRON,12);
  b.oval(...q,.691*A,.693*A,.396*A,gold,GOLD,14);
 }
 for(const u of [-.326,-.171,.16,.316]){
  const x=u*L,y=H+.471;
  const upper=deck(u,0,.41);
  const a=add(upper,[0,-.92*A,-f*.572*B]);
  b.tube(a,[x,y,0],.679*A,paint,IRON,10,.864*A);
  b.oval(...upper,A*2.234,A*1.258,A*1.492,trim,LACQUER,mid?16:8);
  capstan(b,add(upper,[0,.932*A,0]),.575*A,near,gold);
 }
 const fore=deck(.364);
 const hill=deckhouse(k,fore,L*.051,B*.413,4.13*A,{roof:trim,windows:12,cap:.49});
 lantern(b,hill,A*.416,gold,0x4cf7ed,near);
 const gate=deck(-.393);
 deckhouse(k,gate,L*.042,B*.361,3.99*A,{roof:trim,windows:10,cap:.349});
 // Arches carry the roof clear of a departing launch.
 const canopy=(u,t)=>{
  const x=lerp(-.431,.019,u);
  const w=wave(u)**.627;
  return [x*L,H+A*(5.631+w*(5.436+1.412*t)-2.593*t*t),f*B*(1.454*t-.751)];
 };
 surface(b,mid?33:17,7,canopy,trim,LACQUER,{stamp:FOLIO.storm});
 for(const t of [0,1])welt(b,mid?28:17,u=>canopy(u,t),t=>A*(.142+.131*wave(t)),gold,GOLD);
 for(const u of [.024,.146,.98]){
  const p=deck(-.431+u*.450,(u>.9?-.548:.591)*f);
  const q=canopy(u,u>.9?.059:1);
  const arm=[p,add(p,[-.861,3.281*A,.913*f]),add(q,[0,-2.04,1.321*f]),q];
  blade(b,arm,.662*A,pale,IVORY,13,7,.251);
  if(mid)lantern(b,add(q,[0,-.339,.783*f]),.422*A,gold,glow,near);
 }
}
export function slideHull(part,u,t,preview,active){
 if(!active)part.start=null;
 if(preview&&active)part.start??=t;
 const elapsed=preview&&active?(t-part.start)%13.616:0;
 const progress=u.deployment??clamp(Math.min(elapsed,13.616-elapsed)/SLIPWAY.expand);
 if(part.action.type==='railFluke'){
  const fold=smooth(1-progress);
  part.mesh.rotation.set(0,part.action.side*fold*.322,.529*fold,'YZX');
 }else part.mesh.position.z=part.p[2]+progress*part.action.span;
}

function forecastle(k,spine,f){
 const {b,A,L,H,s,near,mid,gold,light,glow,trim,pale,dark,paint}=k;
 const W=s.beam;
 // Chine and deck share a continuous outward ledge below the observation strip.
 const edge=(u,t)=>{
  const x=lerp(-.339,.546,u)*L,y=L*(.127+.034*wave(u)**.461+.011*u**4);
  const w=wave(u)**.558*(.571+.107*u)*W;
  return [x,y+L*(.059*wave(u)+.056*u**5)*(t-.644),f*w*(.846+.194*t+.062*wave(t))];
 };
 surface(b,mid?49:23,9,edge,(u,t)=>blend(paint,trim,.443+.411*t),LACQUER,{stamp:FOLIO.wave});
 for(const t of [0,.844,1])welt(b,mid?52:24,u=>edge(u,t),u=>A*(.079+.087*wave(u)),gold,GOLD,6);
 const shadeRoof=(u,t)=>{
  const p=edge(u,1);
  return [p[0],p[1]+L*.024*wave(u)*(1-t*t),p[2]*t];
 };
 surface(b,mid?34:18,6,shadeRoof,(u,t)=>blend(trim,paint,wave(u)*.744),LACQUER);
 const low=(u,t)=>mix(spine(.155+.845*u,f>0?.083:.417),edge(u,0),t);
 surface(b,mid?42:20,6,low,(u,t)=>blend(trim,dark,.473*t),IRON);
 const forehead=(u,t)=>{
  const p=edge(.451+u*.549,1),arch=wave(u)**.713;
  return [p[0]-.058*L*(1-u)*t,p[1]+L*(.018+.046*arch+.048*arch*(1-t*t)),p[2]*t*.969];
 };
 surface(b,mid?29:14,10,forehead,(u,t)=>blend(trim,paint,wave(t)*.817),LACQUER,{stamp:FOLIO.wings});
 const strip=(u,t)=>mix(edge(.451+u*.549,1),forehead(u,1),t);
 surface(b,mid?32:16,5,strip,(u,t)=>shade(glow,.81+.144*Math.cos(52*u)),CABIN);
 for(const t of [0,1])welt(b,mid?32:17,u=>strip(u,t),t=>A*(.09+.154*wave(t)),gold,GOLD,6);
 for(let j=0;j<22;j++){
  const u=j/22;
  b.tube(strip(u,0),strip(u,1),.121*A,paint,LACQUER,6,.077*A);
 }
 const p=edge(.879,.467);
 b.oval(...p,1.373*A,.587*A,.483*A,pale,IVORY,13);
 b.oval(...add(p,[0,0,f*.321*A]),.976*A,.364*A,.376*A,light,LAMP,9);
 const brow=[edge(.552,.474),edge(.674,-.04),add(p,[-3.12*A,1.195*A,f*1.066*A]),edge(.997,.791)];
 blade(b,brow,.83*A,pale,IVORY,27,7,.02,.46);
 if(mid){
  for(const t of [.26,.71])welt(b,33,u=>forehead(u,t),u=>A*(.071+.063*wave(u)),gold,GOLD,5);
  for(const u of [.292,.491,.638])welt(b,17,t=>forehead(u,t),.086*A,trim,LACQUER);
 }
}
