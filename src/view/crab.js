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

const sides=[-1,1];
export function sculler(v,mat,lod){
 const k=keel(v,mat,lod,{gate:.286,r:.476});
 const {b,L,B,M,back,skin,light,fin,gold,harness,dorsal,deep,mid,near,outfit,n,m}=k;
 for(const f of sides){
  const face=prongs(k,f,{at:.207,tipX:.59,tipY:.091,yScale:1.136,depth:.031,hue:blend(fin,harness,.239),material:LACQUER,stamp:FOLIO.bouquet});
  // Every strake converges on an edge of the visor. The red beak is a continuation
  // of the eave over the pilot's cabin rather than a separate figurehead.
  const slash=(u,t)=>{
   const p=face(u, .598+t*.402,1.168*arch(u)-.789*t);
   return add(p,[L*(-.046*t*arch(u)),M*.273*arch(t),B*.147*f*arch(u)*t]);
  };
  surface(b,n,m,slash,(u,t)=>blend(harness,fin,.21+.727*arch(t)),LACQUER,{stamp:FOLIO.scales});
  for(const v of [0,1])welt(b,n,u=>slash(u,v),u=>M*(.034+.177*arch(u)),gold,GOLD,7);
  flankGlass(k,f);
  heel(k,f);
  cuirass(k,f);
  for(let i=0;i<4;i++)paddle(k,f,i);
 }
 const aft=[-L*.343,back(-.321)+M*1.559,0];
 const saloon=deckhouse(k,aft,.139*L,B*.427,M*5.173,{cap:.493,windows:19,glassRoof:false,roof:0x291539});
 const post=deckhouse(k,add(saloon,[1.311*M,-.753*M,0]),.069*L,.214*B,M*3.482,{cap:.51,windows:13,lanterns:false});
 pennantStaff(k,post,add(post,[0,8.739*M,0]),.272,.242,fin);
 if(outfit.rig===1||outfit.rig===2)for(const f of sides){
  const p=add(aft,[1.346*M,3.122*M,f*.383*B]);
  lantern(b,p,M*.831,gold,k.glow,near);
 }
 for(const f of sides){
  const q=add(aft,[M*3.317,M*2.334,f*.232*B]);
  stack(k,q,M*10.113,M*1.117,.144);
  const a=add(aft,[-M*3.86,M*1.731,f*.257*B]);
  stack(k,a,M*8.614,M*.884,.144);
  if(mid)stay(k,add(post,[0,4.64*M,0]),a,.047,.149);
 }
 return k.finish();
}

