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

// The body lives in the last chamber of its shell. The leading lip rotates
// between a pair of inlaid cheeks when the cabin goes into lockdown.
export function volute(v,mat,lod){
 const k=keel(v,mat,lod,{r:.582,gate:.34,sag:.116});
 const {b,L,B,M,skin,n,m,near,mid,outfit,deep,gold,harness,fin,tip,ivory,dorsal,light}=k;
 for(const f of [-1,1]){
  aqueduct(k,f);
  eyelids(k,f);
 }
 whorl(k);
 pilot(k);
 return k.finish();
}
function whorl(k){
 const {b,L,M,B,skin,n,m,near,mid,outfit,deep,fin,harness,gold,light,ivory,tip,C}=k;
 const origin=[.039*L,23.884*M,0],shell=new Forge('mother of pearl',k.lod);
 const spiral=4.745*PI;
 // The ratio of neighbouring turns is determined by the aperture, so the
 // growth rings meet along a narrow suture without penetrating the drum.
 const w=.482;
 const growth=Math.log((1+w)/(1-w));
 const logR=u=>17.63*M*Math.exp((u-1)*growth*spiral/TAU);
 const profile=(u,t,h=0)=>{
  const theta=4.913-(1-u)*spiral,phi=t*TAU,r=logR(u);
  const aim=Math.sin(phi),g=Math.cos(phi);
  const lobe=1+.017*Math.sin(47.5*TAU*u-1.043*g);
  const x=r+g*(r*w*lobe+h),z=aim*(M*(.403+10.036*(r/(17.63*M))**.713)*lobe+h);
  return [x*Math.cos(theta)*1.067,x*Math.sin(theta),z];
 };
 const wraps=near?324:mid?181:92,seams=near?66:mid?37:19;
 surface(shell,wraps,seams,(u,t)=>profile(u,t),(s,t)=>{
  const constrict=1-Math.abs(Math.sin(t*TAU));
  const tide=Math.cos(24*t-19*s);
  const pearl=blend(ivory,0xffb39b,.072+.143*(tide+.834));
  const c=blend(pearl,0xefba94,.32*constrict);
  return shade(c,.541+.351*s+.167*arch(t*2+.17));
 },IVORY,{wrapV:true,fixed:true});
 // Thin pigment bands sit on the edges of former openings. Each ray branches
 // and tapers independently with the curvature, like deposits of a tidal season.
 const count=near?42:mid?36:24;
 for(let j=0;j<count;j++){
  const u=(j+.371)/count;
  const phase=9.371*j;
  const red=blend(fin,0xe66b25,outfit.livery.id?.114:.514);
  const width=(.0091-.0027*u)*(.872+.151*Math.cos(phase)+.132*Math.sin(phase*2.511));
  const line=(s,t,h=.084)=>{
   const neck=1-Math.abs(Math.sin(s*TAU));
   const ripple=.000931*Math.sin(73*s+phase)+.000711*Math.cos(98*s-.53*phase)+.000847*Math.cos(141*s+phase);
   const offset=.0071*Math.cos(s*TAU*2+.36)+ripple+.00171*Math.cos(31*s+phase);
   const band=t*width*(.156+.813*(.29+.68*neck+.126*Math.sin(17*s+phase)));
   return profile(clamp(u+offset+band),s,M*h*(.24+.76*u));
  };
  const steps=near?85:mid?43:21;
  surface(shell,steps,near?5:2,(s,t)=>line(s,t*2-1),(s,t)=>{
   const brood=blend(0x622013,red,.483+.531*arch(t)+.073*Math.cos(47*s+phase));
   return shade(brood,.771+.751*arch(t));
  },LACQUER,{wrapU:true});
  if(j>count*.28&&mid){
   // A gold vein at the edge narrows into a point on either flank.
   for(const f of [-1,1]){
    const offset=f>0?0:.5;
    const rib=t=>line(t*.5+offset,1,.133);
    welt(shell,near?41:19,rib,t=>M*(.013+.067*u*arch(t)),gold,GOLD,5);
    if(!near)continue;
    for(const a of [.061,.246,.412]){
     const q=u=>line(offset+a+.113*u,1+(.521+.491*a)*arch(u),.124);
     welt(shell,16,q,t=>M*(.016+.073*arch(t)),red,LACQUER,5);
    }
   }
  }
 }
 // Seal the centre. A gold turn follows each raised boundary to let the player
 // read the direction of motion from above and from the shooting deck.
 for(const f of [-1,1]){
  const q=t=>profile(t,f*(.209+.056*t),.13*M);
  if(near)welt(shell,196,q,t=>M*(.034+.057*t*t),0xf8ca69,GOLD,6);
  const curl=t=>profile(t,.5+f*.078,.064*M);
  if(near)welt(shell,211,curl,t=>M*(.034+.167*t),harness,LACQUER,7);
  const rim=t=>profile(t,.5+f*.138,.068*M);
  if(near)welt(shell,189,rim,t=>M*(.039+.053*t),gold,GOLD,5);
  const stud=[0,0,M*1.714*f];
  shell.oval(...stud,1.621*M,1.594*M,M*1.06,gold,GOLD,mid?21:10,12);
  shell.oval(...add(stud,[0,0,.739*f*M]),1.179*M,1.174*M,.674*M,harness,GLASS,mid?16:9,9);
  shell.oval(...add(stud,[0,0,1.211*f*M]),.694*M,.697*M,.39*M,light,BIOLUM,mid?15:8,8);
 }
 const throat=(u,t)=>{
  const r=profile(1,u),q=profile(1,0);
  const centre=mix(q,profile(1,.5),.5);
  return mix(r,add(centre,[-2.742*M,0,0]),t);
 };
 surface(shell,mid?53:24,11,throat,(u,t)=>blend(harness,ink,t),LACQUER,{wrapU:true});
 for(const v of [.985,.999])welt(shell,64,t=>profile(v,t,.097*M),.269*M,gold,GOLD,7);
 k.moving(shell,origin,{type:'coil',height:M*3.277});
}

