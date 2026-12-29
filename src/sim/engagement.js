// Short-horizon steering for captains already manoeuvring under attack
// orders. Nothing here fires a weapon, changes damage or awards points.
import {D,clamp,dist,angle,direction,xy} from '../math.js';
import {rushTime} from '../game/breacher.js';
import {abilityArc,DEVICE_REACH} from './devices.js';
import {arc,deltaAim,danger,engaged,rangeToHull,reach,reefBetween,sideKey,sideOf,smokeBetween} from './world.js';

const aimed=u=>u.device==='manta'||u.device==='lance';
const charging=u=>u.device==='bastion'||u.device==='auger';
const bearingTime=(u,delta,limit)=>Math.max(0,Math.abs(delta)-limit)/(Math.max(1,u.s.turn)*D);
const ahead=(u,seconds)=>({x:u.x+u.vx*seconds,z:u.z+u.vz*seconds,h:u.h});

// Light pickets run across the approach. Their own turn radius and the
// opponent's closing speed decide when to turn out. A minelayer wants
// the pursuer in her wake; a carrier wants room to recover her aircraft.
const raiders=new Set(['swift','clipper','layer','weaver','revel']);
const tenders=new Set(['hive','roost','osprey','gull','skiff','lantern']);
export function screenRange(u){
 if(raiders.has(u.device))return reach(u)*.74;
 if(tenders.has(u.device))return Math.max(reach(u)*.91,Math.min(442,(DEVICE_REACH[u.device]||0)*.57));
 return 0;
}
export function screenPass(w,u,t,speed){
 const radius=screenRange(u);
 if(!radius||u.board||u.charge||u.watch?.flank?.cover||u.s.ram)return;
 const d=dist(u,t),bearing=direction(u,t),rel=angle(bearing-u.h);
 const carrier=tenders.has(u.device);
 const closing=u.speed*Math.cos(rel)-t.speed*Math.cos(bearing-t.h);
 const turnTime=clamp((Math.PI*.5-Math.abs(rel))/(u.s.turn*D*.8),0,15);
 const headroom=Math.max(0,closing)*turnTime*.67;
 const mine=(u.device==='layer'||u.device==='weaver')&&u.cool<=2;
 const bank=reach(u,sideOf(u,t));
 const wide=danger(u)<.49||carrier;
 const want=mine?Math.min(195,radius):wide?Math.max(radius,bank*.94):radius;
 if(d>want+Math.max(85,headroom))return;
 const side=Math.abs(rel)>.09?Math.sign(rel):u.preferred;
 const delta=clamp((want-d+headroom)/(want*.65),-.55,1);
 const arcOut=Math.PI*.5+delta*(wide?1.18:.92);
 const h=angle(bearing-side*arcOut);
 const slow=(carrier&&delta<.2)||(!wide&&closing>4&&d>bank&&turnTime>5);
 return {h,speed:speed*(slow?.68:1),intent:u.device==='lantern'?'侧翼瞭望':carrier?'留出起降水域':delta>.41?'拉开再战':mine?'引敌入伏':'侧翼掠射'};
}

// A bow gun can still be training after its cooldown has started. Only a
// delegated helm holds aim here. A manual helm can still turn and spoil it.
export function forwardPlan(w,u,t,speed){
 const gun=u.chase?.guns.find(g=>!g.fired);
 if(gun)return {h:direction(u,gun.target),speed,intent:'保持艏炮射线'};
 if(u.siege&&w.pending.some(q=>q.owner===u.id&&q.indirect)){
  const delta=angle(direction(u,u.siege.aim)-u.h),limit=(abilityArc(u,w)-4)*D;
  return {h:u.h+delta-clamp(delta,-limit,limit),speed,intent:'保持臼炮射界'};
 }
 if(u.board)return null;
 const d=dist(u,t),rel=angle(direction(u,t)-u.h);
 if(charging(u)&&!u.ramWait&&danger(u)>.36&&speed>1&&(u.cool<2||engaged(u,u.device))){
  const closing=speed*(u.device==='bastion'?1.886:1.69)-t.speed*Math.cos(t.h-direction(u,t));
  const eta=rangeToHull(u,t)/Math.max(1,closing);
  const aim=direction(u,ahead(t,Math.min(eta,8)));
  if(eta<rushTime(u.s)+6&&Math.abs(angle(aim-u.h))<.52&&d>24&&d<420&&!reefBetween(w,u,t,u.s.beam*.5)){
   return {h:aim,speed,intent:eta>rushTime(u.s)?'接近撞击航线':'瞄准撞击'};
  }
 }
 if(u.cool>2||d<93||!(aimed(u)||u.device==='mortar'))return null;
 const range=DEVICE_REACH[u.device],limit=abilityArc(u)*D;
 if(d>range+speed*4||u.device!=='mortar'&&reefBetween(w,u,t))return null;
 const side=sideOf(u,t);
 const bowETA=Math.max(u.cool,bearingTime(u,rel,limit),Math.max(0,d-range)/Math.max(speed,1));
 const sideETA=Math.max(u[sideKey(side)],bearingTime(u,deltaAim(u,t),arc(u,side)),Math.max(0,d-reach(u,side))/Math.max(speed,1));
 if(bowETA>sideETA+.2||bowETA>9)return null;
 const target=direction(u,ahead(t,Math.min(5,d/200+1)));
 if(u.device==='mortar'){
  // Turn just enough to keep a high-angle shot available. Once in range
  // the same ship may also have an open battery along its beam.
  const diff=angle(target-u.h),safe=limit-6*D;
  if(Math.abs(diff)<safe&&sideETA<2)return null;
  return {h:u.h+diff-clamp(diff,-safe,safe),speed:speed*(d<range*.74?.6:1),intent:'臼炮校射'};
 }
 return {h:target,speed,intent:'舰艏校射'};
}

// Estimate exposure along a candidate course using the opponent's observed
// heading. A reloading bank and a bow weapon get separate windows. A captain
// cannot predict later target orders, flight time or the actual damage.
export function exposure(w,u,t,course,speed){
 const seconds=clamp(dist(u,t)/Math.max(speed,6)*.33,3,9);
 const sweep=u.s.turn*D*seconds;
 const along=u.h+.5*clamp(angle(course-u.h),-sweep,sweep);
 const p=xy(u,speed*seconds,0,along),enemy=ahead(t,seconds);
 const r=dist(enemy,p),side=sideOf(enemy,p);
 const blocked=reefBetween(w,enemy,p)||smokeBetween(w,enemy,p);
 const margin=arc(t,side)-Math.abs(deltaAim(enemy,p,side));
 const beam=(!blocked&&r<reach(t,side)&&t[sideKey(side)]<seconds)?clamp(.5+margin/.46):0;
 const sector=abilityArc(t,w);
 if(sector>=180||r>DEVICE_REACH[t.device]||t.cool>seconds||(blocked&&t.device!=='mortar'))return beam;
 const facing=sector*D-Math.abs(angle(direction(enemy,p)-enemy.h));
 return beam+clamp(.5+facing/.36);
}
