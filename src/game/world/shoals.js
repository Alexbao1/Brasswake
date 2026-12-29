// Called after propulsion and before solid hull contacts. The outer
// harbour, its pier, the meal barge and the chart boundary remain owned by
// shiphandling. This layer changes neither the survey nor the course.
import {clamp} from '../../math.js';
import {clear} from '../pilotage.js';
import {shores,localPoint,QUAY_EDGE} from '../archipelago.js';
import {nearShelf,reefSight,sounding} from './shoalField.js';

// No draft is stored on the registry. Use moulded dimensions and the
// current fraction of hold space occupied, in the same units as the keel.
export function shipDraft(s){
 return clamp(.55+.126*s.beam+.009*s.length+clamp(s.lading||0)*(.44+.025*s.beam),1.42,5.35);
}
export function keelSounding(p,s){
 return sounding(p,Math.cos(p.h),Math.sin(p.h),Math.max(0,(s.length-s.beam)*.5),s.beam*.5);
}
// The formation planner tries several water positions. Reserve full-load
// clearance here even if the berth order was made before loading cargo.
export function afloatAt(p,s,h=p.h){
 const bed=keelSounding({x:p.x,z:p.z,h},s);
 return !bed||bed.depth>shipDraft({...s,lading:1})+1.8;
}
// Looking through a quay would report the island behind it. The harbour
// lookout already calls that obstruction. Stop sounding at the fenders.
function beforeQuay(p,ux,uz,reach,beam,bow){
 for(const land of shores){
  if(Math.abs(p.x-land.x)>reach+540||Math.abs(p.z-land.z)>reach+540)continue;
  const q=localPoint(land,p),c=Math.cos(land.yaw),s=Math.sin(land.yaw);
  const dz=uz*c-ux*s;
  if(dz>=-1e-6||q.z<land.r+QUAY_EDGE)continue;
  const d=(land.r+QUAY_EDGE-q.z)/dz;
  if(d>reach+bow+beam||Math.abs(q.x+(ux*c+uz*s)*d)>62+beam)continue;
  return Math.min(reach,Math.max(0,d-bow-beam));
 }
 return reach;
}
const inContact=(margin,latched)=>margin<=.001||latched!=null&&margin<=.18;

function ahead(p,s,draft,weather,identify=false){
 const speed=Math.hypot(p.vx,p.vz);
 if(!(speed>.65)||p.anchored||p.warp)return null;
 // Sweep the actual course over ground, including backing and slip.
 const ux=p.vx/speed,uz=p.vz/speed,half=Math.max(0,(s.length-s.beam)*.5);
 const alignment=Math.min(1,Math.abs(ux*Math.cos(p.h)+uz*Math.sin(p.h)));
 const beam=s.beam*.5+half*Math.sqrt(1-alignment*alignment);
 const bow=half*alignment;
 // Leave space for the leading edge of the keel and the 6 m isobath.
 // A lookout cannot see beyond the spray even if the run-out is longer.
 const limit=Math.min(720,reefSight(weather)-bow-beam-38);
 const reach=clamp(speed*42+s.length*1.35,Math.max(100,s.length*2),limit);
 const hitAt=d=>{
  const center={x:p.x+ux*(d*.5+bow),z:p.z+uz*(d*.5+bow)};
  const hit=sounding(center,ux,uz,d*.5,beam,true);
  return hit&&hit.depth<=draft+.5?hit:null;
 };
 let lo=0,hi=beforeQuay(p,ux,uz,reach,beam,bow);
 let hit=hi>0?hitAt(hi):null;
 // The deepest intrusion may be sand behind a projecting reef. Only the
 // spoken warning needs the first obstruction. The clock just needs a hit.
 if(hit&&identify)while(hi-lo>1.5){
  const mid=(lo+hi)*.5,first=hitAt(mid);
  if(first){hi=mid;hit=first}
  else lo=mid;
 }
 return hit;
}

export function bottomWatch(v,i=0){
 const p=v?.n?.fleet?.[i],s=v?.info?.[i];
 if(!p||!s||!nearShelf(p))return null;
 const draft=shipDraft(s),here=keelSounding(p,s);
 const margin=here?here.depth-draft:Infinity;
 const grounded=inContact(margin,v.bumps?.['bottom:'+i]),shallow=margin<=1.8;
 const hit=shallow?here:ahead(p,s,draft,v.weather,true);
 if(!hit)return null;
 const reef=hit.kind==='reef';
 const stage=grounded?'aground':shallow?'shoal':'ahead';
 let title,hint;
 if(grounded){
  title=reef?'龙骨触礁':'船底搁浅';
  hint=p.warp>0?'小艇正在往深水拉。':v.n.anchor!=='up'?'先按 Z 起锚，再放艇拉离。':
   v.n.job?'等甲板收工，再按 U 放艇。':'按 X 收速，停稳后按 U 放艇拉离。';
 }else if(shallow){
  title=reef?'礁石贴底':'水底渐浅';
  hint=p.warp>0?'等小艇把船拉出浅水。':'减速，往深色水面转。';
 }else{
  const c=Math.cos(p.h),s=Math.sin(p.h);
  const forward=p.vx*c+p.vz*s,across=p.vz*c-p.vx*s;
  const side=Math.abs(across)>Math.abs(forward)?across<0?'左舷':'右舷':forward<0?'船尾':'前方';
  title=side+(reef?'有暗礁':'有浅滩');
  hint=hit.marked?'绕开红黑双球标，标下有礁。':hit.knuckle?'避开碎白浪，趁有船速转向。':
   reef?'离岩岸远些，趁有船速转向。':'绕开浅色水带，提早减速。';
 }
 // A lookout can call the water ahead, never its unmeasured depth.
 return {stage,kind:hit.kind,title,hint,draft,depth:here?.depth??null};
}

