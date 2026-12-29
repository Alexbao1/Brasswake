import {angle,clamp,coords,direction,dist,xy} from '../math.js';
import {sharesLayer} from '../game/airspace.js';
import {beak,angleOfBite,impactDepth,rushTime} from '../game/breacher.js';
import {intelLevel,located} from './battleIntel.js';
import {STEP,anchored,canSee,danger,diver,engaged,live,journal,rangeToHull,reach,reefBetween,sideOf,sight,spotted,waterSpeed,width} from './world.js';

// The fleet plot may show a contact observed by another ship. A pilot
// about to put a bow through it, or to clear that lane, needs a local fix.
export function watchLane(w,u,t){
 if(!t||!canSee(w,u,t,true))return false;
 const d=dist(u,t);
 return d<=sight(w,u)&&(u.team===t.team||!engaged(t,'vigil')||d<=117);
}

// An explicit attack is a helm order, not a hit roll. It never grants the
// victim's coordinates outside normal vision, or immunity from friendly fire.
export function chargeError(w,u,t){
 if(w.rules<10)return '旧战局不支持冲撞令';
 if(!u||u.disabled||anchored(u)||diver(u))return '本舰目前不能冲撞';
 if(!t||u.team===t.team||t.disabled||!located(intelLevel(w,t)))return '先选中看得见的敌舰';
 if((u.s.lift||t.s.lift)&&!sharesLayer(u,t))return '两船不在同一高度';
 if(reefBetween(w,u,t,width(u)*.55))return '航线上有礁石';
 if(!watchLane(w,u,t))return '本舰看不清目标，靠近或等烟散';
 return '';
}

// Intercept the current track. A target which turns, a slow helm or an
// upwind tack can still spoil the run. A beak shortens the approach.
export function bowRun(u,t,speed){
 const vx=t.vx||0,vz=t.vz||0,d=dist(u,t);
 const arm=impactDepth(u.s);
 const v=Math.max(1,.65*Math.max(0,u.speed)+.35*speed);
 let seconds=Math.max(0,(d-arm)/v);
 for(let i=0;i<3;i++){
  const horizon=clamp(seconds,0,16);
  const span=Math.hypot(t.x+vx*horizon-u.x,t.z+vz*horizon-u.z);
  seconds=Math.max(0,(span-arm)/v);
 }
 const dt=Math.min(16,seconds);
 const p={x:t.x+dt*vx,z:t.z+dt*vz},h=direction(u,p);
 const closing=(u.vx-vx)*Math.cos(h)+(u.vz-vz)*Math.sin(h);
 return {h,p,closing,seconds,angle:angle(h-u.h),gap:rangeToHull(u,t)};
}
export function beginCharge(w,u,t){
 Object.assign(u,{charge:{target:t.id,tick:w.tick,best:dist(u,t)},guide:0,escort:0,board:0,
  attack:t.id,focus:t.id,auto:true,hold:false,path:[],throttle:1,goal:null});
 journal(w,'「'+u.name+'」接令冲撞 · '+(beak(u.s)?'对准后可发动舰技':'本舰也会受损'),u.team,u.id);
}
export function endCharge(u,w,reason){
 if(!u.charge)return;
 delete u.charge;
 u.auto=w.rules>=12&&u.team===1;u.attack=0;u.holdHeading=u.h;u.goal=null;
 if(reason)journal(w,'「'+u.name+'」'+reason+'，继续直航',u.team,u.id);
}
export function chargeOrder(w,u){
 const q=u.charge,t=live(w,q.target);
 if(!t||chargeError(w,u,t)){
  endCharge(u,w,'冲撞路线中断');
  return;
 }
 const d=dist(u,t);
 q.best=Math.min(q.best,d);
 if((w.tick-q.tick)*STEP>65||q.best<.75*(u.s.length+t.s.length)&&d>q.best+12){
  endCharge(u,w,'错过冲撞窗口');
  return;
 }
 const speed=waterSpeed(w,u),run=bowRun(u,t,speed);
 const ahead=Math.abs(run.angle)<angleOfBite;
 return {h:run.h,speed,intent:ahead?'冲撞 · 加速逼近':'冲撞 · 调整艏向'};
}

// A bow drive pays its full cooldown even when it misses. A captain
// commits only if the time on boost can reach a visible target. The stone
// prow will lock the wheel, so tolerate less alignment error than the auger.
export function readyToRush(w,u,t){
 if(!t||u.ramWait>0||u.board||u.watch?.flank?.cover||danger(u)<.36||!spotted(w,t,u.team)||!watchLane(w,u,t))return false;
 if((u.s.lift||t.s.lift)&&!sharesLayer(u,t))return false;
 const speed=waterSpeed(w,u),run=bowRun(u,t,speed);
 const locked=u.device==='bastion';
 const allowance=Math.atan2(width(t)*.55+6,Math.max(1,run.gap));
 if(Math.abs(run.angle)>(locked?clamp(allowance,.08,.31):.39))return false;
 if(run.gap<2||reefBetween(w,u,run.p,width(u)*.62))return false;
 const duration=rushTime(u.s);
 // Do not assume the nose can jump straight to sprint speed.
 const speedUp=Math.min(speed*(locked?1.886:1.69),Math.max(0,u.speed)+speed*.083*duration);
 const along=(t.vx||0)*Math.cos(run.h)+(t.vz||0)*Math.sin(run.h);
 return (speedUp-along)*(duration+.5)>=run.gap;
}

// Captains ordered to focus one enemy should not all sail to its centre.
// An assigned flank remains on the same side for the whole engagement.
export function flankPlan(w,u,t,speed){
 const lane=u.watch?.flank;
 if(!lane||lane.target!==t.id||u.board||u.charge||!lane.cover&&beak(u.s))return;
 const flag=live(w,lane.flag);
 if(!flag||!watchLane(w,u,t))return;
 const axis=direction(flag,t),bank=reach(u,sideOf(u,t));
 const line=coords(flag,u,axis);
 const span=clamp(bank*.37,83,189)+Math.min(2,lane.row)*42;
 // Once clear of the keel, turn out to bring a loaded broadside to bear.
 // Merely steaming to an offset waypoint leaves the target ahead of both
 // batteries until after a fast flagship has already struck.
 if(lane.cover&&line.r*lane.side>width(flag)+width(u)+6&&dist(u,t)<bank*1.08&&dist(u,t)>83){
  const h=angle(direction(u,t)+lane.side*Math.PI*.5);
  const p=xy(u,clamp(speed*6,60,140),0,h);
  if(Math.max(Math.abs(p.x),Math.abs(p.z))<=w.bound-45&&!reefBetween(w,u,p,width(u)+9))
   return {h,speed:speed*.81,intent:'让路 · 链弹掩护'};
 }
 if(line.r*lane.side>=span*.75||dist(u,t)<83)return;
 const p=xy(t,-Math.min(156,bank*.37),span*lane.side,axis);
 if(Math.max(Math.abs(p.x),Math.abs(p.z))>w.bound-45||reefBetween(w,u,p,width(u)+9))return;
 return {h:direction(u,p),speed:speed*(Math.abs(line.r)>span?.55:.92),
  intent:lane.cover?'让开冲撞航路':lane.side>0?'右路包抄':'左路包抄'};
}
