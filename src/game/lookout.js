// The watch has its own sighting distances. Drawing an icon or pressing a
// button is never the condition that turns a close pass into a battle.
import {clamp,dist,direction,angle,xy,pickBy,sqdist} from '../math.js';
import {bounds} from './archipelago.js';
import {raidersFor,patrolPose,patrolAt,clear,open} from './pilotage.js';
import {tracksFor,formationTurn,patrolFrame,closestPhase} from './patrolRoutes.js';
import {breakAway,returnToStation} from './patrolReturn.js';
import {advanceDrive,pilotHelm} from '../sim/navalMotion.js';
import {sightRange,markContact,observer} from './survey.js';

import {weatherField,poorVisibility,advanceWeather} from './weather.js';
export {fronts,phenomenon} from './weather.js';
export const seaEvents={
 set:{name:'流带横过航路',text:'潮流增强，直航会偏离原定航线。离开流带后可观测校位。'},
 fog:{name:'雾线压低',text:'雾中瞭望距离缩短，无法观日。放慢速度，等各船回旗再收队。'},
 wind:{name:'暴雨卷过甲板',text:'看不清日月了。收些帆，盯好罗盘和僚舰，等雨过去再量船位。'}
};
export const weatherAt=c=>weatherField(c).zone?.kind||'';
export const fogAt=c=>poorVisibility(weatherAt(c));
export const readWeather=advanceWeather;
export function closeApproach(n,p,limit=122){
 let min=Infinity,ship=0,enemy=0;
 for(let i=0;i<n.fleet.length;i++)for(let j=0;j<p.types.length;j++){
  const u=n.fleet[i],b=patrolPose(p,j);
  if(Math.abs(u.x-b.x)>limit||Math.abs(u.z-b.z)>limit)continue;
  const d=dist(u,b);
  if(d<min&&clear(u,b,3)){min=d;ship=i;enemy=j}
 }
 return min<=limit?{range:min,ship,enemy}:null;
}
export function forcedContact(c,p){
 const n=c.cruise;
 if(!n?.underway||dist(n.fleet[0],p)>820)return false;
 return !!closeApproach(n,p,115);
}
// A raider can lead the ship it sees, but cannot steer on a ship hidden by
// an island or fog. Continue briefly to the last report, then resume duty.
function remember(n,w,u){
 w.last=n.time;
 w.goal={x:u.x,z:u.z};
}
const onChart=(p,pad)=>p.x>=bounds.left+pad&&p.x<=bounds.right-pad&&
 p.z>=bounds.top+pad&&p.z<=bounds.bottom-pad;
const safeRun=(w,q,pad)=>onChart(q,pad)&&clear(w,q,pad);
const inSector=(u,route,reach)=>u.x>=route.left-reach&&u.x<=route.right+reach&&
 u.z>=route.top-reach&&u.z<=route.bottom+reach;