// A stuck keel can have a second stone immediately behind it. Test the
// line of the tow against the same hull before accepting a cross-pull.
function pullDirection(p,s,bed){
 const depth=(x,z,d)=>keelSounding({x:p.x+x*d,z:p.z+z*d,h:p.h},s)?.depth??9;
 const {nx,nz}=bed;
 if(depth(nx,nz,5)>bed.depth&&depth(nx,nz,19)>bed.depth+1)return bed;
 let best=-Infinity,dir=bed;
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6,x=Math.cos(a),z=Math.sin(a);
  const first=depth(x,z,5),last=depth(x,z,19);
  const gain=first*2+last+.2*(x*nx+z*nz);
  if(first>=bed.depth-.001&&gain>best){best=gain;dir={nx:x,nz:z}}
 }
 return dir;
}

// Keep a boat and its line clear of the other ships even if the pilot
// changes their station during a haul. Reserve the whole run at launch.
function clearOfShips(v,i,h,run){
 const {fleet}=v.n,p=fleet[i],nx=Math.cos(h),nz=Math.sin(h);
 for(let j=0;j<fleet.length;j++)if(i!==j){
  const x=fleet[j].x-p.x,z=fleet[j].z-p.z;
  const along=clamp(x*nx+z*nz,0,run);
  if(Math.hypot(x-nx*along,z-nz*along)<(v.info[i].length+v.info[j].length)*.5+5)return false;
 }
 return true;
}
function clearHaul(p,s,bed,h){
 const nx=Math.cos(h),nz=Math.sin(h),half=(s.length-s.beam)*.5;
 const x=half*Math.cos(p.h),z=half*Math.sin(p.h);
 let depth=bed.depth;
 for(let d=3;d<=33;d+=5){
  const q={x:p.x+d*nx,z:p.z+d*nz,h:p.h};
  const next=keelSounding(q,s)?.depth??9;
  if(next<depth-.05||!clear({x:q.x-x,z:q.z-z},{x:q.x+x,z:q.z+z},s.beam*.5))return false;
  depth=next;
 }
 return depth>bed.depth+.5;
}

// An escort has no player at its wheel to press U. Only during an active
// pilot passage, after six seconds without progress, let its own crew put
// out a boat. The station controller still handles fenders and open water.
// Do not mutate its cached steering order. Timers survive a save at sea.
export function escortRelease(v,i,order){
 const {n,bumps}=v,ground='bottom:'+i,start='haul:'+i,wait='stuck:'+i;
 if(!i||bumps[ground]==null&&bumps[start]==null&&bumps[wait]==null)return order;
 const p=n.fleet[i],s=v.info[i],line='tow:'+i;
 const stop=()=>{
  if(bumps[start]!=null){delete bumps[start];p.warp=0}
  delete bumps[wait];return order;
 };
 if(!n.path.length||n.anchor!=='up'||n.job||v.avoid?.[i]||order.pass||
    order.warp||order.pinned!=null||order.anchor||order.lock)return stop();
 if(bumps[start]==null){
  if(bumps[ground]==null||Math.abs(p.speed)>.42||Math.hypot(p.vx,p.vz)>.7)return stop();
  bumps[wait]??=n.time;
  if(n.time-bumps[wait]<6)return order;
  const bed=keelSounding(p,s);
  if(!bed||bed.depth>shipDraft(s)+.18)return stop();
  const dir=pullDirection(p,s,bed),h=Math.atan2(dir.nz,dir.nx);
  if(!clearOfShips(v,i,h,33)||!clearHaul(p,s,bed,h))return stop();
  bumps[line]=h;bumps[start]=n.time;delete bumps[wait];
 }
 const elapsed=n.time-bumps[start],left=32-elapsed;
 if(elapsed<0||bumps[line]==null)return stop();
 if(left<=0){
  // With the bow still facing the bank, full canvas here would drive
  // her straight back on. Ease round under the regular pilot's helm.
  p.warp=0;
  if(left> -27&&Math.cos(p.h-bumps[line])<.22&&order.speed>0){
   return {...order,speed:Math.min(2.35,order.speed),tender:true,towSpeed:2.35};
  }
  return stop();
 }
 if(!clearOfShips(v,i,bumps[line],Math.min(33,left*1.1)))return stop();
 p.warp=left;
 return {speed:0,helm:0,lock:true,warp:1.1*clamp(Math.min(elapsed,left)/3)};
}