function flankGlass(k,f){
 const {b,L,B,M,n,m,skin,near,mid,light,gold,deep,dorsal,harness,fin,tip,outfit,ivory}=k;
 const lower=(x,u)=>skin(x,f*(.346+.691*u),1.371*M);
 const p=(u,t,o=0)=>{
  const x=.075+.303*u;
  const q=lower(x,t);
  const wide=arch(u)**.467;
  const h=L*.094*wide;
  return add(q,[-.814*M*t*arch(u),h*Math.cos(t*1.479)*(1+.051*arch(t))+.074*M,B*f*(.116+.064*arch(t)+.041*t+o)*wide]);
 };
 surface(b,n,m,p,(u,t)=>blend(0x160e27,0xff9336,.012+.824*arch(t)**1.372*(.493+.378*Math.cos(66*u-7*t))),IRIS);
 const lip=(u,t)=>{
  const q=p(u,.922);
  return add(q,[-M*.499*arch(t),-M*t*.973+M*.574*arch(t),M*f*1.197*t*arch(u)]);
 };
 surface(b,n,8,lip,(s,t)=>blend(harness,ivory,.059+.441*arch(t)),IVORY);
 for(const t of [0,1])welt(b,n,u=>lip(u,t),u=>M*.143*arch(u)**.441,gold,GOLD,6);
 for(const t of [0,.566,.94,1])welt(b,n,u=>p(u,t,.005),u=>M*(.094+.147*arch(u)),gold,GOLD,7);
 for(let i=1;i<11;i++){
  welt(b,17,t=>p(.09*i-.017*arch(t),t,.011),M*(i%3===0?.193:.09),gold,GOLD,6);
  if(near)band(b,14,t=>p(.09*i-.065*t,.586-.173*arch(t),.003),M*.062,gold);
 }
 const visor=(u,t)=>{
  const q=p(u,.341*t);
  return add(q,[-L*.02*arch(u)*t,M*(.196+1.163*arch(u)*arch(t)),f*M*.392*arch(u)*t]);
 };
 surface(b,n,11,visor,(u,t)=>blend(harness,fin,.133+.736*t),LACQUER,{stamp:FOLIO.wings});
 welt(b,n,u=>visor(u,1),u=>M*(.017+.153*arch(u)),gold,GOLD,7);
 const architrave=(u,t)=>{
  const x=-.346+.684*u,bend=arch(u)**.783;
  return skin(x-.01*arch(t),f*(.472+.657*t),M*(.639+1.094*bend+.143*arch(t)));
 };
 surface(b,n,m,architrave,(u,t)=>blend(deep,harness,.459*arch(t)),LACQUER,{stamp:FOLIO.branch});
 welt(b,n,t=>architrave(t,1),t=>M*(.097+.089*arch(t)),gold,GOLD,6);
}
function cuirass(k,f){
 const {b,M,L,B,n,m,back,skin,fin,tip,dorsal,ivory,gold,deep,harness,light,outfit,near,mid,C}=k;
 // A single compound curve describes the tiled dome, eave to ridge. Each
 // scallop is cambered vertically. The gilded outlines are seated on its edge.
 const cap=(x,t,e=0)=>{
  const a=t*1.381;
  const y=arch(clamp((x+.438)/.837))**.86;
  const z=arch(clamp((x+.562)/1.039))**.444;
  return [L*x,M*(7.126+(.96+11.567*y+e)*Math.cos(a)),f*B*(.792*z+.039*e)*Math.sin(a)];
 };
 const under=(u,t)=>cap(-.324+.651*u,t,-.574);
 surface(b,n,m,under,(u,t)=>blend(harness,dorsal,.37*arch(t)),LACQUER);
 for(let j=0;j<3;j++){
  const count=j===0?5:j===1?5:4;
  const base=j===0?.0:j===1?.314:.618;
  const anchor=j===0?.209:j===1?.196:.114;
  for(let i=0;i<count;i++){
   const x=anchor-i*.107;
   const width=j===0?.136:.141;
   const plate=(u,t,d=0)=>{
    const crown=arch(u)**.716;
    const a=base+t*(.521-.137*crown-(j===2?.092:0))-.043*arch(t)*arch(u);
    const xp=x+width*(u-.5)+(.116*t-.151*t*t)+.016*arch(u)*t-.007*arch(u);
    const rise=.042+.56*arch(t)**.88+.347*t+.486*crown+.412*(1-u)+.157*j;
    return cap(xp,a,rise+d);
   };
   const z=near?24:mid?13:7;
   surface(b,z,z,plate,(u,t)=>{
    const h=blend(fin,tip,.041+.161*arch(u)+.179*t*t);
    return shade(blend(harness,h,.146+.846*smooth(1.366*t+.593*arch(u))),.66+.444*arch(u)+.122*t);
   },LACQUER,{stamp:((i+j)%3===0&&C.motif)||FOLIO.banner,remap:(u,t)=>[u,1-t]});
   for(const u of [0,1])welt(b,z,t=>plate(u,t,.022),t=>M*(.019+.127*t+.061*arch(t)),gold,GOLD,7);
   welt(b,z,u=>plate(u,1,.014),u=>M*(.098+.047*arch(u)),gold,GOLD,7);
   surface(b,z,4,(u,v)=>plate(u,1,-1.287*v),(s,t)=>blend(gold,deep,t),GOLD);
   surface(b,z,3,(t,v)=>plate(0,t,-1.1*v),(s,t)=>blend(fin,harness,t),LACQUER);
   if(j===0)surface(b,z,5,(u,t)=>mix(plate(u,.12),add(plate(u,0),[0,-.364*M,0]),t),fin,LACQUER);
   if(near){
    welt(b,z,t=>plate(t,.946,.063),t=>M*.066*arch(t),ivory,IVORY,5);
    for(const u of [.084,.91])b.oval(...plate(u,.801,.116),.128*M,.143*M,.139*M,gold,GOLD,7,4);
   }
  }
 }
 // Curved guard fins lean towards the exhausts and narrow right to the tip.
 const scale=outfit.drive===3?1.263:1;
 for(let i=0;i<5;i++){
  const x=.291-.104*i;
  const ht=scale*(.401+.599*arch((i+.417)/4.814));
  const a=cap(x+.054,.031,1.011),d=cap(x-.054,.426,.967);
  const end=add(cap(x-.136,.236,1.216),[0,5.771*M*ht,f*M*.346]);
  const inner=[a,add(a,[-2.219*M,3.661*M*ht,1.638*f*M]),add(end,[4.532*M,.327*M,-f*1.348*M]),end];
  const outer=[d,add(d,[-.813*M,2.941*M*ht,1.216*f*M]),add(end,[3.918*M,-3.222*M*ht,f*1.776*M]),end];
  const sail=(u,t,d=0)=>{
   const edge=add(mix(bezier(inner,u),bezier(outer,u),t),sub(cap(x+.054-.108*t,.031+.395*t,1.073),mix(a,outer[0],t)),(1-u)**3);
   return add(edge,[M*.257*arch(u)*arch(t),M*(.367-.271*t)*arch(t)*(1-u),M*f*(1.344*arch(t)*(1-u*u)+d)]);
  };
  surface(b,mid?28:13,mid?14:7,sail,(u,t)=>blend(harness,fin,.413+.514*arch(t)+.061*u),LACQUER,{stamp:FOLIO.branch});
  surface(b,mid?22:9,8,(u,t)=>sail(u,t,-.916*arch(t)*(1-u*u)),(u,t)=>blend(deep,fin,.193+.323*arch(u)),LACQUER);
  for(const t of [0,1])welt(b,29,u=>sail(u,t),u=>M*(.043+.261*(1-u)**.77),gold,GOLD,7);
  welt(b,31,u=>sail(u,.277,.043),u=>M*.109*arch(u),tip,BIOLUM,5);
  welt(b,15,t=>sail(0,t,.039),t=>M*.132*(1-.412*t),gold,GOLD,5);
 }
}
function heel(k,f){
 const {b,n,m,M,L,B,near,mid,fin,harness,gold,light,dorsal,skin,glow}=k;
 const back=flute(k,f,-.474,-.221,.381,1.463,{mass:1.281,drop:.007,rise:.001});
 const line=(u,t)=>{
  const a=back(u,0),p=back(u,1);
  return add(mix(a,p,t),[0,M*1.36*arch(t),M*f*1.289*arch(t)]);
 };
 if(mid)for(let i=0;i<6;i++){
  const u=(i+.61)/6;
  const p=back(u,.856,.073);
  porthole(b,p,f,.473*M,gold,glow,near);
 }
 const rim=t=>back(t,.267,.574);
 deckRail(b,rim,L*.236,gold,fin,near,M*.827,11);
 const bowl=add(rim(.127),[0,1.713*M,0]);
 b.line(rim(.127),bowl,.163*M,gold,GOLD);
 lantern(b,bowl,.519*M,gold,glow,near);
}