function aqueduct(k,f){
 const {b,L,M,B,skin,n,m,near,mid,outfit,gold,harness,light,dorsal,deep,ivory,tip,fin}=k;
 const flank=(u,t)=>{
  const x=lerp(-.403,.433,u);
  const y=10.64*M+M*2.376*(1-arch(u));
  const z=B*(.332+.496*arch(u)**.611);
  const high=[L*x,y,z*f];
  return mix(high,skin(x,f*(1.016-.143*arch(u)),1.196*M),t);
 };
 surface(b,n*2,11,flank,(u,t)=>blend(dorsal,harness,.051+.926*t),LACQUER,{stamp:FOLIO.bouquet});
 for(const v of [0,.132,.287,.894])welt(b,n*2,u=>flank(u,v),M*(v===.287?.077:.139),v===.287?light:gold,v===.287?BIOLUM:GOLD,6);
 const aisle=(u,t)=>{
  const p=flank(u,0),x=p[0]/L;
  return mix(p,add(skin(x,0),[0,-.863*M,0]),t);
 };
 surface(b,n*2,13,aisle,(u,t)=>blend(harness,ivory,.157*arch(t)),LACQUER);
 const sill=u=>add(aisle(u,.039),[0,.059*M,0]);
 deckRail(b,sill,.831*L,gold,ivory,near,.673*M,near?48:24);
 // A line of small load rollers between the cuirass and the whorl. The deck
 // remains open beside the cavity so the lower stripe is visible as it turns.
 const ring=(u,t,r=0)=>{
  const x=lerp(-.356,.391,u),v=arch(u)**.612;
  const z=B*(.317+.439*v-.273*t);
  const wave=arch(u*2-.308);
  const y=M*(10.946+3.048*t+1.042*(1-v)+.193*arch(t));
  return [x*L,y,f*(z+M*(r+.736*arch(t)))];
 };
 surface(b,n*2,m,ring,(u,t)=>blend(harness,dorsal,.096+.523*arch(t)),LACQUER);
 for(const t of [0,.177,.718,.963])welt(b,n*2,u=>ring(u,t,.048),u=>M*(.067+.092*arch(u)**.417),t===.177?light:gold,t===.177?BIOLUM:GOLD,6);
 for(let j=0;j<19;j++){
  const u=(j+.51)/19;
  const low=ring(u,.133),high=ring(u,1);
  const frame=(t,s)=>ring(u+(s-.5)*.051,.216+.69*t+.114*arch(s)*t,.063);
  surface(b,6,mid?9:4,frame,(s,t)=>blend(deep,0xffa244,.073+.69*arch(t)*arch(s)),IRIS);
  welt(b,9,t=>frame(0,t),M*.091,gold,GOLD,5);
  welt(b,8,s=>frame(1,s),M*.073,gold,GOLD,5);
  if(near)band(b,7,t=>frame(.5,t),.041*M,harness,LACQUER);
  if(mid&&j%4===0)lantern(b,ring(u,.513,1.251),M*.311,gold,k.glow,near);
 }
 const step=(u,t)=>{
  const x=lerp(-.216,.234,u),z=.154+.452*arch(u)**.247;
  return [L*x,M*(11.268+(.619+5.237*arch(u)**.411)*t),B*f*(z-.123*t*t)];
 };
 surface(b,n,m,step,(u,t)=>blend(harness,ivory,.016+.323*arch(t)),LACQUER,{stamp:FOLIO.scales});
 for(const t of [.013,.264,.866,1])welt(b,n,u=>step(u,t),u=>M*(.059+.139*arch(u)),gold,GOLD,7);
 const bearing=t=>{
  const a=lerp(3.677,5.752,t);
  return [M*(1.249+12.344*Math.cos(a)),M*(23.816+10.721*Math.sin(a)),f*M*(8.548-1.281*arch(t))];
 };
 welt(b,n,bearing,u=>M*(.063+1.298*arch(u)**.433),harness,LACQUER,9);
 for(const t of [-.106,.761,1.277])welt(b,n,u=>add(bearing(u),[0,t*M-.591*M,f*.861*M*arch(u)**.331]),u=>M*(.017+.144*arch(u)**.427),gold,GOLD,6);
 for(let j=0;j<9;j++){
  const u=(j+.635)/9.29,q=bearing(u);
  const p=l=>add(q,[0,0,l*f*M]);
  const foot=ring(.254+.451*u,.479,.011);
  if(j===0||j===8){
   const bracket=(t,s)=>{
    const lower=ring(.234+.482*u+(j===0?-.183:.169)*s,.22+.476*arch(s));
    const arm=[lower,add(foot,[0,1.716*M,M*.48*f]),add(q,[M*(j===0?2.247:-2.247)*s,-1.146*M,f*M*.218]),q];
    return add(bezier(arm,t),[0,1.427*M*arch(t)*arch(s),M*f*.29*arch(s)]);
   };
   surface(b,n,12,bracket,(s,t)=>blend(harness,ivory,.063+.427*arch(t)),LACQUER,{stamp:FOLIO.wings});
   for(const v of [0,1])welt(b,20,u=>bracket(u,v),u=>M*(.116+.271*u),gold,GOLD,7);
  }
  b.tube(p(-1.896),p(1.111),M*.843,gold,GOLD,mid?14:7);
  b.tube(p(1.111),p(1.276),M*.613,harness,LACQUER,mid?14:7);
  b.oval(...p(1.276),M*.323,M*.339,M*.18,light,BIOLUM,9,6);
 }
 const gap=(u,t)=>{
  const p=ring(u,1),d=[p[0],11.911*M,0];
  return mix(p,d,t);
 };
 surface(b,n,9,gap,harness,LACQUER);
 // Ivory wave at the bow and the low aft housing for the drive worm.
 flute(k,f,-.474,-.263,.353,1.637,{drop:.005,rise:.053,scar:-.031,material:LACQUER,color:harness,stamp:FOLIO.bouquet});
 prongs(k,f,{at:.271,tipX:.596,tipY:.208,depth:.063,yScale:.486,hue:blend(dorsal,deep,.193),material:LACQUER,stamp:FOLIO.bouquet});
 const lightwell=[L*.43,.226*L,.13*B*f];
 const sole=[.421*L,.144*L,.197*B*f];
 b.tube(sole,lightwell,.242*M,gold,GOLD,12,.128*M);
 lantern(b,lightwell,.537*M,gold,light,near);
}


