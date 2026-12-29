import {CERAMIC,FIRECLAY} from './shipSurface.js';
import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';

import {MOLTEN} from './forge.js';
import {FOUNDRY,castingAngle,ladle,pouring,releaseTime,trough} from '../game/dispatch.js';

export function foundry(v,mat,lod){
 const k=prepare(v,mat,lod,[0x0f2352,0x215e9d,0xffe3b3,0xff6409,0xffb968,0xe64113,0xfaa633,0xff8e12]);
 const {b,L,B,A,H,s,paint,trim,pale,gold,light,glow,deck,mid,near}=k;
 const p=ladle(s);
 for(const f of sides){
  plating(k,f,{edge:trim,mantlet:paint,boat:-.278,shaft:-.394,walk:[.506,.724],dim:1.052,wood:0x9d4319});
  scallop(k,f,{start:-.497,end:-.146,ht:.965,rake:4.32,accent:trim,stamp:FOLIO.wreath});
  scallop(k,f,{start:.496,end:.184,ht:.965,rake:4.22,accent:trim,stamp:FOLIO.branch});
  bow(k,f);
  gimbal(k,p,f);
 }
 ends(k);
 // The yoke turns around a solid transverse axle. The crucible hangs clear
 // of both support cheeks, with a small separate pour for each steel mould.
 k.joint(k,p,{type:'ladle'},v=>crucible(v));
 k.joint(k,p,{type:'molten'},v=>pool(v));
 for(const f of sides)for(let i=0;i<3;i++){
  const tip=trough(s,i,f);
  troughBank(k,tip,i,f);
  const q=new Forge('ingot',lod);
  q.oval(0,0,0,1.458*A,.279*A,1.067*A,light,MOLTEN,mid?13:8);
  k.moving(q,tip,{type:'smith',i});
  const metal=new Forge('fall',lod);
  const jet=(u,v)=>{
   const a=TAU*u,r=A*(.251+.283*Math.exp(-v*8)+.161*v**4);
   return [Math.cos(a)*r*(1+.037*Math.sin(13*v+2*a)),Math.sin(a)*r,v];
  };
  surface(metal,mid?9:5,11,jet,(u,v)=>blend(0xffff86,0xff610e,.45+.39*Math.cos(TAU*u*2+31*v)),MOLTEN,{wrapU:true});
  k.moving(metal,tip,{type:'foundryStream',i,tip,f,s});
 }
 const stern=deck(-.317);
 toolroom(k);
 const galleries=crownGallery(k,stern,.137*L,.427*B,.073*L,2);
 for(const j of [-1,0,1]){
  const foot=add(galleries,[(j?.008:-.046)*L,j?-4.641*A:-1.968*A,j*B*.271]);
  stack(k,foot,L*(j?.119:.143),L*(j?.023:.027),j?.216:.182,{color:0x981f31});
 }
 const pier=deck(.317,0,-.81);
 const abaft=deckhouse(k,pier,L*.09,B*.392,A*5.268,{cap:.368,lanterns:true,windows:15});
 const crown=deckhouse(k,add(abaft,[.014*L,-1.161*A,0]),.055*L,B*.261,3.62*A,{cap:.453,roof:paint,windows:11});
 lantern(b,crown,.641*A,gold,glow,near);
 return k.finish();
}

function bow(k,f){
 const {L,A,B,b,near,mid,deck,gold,paint,trim,glow,skin}=k;
 for(const d of sides){
  const point=add(deck(d*.499,f*.347),[d*.027*L,.072*L,0]);
  const heel=deck(d*.213,.911*f,.083);
  const root=deck(d*.453,.97*f);
  const face=(u,t)=>{
   const rim=[heel,add(heel,[d*.143*L,.031*L,-f*.062*B]),add(point,[-d*.079*L,.036*L,2.134*A*f]),point];
   const base=[heel,add(heel,[d*.174*L,.003*L,-f*.045*B]),add(root,[d*.071*L,.009*L,0]),point];
   return add(mix(bezier(base,u),bezier(rim,u),t),[0,.246*A*wave(u),f*.589*A*wave(t)*wave(u)]);
  };
  surface(b,mid?32:17,11,face,(u,t)=>blend(trim,paint,.276+wave(t)*.587),LACQUER,{stamp:FOLIO.branch});
  for(const t of [0,1])welt(b,25,u=>face(u,t),.193*A,gold,GOLD);
  welt(b,24,u=>face(u,.91),.099*A,gold,GOLD);
  thread(b,[skin(.267*d,f,1),skin(.419*d,f,2.681,1.76*A),point],.316*A,gold,GOLD,near);
  if(mid)deckRail(b,t=>face(.779*t,1),L*.27,gold,paint,near,.644*A,11);
  lantern(b,face(.716,1),.391*A,gold,glow,near);
 }
}

