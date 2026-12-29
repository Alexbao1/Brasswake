// Tenders are visual followers. Never write to the voyage or apply an
// additional force. Reserve the *whole* path, including space for the oars.
import {PI,xy,clamp,lerp,smooth,approach} from '../math.js';
import {localLand,keelGap} from '../game/shiphandling.js';
import {bounds,shores,localPoint,QUAY_EDGE} from '../game/archipelago.js';
import {caches,cacheAt} from '../game/pilotage.js';

const room=5.63;
// A slight quartering lead keeps the boat clear of the bowsprit and in
// view from the foredeck. The two narrower options fit a crowded fairway.
const turns=[.407,-.407,.164,-.164,0,.63,-.63,.853,-.853,1.081,-1.081];
const merchantTurns=[-.713,.407,-.407,.164,-.164,0,.63,-.63,.853,-.853,1.081,-1.081];
const lengths=[1,.63,.29,.09];
const inside=(a,b,x0,x1,z0,z1,pad)=>Math.min(a.x,b.x)<x1+pad&&Math.max(a.x,b.x)>x0-pad&&
 Math.min(a.z,b.z)<z1+pad&&Math.max(a.z,b.z)>z0-pad;
function pier(a,b,land,pad){
 if(Math.abs(a.x-land.x)>520||Math.abs(a.z-land.z)>520)return false;
 const u=localPoint(land,a),v=localPoint(land,b),r=land.r;
 // Include the actual continuous fender face and side fingers. The inner
 // basin is also occupied by barges and moving harbour launches.
 return inside(u,v,-68,68,r-52,r+QUAY_EDGE,pad)||inside(u,v,-104,104,r-52,r+27,pad)||
  inside(u,v,-170,170,r-52,r+2,pad);
}
function tooClose(a,c,s,length,p,r){
 const dx=p.x-a.x,dz=p.z-a.z;
 if(Math.abs(dx)>length+r||Math.abs(dz)>length+r)return false;
 const f=clamp(dx*c+dz*s,0,length);
 return (dx-f*c)**2+(dz-f*s)**2<r*r;
}
function landClear(a,b,h,length,pad,n){
 if(Math.min(a.x,b.x)-pad<bounds.left||Math.max(a.x,b.x)+pad>bounds.right||
    Math.min(a.z,b.z)-pad<bounds.top||Math.max(a.z,b.z)+pad>bounds.bottom)return false;
 const c=Math.cos(h),s=Math.sin(h);
 for(const r of localLand(a)){
  // Non-circular shore mesh can extend a few metres beyond the helm shape.
  const extra=r.jetty||pad<1?0:r.port!=null?11.2:r.r*.066;
  if(tooClose(a,c,s,length,r,r.r+pad+extra))return false;
 }
 for(const land of shores)if(pier(a,b,land,pad))return false;
 for(const {id} of caches)if(tooClose(a,c,s,length,cacheAt(n,id),pad+13.85)&&!n.collected?.includes(id))return false;
 return true;
}
function strip(a,b,h,length,pad){
 return {p:{x:(a.x+b.x)*.5,z:(a.z+b.z)*.5,h},s:{length:length+2*pad,beam:2*pad}};
}
function overlaps({p,s},u,t){
 const span=(s.length+t.length)*.5+1.5;
 return Math.abs(u.x-p.x)<span&&Math.abs(u.z-p.z)<span&&keelGap(p,u,s,t).gap<.71;
}
function tryRun(n,info,i,dir,turn,ratio,blocks){
 const u=n.fleet[i],s=info[i],h=u.h+(dir<0?PI:0)+turn;
 const post=xy(u,dir*s.length*.456,dir*Math.sin(turn)*s.beam*.245);
 const start=s.length*.044+8.13+4.2*(1-Math.cos(turn));
 const length=ratio*clamp(11.6+.17*s.length,17.1,27);
 const a=xy(post,start,0,h),b=xy(post,start+length,0,h);
 const lane=strip(a,b,h,length,room);
 if(overlaps(lane,u,s)||!landClear(a,b,h,length,room,n))return null;
 // The rope is narrower than the boat. Keep it off the pier even when the
 // ship's bow is in contact with a fender.
 if(!landClear(post,a,h,start,.18,n))return null;
 const tether=strip(post,a,h,start,.23);
 for(let j=0;j<n.fleet.length;j++){
  if(i===j||!info[j])continue;
  const v=n.fleet[j],t=info[j];
  if(overlaps(lane,v,t)||overlaps(tether,v,t))return null;
 }
 for(const {p,s:t} of blocks)if(overlaps(lane,p,t)||overlaps(tether,p,t))return null;
 return {dir,turn,ratio,post,a,b,h,lane,tether};
}
// Keep a previously chosen side until it actually becomes unsafe. Changing
// wind, small rolls or a drifting rudder must not flicker the tow across it.
export function towLane(n,info,i,dir,blocks=[],prior){
 if(prior?.dir===dir){
  const same=tryRun(n,info,i,dir,prior.turn,prior.ratio,blocks);
  if(same)return same;
 }
 // The merchantman's deck cargo blocks the starboard sight line. In
 // open pilotage waters let its forward boat work over the port quarter.
 const choices=dir>0&&info[i].frame==='freight'?merchantTurns:turns;
 for(const ratio of lengths)for(const turn of choices){
  const path=tryRun(n,info,i,dir,turn,ratio,blocks);
  if(path)return path;
 }
 return null;
}
export function towOrder(u){
 return u?.warp>0?-1:u?.towing?1:0;
}
export function towPose(route,p){
 const {a,b,h}=route,k=smooth(p);
 return {x:lerp(a.x,b.x,k),z:lerp(a.z,b.z,k),h};
}
// Warp is a saved countdown. Bow assist has no simulation timer, so only
// its visible paying out / hauling in follows the paused display clock.
export function towProgress(u,state,dt){
 const dir=towOrder(u);
 if(dir===-1){
  state.dir=-1;
  state.p=clamp(Math.min(32-u.warp,u.warp)/3);
 }else if(dir===1){
  if(state.dir!==1){state.dir=1;state.p=.012}
  state.p=approach(state.p,1,dt/2.9);
 }else state.p=state.dir===-1?0:approach(state.p,0,dt/2.32);
 return state.p;
}
