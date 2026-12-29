// An order to withdraw is a route and a recall signal. The ordinary helm,
// damage, guns, visibility and command delays keep running throughout.
import {TAU,angle,dist,xy} from '../math.js';
import {STEP,active,live,reefBetween,spotted,canSee,reach,inArc,sideOf,journal} from './world.js';
import {flagshipId,sendSignal} from './officers.js';
import {setCourse} from './helm.js';
import {currentGear,takeHelm} from './navalHelm.js';
import {underSail} from './navalSail.js';
import {sailFactor} from '../game/propulsion.js';

export const WITHDRAW={travel:165,chain:260,close:135,pursuit:285,quiet:5};
const interval=Math.ceil(WITHDRAW.quiet/STEP);
const pos=u=>({x:u.x,z:u.z});

// Never steer away from the true position of a contact lost in smoke or fog.
// Choose a reachable first leg; the normal pilot still has to clear the shoals.
function openWater(w,f){
 const contacts=active(w,1).filter(t=>spotted(w,t,0));
 const sails=active(w,0).filter(u=>underSail(w,u));
 let best=-Infinity,point;
 for(let i=0;i<32;i++){
  const h=f.h+TAU*i/32,turn=Math.abs(angle(h-f.h));
  const end=xy(f,505,0,h),room=w.bound-Math.max(Math.abs(end.x),Math.abs(end.z));
  if(room<72)continue;
  const past=xy(f,210,0,h);
  const clearance=contacts.length?Math.min(...contacts.map(t=>dist(end,t)*.73+dist(past,t)*.27)):0;
  const shoal=reefBetween(w,f,end,f.s.beam+22);
  const windCost=sails.length?(1-sailFactor(h,w.wind))*(sails.includes(f)?330:235):0;
  const score=clearance-turn*68-(shoal?330:0)+Math.min(90,room*.16)-windCost;
  if(score>best){best=score;point=end}
 }
 return point||{x:0,z:0};
}
function leadOut(w,f,all){
 const a=w.withdrawal;
 a.flag=f.id;a.origin=pos(f);a.travel=0;a.clear=0;a.auto=true;
 a.savedGear=currentGear(w,f);
 route(w,f,all);
}
function route(w,f,all){
 const a=w.withdrawal;
 a.destination=openWater(w,f);a.lastLeg=w.tick;
 f.throttle=1;
 const group=w.officers?[f]:[f,...all.filter(u=>u!==f)];
 setCourse(w,group,a.destination,{form:'wedge',spacing:.93});
 for(const u of group)u.goal=null;
}
export function requestWithdrawal(w,cancel=false){
 const f=live(w,flagshipId(w));
 if(!f)return '没有能接令的舰船';
 const all=active(w,0),a=w.withdrawal;
 if(cancel){
  if(!a)return '尚未下令撤离';
  if(a.auto&&a.flag===f.id){
   // Return the telegraph to the previous order, not the previous speed.
   // Old pursuit targets, waypoints and key presses are no longer valid.
   takeHelm(w,f,'gear',{value:a.savedGear});
  }
  // A later, contrary flag always takes precedence over this cancellation.
  for(const u of all)if(u.watch&&(u.watch.pending||u.watch).tactic==='rear'&&a.recalled.includes(u.id)){
   sendSignal(w,{ship:u.id,tactic:'resume'});
  }
  delete w.withdrawal;
  journal(w,'撤离令收回，继续执行战斗任务',0,f.id);
  return '';
 }
 if(a)return '撤离令已下达';
 const recalled=all.filter(u=>u.watch&&(u.watch.pending||u.watch).tactic!=='rear').map(u=>u.id);
 if(recalled.length){
  const err=sendSignal(w,{tactic:'rear'});
  if(err)return err;
 }
 w.withdrawal={issued:w.tick,recalled,reason:recalled.length?'signals':'sail',stragglers:0};
 leadOut(w,f,all);
 journal(w,'升撤离旗，全队收拢。驶离交火区后保持脱离 '+WITHDRAW.quiet+' 秒',0,f.id);
 return '';
}

// Count every surviving ship. A line can be wider than one command radius,
// provided there is a continuous chain and no island cuts it in two.
function isolated(w,all,f){
 const group=new Set([f]);
 for(const a of group)for(const b of all){
  if(!group.has(b)&&dist(a,b)<=WITHDRAW.chain&&!reefBetween(w,a,b))group.add(b);
 }
 return all.length-group.size;
}
function contested(w,u,foes){
 if(u.beamLock>0||u.coiled>0||w.cables.some(c=>!c.tow&&(c.owner===u.id||c.target===u.id)))return 'cable';
 if(u.underFire===w.tick)return 'fire';
 for(const t of foes){
  const d=dist(u,t);
  if(d<WITHDRAW.close)return 'pursuit';
  if(!canSee(w,t,u))continue;
  if(d<WITHDRAW.pursuit||d<=reach(t,sideOf(t,u))&&inArc(t,u))return 'pursuit';
 }
 return '';
}

export function updateWithdrawal(w,all,foes){
 const a=w.withdrawal,f=live(w,flagshipId(w));
 if(!a||!f||!foes.length)return false;
 if(a.flag!==f.id)leadOut(w,f,all);
 if(a.auto&&(!f.path.length||dist(f,a.destination)<105||w.tick-a.lastLeg>80/STEP))route(w,f,all);
 a.travel=dist(f,a.origin);
 a.stragglers=isolated(w,all,f);
 const pending=all.some(u=>u.watch?.pending);
 const blocked=all.some(u=>u.watch?.tactic==='strike'||u.watch?.tactic==='focus');
 let reason=pending?'signals':blocked?'recall':a.stragglers?'rally':a.travel<WITHDRAW.travel?'sail':'';
 if(!reason)for(const u of all){
  reason=contested(w,u,foes);
  if(reason)break;
 }
 a.reason=reason||'clear';
 a.clear=reason?0:a.clear+Number(a.sampled!==w.tick);
 a.sampled=w.tick;
 return a.clear>=interval;
}

export function withdrawalLine(w){
 const a=w.withdrawal;
 if(!a)return '';
 const desc={
  signals:'等候回旗',recall:'请令追击舰归队',rally:'待归队 '+a.stragglers+' 艘',
  sail:'驶离 '+Math.ceil(Math.max(0,WITHDRAW.travel-a.travel))+' 米',
  cable:'解开缆索',fire:'仍在受击',pursuit:'甩开追兵',
  clear:'脱离中 '+Math.ceil(Math.max(0,interval-a.clear)*STEP)+' 秒'
 };
 return '撤离 · '+desc[a.reason];
}