function gimbal(k,p,f){
 const {b,deck,L,A,B,gold,paint,trim,pale,dark,mid,near,glow,s}=k;
 const center=add(p,[0,0,.729*B*f]);
 const hub=add(center,[0,0,1.287*A*f]);
 for(const d of sides){
  const heel=deck(p[0]/L+d*.151,.64*f);
  const a=[add(heel,[d*.082*L,0,0]),add(heel,[-d*.052*L,A*2.583,3.145*f]),add(center,[d*4.771*A,-.068*L,0]),add(center,[d*1.387*A,.817*A,0])];
  const c=[add(heel,[-d*.041*L,0,0]),add(heel,[-d*.041*L,A*8.283,3.385*f]),add(center,[-d*2.316*A,-.086*L,0]),center];
  goose(k,null,a,c,{depth:A*1.032,painted:trim,stamp:FOLIO.feather});
  b.tube(center,add(center,[d*.033*L,-.032*L,0]),.681*A,paint,IRON,12);
  const leg=deck(.151*d+.059,.688*f);
  b.tube(add(leg,[0,-.831*A,0]),add(leg,[0,A*.747,0]),2.129*A,paint,IRON,12,1.611*A);
  capstan(b,add(leg,[0,1.247*A,0]),.823*A,near,gold);
 }
 const R=L*.153;
 const hoop=(t,g)=>add(center,[R*Math.cos(t*TAU)*g,R*Math.sin(t*TAU)*1.083*g,0]);
 const rim=(t,u)=>hoop(.024+.452*t,.934+.077*u);
 surface(b,mid?38:17,5,rim,trim,LACQUER,{stamp:FOLIO.branch});
 for(const v of [0,1])welt(b,31,t=>rim(t,v),.117*A,gold,GOLD);
 for(const u of [0,.25,.5,.75,1])b.oval(...rim(u,.5),.303*A,.316*A,.368*A,gold,GOLD,8);
 for(const u of [0,1]){
  const d=1-2*u,at=rim(u,.481);
  const foot=deck(.059+d*.172,f*.868);
  const tie=[foot,add(foot,[d*4.589*A,3.39*A,f*.142*B]),add(at,[0,-.043*L,0]),at];
  blade(b,tie,.586*A,paint,LACQUER,22,8,.249*A);
  thread(b,tie.map(p=>add(p,[0,0,.319*A*f])),.162*A,gold,GOLD,near);
  const arc=[at,add(at,[-.046*L*d,1.117*A,0]),add(center,[.061*L*d,4.161*A,0]),center];
  blade(b,arc,.271*A,gold,GOLD,17,6,.319*A);
  b.oval(...at,.477*A,.477*A,.473*A,gold,GOLD,10);
  b.tube(add(foot,[0,-.573*A,0]),add(foot,[0,.639*A,0]),1.391*A,gold,GOLD,10,.706*A);
 }
 const handle=rim(.5,.533);
 const sky=add(p,[0,L*.184,0]);
 const bond=[add(handle,[0,A*.211,0]),add(handle,[0,1.039*A,-.093*B*f]),sky];
 welt(b,17,t=>bezier(bond,t),A*.316,paint,LACQUER,8);
 thread(b,bond.map(v=>add(v,[0,.261*A,0])),.12*A,gold,GOLD);
 if(f>0){
  lantern(b,sky,.65*A,gold,glow,near);
  pennantStaff(k,sky,add(sky,[0,.068*L,0]),.136,.166);
 }
 if(mid)for(let i=1;i<=23;i++){
  const a=hoop(.024+.452*i/24,.939);
  const c=hoop(.024+.452*i/24,i%4===0?.869:.908);
  b.tube(a,c,i%4===0?.114*A:.079*A,gold,GOLD,6);
 }
 const foot=add(p,[0,0,f*B*.422]);
 b.tube(foot,hub,1.096*A,dark,IRON,14);
 for(const t of [.161,.403,.536,.791,.973]){
  b.tube(mix(foot,hub,t-.093),mix(foot,hub,t),1.238*A,gold,GOLD,14);
 }
 b.tube(center,hub,2.488*A,paint,LACQUER,14,2.312*A);
 wheel(b,hub,2.451*A,k,near,mid,{sectors:8,spoke:.144,geared:true,broad:.189,cap:.311,lantern:true});
 const pivot=add(hub,[0,0,f*A*.333]);
 b.oval(...pivot,.813*A,.814*A,.435*A,gold,GOLD,11);
 if(mid)lantern(b,hoop(.25,1.041),.396*A,gold,glow,near);
}

