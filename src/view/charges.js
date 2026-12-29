import {PI,TAU,lerp,clamp} from '../math.js';
import {shade,blend,add,mix,unit,sub,LACQUER,GOLD,IRON,LAMP,SMOKED,VELLUM,BIOLUM,CABIN,WOOD} from './forge.js';
import {surface,bezier,vec} from './sculpt.js';
import {welt,blade,band} from './scrollwork.js';
import {FOLIO} from './inlay.js';

const bronze=0xc28639,night=0x231c35,coal=0x171831;
export function seaburr(b,p,r,near=false,mid=true){
 const n=near?16:mid?11:8;
 b.oval(...p,r,r,r,night,IRON,n,mid?10:6);
 b.arc(p,[r,0,0],[0,0,r],0,TAU,r*.116,bronze,GOLD,n,6);
 b.arc(p,[r,0,0],[0,r,0],0,TAU,r*.093,bronze,GOLD,n,6);
 for(let j=0;j<9;j++){
  const a=j*2.39994,t=j/4.7;
  const h=1-t,w=Math.sqrt(Math.max(0,1-h*h));
  const dx=[Math.sin(a)*w,h,Math.cos(a)*w];
  const q=f=>add(p,dx,r*f);
  b.tube(q(.913),q(1.347),r*.156,coal,IRON,7,r*.109);
  b.oval(...q(1.298),.106*r,.107*r,.107*r,bronze,GOLD,7,4);
 }
 for(const f of [-1,1]){
  const q=add(p,[0,.134*r,r*.946*f]);
  b.oval(...q,.369*r,.362*r,.147*r,bronze,GOLD,n,6);
  const eye=add(q,[0,0,.126*r*f]);
  b.oval(...eye,.236*r,.236*r,.142*r,0xff5e19,LAMP,n,6);
 }
}


// A waxed, unmanned launch. The twin bulwarks, small stern motor and open
// censer remain visible both on the parent ship and after release.
export function fireSkiff(b,l,near=false,mid=true){
 const p=(x,y,z)=>[l*x,l*y,l*z],red=0xaf0d15,gold=0xffb342;
 const curved=(u,t,f)=>{
  const rise=Math.abs(2*u-1)**2.714;
  const x=u-.5+(2*u-1)*rise*(t-.4)*.066;
  return p(x,.093*t+.129*rise-.059,.096*(.18+.82*t**.437)*Math.sin(u*PI)**.681*f);
 };
 for(const f of [-1,1]){
  const side=(u,t)=>curved(u,t,f);
  surface(b,mid?22:9,8,side,(u,t)=>blend(0x410617,red,t),LACQUER,{stamp:FOLIO.wave});
  for(const t of [.56,.967])welt(b,mid?21:9,u=>side(u,t),l*.0081,gold,GOLD,5);
  const peak=p(-.46,.186,.034*f);
  const upper=[side(.317,.676),side(.138,1.14),peak];
  blade(b,upper,.019*l,red,LACQUER,14,6,.002*l);
  if(mid)for(let j=0;j<3;j++){
   const hook=side(.43+j*.127,.911);
   b.oval(...hook,.019*l,.019*l,.016*l,gold,GOLD,7,5);
  }
 }
 surface(b,22,4,(u,t)=>curved(u,.836,2*t-1),0x280d23,WOOD);
 const stern=p(-.232,.053,0);
 b.oval(...stern,l*.089,l*.049,l*.057,night,IRON,12,5);
 b.cyl(...p(-.246,.116,0),l*.037,l*.079,gold,GOLD,9,l*.028);
 b.tube(p(.071,.013,0),p(.071,.089,0),l*.054,0x431321,IRON,12,l*.097);
 b.cyl(...p(.071,.089,0),l*.102,l*.012,gold,GOLD,14);
 for(let j=0;j<5;j++){
  const x=j===4?.01:.051*Math.cos(j*PI*.5),z=j===4?0:.05*Math.sin(j*PI*.5);
  const flame=[p(x+.069,.096,z),p(x+.077,.136,z),p(x+.042,.182,z),p(x*.84+.011,.214+.054*Math.sin(j*1.73),z)];
  blade(b,flame,.039*l,j%2?0xff5311:0xffb023,LAMP,9,6,.002*l);
 }
}
