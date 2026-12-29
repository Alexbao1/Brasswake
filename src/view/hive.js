import {FLIGHT_DECK,GUIDE} from './shipSurface.js';
import { TAU, PI, clamp, lerp, smooth } from '../math.js';
import { Forge, blend, shade, add, mix, sub, unit, cross, GOLD, WOOD, SAIL, LAMP, GLASS, IRON, CLOTH, FLESH, FIN, IVORY, IRIS, LACQUER, VELLUM } from './forge.js';
import { kit, bezier, path, surface, horn, facets, vec, G, bone, tea, night, ink, jade, fire, teal, aqua, sun } from './sculpt.js';
import { liveryOf } from './regalia.js';
import { FOLIO } from './inlay.js';
import { samples, band, welt, thread, blade, culverin } from './scrollwork.js';
import { marineFrame, ferrule, sockets } from '../game/structure.js';
import {mantle,body,arch,battery} from './symbiosis.js';
import {lantern,deckhouse,stack,deckRail,porthole} from './deckwork.js';
import {pennon,pennantStaff,stay} from './sailmaker.js';
import {keel,flute,prongs} from './carapace.js';

import {apiary,cradle,hiveDeck} from '../game/flightDeck.js';
import {hiveBridge} from './hiveBridge.js';
import {park} from './aircraft.js';

const lamp=0xff9428,coal=0x110f21;
export function apiaryShip(v,mat,lod){
 const k=keel(v,mat,lod,{shellKind:LACQUER,gate:.307,r:.494,rake:-.062});
 const {b,L,B,M,n,m,near,mid,skin,gold,harness,ivory,fin,light,deep,tip,outfit,s}=k;
 k.dockY=hiveDeck(s);
 k.pinY=apiary.pivot*L;
 k.span=apiary.span*B;
 for(const f of [-1,1]){
  longhouse(k,f);
  elytron(k,f);
  lip(k,f);
 }
 runway(k);
 const eye=belfry(k);
 park(k);
 const model=k.finish();
 model.userData.helmSeat={eye,forward:[1,0,0],up:[0,1,0]};
 return model;
}

function longhouse(k,f){
 const {b,L,B,M,skin,n,m,near,mid,fin,tip,harness,dorsal,ivory,gold,deep,light,dockY,pinY,span,outfit,C}=k;
 const top=(u,t)=>{
  const x=L*(-.36+.679*u),width=span*(.756+.244*arch(u)**.454);
  const q=[x,dockY,width*f];
  const lower=skin(x/L,f*1.119,M*2.073);
  return add(mix(q,lower,t),[-M*1.233*arch(t),.584*M*arch(t),f*M*1.183*arch(t)]);
 };
 surface(b,n,m,top,(s,t)=>blend(harness,deep,.043+.498*t),LACQUER);
 for(const v of [0,.127,.923,1])welt(b,n,u=>top(u,v),M*(v===.127?.083:.177),v===.127?light:gold,v===.127?GUIDE:GOLD,6);
 // A luminous bank of hexagonal cells follows the slope between the flight
 // floor and the battery. Each little door has its own rim and enamel recess.
 for(let i=0;i<(mid?17:11);i++)for(let j=0;j<2;j++){
  const u=(i+.391+.47*j)/(mid?17:11),v=.351+j*.325;
  const tile=(s,t)=>{
   const a=s*TAU+PI*.5;
   const p=top(u+Math.cos(a)*.523*t/(mid?17:11),v+Math.sin(a)*.207*t);
   return add(p,[0,.013,f*M*(.079+.067*(1-t))]);
  };
  const glaze=blend(0x4f1117,0xf67c16,.227+.639*b.R());
  surface(b,6,4,tile,(s,t)=>blend(0xffaf0e,glaze,.411+.534*t),GUIDE,{wrapU:true});
  if(mid)welt(b,6,t=>tile(t,1),M*.081,gold,GOLD,5);
 }
 for(let i=0;i<3;i++){
  const x0=.237-.225*i;
  const wing=(u,t,h=0)=>{
   const angle=lerp(.889,1.294,t)+.063*arch(u)*t;
   const p=skin(x0+(u-.5)*.081-(.123*u+.017)*t**1.46,angle*f,M*(1.813+1.219*arch(t)+h));
   const q=top((x0+.36+(u-.5)*.083)/.679,.041);
   return add(mix(p,q,(1-t)**2),[0,M*(.543*arch(u)-1.082*(1-arch(u)**.461))*t,B*f*.063*arch(t)*arch(u)]);
  };
  const q=(s,t)=>wing(s,t);
  const z=near?24:mid?14:7;
  surface(b,z,z,q,(u,t)=>blend(harness,ivory,(.22+.684*arch(u))*(.19+.754*t)),IVORY,{stamp:C.motif||FOLIO.wings});
  for(const v of [0,1])welt(b,z,u=>q(u,v),u=>M*(.094+.117*arch(u)),gold,GOLD,6);
  welt(b,z,u=>q(0,u),u=>M*(.053+.221*arch(u)),gold,GOLD,7);
 }
 const edge=t=>[L*(-.342+.646*t),pinY,M*.081*f+f*span];
 const rail=(u,t)=>add(mix(top(.026+.942*u,.033),edge(u),t),[0,.139*M*arch(t),M*.143*f*arch(t)]);
 surface(b,n,6,rail,(s,t)=>blend(harness,fin,.176+.617*arch(t)),LACQUER,{stamp:FOLIO.veil});
 for(const h of [.124,.633,.976])welt(b,n,u=>rail(u,h),h===.633?.049*M:.17*M,h===.633?ivory:gold,h===.633?IVORY:GOLD,6);
 for(let i=0;i<4;i++){
  const u=(i+.491)/9,q=edge(u);
  b.tube(edge(u-.027),edge(u+.027),.644*M,harness,LACQUER,near?16:9);
  for(const v of [-1,1])b.tube(edge(u+.022*v),edge(u+.031*v),M*.674,gold,GOLD,near?16:9);
  if(mid&&!(i%2))lantern(b,add(q,[0,-1.107*M,.559*f*M]),M*.363,gold,lamp,near);
 }
}

