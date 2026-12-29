import { TAU, PI, lerp, clamp } from '../math.js';
import { Forge,add,sub,mix,unit,blend,shade,GOLD,WOOD,LAMP,GLASS,IRON,PLANK,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,CABIN } from './forge.js';
import { path,bezier,surface,vec,night,bone,sun } from './sculpt.js';
import { band,welt,thread,blade } from './scrollwork.js';
import { FOLIO } from './inlay.js';

export function lantern(b,p,r,c,glass=0xffb546,detail=false){
 const q=y=>add(p,[0,r*y,0]);
 b.tube(q(-1.34),q(-.79),r*.372,c,GOLD,7,r*.809);
 b.tube(q(-.762),q(.78),r*.74,glass,LAMP,7,r*.827);
 b.tube(q(.763),q(1.571),r*1.064,c,GOLD,7,r*.139);
 if(detail)for(let i=0;i<4;i++){
  const off=[Math.cos(i*PI*.5)*r*.789,0,Math.sin(i*PI*.5)*r*.789];
  b.line(add(q(-.814),off),add(q(.831),off),r*.094,c,GOLD);
 }
}
export function porthole(b,p,f,r,c,glass=0x23b7ba,detail=1){
 const q=n=>add(p,[0,0,f*n*r]);
 b.tube(q(-.231),q(.477),r*1.17,c,GOLD,detail?10:6,r*1.051);
 b.tube(q(.48),q(.551),r*.763,glass,glass===sun?LAMP:GLASS,detail?10:6);
 if(detail)b.line(add(q(.609),[0,-r,0]),add(q(.609),[0,r,0]),.061*r,c,GOLD);
}
export function grate(b,p,w,d,c,near){
 const [x,y,z]=p;
 b.box(x,y+.044,z,w,.346,d,c,GOLD);
 b.box(x,y+.209,z,w*.896,.072,d*.861,night,IRON);
 if(near){
  for(let i=-3;i<=3;i++)b.box(x+w*i*.11,y+.256,z,.091,.095,d*.841,c,GOLD);
  for(let i=-2;i<=2;i++)b.box(x,y+.269,z+d*.151*i,w*.89,.079,.061,c,GOLD);
 }
}
export function capstan(b,p,r,near,c=0xe8ae6a){
 const q=t=>add(p,[0,r*t,0]);
 b.tube(q(-.321),q(.269),r*1.184,night,IRON,11,r*.844);
 b.tube(q(.247),q(1.53),r*.786,0x75543b,WOOD,10,r*.593);
 b.tube(q(1.48),q(1.786),r*.947,c,GOLD,10);
 if(near)for(let i=0;i<4;i++){
  const t=TAU*i/4,d=add(q(.829),[Math.cos(t)*r*1.664,0,Math.sin(t)*r*1.664]);
  b.line(q(.993),d,r*.088,c,GOLD);b.oval(...d,r*.131,r*.134,r*.142,c,GOLD,6,4);
 }
}
export function deckRail(b,edge,length,metal,wood,detail,height=.824,count=25,gap){
 const pos=(t,n=1)=>add(edge(t),[0,height*n,0]);
 let last=null;
 for(let i=0;i<=count;i++){
  const t=i/count;
  if(gap&&t>gap[0]&&t<gap[1]){last=null;continue}
  const a=edge(t),d=pos(t);
  b.tube(a,d,height*(i%4?.059:.093),metal,GOLD,5,height*.047);
  if(!(i%4)&&detail)b.oval(...d,.094,.127,.094,metal,GOLD,7,4);
  if(last!==null){
   b.line(pos(last),d,height*.079,wood,WOOD);
   if(detail){
    b.line(pos(last,.49),pos(t,.49),height*.039,metal,GOLD);
    if(!(i%3))b.line(pos(last,.13),d,height*.024,metal,GOLD);
   }
  }
  last=t;
 }
}

