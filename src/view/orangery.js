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
import { HOTHOUSE, LEAF, CABIN, PEARL } from './forge.js';
import { plantWell } from './lotus.js';
import { willow, foliage } from './grove.js';
const emerald=0x207162;
export function equinox(v,mat,lod){
 const k=keel(v,mat,lod,{gate:.319,r:.462,peak:.033,sag:.114,rake:0});
 const {L,M,B,gold,fin,tip,harness,near,mid,b,outfit,ivory}=k;
 Object.assign(k,{gardenY:L*.172,glassW:B*.614,glassH:L*.183,gardenX:L*.061,glassL:L*.293});
 for(const f of [-1,1]){
  petals(k,f);
  plantWell(k,f);
  crozier(k,f);
 }
 conservatory(k);
 const aft=[-L*.304,k.gardenY-.864*M,0];
 const step=deckhouse(k,aft,.128*L,.457*B,M*5.477,{color:emerald,roof:harness,cap:.576,windows:18});
 const boss=deckhouse(k,add(step,[-.142*M,-1.031*M,0]),.085*L,.304*B,4.354*M,{color:harness,roof:emerald,windows:13,cap:.535});
 const socket=deckhouse(k,add(boss,[.59*M,-.354*M,0]),.051*L,.191*B,M*2.34,{color:harness,roof:ivory,windows:11,cap:.431});
 pennantStaff(k,socket,add(socket,[-M*.611,M*6.741,0]),.189,.261,0xe83937);
 for(const f of [-1,1]){
  const root=[-L*.361,k.gardenY+.643*M,B*f*.261];
  stack(k,root,M*(outfit.drive===1?13.491:11.251),M*.731,.136);
 }
 return k.finish();
}

function petals(k,f){
 const {b,n,m,L,B,M,s,skin,gold,light,dorsal,deep,fin,tip,ivory,harness,mid,near,outfit,gardenY}=k;
 const rim=t=>{
  const x=-.473+.954*t;
  const offset=arch(t)**.548;
  return [L*x,gardenY+M*(.621-1.166*offset),f*B*.773*offset];
 };
 const base=(t,u)=>{
  const x=-.463+.931*t,p=skin(x,f*1.171,.416*M);
  return add(mix(rim(t),p,u),[0,0,M*f*.513*arch(u)]);
 };
 surface(b,n,m,base,(t,u)=>blend(harness,dorsal,.238+.597*arch(t)),LACQUER,{stamp:FOLIO.veil});
 surface(b,n,m,(t,u)=>mix(rim(t),[rim(t)[0],gardenY+M*.041,0],u),harness,LACQUER);
 for(const u of [0,.179,.871])welt(b,n,t=>base(t,u),u===.179?.076*M:.153*M,gold,GOLD,6);
 deckRail(b,rim,L*.992,gold,ivory,near,M*.831,mid?32:13);
 // Two converging calyxes. Each leaf tip grows from a station at the keel
 // and the gunports fit between the vertical midribs of adjacent leaves.
 for(const sign of [-1,1]){
  for(let i=0;i<3;i++){
   const x=sign*(.151+i*.097);
   const tipX=.186*sign+i*.123*sign;
   const root=(u,t,h=0)=>{
    const a=(1.792-.947*t)*f;
    const cup=(u-.5)*.143*sign;
    const q=skin(x+cup*.979-(i===0?.006:.043)*sign,a,M*(1.271+h));
    const y=(i===0?.197:i===1?.23:.211)*L;
    const p=[L*(tipX+sign*.017),y,f*(B*(i===0?.784:i===1?.634:.422))];
    const n=add(p,[L*cup*.62,-M*3.313*(1-arch(u)),M*f*(.867+.161*arch(u))]);
    const leaf=mix(n,p,t**4);
    const z=mix(q,leaf,t);
    const lip=add(z,[sign*M*(-.99*arch(t)+.547*arch(u)),M*(1.974*arch(u)*arch(t)+.737*(arch(u)-1)*t+h),M*f*(.523*arch(t)+.483*arch(u)+.861*h)]);
    for(const g of k.guns){
     const arc=Math.hypot((lip[0]-g.x)/(M*3.417),(lip[1]-g.y)/(M*2.886));
     lip[2]-=f*M*2.455*smooth((1.204-arc)*1.341);
    }
    return lip;
   };
   const hue=(u,t)=>blend(blend(dorsal,ivory,smooth(t*2.138)),fin,.084+.527*t*t+.106*(1-arch(u)));
   surface(b,mid?22:10,m,root,hue,IVORY,{stamp:i===2?FOLIO.branch:0});
   for(const u of [0,.5,1])welt(b,n,t=>root(u,t,.062),t=>M*(u===.5?.032+.065*arch(t):.047+.153*arch(t)),u===.5?tip:gold,u===.5?IVORY:GOLD,7);
   if(near)for(const u of [.187,.311,.689,.813])welt(b,23,t=>root(.5+(u-.5)*arch(t)**.481,t,.042),t=>M*.049*arch(t),tip,IVORY,5);
  }
 }
 for(const sign of [-1,1]){
  const fan=(u,t)=>{
   const a=(.091+.346*u)*sign;
   const p=skin(a,f*(1.767+.543*t),M*(1.29-.279*t+.811*arch(t)));
   return add(p,[M*3.981*sign*(1-t),M*(-1.347+1.813*arch(u))*t,f*M*arch(t)*.723]);
  };
  surface(b,n,9,fan,(s,t)=>blend(emerald,deep,.221+.577*t),LACQUER,{stamp:FOLIO.branch});
  for(const v of [0,.841,1])welt(b,n,u=>fan(u,v),M*(v===.841?.067:.159),gold,GOLD,6);
 }
}