function paddle(k,f,i){
 const {b,L,B,M,skin,near,mid,n,m,light,dorsal,harness,ivory,fin,tip,gold,outfit,C,joint}=k;
 const x=.203-.139*i,y=L*(.044-.006*arch(i/3));
 const socket=skin(x,f*1.92,M*1.221),o=[x*L,y,socket[2]];
 const axis=[0,0,f],hub=t=>add(o,axis,t*M);
 b.tube(hub(-2.571),hub(.417),2.172*M,harness,LACQUER,near?23:11,1.882*M);
 b.tube(hub(.341),hub(.771),1.884*M,gold,GOLD,near?23:11,1.632*M);
 b.tube(hub(.768),hub(.811),1.617*M,ink,IRON,near?21:11);
 if(near)for(let j=0;j<12;j++){
  const v=j*TAU/12;const p=add(hub(.743),[Math.cos(v),Math.sin(v),0],M*1.749);
  b.oval(...p,.104*M,.114*M,.132*M,j%2===0?gold:light,j%2===0?GOLD:BIOLUM,6,4);
 }
 const leverage=outfit.drive===2?1.21:1;
 const power=outfit.rig===3?1.171:1;
 joint(k,hub(.793),{type:'row',i,side:f},q=>{
  const arm=q.b;
  const knee=[M*(-1.376+.43*i),-.074*M,B*.311*f*leverage];
  const top=t=>[knee[0]*t,knee[1]*t+M*.239*arch(t),knee[2]*t];
  welt(arm,20,top,t=>M*(1.147+.274*arch(t)),harness,LACQUER,near?14:9,.864);
  for(const t of [.031,.149,.766,.853])arm.tube(top(t),top(t+.063),1.431*M,gold,GOLD,mid?13:7);
  const pauldron=(u,t)=>{
   const x=1-2*t;
   const h=lerp(-.12,1.286,u)-.426*x*x*u;
   const line=top(h);
   return add(line,[M*x*(2.316+.723*arch(u)),M*(.243+1.661*arch(t)**.637+.319*arch(u)-.797*u),f*M*.139*arch(t)]);
  };
  surface(arm,mid?19:9,mid?13:7,pauldron,(u,t)=>shade(blend(harness,fin,.162+.779*arch(t)),.719+.521*arch(u)),LACQUER,{stamp:C.motif||FOLIO.branch,remap:(s,t)=>[t,1-s]});
  for(const edge of [0,1]){
   welt(arm,18,u=>pauldron(u,edge),u=>M*(.106+.084*arch(u)),gold,GOLD,6);
   welt(arm,18,t=>pauldron(edge,t),t=>M*(.111+.066*arch(t)),gold,GOLD,6);
  }
  const pin=(u,t=0)=>add(top(u),[M*(t-.5)*2,1.188*M,.049*f*M]);
  for(const t of [.142,.857])welt(arm,15,u=>pin(u,t),.089*M,light,BIOLUM,5);
  const midPin=[M*1.761,0,0];
  arm.tube(sub(knee,midPin),add(knee,midPin),1.307*M,gold,GOLD,16);
  arm.tube(sub(knee,midPin),add(knee,midPin),1.374*M,fin,LACQUER,14,1.259*M,false);
  for(const g of sides){
   const p=add(knee,midPin,g);
   arm.tube(p,add(p,[.15*g*M,0,0]),1.104*M,gold,GOLD,14);
   arm.oval(...add(p,[.177*g*M,0,0]),.303*M,.754*M,.754*M,harness,LACQUER,12,7);
   arm.oval(...add(p,[.261*g*M,0,0]),.241*M,.431*M,.431*M,light,BIOLUM,9,6);
  }
  k.joint(q,knee,{type:'flex',side:f,i},q2=>{
   const toe=q2.b;
   const end=[-M*(4.616+.332*i),-M*7.164,B*.486*f*leverage];
   const line=[[0,0,0],[M*.296,M*1.096,B*.188*f],[-3.651*M,-M*1.172,B*.449*f*leverage],end];
   const claw=(u,t,h=0)=>{
    const w=(1-t*2)*M*(1.34+1.184*arch(u))*power*(1-u**1.381);
    const a=bezier(line,u),r=arch(t);
    return add(a,[w+.983*M*arch(u)*r,M*(.091+1.056*r+h)*arch(u)**.533,M*f*(1.171*r*arch(u)+h)]);
   };
   surface(toe,mid?26:12,mid?15:8,claw,(u,t)=>blend(harness,fin,.219+.766*arch(t)),LACQUER,{stamp:C.motif||FOLIO.ginkgo,remap:(u,t)=>[t,1-u]});
   const under=(u,t)=>add(claw(u,t),[0,-M*2.538*arch(t)*arch(u)**.667,-M*2.713*f*arch(t)*arch(u)**.744]);
   surface(toe,mid?17:9,mid?9:4,under,(u,t)=>blend(harness,ivory,.424*arch(t)),IVORY);
   for(const t of [0,1])welt(toe,23,u=>claw(u,t),u=>M*(.047+.196*(1-u)),gold,GOLD,6);
   const nail=(u,t)=>claw(.572+.417*u-.094*arch(t),t,.123*arch(u));
   surface(toe,21,12,nail,(u,t)=>blend(harness,ivory,.266+.52*arch(t)),IVORY,{stamp:FOLIO.feather});
   for(const u of [.0,.145])welt(toe,13,t=>nail(u,t),.157*M,gold,GOLD,6);
  });
 });
}
