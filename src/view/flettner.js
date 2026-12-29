import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';

import {tower} from '../game/gust.js';
const copper=0xb5522a,hinge=0x492230;
export function flettnerShip(v,mat,lod){
 const k=prepare(v,mat,lod,[0x103943,0x088979,0xfff2d9,0xff9826,0xffdec0,0xe8381e,0xffb252]);
 const {b,A,L,H,B,mid,near,gold,pale,trim,deck,paint,dark,light,glow,outfit,pennant}=k;
 ends(k,{seal:FOLIO.wings});
 for(const f of sides){
  plating(k,f,{main:paint,edge:pale,white:true,under:dark,wood:0xb9783b,shaft:-.384});
  scallop(k,f,{start:.495,end:.222,ht:.973,sink:.097,rake:1.483,stamp:FOLIO.ginkgo,base:trim,accent:pale,material:IVORY});
  scallop(k,f,{start:-.494,end:-.231,ht:.974,sink:.073,rake:2.01,base:paint,accent:copper,stamp:FOLIO.branch});
  shroud(k,f);
 }
 for(const i of [-1,0,1])cylinder(k,i);
 const bridge=deckhouse(k,deck(-.357,0,.743*A),L*.098,B*.432,A*4.843,{cap:.617,roof:trim,color:copper,windows:19});
 const gallery=deckhouse(k,add(bridge,[-.939*A,-1.576*A,0]),L*.081,B*.366,A*4.044,{cap:.481,roof:paint,color:trim,windows:17});
 const helm=deckhouse(k,add(gallery,[-.864*A,-1.074*A,0]),L*.053,B*.287,A*2.877,{cap:.417,roof:copper,windows:12});
 const crown=add(helm,[-.094*A,A*6.893,0]);
 pennantStaff(k,helm,crown,.21,.279,pennant);
 pennon(k,add(crown,[0,-1.719*A,0]),L*.163,L*.014,pennant);
 for(const f of sides){
  stay(k,deck(-.45,f*.733),crown,.059,.457);
  stack(k,deck(-.292,f*.636,.139),A*(outfit.drive===1?18.662:14.712),.837*A,.127);
  const p=deck(.438,f*.773),q=add(p,[-.281*A,2.261*A,0]);
  b.tube(p,q,A*.191,gold,GOLD,8,A*.116);
  lantern(b,q,.431*A,gold,glow,near);
 }
 capstan(b,deck(.391),1.054*A,near,gold);
 const p=deck(.471),q=add(p,[.703*A,A*6.14,0]);
 pennantStaff(k,p,q,.157,.154,pennant);
 stay(k,deck(.416),q,.061,.146,true);
 for(const x of [-.06,.164]){
  grate(b,deck(x,0,.051),A*2.373,A*3.641,gold,near);
  for(const f of sides){
   const p=deck(x,f*.694,.193*A);
   b.cyl(...p,.721*A,.739*A,paint,LACQUER,13,.833*A);
   b.cyl(...add(p,[0,.399*A,0]),.866*A,.173*A,gold,GOLD,11);
  }
 }
 return k.finish();
}
function cylinder(k,i){
 const {b,s,L,A,B,H,mid,near,deck,dark,paint,pale,trim,glow,gold,light,canvas,outfit,motif}=k;
 const {x,height:h,r}=tower(s,i);
 const height=h*(outfit.drive===3?1.137:1.062);
 const base=deck(x,0,A*.247),foot=add(base,[0,A*5.79,0]);
 const n=near?52:mid?33:18;
 const pos=(p,r,h)=>add(base,[r*Math.cos(p*TAU),h*A,r*Math.sin(p*TAU)]);
 const crown=deckhouse(k,base,1.451*r,1.429*r,A*5.71,{cap:.148,roof:paint,skirt:.334,windows:mid?22:12,glass:0x438a8e});
 for(let j=0;j<10;j++){
  const rib=(u,t,o=0)=>{
   const theta=(j+.5+(u-.5)*(1.039-.613*wave(t)))/10;
   const w=1.53-.261*t+.037*wave(t);
   return pos(theta,r*w+A*(.131+.129*wave(u)+o),.134+4.293*t);
  };
  surface(b,mid?7:4,mid?9:5,rib,(u,t)=>blend(paint,trim,.118+.814*wave(t)),LACQUER);
  for(const u of [0,1])welt(b,12,t=>rib(u,t,.071),t=>A*(.051+.113*wave(t)),gold,GOLD,6);
 }
 for(const [h,r1,r2,col,mat] of [[4.378,1.36,1.263,copper,IRON],[4.669,1.34,1.269,gold,GOLD],[5.119,1.214,1.061,paint,LACQUER],[5.446,1.153,1.102,gold,GOLD],[5.766,.919,.956,dark,IRON]]){
  b.cyl(...add(base,[0,A*h,0]),r*r1,A*.519,col,mat,n,r*r2);
 }
 if(mid)for(let j=0;j<18;j++){
  const a=TAU*(j+.5)/18,p=add(base,[r*1.091*Math.cos(a),A*5.071,r*1.091*Math.sin(a)]);
  b.oval(...p,A*.231,A*.371,A*.231,light,LAMP,7,5);
 }
 // The pressure skin is formed between two continuous, diagonally riveted
 // seams, carried by a pair of thrust rings. Both turn on the same shaft.
 const sail=new Forge('flettner'+i,k.lod);
 const turns=i===0?.917:.81;
 function co(t,u,o=0){
  const a=TAU*t;
  const rad=r*(1-.041*u+.023*wave(u)+o);
  return [rad*Math.cos(a),height*u,rad*Math.sin(a)];
 }
 const skin=(u,t,h=0)=>co(u+t*turns,t,h);
 surface(sail,n,mid?41:22,skin,(u,t)=>{
  const edge=clamp(1.457-5*wave(t));
  return shade(blend(pale,trim,edge),.883+.093*Math.cos(54*TAU*u)+.116*wave(t));
 },IVORY,{wrapU:true});
 const panels=near?28:mid?18:11;
 for(let j=0;j<panels;j++){
  const u=j/panels;
  const heightOffset=.371+.144*Math.cos(TAU*(u*3+i*.27));
  const size=j%3===0?.193:.116;
  if(!mid&&j%2)continue;
  const slit=(v,t)=>{
   const phi=u+.021*t+.017*(v-.5)*(.366+.611*wave(t));
   return co(phi,heightOffset+size*t,.014);
  };
  surface(sail,4,mid?7:3,slit,(u,t)=>blend(hinge,glow,wave(t)),CABIN);
  if(near)for(const u of [0,1])welt(sail,7,t=>slit(u,t),A*.049,gold,GOLD,5);
 }
 for(const shift of [0,.5]){
  const band=(t,u,o=0)=>{
   const w=.089+.146*(1-wave(t))**3;
   const d=shift+t*turns+(u-.5)*w;
   return co(d,t,.033+o+.021*wave(u));
  };
  surface(sail,n,mid?11:6,band,(u,t)=>blend(hinge,copper,.279+.693*wave(t)),LACQUER,{stamp:motif||FOLIO.branch,remap:(t,u)=>[t,u]});
  for(const v of [0,1])welt(sail,n,t=>band(t,v,.011),t=>A*(.076+.073*wave(t)),gold,GOLD,7);
  if(mid)for(let j=0;j<25;j++){
   const p=band((j+.5)/25,.163,.021);
   sail.oval(...p,.077*A,.083*A,.077*A,gold,GOLD,6,4);
  }
 }
 for(const [u,w,t,col,mat] of [[.014,1.104,.027,gold,GOLD],[.044,1.061,.039,paint,LACQUER],[.076,1.014,.015,gold,GOLD],[.929,1.019,.013,gold,GOLD],[.958,.998,.044,paint,LACQUER],[.985,1.067,.019,gold,GOLD]]){
  sail.cyl(0,height*u,0,r*w,height*t,col,mat,n,r*w);
 }
 for(const sign of [1,-1]){
  const hem=(u,t)=>{
   const angle=u+sign*t*.091;
   const y=.039+(.164+.033*Math.sin(u*TAU*4))*t;
   return co(angle,sign>0?y:1-y,.096-.093*t*t+.021*wave(t));
  };
  surface(sail,n,7,hem,(u,t)=>blend(paint,trim,.583*t),LACQUER,{wrapU:true,stamp:FOLIO.wings});
  welt(sail,n,t=>hem(t,.639),A*.111,gold,GOLD,6);
 }
 k.moving(sail,foot,{type:'flettner',i,factor:1});
 turbine(k,add(foot,[0,height,0]),r,i);
}