function conservatory(k){
 const {b,n,m,M,L,B,near,mid,glassW:W,glassH:H,glassL:R,gardenX:x0,gardenY:y,outfit,fin,gold,light,deep,tip,ivory,harness,C}=k;
 const pane=new Forge('awning',k.lod);
 const vault=(s,t,h=0)=>{
  const x=x0+R*(2*s-1)+M*2.154*arch(t)**.988*(1-2*s);
  const a=PI*t;
  return [x,y+(H*(.73+.298*arch(s))+.086+M*h)*Math.sin(a)**.73,(W*(.88+.121*arch(s))+M*h)*Math.cos(a)];
 };
 const tint=(s,t)=>blend(0x50bac2,0xcfefba,.273+.651*arch(t));
 for(const v of [0,1]){
  const end=(t,u)=>{
   const p=vault(v,t);
   return add(mix([x0+R*(2*v-1),y,0],p,u),[M*(v-.5)*6.32*arch(u)*arch(t),0,0]);
  };
  surface(pane,n,mid?13:6,end,tint,HOTHOUSE);
  for(let j=0;j<9;j++){
   if(j%2&&!mid)continue;
   welt(b,9,t=>end(j/8,t),M*.086,gold,GOLD,6);
  }
  for(const r of [.21,.55,.923])welt(b,n,t=>end(t,r),M*.094,gold,GOLD,6);
  const post=end(.5,.083);
  b.oval(...post,.337*M,.889*M,.753*M,light,LAMP,8,6);
 }
 const bays=6;
 const frame=(s,t,r=0)=>{
  const x=s+(t-.5)*.017*arch(s);
  return vault(x,t,r);
 };
 for(let j=0;j<bays;j++){
  const cell=(s,t)=>frame((j+s)/bays,t);
  surface(pane,mid?11:6,n,cell,tint,HOTHOUSE);
  for(const side of [-1,1]){
   const f=side<0?0:1;
   for(const sign of [-1,1]){
    const tracer=t=>frame((j+.5+sign*.497*(1-t)**.581)/bays,f+(1-2*f)*(.103+.243*t),.031);
    welt(b,16,tracer,t=>M*(.041+.064*t),gold,GOLD,6);
   }
   const across=t=>frame((j+t)/bays,f+(1-2*f)*(.07+.052*arch(t)),.064);
   welt(b,17,across,M*.081,gold,GOLD,6);
   const p=frame((j+.5)/bays,f,.317);
   if(j%2===1){
    b.tube(p,add(p,[0,M*1.72,0]),.111*M,gold,GOLD,7);
    lantern(b,add(p,[0,M*1.991,0]),.354*M,gold,light,near);
   }
  }
 }
 k.moving(pane,[0,0,0],{type:'skin',film:true});
 for(let i=0;i<=bays;i++){
  const shell=t=>frame(i/bays,t);
  welt(b,n,shell,M*(i===0||i===bays?.214:.161),gold,GOLD,7);
  if(near&&i%2===0)welt(b,n,t=>frame(i/bays,t,.16),.072*M,ivory,IVORY,6);
 }
 for(const v of [0,.069,.278,.5,.722,.931,1]){
  welt(b,n,u=>frame(u,v,.041),M*(v===0||v===1?.213:.091),gold,GOLD,6);
 }
 const flat=(s,t,d=0)=>[lerp(x0-R,x0+R,s),y+M*d,(2*t-1)*(.943+.106*arch(s))*W];
 surface(b,n,m,flat,(s,t)=>shade(0x6f3939,.821+.237*Math.cos(t*129)),WOOD);
 for(const v of [0,1]){
  const edge=(s,t)=>flat(s,v,lerp(-2.177,.119,t));
  surface(b,n,6,edge,(s,t)=>blend(deep,harness,t),LACQUER,{stamp:FOLIO.branch});
  for(const q of [0,.703,1])welt(b,n,s=>edge(s,q),.106*M,gold,GOLD,6);
  for(let j=0;j<12;j++){
   const p=flat((j+.5)/12,lerp(.117,.883,v),.803);
   const red=j%3===1;
   if(mid)foliage(b,p,1.276*M,.819*M,red?0xb02b5c:0x568431,b.R,near?13:7,red?0xff995e:0xff5592);
   if(near){
    b.cyl(p[0],y+.286*M,p[2],M*.691,M*.606,gold,GOLD,8,M*.872);
   }
  }
 }
 for(const sign of [-1,1]){
  const root=[x0+R*.426*sign,y+.68*M,-.078*sign*B];
  const r=M*(sign>0?3.23:4.23);
  b.cyl(root[0],y+.063,root[2],r,.841*M,harness,LACQUER,23,r*1.046);
  b.cyl(root[0],y+.477,root[2],r*1.066,.217*M,gold,GOLD,23);
  b.cyl(root[0],y+.596,root[2],r*.941,.079*M,0x462830,WOOD,23);
  willow(b,root,H*(sign===1?.733:.796),'spring'+sign,{tone:sign===1?0x8ecd3b:0x86b652});
 }
}

