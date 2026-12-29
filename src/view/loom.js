import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';

import {spindle,fairlead,LOOM} from '../game/loom.js';
const silk=0xdfeffc,saffron=0xec6b22,denim=0x173878;
export function loomShip(v,mat,lod){
 const k=prepare(v,mat,lod,[0x102658,0x096aba,0xf3f5e4,0x7cdceb,0xd9efff,0xe84524,0xf9ab3f]);
 const {b,L,A,B,H,s,deck,gold,trim,paint,canvas,pale,dark,glow,near,mid,outfit}=k;
 ends(k,{seal:FOLIO.branch});
 const winch=spindle(s);
 for(const f of sides){
  plating(k,f,{walk:[.021,.109],main:paint,edge:trim,under:dark,wood:0xa36939,gunmetal:gold,shaft:-.327});
  scallop(k,f,{start:.496,end:.231,ht:.982,rake:1.563,sink:.137,flare:1.044,accent:pale,base:trim,material:IVORY,stamp:FOLIO.branch});
  scallop(k,f,{start:-.487,end:-.191,ht:.968,sink:.053,flare:.74,base:paint,accent:trim,stamp:FOLIO.ginkgo});
  shell(k,f);
  mast(k,f);
 }
 const roof=deckhouse(k,deck(-.182,0,.331*A),L*.138,B*.398,A*4.917,{cap:.517,windows:19});
 const chair=deckhouse(k,add(roof,[-1.663*A,-.834*A,0]),L*.098,B*.299,A*3.891,{roof:paint,cap:.461,windows:15});
 const loft=deckhouse(k,add(chair,[-1.168*A,-.761*A,0]),L*.053,B*.213,A*3.016,{cap:.489,windows:11});
 const spar=add(loft,[-6.387*A,8.916*A,0]);
 pennantStaff(k,loft,spar,.294,.184,k.pennant);
 pennon(k,add(spar,[.571*A,-1.561*A,0]),L*.149,L*.013,0xffb433);
 const fore=deckhouse(k,deck(.184,0,.233),L*.118,B*.276,A*3.216,{color:paint,cap:.537,windows:13,glassRoof:true,skirt:.634});
 for(const f of sides){
  const ankle=deck(.29,.333*f);
  const guide=deck(.409,.677*f,2.214*A);
  const lower=deck(.383,.727*f,.146*A);
  b.tube(lower,guide,.187*A,paint,LACQUER,8,.109*A);
  lantern(b,guide,A*.471,gold,glow,near);
  stay(k,ankle,guide,.064,.331,true);
  const at=deck(-.27,.66*f,1.281*A);
  stay(k,at,add(spar,[0,-2.44*A,0]),.049,.451);
 }
 for(const f of sides)stack(k,deck(-.093,f*.385,.073),A*(outfit.drive===1?11.621:8.79),A*.769,.107);
 capstan(b,deck(.404),.849*A,near,gold);
 grate(b,deck(.322,0,.183),A*3.77,A*3.146,gold,near);
 spool(k,winch);
 return k.finish();
}
function shell(k,f){
 const {b,L,A,B,H,deck,section,skin,mid,near,paint,trim,gold,pale,C}=k;
 for(let i=0;i<5;i++){
  const x=k.guns[i].station;
  const shell=(u,t,o=0)=>{
   const q=x+ .122*(u-.5)+.039*(1-t)**2;
   const a=t*(.956-.427*wave(u));
   return section(q,f,1-.276*a,A*(.423+.544*wave(t)+.343*wave(u)+o));
  };
  surface(b,mid?18:9,mid?9:5,shell,(s,t)=>blend(0x134284,pale,.187+.781*wave(s)),IVORY,{stamp:FOLIO.branch});
  for(const t of [0,1])welt(b,18,u=>shell(u,t),u=>A*(.033+.097*wave(u)),gold,GOLD,5);
  const hem=(t,u)=>shell(.073*u,t,.047);
  surface(b,mid?11:5,3,hem,pale,IVORY);
 }
}
function mast(k,f){
 const {b,A,L,B,H,mid,near,gold,dark,paint,pale,canvas,trim,light,deck,outfit}=k;
 const pivot=[L*.137,H+L*.242,B*.377*f],heel=deck(-.041,.677*f),foot=deck(.311,.476*f);
 const at=(end,u)=>add(mix(end,pivot,u),[.473*A*wave(u),-.671*A*wave(u),f*A*.246*wave(u)]);
 for(const p of [heel,foot]){
  b.tube(p,add(p,[0,A*2.246,0]),.979*A,gold,GOLD,mid?13:7,.683*A);
  welt(b,23,t=>at(p,t),t=>A*(.54+.271*wave(t)),paint,LACQUER,mid?11:6);
  for(const n of [-1,1]){
   const cap=t=>add(at(p,t),[A*n*.371,A*.126,f*A*(.31+.181*wave(t))]);
   welt(b,22,cap,t=>A*(.087+.069*wave(t)),gold,GOLD,7);
  }
  if(mid)for(let j=0;j<8;j++){
   const t=(j+.436)/8;
   b.tube(at(p,t-.011),at(p,t+.011),A*(.62+.291*wave(t)),gold,GOLD,9);
  }
 }
 b.tube(pivot,[pivot[0],pivot[1],0],A*.615,paint,LACQUER,12);
 const eye=deck(-.301,f*.923,1.616*A);
 const pulley=add(spindle(k.s).p,[0,0,.397*f*B]);
 const traveler=add(pivot,[-.141*A,.176*A,2.326*f*A]);
 const brace=t=>add(mix(eye,traveler,t),[0,-2.454*A*wave(t),.273*f*A*wave(t)]);
 for(const v of [-1,1]){
  welt(b,25,t=>add(brace(t),[0,v*.214*A,0]),.098*A,v===1?gold:0x3b2436,v===1?GOLD:CORD,6);
  stay(k,pulley,add(eye,[0,v*.214*A,0]),.091,.174,v===1);
 }
 wheel(b,eye,.966*A,k,near,mid,{sectors:8});
 const gear=add(pivot,[0,0,f*1.91*A]);
 b.tube(pivot,gear,1.293*A,dark,LACQUER,12);
 wheel(b,gear,2.227*A,k,near,mid,{sectors:10,geared:true,lantern:true});
 yardArm(k,f,pivot,true);
 yardArm(k,f,pivot,false);
 const stayPole=add(pivot,[1.319*A,-1.721*A,0]);
 for(let i=0;i<10;i++){
  const q=deck(.094+.177*i/9,.773*f);
  stay(k,q,add(stayPole,[i*.326*A,-i*.216*A,0]),.047,.217,i%3===0);
 }
}
function yardArm(k,f,pivot,after){
 const {b,A,L,B,s,mid,near,gold,dark,paint,pale,canvas,trim,light,deck,outfit,motif}=k;
 const theta=after?2.341:.584;
 const sign=after?1:-1;
 const span=L*(after?.52:.37)*(outfit.drive===3?1.113:1);
 const step=after?f*.021:f*.151;
 const root=add(pivot,[0,0,B*step]);
 const ramp=(t,u=0,d=0)=>{
  const r=t*span;
  const bow=span*.083*wave(t);
  const width=span*(after?.301:.357);
  const x=r*(1-u*.487)+.011*span*wave(u)*wave(t);
  const y=-bow*sign+sign*width*(u*t+.047*wave(t)*u);
  const z=f*(B*t*(after?.99:.814)+A*(.081+d)+span*.129*wave(u)*wave(t)**.517);
  return [x,y,z];
 };
 k.joint(k,root,{type:'clothYard',angle:theta,direction:sign,s},joint=>{
  const {b}=joint;
  const spar=t=>ramp(t,0,0);
  welt(b,mid?34:11,spar,t=>A*(.617-.427*t+.176*wave(t)),dark,LACQUER,mid?13:7);
  for(const v of [-1,1]){
   const rim=t=>add(spar(t),[0,A*v*(.393-.26*t),f*A*(.413-.261*t+.173*wave(t))]);
   welt(b,31,rim,t=>A*(.163-.119*t),gold,GOLD,7);
  }
  for(const t of [.061,.116,.417,.717,.871,.961]){
   const r=.739-.561*t+.184*wave(t);
   b.tube(spar(t-.013),spar(t+.013),A*r,gold,GOLD,11,A*(r-.036));
  }
  const p=add(spar(1),[1.263*A,.297*A*sign,.71*f*A]);
  b.tube(spar(.948),p,A*.413,gold,GOLD,12,A*.029);
  b.oval(...spar(.984),.397*A,.391*A,.391*A,light,BIOLUM,9,6);
  const silk=new Forge(725,k.lod);
  const point=(t,u,d=0)=>{
   const q=ramp(t,u,d);
   const socket=ramp(t,0);
   const w=wave(t)*wave(u);
   return add(q,[.039*span*u*u*w,0,A*f*.211*Math.cos(t*41+u*3)*w]);
  };
  const dye=(t,u)=>{
   const hem=smooth(( .437-u)*4.816);
   const tint=blend(canvas,blend(denim,trim,.117+.716*t),clamp(hem+.142+.318*(1-t)+.073*Math.cos(t*39+u)));
   return shade(tint,.817+.373*wave(t));
  };
  const n=near?47:mid?31:18;
  surface(silk,n,near?31:mid?17:9,point,dye,VELLUM,{stamp:motif||FOLIO.wings,remap:(t,u)=>[u,1-t]});
  for(const v of [.043,.223,.923,1])welt(silk,n,t=>point(t,v,.067),A*(v===1?.111:.061),v===.923?trim:gold,v===.923?LACQUER:GOLD,6);
  welt(silk,n,t=>point(1,t,.03),A*.116,gold,GOLD,6);
  const count=near?17:mid?10:6;
  const foot=add(point(.949,1),[span*.163,span*.183*sign,.063*span*f]);
  const outhaul=t=>add(mix([0,0,0],foot,t),[0,.493*sign*wave(t),f*A*.571*wave(t)]);
  welt(silk,24,outhaul,A*.084,gold,GOLD,6);
  welt(silk,13,t=>mix(point(1,0),foot,t),t=>A*(.059+.074*wave(t)),gold,GOLD,5);
  const knots=near?19:10;
  for(let j=1;j<knots;j++){
   const u=j/knots;
   silk.sag(point(1,u),mix(point(1,0),foot,u**.72),A*.09,A*.037,j%3?canvas:gold,CORD,9);
  }
  silk.oval(...foot,A*.227,A*.213,A*.218,gold,GOLD,6,4);
  for(let i=0;i<count;i++){
   const u=i/(count-1);
   const row=t=>point(u+.077*wave(u)*wave(t),t,.061);
   if(near||!(i%2))welt(silk,16,row,A*.036,pale,VELLUM,4);
   const tab=row(1);
   const hook=outhaul(.214+.786*u);
   const eyelet=add(hook,[0,0,0]);
   silk.sag(tab,eyelet,.401*A,A*(i%3?.061:.091),i%3?canvas:gold,i%3?CORD:GOLD,11);
  }
  joint.moving(silk,[0,0,0],{type:'shuttle',s,span,sign});
 });
}