// A legacy save can have a clear keel but lack room to swing the
// *whole* squadron. Only in that case may it creep straight out of
// the exclusion disc, checking every individual swept hull instead.
function clearFile(route,from,to){
 for(const {f,r,hull} of route.slots){
  if(!safeRun(xy(from,f,r),xy(to,f,r),hull.length*.5))return false;
 }
 return true;
}
function clearOldBank(route,w,dt){
 const reach=route.pad+48;
 let demand=0;
 for(const d of [reach,-reach,35,-35]){
  const end={...xy(w,d),h:w.h};
  if(clearFile(route,w,end)){
   demand=Math.sign(d)*Math.min(2.6,route.speed*.48);break;
  }
 }
 escortHelm(route,w,null,demand,dt,true);
}
function escortHelm(route,w,h,demand,dt,narrow=false){
 const s=route.slots[0].hull,start=w.h,old=w.rudder||0;
 const speed=Math.min(demand,route.rush);
 const curve=w.speed>.05?old/w.speed:0;
 const error=h==null?0:Math.abs(angle(h-w.h));
 const helm=h==null?0:pilotHelm(w,s,h-old*Math.abs(old)*route.pad*.9);
 const order=speed*(1-.34*clamp((error-.35)/1.6));
 advanceDrive(w,s,{speed:order,helm},dt);
 // A wide screen cannot turn at the cutter's bare-hull rate. Keep the
 // farthest station's transverse acceleration and speed in bounds.
 formationTurn(route,w,curve,dt);
 w.h=angle(start+w.rudder*dt);
 const next=xy(w,w.speed*dt);
 const safe=narrow?clearFile(route,{x:w.x,z:w.z,h:start},{...next,h:w.h}):
  onChart(next,route.pad)&&open(next,route.pad);
 if(safe){
  w.x=next.x;w.z=next.z;
 }else{w.speed=0;w.rudder=0;w.h=start}
}
// Darkening the flagship changes the patrol's lookout, not the player's
// own horizon. A lit escort can still be followed. At the battle's 117 m
// visual limit even a darkened hull is visible.
function patrolTarget(v,p,reach,nearest){
 const {n}=v;
 const seen=nearest??observer(n,p,reach);
 if(seen.spotter!==0||seen.range<=117||!(n.deck?.active>0)||v.info[0].trait.device!=='vigil')return seen;
 const other=observer({fleet:n.fleet.slice(1)},p,reach);
 if(other.spotter>=0)other.spotter++;
 return other;
}
function chase(v,route,w,dt,visibility){
 const {n}=v;
 if(w.join!=null&&returnToStation(route,n,w))return;
 const fresh=w.since==null;
 w.since??=w.last??Math.max(0,n.time-dt);
 const {spotter,range}=patrolTarget(v,w,visibility);
 const target=n.fleet[spotter];
 if(target)remember(n,w,target);
 const ahead=clamp(w.speed*27,155,315)+route.pad*1.5;
 const timeUp=n.time-w.since>=route.leash;
 const lost=!w.goal||n.time-w.last>14||!target&&dist(w,w.goal)<45;
 const blocked=!safeRun(w,xy(w,ahead),route.pad+55);
 if(lost||timeUp||blocked){
  if(blocked&&(!onChart(w,route.pad)||!open(w,route.pad))){
   clearOldBank(route,w,dt);return;
  }
  // A saved watch may already be bow-on to a rock. Once backing,
  // wait for a full turning lane before going ahead again. The drive
  // still has to run down and reverse, with all ships in the same file.
  const braking=Math.max(83,6*w.speed+47,route.pad*.5);
  if(blocked&&(w.speed<0||w.shaft<0||!safeRun(w,xy(w,braking),route.pad+8))&&
     safeRun(w,xy(w,-65),route.pad)){
   escortHelm(route,w,null,-Math.min(2.8,route.speed*.45),dt);return;
  }
  const knot=pickBy(route.points,q=>sqdist(q,w));
  const remote=sqdist(knot,w)>7000**2;
  // Ease off the hard-over helm before planning the tangent. Try at
  // most once per sea second if the first arc is closed by a headland.
  const due=fresh||Math.floor(n.time)>Math.floor(n.time-dt);
  const steady=Math.abs(w.rudder||0)<route.turn*.22&&w.speed>=route.speed*.55&&w.speed<=route.speed+1.15;
  if(!remote&&due&&(steady||blocked)&&breakAway(route,w,Math.max(w.since,n.time-dt))){
   returnToStation(route,n,w);return;
  }
  if(!remote&&!blocked&&(!steady||!due)){
   escortHelm(route,w,null,route.speed,dt);return;
  }
  // The one-second planning cadence must not centre the helm between
  // ticks on a long approach from a legacy watch outside the sector.
  const goal=remote?knot:patrolFrame(route,closestPhase(route,w));
  const home=direction(w,goal);
  let aim=home;
  for(const delta of [0,.64,-.64,1.28,-1.28,1.95,-1.95,Math.PI]){
   const q=xy(w,ahead,0,home+delta);
   if(safeRun(w,q,route.pad+12)){aim=home+delta;break}
  }
  escortHelm(route,w,aim,route.speed,dt);return;
 }
 // A visible float can draw an investigating patrol off the projected
 // course, never past a solid coast, a recall order or a physical contact.
 const buoy=n.decoy;
 if(buoy&&w.since<=buoy.until-8+1e-7&&dist(w,buoy)<Math.min(620,visibility)&&
    dist(w,buoy)>18&&clear(w,buoy,2)){
  escortHelm(route,w,direction(w,buoy),route.speed,dt);return;
 }
 const lead=target?Math.min(15,range*.022):0;
 const aim=target?{x:target.x+(target.vx||0)*lead,z:target.z+(target.vz||0)*lead}:w.goal;
 escortHelm(route,w,direction(w,aim),route.rush,dt);
}
// The admiral may ask for acceleration again after a report. The
// closest threatened ship sets the limit, not just the flagship's range.
// Predict a short crossing using both ships' actual ground velocity.
export function closingWatch(n,p){
 let cap=16,nearest=Infinity,ship=0,closing=0;
 for(let j=0;j<p.types.length;j++){
  const enemy=patrolPose(p,j);
  const ex=Math.cos(enemy.h)*enemy.speed,ez=Math.sin(enemy.h)*enemy.speed;
  for(let i=0;i<n.fleet.length;i++){
   const u=n.fleet[i],dx=enemy.x-u.x,dz=enemy.z-u.z,d=Math.hypot(dx,dz);
   if(d>=1400||!clear(u,enemy,2))continue;
   const vx=ex-(u.vx||0),vz=ez-(u.vz||0);
   const dot=dx*vx+dz*vz;
   const t=clamp(-dot/(vx*vx+vz*vz||1),0,18);
   const future=Math.hypot(dx+vx*t,dz+vz*t);
   if(d<=222||future<197)cap=1;
   else if(d<=656||future<528)cap=Math.min(cap,4);
   if(d<nearest){nearest=d;ship=i;closing=-dot/Math.max(d,1)}
  }
 }
 return {cap,nearest,ship,closing,id:p.id};
}
// The return value is a hard interruption. Higher time factors break their
// substep loop here, before the next frame or any further helm input.
export function watchForShips(v,dt){
 const {n,lead:o,c}=v;
 v.contact=null;
 const visibility=sightRange(poorVisibility(v.weather));
 for(const r of raidersFor(n)){
  if(n.respite[r.id]>c.day)continue;
  const route=tracksFor(n)[r.id],watch=n.pursuit[r.id];
  // Broad phase uses the entire patrol corridor, not the old rumour.
  if(!watch&&!n.fleet.some(u=>inSector(u,route,1400))){
   if(n.seen[r.id]!=null)delete n.seen[r.id];
   continue;
  }
  if(watch)chase(v,route,watch,dt,visibility);
  const p=patrolAt(n,r),pursuing=n.pursuit[r.id];
  if(n.fleet.every(u=>Math.abs(u.x-p.x)>1400||Math.abs(u.z-p.z)>1400)){
   if(n.seen[r.id]!=null&&(!pursuing||pursuing.join!=null))delete n.seen[r.id];
   continue;
  }
  const runner=r.id===0&&n.passage?.bay;
  // Allow time for the launch to clear the deck and for the captain to
  // compare the two lights. Sailing up to a black flag still risks contact.
  if(runner&&!watch&&dist(o,p)>350&&
    (!Number.isFinite(n.passage.haul)||n.time-n.passage.haul<22))continue;
  const near=closeApproach(n,p,115);
  if(near){
   markContact(n,p);
   if(runner&&c.tide?.lifted)c.tide.sawChaser=true;
   if(dist(o,p)<=820){v.forced=r.id;return true}
   // An isolated escort may be fired on beyond the admiral's horizon.
   // She signals for help, without transporting the whole convoy there.
   const u=n.fleet[near.ship];
   if(n.time>(u.hitAt??-60)+15){
    u.hitAt=n.time;
    const hull=v.vessels[near.ship];
    hull.health=Math.min(hull.health,Math.max(.26,hull.health-.028));
    n.report={id:r.id,ship:near.ship,enemy:near.enemy,at:n.time,isolated:true};
    return true;
   }
  }
  const seen=observer(n,p,1260),{range,spotter}=seen;
  if(range>visibility){
   // Do not report the same vessel every four minutes in a continuous
   // pursuit. Require actual separation before another sighting.
   if(range>1250&&(!pursuing||pursuing.join!=null)&&n.seen[r.id]!=null&&
      n.fleet.every(u=>dist(u,p)>1250))delete n.seen[r.id];
   continue;
  }
  markContact(n,p);
  const contact=closingWatch(n,p);
  if(!v.contact||contact.cap<v.contact.cap||contact.cap===v.contact.cap&&contact.nearest<v.contact.nearest)v.contact=contact;
  if(contact.cap===1)v.threat=true;
  const limit=runner?visibility:r.local?405:642;
  if(runner&&c.tide?.lifted)c.tide.sawChaser=true;
  const target=!pursuing&&range<limit&&patrolTarget(v,p,visibility,seen);
  if(target&&target.range<limit){
   const w=n.pursuit[r.id]={x:p.x,z:p.z,h:p.h,speed:p.speed,rudder:p.yaw,shaft:p.speed,since:n.time};
   remember(n,w,n.fleet[target.spotter]);
  }
  if(n.seen[r.id]!=null)continue;
  n.seen[r.id]=n.time;
  n.report={id:r.id,ship:spotter,at:n.time};
  return true;
 }
 return false;
}
export function acknowledge(n){n.report=null}
