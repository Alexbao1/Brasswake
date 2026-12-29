import { PI,TAU,lerp,clamp } from '../math.js';
import {Forge,add,mix,sub,unit,shade,blend,GOLD,IRON,WOOD,LAMP,GLASS,IVORY,LACQUER,CORD,LAMP as AMBER,BIOLUM} from './forge.js';
import {path,bezier,surface,vec,bone,night,sun} from './sculpt.js';
import {band,thread,welt,blade} from './scrollwork.js';
import {sides,wave} from './yard.js';
import {FOLIO} from './inlay.js';

// Light can pass through a wheel between the curved vanes. A captive axle
// continues through both brass races. Local Z is the rotational axis.
export function wheel(b,p,r,colors,near,mid,opts={}){
 const {gold,trim,dark,light,paint}=colors;
 const {sectors=9,cap=.214,tyre=.113,broad=.117,spoke=.071,rake=.137,geared=false,lantern=true,flower=false}=opts;
 const n=near?46:mid?26:14;
 const q=(t,u,z=0)=>add(p,[r*u*Math.cos(t*TAU),r*u*Math.sin(t*TAU),r*z]);
 const face=(u,v)=>q(u,.99+.033*wave(v),lerp(-broad,broad,v));
 surface(b,n,4,face,trim,LACQUER,{wrapU:true});
 for(const z of [-broad,broad]){
  welt(b,n,t=>q(t,1,z),tyre*r*.647,gold,GOLD,6);
  if(mid)welt(b,n,t=>q(t,1-tyre*1.231,z),tyre*r*.383,gold,GOLD,6);
 }
 const at=z=>q(0,0,z);
 b.tube(at(-broad*2.13),at(broad*2.13),r*cap,paint,LACQUER,mid?16:8);
 for(let i=0;i<sectors;i++){
  const x=i/sectors;
  const pad=(u,v)=>{
   const t=x+rake*u*.592+.113*rake*wave(u)+(2*v-1)*spoke*(flower?.092+.56*wave(u):.112+.142*wave(u));
   return q(t,lerp(cap*.926,.971,u),.071*wave(u)*wave(v));
  };
  if(flower)surface(b,mid?14:7,4,pad,(u,t)=>blend(trim,gold,.413*wave(u)),LACQUER);
  welt(b,mid?11:5,t=>pad(t,.5),t=>r*spoke*(1.133-.51*t),gold,GOLD,mid?6:4);
  if(near){
   const z=pad(.98,.5);
   b.oval(...z,r*spoke,r*spoke,r*broad*1.692,gold,GOLD,7,4);
  }
  if(mid&&geared){
   for(let z=0;z<3;z++){
    const a=x+z/(sectors*3);
    b.tube(q(a,1),q(a,1.124),.058*r,dark,IRON,5,.056*r);
   }
  }
 }
 for(const f of sides){
  b.tube(at(broad*1.74*f),at(broad*2.17*f),r*cap*1.1,gold,GOLD,12,r*cap*1.079);
  b.tube(at(broad*2.17*f),at(broad*2.263*f),r*cap*.806,dark,IRON,12);
  b.oval(...at(broad*2.23*f),cap*r*.583,cap*r*.583,broad*r*.413,lantern?light:trim,lantern?BIOLUM:LACQUER,10,6);
 }
}
export function drum(k,p,r,half,opts={}){
 const {near,mid,A,gold,trim,paint,dark,pale,light,moving,outfit}=k;
 const {turns=21,rope=0xb47b45,speed=.657,action='winch',lantern=false}=opts;
 const piece=new Forge(471,k.lod);
 const n=near?41:mid?23:12,q=t=>[0,0,t*half];
 piece.tube(q(-.977),q(.977),r*.739,rope,CORD,n);
 if(mid){
  const coil=t=>{
   const a=(near?turns:Math.ceil(turns*.64))*TAU*t;
   return [r*.763*Math.cos(a),r*.763*Math.sin(a),half*lerp(-.936,.936,t)];
  };
  // Split the long sweep to keep the subdivision bound on intermediate LOD.
  const loops=near?turns:Math.ceil(turns*.64);
  for(let i=0;i<loops;i++)welt(piece,near?28:15,u=>coil((i+u)/loops),half*.885/loops,i%3===0?blend(rope,pale,.214):rope,CORD,6);
 }
 for(const f of sides){
  const q0=f*.967;
  piece.tube(q(f*.901),q(q0),r*1.014,dark,IRON,n,r*.933);
  piece.tube(q(q0),q(f*1.036),r*.739,trim,LACQUER,n);
  wheel(piece,q(1.041*f),r,k,near,mid,{geared:mid,cap:.264,broad:.072,tyre:.091,sectors:11,lantern});
 }
 const mesh=moving(piece,p,{type:action,speed});
 return {mesh,point:t=>add(p,q(t))};
}

// A thin steel truss carries the actual load inside a curved enamel cowling.
export function goose(k,heel,crown,underside,opts={}){
 const {b,near,mid,A,gold,trim,paint,pale,dark,motif}=k;
 const {depth=A*.642,stamp=FOLIO.branch,glass=false,metal=gold,painted=trim,base=paint}=opts;
 const n=near?39:mid?22:14;
 const rail=(u,t,z=0)=>add(mix(bezier(crown,u),bezier(underside,u),t),[0,0,z*depth*(.611+.341*wave(u))]);
 for(const d of sides){
  const cover=(u,t)=>rail(u,t,d*(1+.387*wave(t)*wave(u)));
  surface(b,n,mid?14:7,cover,(u,t)=>shade(blend(painted,base,.491*wave(t)+.378*u),.881+.206*wave(u)),glass?GLASS:LACQUER,
    {stamp:motif||stamp});
  for(const v of [0,1])welt(b,n,t=>cover(t,v),t=>A*(.103+.189*(1-t)),metal,GOLD,6);
  if(mid){
   welt(b,n,t=>cover(t,.923),t=>A*.073*wave(t),pale,GOLD,5);
   for(let i=1;i<6;i++){
    const s=t=>cover(i/6-.053*wave(t),t);
    welt(b,13,s,t=>A*(.089+.047*wave(t)),metal,GOLD,5);
   }
  }
 }
 for(const t of [0,1])surface(b,n,3,(u,v)=>rail(u,t,2*v-1),t?dark:paint,LACQUER);
 for(const u of [0,1])surface(b,8,3,(t,v)=>rail(u,t,2*v-1),dark,IRON);
 if(heel)wheel(b,heel,Math.min(3.041*A,depth*2.526),k,near,mid,{lantern:false});
 return rail;
}