function spool(k,winch){
 const {b,s,A,B,L,H,trim,paint,gold,glow,light,near,mid,deck,section,pale,canvas,dark}=k;
 const {p,r,gauge:w}=winch;
 for(const f of sides){
  const base=deck(-.399,f*.732),axle=add(p,[0,0,.92*f*w]);
  const tail=section(-.484,f,.623);
  const leg=[base,add(base,[2.267*A,3.093*A,.272*A*f]),add(axle,[2.977*A,-1.731*A,.19*f*A]),axle];
  hornCurve(b,leg,A*1.011,paint,gold,f);
  const arm=[tail,add(tail,[-4.632*A,2.813*A,.227*A*f]),add(axle,[-3.672*A,-1.861*A,.779*A*f]),axle];
  hornCurve(b,arm,A*.846,trim,gold,f);
  const cowl=(u,t)=>{
   const p=bezier(arm,u),q=bezier(leg,u);
   return add(mix(p,q,t),[.613*A*wave(t),-1.733*A*wave(u)*wave(t),A*.333*f*wave(t)]);
  };
  surface(b,mid?23:10,9,cowl,(s,t)=>blend(trim,paint,.21+.699*wave(t)),LACQUER,{stamp:FOLIO.wings});
  welt(b,19,t=>cowl(.826,t),A*.153,gold,GOLD,6);
  const messenger=add(axle,[0,0,1.311*f*A]);
  b.tube(axle,messenger,A*.886,gold,GOLD,11,A*.657);
  const hook=add(messenger,[0,0,1.731*f*A]);
  b.tube(messenger,hook,A*.176,gold,GOLD,8);
  const lamp=add(hook,[0,-A*3.537,0]);
  b.line(hook,lamp,A*.071,dark,CORD);
  lantern(b,lamp,.591*A,gold,glow,near);
 }
 drum(k,p,r,w,{rope:0xaaaac2,lantern:true,turns:29,action:'seine'});
 const n=mid?20:12;
 const hanging=new Forge('hanging',k.lod);
 const point=fairlead(s,0);
 function net(u,t){
  const z=2*u-1;
  const root=fairlead(s,z*3);
  const q=add(root,[-L*(.094*t+.027*wave(t)), -A*(12.743-6.716*z*z)*t,0]);
  return sub(add(q,[-A*.274*Math.cos(21*z)*t,A*.037*wave(u),-.374*z*t*w]),point);
 }
 for(let i=0;i<=n;i++){
  const u=i/n;
  for(let j=0;j<8;j++){
   const v=j/8,up=(j%2===0?.5:0)/n;
   const h=net(clamp(u+up),v);
   const next=(j%2===0?0:.5)/n;
   for(const f of sides){
    const d=net(clamp(u+next+f*.5/n),v+1/8);
    hanging.line(h,d,A*.052,i%3?canvas:gold,i%3?CORD:GOLD);
   }
  }
 }
 for(const v of [0,1]){
  welt(hanging,n,t=>net(t,v),A*.116,gold,GOLD,6);
  welt(hanging,9,t=>net(v,t),A*.086,pale,CORD,5);
 }
 for(let i=0;i<=8;i++){
  const p=net(i/8,1),r=A*(i%2?.413:.719);
  hanging.oval(...p,r,r*1.117,r,i%2?light:saffron,i%2?BIOLUM:LACQUER,mid?11:6,6);
  if(mid)hanging.cyl(...p,r*1.066,r*.193,gold,GOLD,11);
 }
 k.moving(hanging,point,{type:"seineFoot"});
}
function hornCurve(b,pts,r,color,gold,f){
 welt(b,19,t=>bezier(pts,t),t=>r*(1-.411*t+.162*wave(t)),color,LACQUER,10);
 for(const v of sides)welt(b,19,t=>add(bezier(pts,t),[r*v*.326,0,(.786-.227*t)*r*f]),r*.119,gold,GOLD,6);
}
