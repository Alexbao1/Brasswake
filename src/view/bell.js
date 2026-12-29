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

import {CRYSTAL,PEARL} from './forge.js';

export function bathyal(v,mat,lod){
 const k=keel(v,mat,lod,{gate:.367,r:.471});
 const {L,B,b,n,m,mid,near,M,gold,fin,harness,light,deep,ivory,skin,tip}=k;
 const x0=.018*L,y=.151*L,R=.377*L,W=.801*B,H=.24*L;
 const plan=(t,h=0,r=1)=>[x0+R*r*Math.cos(t*TAU),y+M*h,W*r*Math.sin(t*TAU)];
 const socket=(u,t)=>{
  const x=plan(u)[0]/L,z=plan(u)[2];
  const a=.061+(.983+Math.cos(10*u)*.116)*Math.abs(Math.sin(u*TAU))**.577;
  const foot=skin(x,u>.5?-a:a,M*1.529);
  return mix(plan(u,.096),foot,t);
 };
 surface(b,n*2,mid?9:5,socket,(s,t)=>blend(ivory,harness,.232+.663*t),IVORY,{wrapU:true});
 for(const v of [0,.731,1])welt(b,n*2,u=>socket(u,v),M*(v===.731?.071:.173),v===.731?light:gold,v===.731?BIOLUM:GOLD,6);
 const surfaceOf=(u,t)=>plan(u,.021+.162*(1-t),t);
 surface(b,n*2,9,surfaceOf,(s,t)=>blend(dorsalInk,harness,.093+.676*t),LACQUER,{wrapU:true});
 for(const r of [.893,.937,.977])band(b,n*2,u=>plan(u,.131,r),.123*M,gold);
 for(const f of [-1,1]){
  // Two continuous half-sections meet along both keel and pressure seam. The
  // ivory cutwater grows out of the after seam beyond the last rotating plug.
  const prow=(u,t,h=0)=>{
   const g=arch(u),theta=t*PI;
   const x=.257+.288*u+.074*(1-u)*(1-t)**2+.064*arch(t)*(1-u)**2;
   const centre=lerp(.066,.099,u)*L;
   const r=Math.sqrt(Math.max(0,1-u*u));
   const w=(B*(.709-.038*u+.091*g)+h*M)*r;
   const height=L*(.112+.014*g-.017*u);
   const y=centre+(height+h*M)*Math.cos(theta)*r;
   return [L*x+L*.054*Math.cos(theta)*g,y,f*w*Math.sin(theta)];
  };
  const visor=(u,t,h=0)=>prow(u,t*.401+.029*arch(t)*arch(u),h+.916*arch(t)*arch(u));
  surface(b,n,m,visor,(s,t)=>blend(harness,ivory,.319+.437*arch(t)+.183*arch(s)),IVORY,{stamp:FOLIO.feather});
  for(const t of [0,.09,.946,1])welt(b,n,u=>visor(u,t,.056),u=>M*((t===.09||t===.946?.084:.187)*(1-u**4)+.024),gold,GOLD,7);
  const stripe=(u,t,h=0)=>prow(u,.401+.247*t,h+.186*arch(t));
  surface(b,n,mid?14:7,stripe,(s,t)=>blend(dorsalInk,fin,.177+.249*arch(t)),LACQUER,{stamp:FOLIO.branch});
  for(const t of [.22,.85,1])welt(b,n,u=>stripe(u,t,.068),u=>M*(.036+.111*arch(u)),t===.22?light:gold,t===.22?BIOLUM:GOLD,6);
  const keel=(s,t)=>prow(s,.648+.352*t);
  surface(b,n,m,keel,(s,t)=>blend(deep,dorsalInk,.157+.381*arch(s)),LACQUER);
  for(let i=0;i<5;i++){
   const v=i/6;
   welt(b,n,u=>keel(u,v+.113*arch(u)),u=>M*.088*arch(u),i%2?gold:fin,i%2?GOLD:FIN,5);
  }
  for(const t of [0,.063])welt(b,n,u=>visor(t,u),u=>M*.139*arch(u)**.381,gold,GOLD,6);
  const clampFace=(u,t)=>{
   const phi=.264+.547*u;
   const p=prow(0,phi,.063);
   const q=skin(.241+.116*(1-arch(u))-.016*u,f*phi*PI,1.134*M);
   return add(mix(p,q,t),[0,.123*M*arch(t),f*M*(.891*arch(t)*arch(u)+.047)]);
  };
  surface(b,n,11,clampFace,(s,t)=>blend(harness,fin,.039+.588*arch(t)*arch(s)),LACQUER,{stamp:FOLIO.feather});
  for(const t of [0,.21,.913,1])welt(b,n,u=>clampFace(u,t),u=>M*(.034+.111*arch(u)),t===.21?light:gold,t===.21?BIOLUM:GOLD,6);
  const cuff=(u,t)=>mix(visor(0,u),skin(.301+.019*(1-u),u*1.157*f,1.226*M),t);
  surface(b,26,9,cuff,(u,t)=>blend(harness,ivory,.188+.279*arch(t)),IVORY);
  welt(b,29,u=>cuff(u,1),u=>.189*M*arch(u),gold,GOLD,7);
  const crest=(u,t)=>{
   const a=visor(u,.466+.381*t,.19);
   return add(a,[-L*.056*arch(u)*t,M*.441*arch(t),B*f*.088*arch(u)*arch(t)]);
  };
  surface(b,n,13,crest,(u,t)=>blend(harness,ivory,.311+.68*arch(t)),IVORY,{stamp:FOLIO.feather});
  for(const t of [0,1])welt(b,n,u=>crest(u,t),u=>M*.126*arch(u),gold,GOLD,6);
  flute(k,f,-.479,-.154,.235,1.029,{mass:1.567,rise:.053,drop:.011,color:fin,stamp:FOLIO.veil});
  const spine=(u,t)=>{
   const x=lerp(-.266,.244,u);
   return skin(x,f*(.388+.591*t),M*(1.397+.257*arch(t)));
  };
  surface(b,n,8,spine,harness,LACQUER,{stamp:FOLIO.feather});
  for(const u of [0,1])welt(b,n,t=>spine(t,u),.134*M,gold,GOLD,6);
  valves(k,f);
  streamer(k,f);
 }
 vessel(k,{H,y,R,W,x0,plan});
 return k.finish();
}
const dorsalInk=0x061637;
function valves(k,f){
 const {L,M,skin,near,mid,fin,tip,ivory,gold,harness,light,b,moving,outfit}=k;
 for(const g of k.guns){
  // The piston seats its plug after the barrel has slid back through the hull.
  const r=1.093*M,seat=skin(g.x/L,k.bearing*f,M*1.437);
  const p=add(seat,[0,r*1.407,f*M*.419]);
  const plug=new Forge(47,k.lod);
  const a=v=>[0,-1.406*r,f*M*v],m=near?18:mid?12:7;
  plug.tube(a(-.302),a(-.164),r*.847,ivory,IVORY,m,r*.931);
  for(const h of [-.307,-.331])plug.tube(a(h-.043),a(h),r*(h===-.307?.779:.694),h===-.307?gold:harness,h===-.307?GOLD:LACQUER,m);
  plug.oval(...a(-.416),r*.473,r*.456,r*.244,tip,GLASS,13,7);
  if(near)for(let i=0;i<6;i++){
   const angle=TAU*i/6,p=add(a(-.321),[Math.cos(angle)*r*.646,Math.sin(angle)*r*.646,0]);
   plug.oval(...p,.074*M,.074*M,.058*M,gold,GOLD,5,4);
  }
  plug.tube(a(-.173),a(.163),r*.921,harness,LACQUER,m,r*1.034);
  plug.tube(a(.159),a(.286),r*1.057,gold,GOLD,m,r*1.074);
  plug.oval(...a(.287),r*.813,r*.824,r*.338,ivory,IVORY,m,7);
  plug.oval(...a(.513),r*.511,r*.511,r*.243,light,BIOLUM,m,6);
  for(const sign of [-1,1])plug.tube(a(.131),[r*.387*sign,0,0],M*.136,gold,GOLD,7);
  b.tube(add(p,[M*-.61,0,0]),add(p,[.617*M,0,0]),.181*M,gold,GOLD,11);
  moving(plug,p,{type:'cork',side:f});
 }
}

