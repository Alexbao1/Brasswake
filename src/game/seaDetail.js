// The ship index is stable for an underway cruise. A pennant passes the
// order only after a reply. No position, speed or cargo is set by the flag.
import {angle,clamp,dist,direction,xy} from '../math.js';
import {group,free} from './company.js';
import {cacheAt,chartObjects,clear,radius,open} from './pilotage.js';
import {salvageError,startSalvage,still} from './roadstead.js';
import {captainOf,watchAt} from './captains.js';
import {replyTime} from './deckCrew.js';
import {seaHelm} from '../sim/navalMotion.js';
import {setCanvas} from './sailing.js';

export const detailNames={press:'加速跟上',retire:'撤回护航',lift:'靠近打捞'};
export function detailTarget(c){
 const n=c.cruise;
 if(!n?.underway||n.anchor!=='down'||!still(n)||n.job||c.battle||c.encounter||!free(c))return null;
 return chartObjects(c).filter(p=>p.kind==='cache'&&(p.spoils||n.survey?.finds.includes(p.id))
  &&dist(n.fleet[0],p)<=radius(p)).sort((a,b)=>dist(n.fleet[0],a)-dist(n.fleet[0],b))[0]||null;
}
export function validDetail(n){
 const q=n.detail;
 return !q||!!(n.underway&&!n.signal&&Object.hasOwn(detailNames,q.kind)&&Number.isFinite(q.at)&&q.at>=0&&q.at<=n.time&&
  Number.isFinite(q.delay)&&q.delay>0&&q.delay<=180&&(q.go===null||Number.isFinite(q.go)&&q.go<=n.time&&q.go>=q.at+q.delay-1e-6)&&
  Number.isInteger(q.worker)&&n.fleet.length>1&&(q.kind==='lift'?
   q.worker>0&&q.worker<n.fleet.length&&n.anchor==='down'&&Number.isInteger(q.id)&&q.id>=0&&
   cacheAt(n,q.id)&&!n.collected.includes(q.id)&&(!n.job||n.job.kind==='lift'&&n.job.id===q.id&&n.job.worker===q.worker):
   q.worker===0&&q.id===-1));
}
export function dispatch(c,kind,worker=0,fog=false){
 const n=c.cruise;
 if(!n?.underway||n.detail||n.job||n.signal||n.report||n.fleet.length<2||c.battle||c.encounter||
    !Object.hasOwn(detailNames,kind)||!Number.isInteger(worker)||worker<0||worker>=n.fleet.length)return '先收回正在用的信号旗。';
 const lifting=kind==='lift',p=lifting&&detailTarget(c);
 if(lifting&&!p)return '先把旗舰停在浮货旁，抛锚，留出空舱。';
 if(lifting&&!worker)return startSalvage(c,p.id,0);
 if(!lifting&&n.anchor!=='up')return '起锚后再发航行令。';
 const ships=group(c),selected=lifting?[worker]:ships.slice(1).map((_,i)=>i+1);
 const reach=fog?480:1450;
 let delay=0;
 for(const i of selected){
  const u=n.fleet[i],d=dist(n.fleet[0],u);
  if(d>reach||!clear(n.fleet[0],u,1))return ships[i].name+'看不清旗号。先靠近些。';
  const officer=captainOf(watchAt(c,ships[i].id).captain);
  delay=Math.max(delay,(1.4+officer.reply+d/156+(fog?1.8:0))*replyTime(ships[0],ships[i]));
 }
 n.detail={kind,worker:lifting?worker:0,id:lifting?p.id:-1,at:n.time,delay:Math.ceil(delay*10)/10,go:null};
 return '';
}
export function lowerDetail(n){
 const q=n.detail;
 if(!q||q.go!=null)return '没有待发的旗令。';
 if(n.time-q.at+1e-6<q.delay)return '还没收到回旗。';
 q.go=n.time;return '';
}
export function withdrawDetail(n){
 if(n.detail?.kind==='lift'&&n.job?.kind==='lift')n.job=null;
 delete n.detail;
}
export function detailStep(v){
 const {n}=v,q=n.detail;
 if(!q)return;
 const lifting=q.kind==='lift';
 if(lifting?(n.anchor!=='down'||!cacheAt(n,q.id)||n.collected.includes(q.id)):n.anchor!=='up'){
  withdrawDetail(n);return;
 }
 if(q.go==null){
  if(n.time>=q.at+q.delay&&!q.replied){q.replied=true;v.hail='回旗了！按 C 落旗。';v.alert=true}
  return;
 }
 if(n.job)return;
 if(n.time-q.go>(lifting?200:90)){
  withdrawDetail(n);v.hail=lifting?'驶近不了，先让出一条水道吧。':'船队恢复原来的队形。';return;
 }
 if(!lifting)return;
 const p=cacheAt(n,q.id),o=n.fleet[q.worker];
 if(salvageError(v.c,q.id)){withdrawDetail(n);v.hail='浮货离旗舰太远了，先把船挪近些。';return}
 if(dist(p,o)<=72&&o.anchored&&Math.hypot(o.vx,o.vz)<.32&&Math.abs(o.speed)<.42){
  const error=startSalvage(v.c,q.id,q.worker);
  if(error)withdrawDetail(n);
  v.hail=error||v.vessels[q.worker].name+'停好了，开始起货。';v.alert=true;
 }
}
export function detailOrder(v,i,normal){
 const {n}=v,q=n.detail;
 if(q?.go==null||q.worker&&q.worker!==i)return normal;
 const o=n.fleet[i],s=v.info[i];
 if(q.kind!=='lift'){
  // Only alter the approach when there is room. Never override an avoidance order.
  if(normal.anchor||normal.lock||normal.avoid||normal.warp||normal.speed<=0||dist(o,v.lead)<105)return normal;
  const factor=q.kind==='press'?1.24:1.12;
  return {...normal,speed:Math.min(s.speed,normal.speed*factor)};
 }
 const p=cacheAt(n,q.id);
 if(!p||n.anchor!=='down')return normal;
 const d=dist(o,p);
 if(n.job||d<=65||d<=72&&o.anchored)return {speed:0,helm:0,anchor:Math.abs(o.speed)<.42};
 let aim=direction(o,p);
 for(let j=0;j<n.fleet.length;j++)if(j!==i){
  const b=n.fleet[j],gap=dist(b,o),limit=(s.length+v.info[j].length)*.49+8;
  const turn=angle(direction(o,b)-aim);
  if(gap<d+limit&&gap<limit*2.6&&Math.cos(turn)>0&&Math.abs(Math.sin(turn))*gap<limit){
   aim=direction(o,b)-(turn<0?-1:1)*Math.asin(clamp(limit/Math.max(1,gap),0,1))-(turn<0?-.16:.16);
   break;
  }
 }
 if(!open(xy(o,s.length*.66+7,0,aim),s.beam*.52))return {speed:0,helm:0};
 // At close quarters sail thrust cannot turn the working hull inside her
 // own length. Lower a launch, haul against the local set, then let go.
 if(d<196){
  if(Math.abs(o.speed)>1.2)return {speed:0,helm:0};
  const pace=clamp((d-60)*.085,.54,1.38),x=Math.cos(aim)*pace-v.current.x,z=Math.sin(aim)*pace-v.current.z;
  const scale=Math.max(1,Math.hypot(x,z)/1.62);
  return {speed:0,helm:0,lock:true,haul:{x:x/scale,z:z/scale}};
 }
 const off=Math.abs(angle(aim-o.h)),helm=seaHelm(o,s,aim);
 const pace=Math.min(off>1?1.25:off>.5?2.4:5.8,clamp((d-58)*.064,.75,5.8));
 return s.drive==='sail'?setCanvas(v,i,pace,helm,true):{speed:pace,helm};
}