function runway(k){
 const {b,L,B,M,n,m,near,mid,fin,dorsal,tip,gold,light,deep,harness,ivory,C,dockY,span,s}=k;
 const flat=(u,t,o=0)=>[L*(-.359+.678*u),dockY+M*o,(2*t-1)*span*(.758+.242*arch(u)**.443)];
 surface(b,n,m,flat,(u,t)=>blend(harness,deep,.437-.144*Math.cos(57*t)),FLIGHT_DECK,{stamp:FOLIO.scales});
 for(const t of [.151,.479,.521,.849])welt(b,n,u=>flat(u,t,.039),M*.074,gold,GOLD,6);
 for(const v of [.076,.11,.47,.524,.876,.922]){
  welt(b,13,t=>flat(v,t,.041),M*.071,light,GUIDE,5);
 }
 for(let i=0;i<4;i++){
  const {p,l}=cradle(s,i);
  const wheel=(u,t,h=0)=>[p[0]+Math.cos(TAU*u)*l*t,dockY+h*M,p[2]+Math.sin(TAU*u)*l*t];
  surface(b,mid?23:11,5,(u,t)=>wheel(u,t*.507,.014),harness,FLIGHT_DECK,{wrapU:true});
  for(const r of [.418,.526]){
   welt(b,mid?27:13,u=>wheel(u,r,.067),M*.106,r===.526?gold:light,r===.526?GOLD:GUIDE,6);
  }
  for(let j=0;j<6;j++){
   const t=j/6;
   const p=wheel(t,.492,.102);
   b.oval(...p,.183*M,.141*M,.196*M,lamp,LAMP,7,4);
  }
 }
 // At the aft bulkhead the nursery cells stack in the shadow of the hinges.
 for(const f of [-1,1]){
  const pos=(t,u)=>[-L*.321+M*1.538*arch(t),dockY+M*(.346+u*(4.18-2.351*t)),f*span*t*.927];
  surface(b,mid?17:9,7,pos,(s,t)=>blend(harness,fin,.349*arch(t)),LACQUER);
  for(const v of [0,1])welt(b,22,t=>pos(t,v),M*.143,gold,GOLD,6);
  for(let i=0;i<6;i++){
   const u=(i+.451)/6,p=pos(u,.466);
   const q=add(p,[.116*M,0,0]);
   b.tube(p,q,.94*M,gold,GOLD,6);
   b.tube(q,add(q,[.096*M,0,0]),.817*M,lamp,LAMP,6);
  }
 }
}