function vessel(k,{H,y,R,W,x0,plan}){
 const {M,L,B,b,n,m,near,mid,harness,dorsal,fin,light,tip,gold,ivory,deep,glow,skin,joint,outfit,C}=k;
 const lift=outfit.drive===3?1.107:1;
 H*=lift;
 const anchor=[x0,y,0];
 const local=(t,h=0,r=1)=>sub(plan(t,h,r),anchor);
 joint(k,anchor,{type:'pressureBell',R,W,H},q=>{
  const frame=q.b,glass=new Forge(1,k.lod);
  const dome=(u,t,o=0)=>{
   const phi=PI*(.5-.499*t),a=TAU*u;
   const r=Math.cos(phi),p=Math.sin(phi);
   const roll=.041*Math.sin(t*PI);
   return [R*r*(1+roll)*Math.cos(a)+B*.133*p,(H+o*M)*p,(W+o*M)*r*(1+roll)*Math.sin(a)];
  };
  const ribs=18;
  const steps=near?17:mid?9:5;
  for(let j=0;j<ribs;j++){
   const cell=(s,t)=>dome((j+s)/ribs,t);
   surface(glass,steps,n,cell,(s,t)=>{
    const c=blend(0x0d96ae,0x05296f,.13+.347*t+.153*Math.cos(17*t+5*s));
    return blend(c,tip,.179*arch(t)+.156*(1-t));
   },CRYSTAL,{stamp:j%3===2&&!(j>=2&&j<=5)&&!(j>=12&&j<=15)?FOLIO.banner:0,remap:(s,t)=>[s,(t-.48)*1.92]});
   const beam=t=>cell(0,t);
   welt(frame,n,beam,t=>M*(.088+.143*t**1.386),gold,GOLD,6);
   for(const f of [-1,1]){
    const edge=t=>dome((j+.5+.5*f*arch(t*.497)**.631)/ribs,.69+.304*t,.036);
    welt(frame,23,edge,t=>M*(.034+.11*t),gold,GOLD,6);
    if(near)welt(frame,21,t=>add(edge(t),[0,.031*M,.039*f*M]),.04*M,light,BIOLUM,4);
   }
   for(const t of [.337,.689,.951]){
    const p=dome((j+.5)/ribs,t);
    const s=t>.92?1.34:.676;
    if(t<.4&&!near)continue;
    frame.oval(...p,.187*s*M,.246*s*M,.185*s*M,t>.67?light:gold,t>.67?BIOLUM:GOLD,8,6);
   }
  }
  // A living envelope transmits the carrier's painted sky and the light of
  // its pressure pearl. Lattice, windows and internal galleries remain solid.
  q.moving(glass,[0,0,0],{type:'skin',film:true});
  for(const h of [.31,.711,.941,.996]){
   welt(frame,n*2,t=>dome(t,h),M*(h===.996?.231:.109),gold,GOLD,7);
  }
  const boss=dome(0,0),head=add(boss,[0,.49*M,0]);
  frame.tube(add(boss,[0,-.176*M,0]),head,1.467*M,gold,GOLD,17,.841*M);
  frame.oval(...head,M*.821,M*.519,M*.83,light,PEARL,14,7);
 });
 const descent=2.436*M;
 joint(k,[0,0,0],{type:'trimTank',distance:descent},inner=>{
 const {b}=inner;
 const post=[.103*L,y+.226*M,0];
 const p=deckhouse(inner,post,M*7.126,M*4.027,M*3.213,{roof:harness,windows:17,cap:.37});
 const guide=add(p,[0,M*4.371,0]);
 const seat=add(p,[0,-M*.931,0]);
 const pearl=new Forge(44,k.lod);
 const size=outfit.rig===1?3.386:3.059;
 pearl.oval(0,0,0,M*size,M*size,M*size,0xffeee1,PEARL,near?44:mid?23:13,near?22:mid?13:7);
 inner.moving(pearl,guide,{type:'pearl'});
 const orbit=(t,v)=>{
  const a=t*TAU+v*.426,r=lerp(.217,1.451,v)*M*(size+.491);
  return add(seat,[Math.cos(a)*r,M*(.163+4.46*v+.841*arch(v)),Math.sin(a)*r]);
 };
 for(let i=0;i<9;i++){
  const strut=t=>orbit(i/9,t);
  welt(b,18,strut,u=>M*(.083+.256*(1-u)),gold,GOLD,7);
  const p=strut(.989);
  b.oval(...p,M*.224,M*.276,M*.227,gold,GOLD,7,5);
 }
 for(const v of [.329,.726,1])welt(b,n,t=>orbit(t,v),M*.159,gold,GOLD,6);
 for(const f of [-1,1]){
  const line=t=>add(guide,[M*4.091*Math.cos(TAU*t),M*(1.824*f*Math.cos(TAU*t)+1.189),M*4.115*Math.sin(TAU*t)]);
  welt(b,n,line,.071*M,gold,GOLD,6);
  if(near)for(let j=0;j<7;j++)b.oval(...line(j/7),.131*M,.142*M,.132*M,light,LAMP,8,4);
 }
 const room=deckhouse(inner,[-L*.119,y+.116*M,0],.119*L,B*.424,M*4.161,{color:harness,roof:fin,cap:.613,windows:21});
 const valve=deckhouse(inner,add(room,[M*.934,M*-.624,0]),M*3.311,M*2.66,M*2.019,{color:fin,windows:11,roof:tip,cap:.524,glassRoof:true});
 lantern(b,add(valve,[0,.431*M,0]),M*.447,gold,light,true);
 });
 deckRail(b,t=>plan(t,.111,.872),L*1.923,gold,fin,near,M*.713,near?51:27);
 if(outfit.rig===3||outfit.drive===1){
  for(let i=0;i<2;i++)for(const f of [-1,1]){
   const p=[L*(-.146-.053*i),y+M*1.17,f*B*.491];
   const d=add(p,[-1.186*M,3.166*M,0]);
   b.tube(p,d,M*.773,fin,LACQUER,13,.524*M);
   b.oval(...d,.589*M,.671*M,.596*M,gold,GOLD,9,7);
  }
 }
}