function strike(v,i,force){
 const {n}=v,ship=v.vessels[i];
 // Shared type and cooldown with a solid shore on old charts. A reef
 // stays latched until the keel has actually moved back into deeper water.
 const id=i+':-1';
 if(force<.82||(v.bumps[id]??-99)>n.time-2.8)return;
 v.bumps[id]=n.time;
 n.impacts++;n.lastImpact={at:n.time,i,j:-1,kind:'触礁',force};
 const damage=clamp((force-.68)*.0056,0,.09);
 ship.health=Math.min(ship.health,Math.max(.26,ship.health-damage));
 v.slow=true;
}

export function feelBottom(v,i,dt){
 const {n,info,bumps}=v,p=n.fleet[i],s=info[i];
 const key='bottom:'+i,tow='tow:'+i,pull=p.warpSpeed||0;
 if(!pull&&bumps[tow]!=null&&bumps['haul:'+i]==null)delete bumps[tow];
 if(!nearShelf(p)){
  if(bumps[key]!=null)delete bumps[key];
  return;
 }
 const draft=shipDraft(s),bed=keelSounding(p,s);
 const margin=bed?bed.depth-draft:Infinity;
 // A light line can be led off either quarter. Keep the chosen direction
 // until the crew finish, otherwise a grounded stern is dragged back in
 // as soon as the keel first clears. The numeric bearing survives a save.
 if(!p.anchored&&pull>0&&(bumps[tow]!=null||bumps[key]!=null||margin<=.001)){
  let h=bumps[tow];
  if(bed&&(h==null||margin<=.001&&Math.cos(h)*bed.nx+Math.sin(h)*bed.nz<-.01)){
   const d=pullDirection(p,s,bed);
   h=bumps[tow]=Math.atan2(d.nz,d.nx);
  }
  if(h!=null){
   const vx=Math.cos(h)*pull,vz=Math.sin(h)*pull;
   p.x+=(vx-p.vx)*dt;p.z+=(vz-p.vz)*dt;
   p.vx=vx;p.vz=vz;
   return;
  }
 }
 if(margin>1.8){
  if(bumps[key]!=null)delete bumps[key];
  if(!i&&!n.path.length&&ahead(p,s,draft,v.weather))v.slow=true;
  return;
 }
 if(!i&&Math.abs(p.speed)>1)v.slow=true;
 const {nx,nz}=bed;
 const inward=Math.max(0,-p.vx*nx-p.vz*nz);
 if(margin<=.001){
  if(bumps[key]==null){
   bumps[key]=n.time;
   // Only a crossing can strike. A legacy chart may already have the
   // keel inside a newly surveyed shoal when the voyage is reopened.
   if(bed.kind==='reef'&&margin+inward*dt*bed.rise>=-.02)strike(v,i,inward);
  }
  if(!i)v.obstructed=true;
 }
 if(p.anchored)return;
 // A grounded keel resists the little eddies that would otherwise lift it
 // off and land it again every second. The launch, backing out under power
 // and a strong current can all break that static friction.
 if(!pull&&bumps[key]!=null&&margin<=.18&&Math.abs(p.speed)<.42&&
    p.speed*(Math.cos(p.h)*nx+Math.sin(p.h)*nz)<=1e-6&&Math.hypot(p.vx,p.vz)<1.1){
  p.x-=p.vx*dt;p.z-=p.vz*dt;
  p.vx=p.vz=p.speed=p.sway=0;
  return;
 }
 if(!inward)return;
 if(margin>0){
  // A soft shoal drags earlier than rock. The effect integrates over
  // seconds, not frames. No penalty to an outward leg or open-water speed.
  p.speed*=Math.exp(-dt*(bed.kind==='sand'?.39:.073)*(1-margin/1.8)**2);
  return;
 }
 // Cancel only inward movement. Sliding and backing out remain possible,
 // with no snap to an arbitrary safe point when an old save is loaded.
 const drag=Math.exp(-dt*1.52);
 const vx=(p.vx+inward*nx)*drag,vz=(p.vz+inward*nz)*drag;
 // Keep the part of the last step that was still afloat. Otherwise the
 // bow can stop just short of the bank and the release cue blinks off.
 const free=Math.max(0,inward*dt+margin/bed.rise);
 p.x+=(vx-p.vx)*dt-free*nx;p.z+=(vz-p.vz)*dt-free*nz;
 p.vx=vx;p.vz=vz;
 if(p.speed*(Math.cos(p.h)*nx+Math.sin(p.h)*nz)<0)p.speed=0;
 else p.speed*=drag;
 p.sway=(p.sway||0)*drag;
}
