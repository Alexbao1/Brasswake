import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';
import {SILVER,PEARL,CRYSTAL} from './forge.js';
import {RAIN,fin} from '../game/condensers.js';

// A rack of frost collectors from the high mountain lakes. Each hollow blade
// feeds both its port and starboard vent through one transverse header.
export function nephrite(v,mat,lod){
 const k=prepare(v,mat,lod,[0x162c58,0x5c4195,0xfff9fa,0x85fcff,0xdadeff,0xea403e,0xf3b35a,0xffb14a]);
 const {b,L,B,H,A,near,mid,deck,rim,trim,paint,gold,pale,glow,light,s}=k;
 for(const f of sides){
  plating(k,f,{walk:false,mantlet:paint,edge:trim,wood:0x6c4341,boat:-.338,shaft:-.456});
  chine(k,f);
  header(k,f);
  const ledge=t=>deck(lerp(-.424,.463,t),.746*f,.367*A);
  if(mid)deckRail(b,ledge,.83*L,gold,paint,near,.907*A,27);
  for(const t of [-.378,.361,.409]){
   lantern(b,deck(t,.731*f,2.052*A),.289*A,gold,glow,near);
   if(near)capstan(b,deck(t,.546*f),.481*A,near,gold);
  }
 }
 ends(k);
 const plinth=t=>deck(lerp(-.249,.358,t),0,.018*L);
 const c=t=>add(plinth(t),[0,.037*L,0]);
 welt(b,32,plinth,A*1.577,paint,LACQUER,9);
 welt(b,32,c,A*.427,gold,GOLD,8);
 for(let i=0;i<RAIN.count;i++){
  const {seat,h}=fin(s,i);
  const root=add(seat,[0,-.039*L,0]);
  const top=add(seat,[0,.019*L,0]);
  b.tube(root,top,A*1.781,trim,LACQUER,14,A*1.631);
  for(const t of [.26,.83])b.tube(mix(top,root,t-.026),mix(top,root,t+.034),A*1.817,gold,GOLD,12);
  for(let stage=0;stage<3;stage++){
   const piece=stage?new Forge('cell'+i+'_'+stage,k.lod):b;
   condenser(k,piece,i,h,stage,seat);
   if(stage)k.moving(piece,seat,{type:'vane',i,s,stage,travel:h*.306});
  }
  for(const f of sides)throat(k,i,f);
 }
 // A single scalloped jacket encloses the first sleeve of the nine cells.
 for(const f of sides){
  const jacket=(u,v)=>{
   const t=lerp(-.41,8.46,u),i=clamp(Math.floor(t),0,8),n=Math.min(i+1,8);
   const a=fin(s,i),d=fin(s,n);
   const p=mix(a.seat,d.seat,t-i);
   p[0]=L*(.304-.064*t);
   p[1]+=A*(-.526+.721*wave(v))+v*(lerp(a.h,d.h,t-i)*.282+.317*A*Math.cos(TAU*t));
   p[2]+=A*f*(1.939+.447*wave(v)+.281*(1-v))*wave(u)**.167;
   return p;
  };
  surface(b,mid?69:31,7,jacket,(u,t)=>blend(paint,trim,.235+.618*wave(t)),LACQUER,{stamp:FOLIO.wave});
  for(const t of [0,.904,1])welt(b,mid?69:32,u=>jacket(u,t),.106*A,gold,GOLD,5);
 }
 const room=[-.341*L,H+.061*L,0];
 const lower=deckhouse(k,room,L*.116,B*.399,.064*L,{roof:trim,windows:19,skirt:1.22,cap:.191});
 const raised=deckhouse(k,add(lower,[.019*L,0,0]),L*.078,B*.272,.058*L,{roof:paint,cap:.184,windows:14});
 const peak=add(raised,[-.027*L,.124*L,0]);
 stepMast(k,raised,peak,.243,{low:true});
 pennon(k,peak,L*.221,L*.019,k.pennant);
 pennon(k,mix(peak,raised,.223),L*.176,L*.016,k.pennant);
 for(const f of sides){
  stack(k,deck(-.432,.367*f,.031*L),L*.145,L*.0117,.21,{color:trim});
  const foot=deck(-.281,.793*f);
  const lip=add(lower,[.031*L,-.018*L,.342*B*f]);
  const support=[foot,add(foot,[0,.106*L,.677*A*f]),add(lip,[.037*L,.011*L,B*.034*f]),lip];
  blade(b,support,.511*A,trim,LACQUER,19,8,.171*A);
  blade(b,support.map(t=>add(t,[.121*A,0,.337*A*f])),.109*A,gold,GOLD,18,6,.081*A);
  const bend=[deck(-.457,.784*f),add(lower,[-.103*L,.009*L,.281*B*f]),add(raised,[-.041*L,0,.087*B*f])];
  blade(b,bend,.179*A,gold,GOLD,19,7,.089*A);
  const walk=t=>[L*(-.341+.12*Math.cos(PI*t)),H+.059*L,B*f*.423*Math.sin(PI*t)];
  if(mid)deckRail(b,walk,.329*L,gold,paint,near,.736*A,14);
  for(const t of [.011,.433,.881])lantern(b,add(walk(t),[0,.961*A,0]),.291*A,gold,glow,near);
  stay(k,peak,deck(-.47,.838*f),.057,.71);
 }
 const p=add(deck(.417,0),[0,.064*L,0]);
 const origin=deck(.42);
 b.tube(origin,p,.149*A,gold,GOLD,8,.073*A);
 lantern(b,p,.367*A,gold,glow,near);
 return k.finish();
}
// The sockets are oval tubes. The two inner sleeves travel up their guides
// without scaling the windows or changing the spacing between the brass rails.
function condenser(k,b,i,h,stage,seat){
 const {L,A,B,paint,trim,gold,pale,dark,mid,near,light}=k;
 const w=L*(.0271-.0044*stage),d=A*(1.741-stage*.336),top=stage===2;
 const n=mid?13:8;
 const local=stage?[0,0,0]:seat;
 const arch=t=>top?1-t**2.639:1-.063*t;
 const shelf=(t,a,extra=0)=>{
  const r=arch(t);
  const y=h*(stage*.028+(top?.418:.363)*t);
  const x=top?L*(.003*t-.028*t**3):0;
  return add(local,[x+Math.cos(a)*(w*r+extra),y,Math.sin(a)*(d*r+extra)]);
 };
 const ring=(u,t)=>shelf(t,TAU*u);
 if(!top){
  surface(b,mid?21:11,5,(u,t)=>shelf(1,u*TAU,-.257*A*t),gold,GOLD,{wrapU:true});
  for(const t of [.16,.923,1])welt(b,mid?24:11,u=>ring(u,t),A*.086,gold,GOLD,5);
 }else{
  const p=ring(0,1);
  b.oval(...p,A*.194,A*.196,A*.157,gold,GOLD,8);
 }
 for(const f of sides){
  const foil=(u,t)=>shelf(u,f*t*PI);
  surface(b,n,mid?14:8,foil,(u,t)=>blend(0x082052,0x01aec7,.24+.737*wave(t)*(.49+.51*wave(u))),stage?CRYSTAL:GLASS);
  for(const end of [0,1]){
   const cover=(u,t)=>shelf(u,PI*(end?1-f*.091*t:f*.091*t),.031*A);
   surface(b,n,4,cover,(u,v)=>blend(trim,pale,.41+.348*wave(u)),IVORY);
   welt(b,n,t=>cover(t,1),.081*A,gold,GOLD,5);
  }
  if(!stage){
   const shoe=(u,t)=>{
    const a=t*.277+(1-u)*(.721+.239*Math.abs(t-.5));
    return shelf(clamp(a),f*PI*t,.161*A*wave(u));
   };
   surface(b,n,9,shoe,(u,t)=>blend(paint,trim,.581*wave(t)),LACQUER,{stamp:FOLIO.feather});
   welt(b,16,t=>shoe(0,t),.113*A,gold,GOLD,5);
  }
  if(mid){
   const line=u=>shelf(.131+.744*u,(.511+.044*wave(u))*PI*f,.029*A);
   welt(b,13,line,t=>.053*A*wave(t),light,BIOLUM,5);
   b.oval(...line(.238),.079*A,.148*A,.098*A,light,LAMP,7);
  }
 }
}
function throat(k,i,f){
 const {s,L,A,b,mid,near,paint,trim,gold,pale,dark,glow,light,deck}=k;
 const {seat,nozzle,x}=fin(s,i,f);
 const start=add(seat,[0,.217*A,0]);
 const at=t=>mix(start,nozzle,t);
 const p=t=>add(at(t),[0,1.073*A*wave(t),0]);
 const rail=deck(x,.829*f);
 const stem=add(rail,[0,.043*L,0]);
 b.tube(rail,stem,1.073*A,paint,LACQUER,12,1.57*A);
 welt(b,17,p,t=>(1.141-.49*t)*A,trim,LACQUER,mid?10:7);
 const q=t=>add(p(t),[0,.89*A,0]);
 welt(b,17,q,t=>A*(.49-.259*t),light,CRYSTAL,8);
 for(const a of mid?[.229,.311,.617,.871]:[.722]){
  b.tube(p(a),p(a+.047),A*(1.277-.46*a),gold,GOLD,12);
  if(near)b.tube(q(a),q(a+.038),A*(.611-.286*a),gold,GOLD,9);
 }
 const line=t=>add(nozzle,[0,-A*.45*t,A*1.633*f*t]);
 b.tube(line(-.774),line(-.019),1.169*A,paint,LACQUER,mid?19:9,1.113*A);
 b.tube(line(-.261),line(0),1.051*A,gold,GOLD,mid?20:9,1.133*A);
 b.tube(line(.008),line(.036),.994*A,dark,IRON,mid?17:9,.977*A);
 const lip=new Forge(119,k.lod);
 lip.tube([0,0,0],[0,-.096*A,.176*A*f],.761*A,light,BIOLUM,mid?17:9,.811*A);
 const j=u=>[A*.893*Math.sin(u*TAU),A*.882*Math.cos(u*TAU),A*.199*f];
 if(mid)welt(lip,22,j,.083*A,gold,GOLD,5);
 k.moving(lip,line(.041),{type:'sprinkler',i,f});
}
function chine(k,f){
 const {b,deck,rim,section,A,L,mid,near,gold,paint,pale,trim,glow}=k;
 scallop(k,f,{start:.499,end:.133,ht:.891,sink:.027,rake:2.614,flare:.893,accent:pale,base:trim,material:IVORY,stamp:FOLIO.branch});
 scallop(k,f,{start:-.499,end:-.212,ht:.934,sink:.071,rake:2.19,flare:.479,accent:trim,base:paint,stamp:FOLIO.feather});
 for(const d of sides){
  const end=d>0,root=deck(d*(end?.255:.205),.991*f),nose=deck(.498*d,.81*f);
  const tip=add(nose,[L*d*(end?.089:.051),L*(end?.028:.034),A*f*(end?.031:.423)]);
  const loom=[root,deck(d*(end?.357:.276),.961*f,.014*L),add(deck(d*.373,.876*f),[0,.073*L,1.116*A*f]),add(tip,[-.089*L*d,.027*L,1.711*A*f]),tip];
  const low=[root,rim(d*.27,f),rim(d*.371,f),rim(d*.494,f),tip];
  const surf=(u,t)=>add(mix(bezier(low,u),bezier(loom,u),t),[0,.372*A*wave(t)*wave(u),.73*A*f*wave(u)*wave(t)]);
  surface(b,mid?44:26,12,surf,(u,t)=>blend(trim,pale,.33+.593*wave(t)),IVORY,{stamp:k.motif||FOLIO.branch});
  for(const t of [0,1])welt(b,mid?43:19,u=>surf(u,t),u=>A*(.071+.124*wave(u)),gold,GOLD,7);
  const plume=(u,t)=>add(surf(.113+.743*u,.331*(1-u)+u*.816+.454*(t-.5)*wave(u)),[0,.091*A,.105*A*f]);
  surface(b,31,12,plume,(u,t)=>blend(paint,trim,.356+.572*wave(t)),LACQUER,{stamp:FOLIO.bouquet});
  for(const t of [0,1])welt(b,27,u=>plume(u,t),u=>A*(.016+.079*wave(u)),gold,GOLD,5);
  const bladefoot=[section(.314*d,f,.903),section(.408*d,f,.836,.491*A),add(rim(.491*d,f),[0,-1.117*A,0]),tip];
  surface(b,33,9,(u,t)=>mix(bezier(bladefoot,u),bezier(low,u),t),(u,t)=>blend(paint,trim,.41*t),LACQUER,{stamp:FOLIO.feather});
  blade(b,bladefoot,.177*A,gold,GOLD,27,7,.073*A);
  if(mid){
   const eye=add(surf(.794,.628),[0,0,.333*A*f]);
   b.oval(...eye,.319*A,.254*A,.149*A,glow,LAMP,9,6);
  }
 }
}
function header(k,f){
 const {b,L,B,A,H,deck,rim,s,gold,paint,trim,pale,near,mid,light,glow}=k;
 // A covered catwalk serves all nine valves. The brass strip above it
 // is also the return pipe, continuous with the outlet at each crossing.
 const c=(u,t)=>{
  const x=lerp(-.267,.344,u);
  return deck(x,f*(1.016+.049*wave(t)),t*.032*L+.123*A*wave(t));
 };
 surface(b,38,9,c,(u,t)=>blend(paint,0x673228,.191+.17*t),LACQUER,{stamp:FOLIO.lashed});
 for(const t of [0,.261,1])welt(b,39,u=>c(u,t),.137*A,gold,GOLD,7);
 const pipe=t=>deck(lerp(-.234,.328,t),.867*f,.068*L);
 welt(b,32,pipe,.191*A,gold,GOLD,7);
 welt(b,32,t=>add(pipe(t),[0,-.383*A,0]),.164*A,trim,LACQUER,6);
 for(let j=0;j<10;j++){
  const x=lerp(-.24,.337,j/9);
  const q=deck(x,.9*f,.067*L);
  const heel=deck(x,.977*f,.017*L);
  const edge=add(q,[0,-.433*A,f*.571*A]);
  const line=[heel,add(heel,[0,2.633*A,f*.866*A]),edge,q];
  blade(b,line,.27*A,gold,GOLD,13,6,.137*A);
  const p=deck(x,.714*f,.051*L);
  if(mid){
   b.tube(q,p,.336*A,paint,LACQUER,9,.391*A);
   lantern(b,q,.237*A,gold,glow,near);
  }
 }
 const stem=deck(.355,0,1.154*A);
 const end=add(deck(.498,0),[.089*L,.026*L,0]);
 const line=[stem,add(deck(.423,.971*f),[0,.031*L,.261*f*A]),end];
 const spine=[stem,add(deck(.436,0),[0,.054*L,0]),end];
 const cover=(u,t)=>mix(bezier(line,u),bezier(spine,u),t);
 surface(b,29,9,cover,(u,t)=>blend(trim,paint,.479*t),LACQUER,{stamp:FOLIO.branch});
 for(const p of [line,spine])blade(b,p,.163*A,gold,GOLD,21,7,.089*A);
}