function elytron(k,f){
 const {b,L,B,M,n,m,mid,near,fin,tip,dorsal,harness,gold,ivory,C,outfit,light,span,pinY}=k;
 const pivot=[-.342*L,pinY,span*f];
 const yMax=L*.111*(outfit.drive===3?1.106:1);
 // The gimbal and the telescopic ram both sit outside the rotor safety cage.
 const root=.263*L,reach=.397*L;
 const fix=add(pivot,[root,0,0]);
 const seat=t=>add(fix,[0,0,f*t*M]);
 k.b.tube(seat(-.612),seat(.619),M*.583,harness,LACQUER,12);
 k.b.tube(seat(.499),seat(.701),M*.399,gold,GOLD,11);
 const rod=new Forge(38,k.lod);
 const at=x=>[(reach-root)*x,0,0];
 rod.tube(at(0),at(1),M*.273,ivory,IVORY,11);
 rod.tube(at(.03),at(.584),M*.436,harness,LACQUER,11);
 for(const x of [.067,.129,.459,.586])rod.tube(at(x-.018),at(x+.018),M*.492,gold,GOLD,11);
 k.moving(rod,fix,{type:'hiveLift',s:k.s,root,reach});
 // The lips meet along the longitudinal ridge, which is split into two real halves.
 k.joint(k,pivot,{type:'hiveWing',s:k.s,side:f},q=>{
  const plate=q.b;
  plate.oval(reach,0,0,.679*M,.624*M,.583*M,gold,GOLD,11,7);
  const skin=(u,t,h=0)=>{
   const a=t*PI*.5;
   const r=arch(u)**.59*(1.363-.793*u);
   const x=L*(-.342+.646*u+(.049*u+.013)*Math.sin(a)*r+.134*u*Math.sin(a));
   const y=(M*1.156+yMax*r)*Math.sin(a);
   const z=span*(Math.cos(a)-1);
   return [x-pivot[0],y+M*h*Math.sin(a),f*(z+M*h*Math.cos(a))];
  };
  const inside=(s,t)=>skin(s,t,-.697);
  surface(plate,n,m,inside,(u,t)=>blend(harness,dorsal,.08+.304*arch(t)),LACQUER,{stamp:FOLIO.branch});
  surface(plate,n,m,skin,(u,t)=>blend(harness,fin,.224+.473*arch(t)),LACQUER);
  for(const v of [0,1]){
   const closure=(t,d)=>skin(v,t,-.697*d);
   surface(plate,m,4,closure,gold,GOLD);
   welt(plate,m,t=>skin(v,t,.068),.219*M,gold,GOLD,7);
   const ridge=(u,t)=>skin(u,v,-.697*t);
   surface(plate,n,4,ridge,(s,t)=>blend(gold,harness,t),GOLD);
   welt(plate,n,u=>skin(u,v,.064),M*(v===0?.361:.177),gold,GOLD,7);
   welt(plate,n,u=>skin(u,v,-.694),M*.099,light,GUIDE,5);
  }
  const count=5;
  for(let i=0;i<count;i++){
   const zone=(u,t,h=0)=>{
    const x=(i+u)/count,a=arch(x);
    const p=clamp(x-.216*arch(t)*a+.077*a*t);
    return skin(p,t,.133+(.516+.871*arch(u))*arch(t)+h);
   };
   const z=mid?23:10;
   surface(plate,z,m,zone,(u,t)=>{
    const c=blend(fin,tip,.123+.21*arch(u)*arch(t)+.12*Math.sin(u*9-t*2));
    return blend(dorsal,c,.121+.84*arch(u)**.567);
   },LACQUER,{stamp:i%2===0?C.motif||FOLIO.branch:FOLIO.ginkgo,remap:(s,t)=>[s,1-t]});
   for(const v of [0,1]){
    welt(plate,n,t=>zone(v,t,.011),t=>M*(.053+.228*arch(t)),gold,GOLD,6);
    if(near)welt(plate,n,t=>zone(lerp(.04,.951,v),t,.048),t=>M*.061*arch(t),light,GUIDE,5);
   }
   if(i!==0&&mid){
    const rib=t=>skin(i/count,t,-.801);
    welt(plate,m,rib,t=>M*(.069+.294*arch(t)),gold,GOLD,7);
    for(const t of [.188,.414,.67,.917]){
     const p=skin(i/count,t,-1.014);
     plate.oval(...p,.159*M,.227*M,.159*M,light,LAMP,7,4);
    }
   }
  }
  const lid=(u,t)=>{
   const x=.012+.754*u;
   return skin(x,(.268*arch(u)**.846+.046)*t,.786+1.016*arch(t)*arch(u));
  };
  surface(plate,n,m,lid,(u,t)=>blend(fin,ivory,.027+.726*arch(t)),IVORY,{stamp:FOLIO.bouquet});
  for(const v of [0,1])welt(plate,n,u=>lid(u,v),u=>M*(.037+.191*arch(u)),gold,GOLD,6);
  for(let j=0;j<7;j++){
   const u=.061+.139*j;
   const ring=t=>skin(u+.031*arch(t),.146*t,.443+.33*arch(t));
   welt(plate,12,ring,.196*M,gold,GOLD,7);
  }
 });
}