function turbine(k,head,r,i){
 const {b,A,mid,near,gold,pale,paint,trim,dark,light,glow}=k;
 const n=near?37:mid?19:10;
 const crown=new Forge('wheel',k.lod),p=(t,u,z)=>[Math.cos(TAU*t)*z*r,r*u,Math.sin(TAU*t)*z*r];
 crown.cyl(0,r*.096,0,r*.946,r*.193,dark,LACQUER,n,r*.91);
 crown.cyl(0,r*.213,0,r*.964,r*.103,gold,GOLD,n,r*.971);
 crown.cyl(0,r*.334,0,r*.722,r*.21,trim,LACQUER,n,r*.49);
 crown.cyl(0,r*.476,0,r*.483,r*.176,gold,GOLD,n,r*.126);
 crown.oval(0,r*.583,0,r*.214,r*.257,r*.214,light,LAMP,n,9);
 for(let j=0;j<12;j++){
  const phase=(j+.07)/12;
  const vane=(t,u,h=0)=>{
   const angle=phase+t*.129+.069*(u-.5)*(1-t)**.593;
   const height=.261+.401*t-.116*wave(t)+.264*u*(1-t)+h;
   const span=.756+1.381*t+.331*wave(t)*u;
   return p(angle,height,span);
  };
  surface(crown,mid?14:7,mid?7:4,vane,(t,u)=>blend(copper,gold,.253+.641*t),GOLD);
  surface(crown,mid?13:6,5,(t,u)=>vane(t,u,-.033*(1-t)),copper,GOLD);
  welt(crown,13,t=>vane(t,0),u=>A*(.037+.139*(1-u)),gold,GOLD,6);
  if(mid){
   const bearing=t=>p(phase,.044+.163*t,1.003);
   crown.tube(bearing(0),bearing(1),.078*r,gold,GOLD,7);
   const lamp=p(phase+.042,.093,.989);
   crown.oval(...lamp,.061*r,.048*r,.061*r,light,LAMP,7,5);
  }
 }
 k.moving(crown,head,{type:'flettner',i,factor:-.766});
}
function shroud(k,f){
 const {b,A,L,B,mid,near,gold,trim,paint,deck,section,pale,skin,dark,light}=k;
 for(let i=0;i<3;i++){
  const {x,r}=tower(k.s,i-1);
  const root=deck(x,f*.949);
  const hinge=add(root,[0,A*.294,0]);
  const vane=new Forge('vent',k.lod);
  const frame=(u,t,h=0)=>{
   const width=r*(.649-.143*t+.084*wave(t));
   return [width*(2*u-1)-.477*A*t,A*t*(1.867+.839*wave(u)),f*(A*t*(.626+1.73*wave(u))+.141*A*wave(t)+h)];
  };
  surface(vane,mid?23:11,8,frame,(u,t)=>blend(pale,trim,.274+.719*t),LACQUER,{stamp:FOLIO.wings});
  for(const v of [0,1])welt(vane,17,u=>frame(u,v,.029),A*.113,gold,GOLD,6);
  for(const u of [0,1])welt(vane,11,t=>frame(u,t,.031),A*.121,gold,GOLD,6);
  k.moving(vane,hinge,{type:'vent',side:f});
  // Saddles and the crescent pressure line tie the roller bearings
  // into the hull, leaving a short free run between the expansion joints.
  for(const sign of [-1,1]){
   const heel=deck(x+sign*.094,.883*f,.082);
   const arch=(u,t,h=0)=>{
    const rail=deck(x+sign*(.058+.061*u),f*(.713+.184*u),.067);
    const load=add(root,[r*sign*(.19+.721*u),A*(4.974-.773*u),f*(-B*.116-Math.abs(r*.173*u))]);
    const p=bezier([rail,add(heel,[0,A*(.817+.793*u),.121*f]),add(load,[r*sign*.257,-A*(.917+.611*u),-A*.471*f]),load],t);
    return add(p,[0,.45*A*wave(t),f*A*(.466*wave(u)*wave(t)+h)]);
   };
   surface(b,13,mid?21:12,arch,(u,t)=>blend(paint,trim,clamp(.133+.904*wave(u)*wave(t))),LACQUER,{stamp:FOLIO.branch});
   for(const v of [0,1])welt(b,21,t=>arch(v,t,.057),t=>A*(.081+.151*wave(t)),gold,GOLD,6);
   const eye=arch(.756,.373,.117);
   porthole(b,eye,f,.294*A,gold,sun,near);
  }
  if(i>0){
   const prev=tower(k.s,i-2);
   const track=t=>[L*lerp(prev.x,x,t),deck(lerp(prev.x,x,t))[1]+A*(4.191-2.941*wave(t)**.65),f*B*(.324+.134*wave(t))];
   welt(b,mid?37:18,track,t=>A*(.423+.123*wave(t)),copper,IRON,10);
   const brace=add(track(.5),[0,-A*.453,0]);
   b.tube(add(brace,[0,-A*.961,0]),brace,.367*A,paint,LACQUER,11);
   b.tube(add(brace,[0,-A*.421,0]),brace,.444*A,gold,GOLD,11);
   if(near){
    const wire=t=>{
     const q=track(.353+.286*t);
     return add(q,[0,.627*A*Math.cos(8*TAU*t),.627*A*Math.sin(8*TAU*t)]);
    };
    welt(b,94,wire,.071*A,gold,GOLD,6);
   }
   for(const t of [.133,.29,.4,.614,.711,.867]){
    b.tube(track(t-.014),track(t+.014),A*.694,gold,GOLD,11);
   }
  }
  const lip=t=>add(hinge,[r*t,0,0]);
  b.tube(lip(-.687),lip(.687),.233*A,paint,LACQUER,11);
  for(const d of [-1,1])b.tube(lip(.433*d),lip(.596*d),.307*A,gold,GOLD,11);
 }
 for(let i=0;i<6;i++){
  const x=k.guns[i].station;
  const panel=(u,t)=>{
   const station=x+(u-.5)*.105+.041*(1-t)**2;
   return section(station,f,1-t*(.276-.143*wave(u)),A*(.233+.297*wave(t)+.211*wave(u)));
  };
  surface(b,mid?20:12,8,panel,(u,t)=>blend(trim,pale,.081+.603*wave(u)),IVORY,{stamp:FOLIO.wings});
  for(const v of [0,1])welt(b,19,u=>panel(u,v),A*.109,gold,GOLD,6);
 }
}