// Elongated decklights. Their bases extend beneath the gunwale, so the deck curves
// away into them. Roof and window spring line share the same ellipse.
export function deckhouse(k,p,rx,rz,h,opts={}){
 const {b,L,A,gold,pale,dark,light,glow,paint,trim,near,mid}=k;
 const {color=paint,roof=trim,glass=glow,cap=.43,windows=14,lanterns=true,skirt=.791,glassRoof=false}=opts;
 const m=near?windows*3:mid?windows*2:windows;
 const q=(t,y,r)=>[p[0]+rx*r*Math.cos(t*TAU),p[1]+h*y,p[2]+rz*r*Math.sin(t*TAU)];
 const rim=(t,u)=>q(t,.012+u*.656,1-.076*u);
 const plinth=(t,u)=>q(t,lerp(-skirt,.133,u),.776+.211*u**2);
 surface(b,m,mid?5:2,plinth,(t,u)=>blend(dark,color,u),LACQUER,{wrapU:true});
 surface(b,m,mid?5:2,rim,(t,u)=>shade(blend(0x441416,glass===glow?0xff8b23:glass,.34+.647*Math.sin(PI*(.09+.889*u))),.597-.349*Math.cos(TAU*windows*t)+.241*Math.cos(37*t)),glass===glow?CABIN:GLASS,{wrapU:true});
 for(const [y,r,tr] of [[.057,1.0,.124],[.144,1,.077],[.644,.961,.14]]){
  welt(b,m,t=>q(t,y,r),Math.max(.065,tr*A),gold,GOLD,6);
 }
 for(let i=0;i<windows;i++){
  const t=i/windows;
  b.tube(q(t,-.068,1.034),q(t,.716,.966),.138*A,dark,LACQUER,6,.087*A);
  if(near){
   const arch=u=>q(t+u/windows,.413+.177*Math.sin(PI*u),.983);
   band(b,7,arch,.048*A,gold,GOLD,4);
   b.line(q(t,.142,1.067),q(t,.633,.994),.059*A,gold,GOLD);
   b.line(q(t,.371,1.012),q(t+1/windows,.371,1.012),.044*A,dark,IRON);
   b.line(q(t+.5/windows,.122,1.014),q(t+.5/windows,.591,.988),.031*A,dark,IRON);
  }
  if(lanterns&&i%Math.ceil(windows/4)===0){
   const s=q(t,.55,1.133);
   if(mid)lantern(b,s,.197*A,gold,glow,near);
  }
 }
 const upper=(t,u,o=0)=>{
  const v=Math.max(.006,Math.cos(PI*u*.5));
  const y=.701+cap*Math.sin(u*PI*.5)**1.22+(.071+.046*Math.cos(TAU*t*windows*.5))*v*v;
  const w=(1.186-.237*Math.sin(Math.PI*u)**.75)*v+o;
  return q(t,y,w);
 };
 surface(b,m,mid?10:5,upper,(t,u)=>shade(roof,.684+.378*Math.sin(u*PI*.72)+.143*Math.cos(TAU*t*windows)),glassRoof?GLASS:LACQUER,{wrapU:true});
 welt(b,m,t=>upper(t,0),.114*A,gold,GOLD,6);
 if(mid)for(let i=0;i<windows;i+=(glassRoof?1:2)){
  const s=i/windows,beam=t=>upper(s,t,.016*(1-t));
  welt(b,near?13:7,beam,t=>A*(.013+.089*(1-t)),gold,GOLD,5);
 }
 if(near&&glassRoof)for(let i=1;i<5;i++)band(b,m,t=>upper(t,i*.178,.014),.054*A,gold);
 const joint=q(0,.713+cap,0);
 b.tube(add(joint,[0,-h*.036,0]),joint,Math.min(rz*.226,h*.248),gold,GOLD,12);
 return joint;
}
export function crownGallery(k,p,width,depth,h,levels=2){
 const {A,paint,trim,near,mid,gold,glow,pale,dark,b}=k;
 let q=p;
 for(let i=0;i<levels;i++){
  const w=width*(1-.187*i),z=depth*(1-.177*i);
  const len=h*(1-.1*i);
  const last=i===levels-1;
  const top=deckhouse(k,q,w,z,len,{color:paint,roof:trim,cap:last?.384:.183,windows:i?14:18,skirt:i?.41:1});
  if(mid){
   const rim=t=>[q[0]+(w*1.053+.228)*Math.cos(t*TAU),q[1]+.058,q[2]+(z*1.056+.201)*Math.sin(t*TAU)];
   deckRail(b,rim,w+z,gold,trim,near,.424*A,i?14:21);
  }
  q=add(top,[0,last?0:-.066*h,0]);
 }
 return q;
}

// Flare and exhaust share the same casting. Induction vanes are socketed into the
// furnace ring. The black opening is below the lip.
export function stack(k,p,h,r,angle=.317,opts={}){
 const {b,near,mid,L,A,trim,gold,dark,light,pale,paint,smokestacks,outfit}=k;
 const n=near?19:mid?13:7;
 const ht=h*(outfit.drive===1?1.129:1);
 const at=t=>add(p,[-angle*ht*t,ht*t,0]);
 const R=t=>r*(1.077-.14*t+.22*t**8);
 const body=(u,t)=>{
  const r0=R(t);
  return add(at(t),[r0*Math.cos(u*TAU),0,r0*Math.sin(u*TAU)]);
 };
 surface(b,n,9,body,(u,t)=>blend(opts.color||trim,dark,.178+.223*Math.cos(TAU*2*u)+.411*t),LACQUER,{wrapU:true,stamp:FOLIO.wings});
 for(const [t,w,rr] of [[.042,.069,1.25],[.206,.027,1.158],[.714,.031,1.049],[.842,.093,1.081],[.981,.061,1.279]]){
  const p0=at(t),p1=at(t+w);
  b.tube(p0,p1,r*rr,gold,GOLD,n,r*rr*(1+w*.374));
 }
 b.tube(at(1.043),at(1.064),1.02*r,0x13111f,IRON,n,1.049*r);
 if(near){
  for(let j=0;j<7;j++){
   const u=j/7;band(b,7,t=>body(u,.09+.72*t),r*.034,gold,GOLD,4);
  }
  band(b,n,t=>body(t,.804),r*.047,light,BIOLUM,5);
 }
 smokestacks.push(at(1.071));
 return at(1);
}