function eyelids(k,f){
 const {b,L,B,M,n,m,near,mid,guns,skin,banks,back,fin,gold,light,harness,dorsal,ivory,outfit,C}=k;
 const pitch=(banks[1]-banks[0])/(guns.length-1);
 const shutters=new Forge(3,k.lod),tongues=new Forge(4,k.lod);
 // Two plates per bay telescope vertically, one behind the other. The first
 // closes the curved gap and the second seals below the evacuated gun trunnion.
 const N=near?21:mid?11:6;
 for(const g of guns){
  const x0=g.x/L;
  const base=(q,s,h=0)=>{
   const x=x0+(q-.5)*pitch;
   const profile=skin(x,1.5*f,M*1.92);
   const z=Math.abs(profile[2]);
   const y=M*(10.937+.884*(1-arch((x+.403)/.836)));
   return [x*L,y+M*s,f*(z+M*h)];
  };
  const guard=(q,t,h=0)=>{
   const jewel=arch(q)**.533;
   return base(q,-(1.426+(1-jewel)*2.571)*t+.146*arch(t),.696+.713*arch(t)-.311*t+.243*jewel+h);
  };
  surface(b,N,N,guard,(u,t)=>shade(blend(ivory,gold,.161*arch(u)),.591+.329*arch(u)),IVORY,{stamp:C.motif||FOLIO.ginkgo});
  for(const v of [0,1]){
   welt(b,N,u=>guard(u,v,.031),u=>M*(.164-.065*arch(u)),gold,GOLD,6);
   welt(b,N,u=>guard(v,u,.037),u=>M*(.163-.071*u),gold,GOLD,6);
  }
  const casing=(u,t)=>mix(guard(u,0),add(guard(u,0),[0,-.628*M,-2.169*f*M]),t);
  surface(b,N,6,casing,harness,LACQUER);
  if(near)band(b,N,u=>guard(u,.774,.129),.047*M,gold);
  const scale=(u,t)=>{
   const x=arch(u)**.693;
   return base(u,-.089-(2.686+1.733*(1-x))*t,.327+.292*arch(t)+.247*x-.32*t);
  };
  surface(shutters,N,N,scale,(u,t)=>blend(harness,fin,.114+.648*arch(t)),LACQUER,{stamp:FOLIO.feather});
  for(const v of [0,1])welt(shutters,N,u=>scale(u,v),.122*M,gold,GOLD,6);
  const tooth=(u,t)=>{
   const y=arch(u)**.862;
   return base(u,-.247-(3.122+1.43*(1-y))*t,.119+.184*arch(t)-.384*t+.11*y);
  };
  surface(tongues,N,N,tooth,(s,t)=>blend(harness,ivory,.559+.38*arch(s)),IVORY,{stamp:FOLIO.lashed});
  for(const v of [0,1])welt(tongues,N,u=>tooth(u,v),.127*M,gold,GOLD,6);
  welt(tongues,N,u=>tooth(.0,u),.113*M,gold,GOLD,6);
  if(mid){
   const p=tooth(.5,.814);
   tongues.oval(...p,.616*M,.426*M,.287*M,gold,GOLD,12,6);
   tongues.oval(...add(p,[0,0,.157*M*f]),.424*M,.271*M,.194*M,light,BIOLUM,10,6);
  }
 }
 k.moving(shutters,[0,0,0],{type:'lid',drop:M*1.676,side:f});
 k.moving(tongues,[0,0,0],{type:'lid',drop:M*4.081,side:f,inner:true});
}
function pilot(k){
 const {b,M,L,B,skin,n,m,harness,gold,deep,light,fin,ivory,tip,near,mid,outfit}=k;
 const base=[L*.298,M*11.926,0];
 const peak=deckhouse(k,base,.093*L,B*.334,M*4.496,{roof:0x087b8e,windows:18,glassRoof:true,cap:.621});
 if(outfit.rig===1||outfit.rig===3)lantern(b,add(peak,[0,.39*M,0]),.617*M,gold,light,near);
 const engine=[-L*.337,12.016*M,0];
 const vent=deckhouse(k,engine,.117*L,B*.398,M*4.39,{roof:deep,windows:20,cap:.59});
 const lanternHouse=deckhouse(k,add(vent,[-M*.073,-M*.617,0]),.076*L,B*.234,M*3.219,{roof:dorsalGlass,windows:15,cap:.461});
 for(const f of [-1,1]){
  const p=add(engine,[-M*2.17,M*2.226,f*B*.311]);
  stack(k,p,M*(outfit.drive===3?10.731:8.621),M*1.066,.109);
  if(outfit.drive===1)stack(k,add(p,[3.517*M,0,0]),M*7.976,M*.821,.119);
  const stem=add(p,[-L*.09,1.876*M,-B*.088*f]);
  b.tube(add(stem,[0,-5.116*M,0]),stem,.131*M,gold,GOLD,9);
  lantern(b,stem,.437*M,gold,light,near);
 }
 pennantStaff(k,lanternHouse,add(lanternHouse,[-M*.459,M*7.976,0]),.237,.196,fin);
}
const dorsalGlass=0x0f697c;