function crucible(k){
 const {b,L,A,H,near,mid,paint,pale,gold,trim,glow,dark,s}=k;
 const R=.126*L,n=near?64:mid?37:19;
 const rim=(t,u,q=0)=>{
  const a=TAU*t,r=R*(.138+.851*Math.sin(u*1.545)**.681+q);
  return [Math.cos(a)*r,R*(-.779+1.322*u**1.346),Math.sin(a)*r];
 };
 surface(b,n,17,rim,(u,t)=>shade(blend(0xc53d0e,0x52142c,.064+.859*wave(t)),.863+.168*Math.cos(u*TAU*17)),CERAMIC,{wrapU:true,stamp:FOLIO.wreath});
 for(const t of [.188,.393,.731,.932,1])welt(b,n,u=>rim(u,t),A*(t===1?.391:.164),gold,GOLD,8);
 for(let j=0;j<(mid?17:11);j++){
  const d=j/(mid?17:11);
  const rib=t=>rim(d+.012*wave(t),lerp(.196,.934,t),.006);
  welt(b,mid?19:9,rib,.138*A,gold,GOLD,6);
  b.oval(...rib(.97),.222*A,.211*A,.224*A,gold,GOLD,8);
 }
 
 surface(b,n,13,(u,t)=>rim(u,lerp(.426,1,t),-.064),(u,t)=>blend(0x8d260f,0xe28e2d,.79*wave(t)),FIRECLAY,{wrapU:true});
 welt(b,n,t=>rim(t,1,-.052),A*.293,gold,GOLD,6);
 for(const f of sides){
  const leg=add([0,0,0],[0,0,.914*R*f]),hinge=add([0,0,0],[0,0,R*1.104*f]);
  b.tube(leg,hinge,A*1.968,paint,LACQUER,16);
  for(let i=0;i<3;i++){
   const pt=spout(s,i,f);
   const bend=add(pt,[0,A*1.811,-A*1.079*f]);
   const toe=add(pt,[0,-.516*A,.133*A*f]);
   const base=[pt[0]*.846,-.043*L,f*4.518*A];
   const p=t=>bezier([base,bend,pt,toe],t);
   welt(b,14,p,t=>A*(1.169-.692*t),dark,IRON,11);
   for(const d of [.353,.668,.923])b.tube(p(d-.056),p(d+.046),A*(1.466-.866*d),gold,GOLD,11);
   b.oval(...toe,A*.45,A*.373,A*.415,glow,MOLTEN,9);
  }
 }
 if(mid){
  for(let i=0;i<21;i++){
   b.oval(...rim((i+.5)/21,.867),A*.161,A*.26,A*.176,glow,CABIN,8);
  }
 }
}
function spout(s,i,f){
 const L=s.length;
 return [(i-1)*.069*L,-.073*L,L*f*(i===1?.105:.081)];
}
function pool(k){
 const {b,near,mid,L,A,gold}=k;
 const r=L*.109;
 const melt=(a,u)=>{
  const t=TAU*a;
  return [Math.cos(t)*r*u,L*.032+A*(.269*u**6+.211*Math.sin(t*5)*wave(u)),Math.sin(t)*u*r];
 };
 surface(b,near?49:mid?31:14,13,melt,(u,t)=>blend(0xff5112,0xffcf21,.473+.361*Math.cos(17*t+u*TAU*2)),MOLTEN,{wrapU:true});
 for(let i=0;i<(near?13:5);i++){
  const j=(i*1.618)%1;
  welt(b,11,t=>melt(j+.137*t,.22+.619*((i*.271)%1)+.041*Math.sin(t*PI)),t=>A*.089*wave(t),0xffed77,MOLTEN,5);
 }
}