function crozier(k,f){
 const {b,n,m,L,M,B,gold,light,ivory,deep,dorsal,harness,pale,fin,tip,skin,near,mid,gardenY}=k;
 const front=f>0;
 const hook=front?.559:.532,r=front?.067:.081;
 const x=hook*f*L,rise=front?.247:.273;
 const trace=t=>{
  const theta=-PI*.5+TAU*.747*t;
  const radius=(1.374-.681*t)*r*L;
  return [x+f*radius*Math.cos(theta),L*rise+radius*Math.sin(theta),0];
 };
 const line=t=>{
  const n=trace(t);
  const a=skin(f*.366,0);
  return mix(a,n,smooth(t*4.439));
 };
 for(const side of [-1,1]){
  const stem=(t,u,h=0)=>{
   const p=line(t),tang=unit(sub(line(Math.min(1,t+.012)),line(Math.max(0,t-.012))));
   const w=1-t**.647;
   const cross=[f*tang[1],-f*tang[0],0];
   const r=M*(.231+w*4.146),d=B*(.012+w*.421);
   const dir=add(vec(cross,Math.cos(PI*u)*(r+M*h)),[0,0,side*Math.sin(PI*u)*(d+M*h)]);
   return add(p,dir);
  };
  surface(b,n*2,m,stem,(s,t)=>blend(emerald,ivory,.121+.711*arch(t)*smooth(s)),IVORY,{stamp:FOLIO.branch});
  for(const u of [0,.587,1])welt(b,n*2,t=>stem(t,u,.062),t=>M*(.071+.167*(1-t)),gold,GOLD,7);
  const edge=(u,t)=>{
   const a=skin(f*(.321+.165*u),side*1.831,.173*M);
   const q=stem(.138+.135*u,.574);
   const r=mix(q,skin(.261*f,side*.611,M*1.213),1-u**.715);
   return add(mix(a,r,t),[f*M*(1.414*arch(t)-2.97*u*arch(t)),M*(.981*arch(t)-2.214*u*arch(t)),M*side*(1.341+.566*arch(t))*arch(u)]);
  };
  surface(b,n,m,edge,(u,t)=>blend(dorsal,ivory,.136+.639*t),IVORY,{stamp:FOLIO.branch});
  for(const v of [0,.246,1])welt(b,n,t=>edge(t,v),M*.168,gold,GOLD,6);
 }
 for(const side of [-1,1]){
  const tongue=(u,t)=>{
   const a=skin(f*(.358+.139*u),side*1.701,M*.334);
   const q=line(.126+.152*u);
   const end=add(q,[-M*f*1.311,M*(.314-.927*(1-u)),0]);
   return add(mix(a,end,t),[-f*M*.667*arch(t),-1.314*M*arch(t),M*side*3.327*arch(t)]);
  };
  surface(b,n,9,tongue,(u,t)=>blend(dorsal,harness,.167+.694*arch(t)),LACQUER,{stamp:FOLIO.wings});
  for(const v of [0,1])welt(b,n,t=>tongue(v,t),M*.166,gold,GOLD,7);
 }
 const anchor=line(.751);
 const eye=add(anchor,[M*f*.416,-M*(front?3.24:4.391),0]);
 b.tube(anchor,eye,.113*M,gold,GOLD,7);
 lantern(b,eye,M*(front?.946:1.177),gold,light,near);
 if(mid){
  const basin=add(eye,[0,-M*2.799,0]);
  b.tube(add(basin,[0,-.914*M,0]),basin,.631*M,harness,LACQUER,13,1.839*M);
  b.tube(basin,add(basin,[0,.199*M,0]),M*1.871,gold,GOLD,16);
  b.tube(add(basin,[0,-.549*M,0]),line(.251),M*.413,gold,GOLD,13,M*.768);
 }
}