function lip(k,f){
 const {b,L,B,M,skin,n,m,near,mid,fin,harness,gold,ivory,deep,tip,light,span,dockY,C}=k;
 const cut=(u,t,h=0)=>{
  const a=[.313*L,dockY,span*.788*f*t];
  const end=[L*.592,L*.224,M*.061*f*t];
  const p=bezier([a,[L*.417,dockY-.543*M,B*.823*f*t],[L*.484,dockY+.209*M,B*.534*f*t],end],u);
  return add(p,[0,M*(h-.324*arch(u)*arch(t)),0]);
 };
 surface(b,n,m,cut,(u,t)=>shade(blend(harness,deep,.569-.341*arch(t)),.793+.186*arch(u)),LACQUER,{stamp:FOLIO.wings});
 const face=(u,t)=>{
  const a=cut(u,1),x=.259+.241*u;
  const p=skin(x,(1.444+1.123*u)*f,M*1.16*(1-u));
  return add(mix(a,p,t),[-.921*M*arch(t),M*1.744*t*arch(u),f*B*.053*arch(t)*arch(u)]);
 };
 surface(b,n,m,face,(u,t)=>blend(harness,fin,.081+.431*arch(u)*arch(t)),LACQUER,{stamp:FOLIO.branch});
 for(const t of [0,.109,.811,1])welt(b,n,u=>face(u,t),u=>M*(.073+.147*arch(u)),gold,GOLD,7);
 const rail=u=>cut(u,.921,.09);
 deckRail(b,rail,L*.323,gold,k.pale,near,.731*M,near?19:11);
 for(const t of [.03,.437,.673])welt(b,n,u=>cut(u,t,.073),M*.066,t===.437?light:gold,t===.437?GUIDE:GOLD,5);
 const mark=(t,s)=>{
  const p=face(t,s);
  return add(p,[M*2.871*arch(t)*s,M*.413*arch(s),M*1.167*f*arch(t)]);
 };
 surface(b,n,m,mark,(s,t)=>blend(ivory,harness,.113+.821*t),LACQUER,{stamp:FOLIO.ginkgo});
 for(const t of [0,.883,1])welt(b,n,u=>mark(u,t),u=>M*(.043+.193*arch(u)),gold,GOLD,6);
 const under=(u,t)=>{
  const high=face(u,1);
  const a=skin(.258+.242*u,2.594*f,M*.553*(1-u));
  return mix(high,add(a,[M*3.053*u**1.623,-M*.971*u,0]),t);
 };
 surface(b,n,8,under,harness,LACQUER);
 welt(b,m,t=>under(1,t),M*.289,gold,GOLD,6);
 const lamp=add(rail(.547),[0,M*1.33,0]);
 b.tube(rail(.547),lamp,.138*M,gold,GOLD,9);
 lantern(b,lamp,M*.329,gold,light,near);
}
function belfry(k){
 const {b,L,B,M,skin,n,m,near,mid,fin,harness,gold,tip,ivory,deep,light,dorsal,dockY,outfit}=k;
 for(const f of [-1,1]){
  const cowl=(u,t)=>{
   const w=arch(u);
   const p=skin(-.477+.216*u,(.671+1.559*t)*f,M*1.266);
   const curve=bezier([[-.53*L,dockY-1.893*M,.166*B*f],[-.446*L,dockY+M*.933,.74*B*f],[-.369*L,dockY+M*.416,.681*B*f],[-.287*L,dockY,.801*B*f]],u);
   return add(mix(curve,p,t),[M*(-.143+1.093*t)*w,M*(.779*w-.266*arch(t)),f*M*1.533*w*arch(t)]);
  };
  surface(b,n,m,cowl,(s,t)=>blend(dorsal,harness,(.19+.69*t)),LACQUER,{stamp:FOLIO.branch});
  for(const v of [0,.19,.951,1]){
   welt(b,n,u=>cowl(u,v),u=>M*(.044+.184*arch(u)),gold,GOLD,6);
  }
  const stern=(t,h)=>{
   const p=cowl(0,h),q=skin(-.495,(.611+h*1.799)*f,M*.923);
   const r=mix(p,q,.113*h);
   return [r[0]-M*1.221*arch(t*.5),r[1]+M*.277*t,r[2]*(1-t)];
  };
  surface(b,m,8,stern,harness,LACQUER,{stamp:FOLIO.wings});
  for(const v of [0,.503,1])welt(b,m,t=>stern(v,t),M*(v===.503?.093:.151),gold,GOLD,6);
  const gird=(u,t)=>add(mix([(-.502+.174*u)*L,dockY-M*2.104,0],cowl(u,0),t),[0,.214*arch(t),0]);
  surface(b,n,7,gird,harness,LACQUER);
  deckRail(b,t=>cowl(t,0),L*.232,gold,ivory,near,M*.783,12);
  const socket=[-.342*L,k.pinY,k.span*f];
  b.oval(...socket,M*1.611,M*1.27,M*.997,harness,LACQUER,near?21:12,9);
  const pin=t=>add(socket,[0,0,M*f*t]);
  b.tube(pin(-2.63),pin(.862),M*.934,gold,GOLD,15);
  b.tube(pin(.863),pin(1.137),M*.546,deep,IRON,16);
  b.tube(pin(1.131),pin(1.169),M*.351,light,LAMP,11);
  const beak=(u,t)=>{
   const p=add(socket,[M*(-2.673+5.346*u),0,M*f*(-1.489+1.48*arch(u))]);
   const q=cowl(.714+.153*u,.694);
   return add(mix(p,q,t),[M*3.813*arch(t),M*arch(u)*.384,f*M*2.814*arch(t)]);
  };
  surface(b,mid?18:9,m,beak,(s,t)=>blend(harness,ivory,(.135+.827*arch(s))*(1-t)),IVORY,{stamp:FOLIO.wings});
  for(const u of [0,1])welt(b,m,t=>beak(u,t),.197*M,gold,GOLD,6);
  flute(k,f,-.481,-.242,.034,1.484,{rise:.031,drop:.011,color:harness,material:LACQUER,stamp:FOLIO.branch});
  const p=[-L*.391,dockY+.38*M,B*.347*f];
  stack(k,p,M*(outfit.drive===1?11.611:9.777),M*1.067,.141);
 }
 const end=deckhouse(k,[-L*.399,dockY-M*1.089,0],L*.094,B*.539,M*5.464,{cap:.471,color:harness,roof:deep,windows:17});
 const boss=deckhouse(k,add(end,[.414*M,-.916*M,0]),L*.048,B*.301,M*3.511,{windows:12,cap:.526,color:harness,roof:fin});
 const {eye,staff}=hiveBridge(k,boss);
 pennantStaff(k,staff,add(staff,[-.51*M,M*2.48,0]),.197,.158,k.C.flag);
 return eye;
}