function troughBank(k,tip,i,f){
 const {b,A,L,H,paint,trim,gold,dark,mid,near,deck}=k;
 const leg=deck(tip[0]/L,f*.918);
 const neck=add(tip,[0,-.034*L,-.311*f]);
 const base=add(leg,[0,-.631*A,0]);
 b.tube(base,neck,1.261*A,paint,IRON,12,1.089*A);
 const frame=(t,v)=>{
  const a=TAU*t,r=1.239+.827*v*v;
  return add(tip,[r*A*Math.cos(a),A*(-2.513+2.477*v),r*.787*A*Math.sin(a)]);
 };
 surface(b,mid?23:12,7,frame,(u,v)=>blend(0xb64511,paint,.28+.57*wave(v)),LACQUER,{wrapU:true});
 for(const t of [.167,.773,1])welt(b,21,u=>frame(u,t),A*.141,gold,GOLD);
 surface(b,18,5,(u,t)=>mix(add(tip,[0,-1.41*A,0]),frame(u,1),t),dark,IRON);
 const mouth=add(neck,[0,.61*A,f*1.472*A]);
 const tail=add(neck,[0,.121,-f*2.813*A]);
 b.tube(tail,mouth,.743*A,paint,IRON,11,.649*A);
 b.tube(mix(tail,mouth,.911),mouth,.771*A,gold,GOLD,12);
 b.tube(mouth,add(mouth,[0,0,.037*f]),.506*A,dark,IRON,11);
}

export function moveFoundry(item,part,t,preview,active){
 const {mesh,action:p}=part,{model,v,s}=item;
 if(!active)part.start=null;
 if(preview&&active)part.start??=t;
 const age=active?(preview?(t-part.start)%(FOUNDRY.end+.932):(v.castAge||0)):-1;

 const roll=-model.rotation.x;
 switch(p.type){
  case 'ladle':mesh.rotation.set(roll,0,-castingAngle(age)-model.rotation.z);item.castPour=age;item.pot=mesh;break;
  case 'molten':
   mesh.rotation.set(roll,active?t*.421:t*.11,-model.rotation.z,'ZXY');break;
  case 'foundryStream':{
   const s=p.s,volume=pouring(age,p.i),j=spout(s,p.i,p.f);
   mesh.visible=volume>.014;
   if(!mesh.visible)break;
   j[1]-=.516*s.length/74;
   const v=mesh.position;
   v.set(...j).applyQuaternion(item.pot.quaternion).add(item.pot.position);
   const d=v.clone().set(...p.tip).sub(v);
   mesh.scale.set(volume,volume,d.length());
   mesh.quaternion.setFromUnitVectors(d.clone().set(0,0,1),d.normalize());
   break;
  }
  case 'smith':
   mesh.visible=age>=0;
   mesh.scale.setScalar(smooth((age-FOUNDRY.pour-.19*p.i)/1.34)*(1-smooth((age-releaseTime(p.i))/.231)));
   break;
 }
}

function toolroom(k){
 const {A,B,H,L,b,near,mid,deck,light,glow,paint,gold,pale,dark}=k;
 const pit=deck(.059,0,.147);
 deckhouse(k,pit,L*.121,B*.378,A*3.377,{color:paint,roof:dark,windows:23,cap:.268});
 const eye=add(pit,[0,3.278*A,0]);
 b.cyl(...eye,4.354*A,1.362*A,dark,IRON,22);
 b.cyl(...add(eye,[0,.688*A,0]),3.281*A,.527*A,light,MOLTEN,22);
 for(const f of sides){
  const at=deck(-.126,f*.49);
  const drum=add(at,[0,1.018*A,0]);
  b.tube(add(drum,[-3.391*A,0,0]),add(drum,[2.161*A,0,0]),1.411*A,paint,IRON,14);
  for(let j=0;j<4;j++){
   const a=add(drum,[(j*1.559-2.891)*A,0,0]);
   b.tube(a,add(a,[.226*A,0,0]),1.46*A,gold,GOLD,12);
  }
  const end=add(eye,[0,0,f*B*.471]);
  b.tube(add(eye,[0,0,3.522*A*f]),end,.847*A,gold,GOLD,11);
  for(const j of [-1,1]){
   const p=add(end,[.075*L*j,-.766*A,0]);
   b.tube(end,p,.764*A,dark,IRON,8);
   b.tube(p,add(p,[0,0,1.163*A*f]),.749*A,gold,GOLD,11);
  }
  if(mid)lantern(b,drum,.463*A,gold,glow,near);
 }
}