function streamer(k,f){
 const {b,L,B,M,n,m,near,mid,skin,outfit,fin,gold,deep,harness,ivory,light,tip,patron,C}=k;
 for(let i=0;i<2;i++){
  const w=i===0?1:.684;
  const o=skin(-.261-.077*i,f*(.408+.519*i),1.276*M);
  const end=[-L*(.439-.07*i),L*(i===0?.229:.091),B*f*(.516+.364*i)*outfit.livery.fin];
  const ease=outfit.drive===2?1.17:1;
  end[2]*=ease;
  const top=[[0,0,0],[-M*5.373,M*.611,f*M*.314],[-M*6.12,L*.322*w,f*M*3.012],add(end,[M*6.317,-5.218*M,f*M*-.397]),end];
  const bottom=[[-L*.085,-M*.421,f*M*.119],[-L*.176,M*-.164,B*.439*f],[-L*.243,L*.213*w,f*B*.263],add(end,[L*.049,L*-.132,-f*M*1.757]),end];
  const p=(u,t)=>{
   const v=arch(u),q=mix(bezier(top,u),bezier(bottom,u),t);
   return add(q,[-.854*M*v*arch(t),M*(.881*arch(t)+1.132*t*Math.sin(13*u-i))*v,M*f*v*(1.33*arch(t)+1.041*Math.cos(11*u))]);
  };
  k.joint(k,o,{type:'streamer',side:f,index:i},q=>{
   const blade=q.b,wisp=new Forge(553,k.lod);
   surface(wisp,n,m,p,(u,t)=>blend(blend(fin,0x6337ac,.691*arch(u)),tip,.097+.537*arch(t)*arch(u)),FIN,{stamp:C.motif||FOLIO.branch});
   q.moving(wisp,[0,0,0],{type:'skin',film:true});
   for(const v of [0,1])welt(blade,n,t=>p(t,v),t=>M*(.047+.426*(1-t)**2),gold,GOLD,6);
   welt(blade,n,t=>p(t,.366),t=>M*.131*arch(t),light,BIOLUM,5);
   if(mid)for(let i=1;i<7;i++)welt(blade,11,t=>p(i/7+.074*arch(t),t),.061*M,gold,GOLD,5);
  });
  b.oval(...o,1.074*M,.837*M,.841*M,gold,GOLD,15,7);
 }
}
