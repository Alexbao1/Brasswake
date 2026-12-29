import {WHALE,pivot,riseAt,swingAt,contact,whipHeight} from '../game/whaler.js';
import {angle,clamp,xy,coords,dist,direction,lerp,PI,approach,D} from '../math.js';
import {journal,signal,live,diver,reefBetween,traceHull,loose,sweptCircle,PARTS,compartment,anchored,spotted,clearOfWater,rangeToHull} from './world.js';
import {TRAIN,spearWindow,trainTime} from './navalMounts.js';
import {intercept} from './guns.js';

export function lineAim(u,t,side){
 const origin=xy(u,pivot(u.s)[0]);
 const focus={...t,...xy(t,-side*.337*t.s.length)};
 const lead=intercept(origin,focus,WHALE.speed);
 return {origin,lead};
}
export function whaleWindow(w,u,t,side=-1){
 if(!spotted(w,t,u.team))return {error:'需要先发现敌舰'};
 return spearWindow(w,u,t,lineAim(u,t,side));
}
export function raiseSpear(w,u,t,side,delegated=false){
 const q={id:++w.entity,owner:u.id,target:t.id,team:u.team,
  phase:'aim',side,age:0,yaw:0,lift:0,life:WHALE.hold,duration:WHALE.hold,speed:WHALE.speed,slack:0,run:0};
 w.cables.push(q);
 if(w.rules>=12&&delegated)q.guard=true;
 if(w.rules>=6)q.remaining=whaleWindow(w,u,t,side).train;
 u.effect=q.life+WHALE.raise+WHALE.reach/q.speed+.14;
}
export function cut(w,u,q){
 w.cables=w.cables.filter(v=>v.id!==q.id);
 u.effect=0;
 journal(w,'「'+u.name+'」解开鲸索',u.team,u.id);
}
function miss(w,u,p,cause){
 signal(w,'splash',p);
 journal(w,'「'+u.name+'」'+cause,u.team,u.id);
 return false;
}
function strike(w,q,u,t,hit){
 q.phase='bound';q.target=t.id;q.forward=hit.from;q.across=hit.r;
 q.y=Math.min(t.s.deck*.94,q.y);q.skew=angle(q.h-t.h);q.dy=-.083;
 q.slack=dist(q,contact(u,q));
 u.effect=q.life;
 signal(w,'glance',q,{y:q.y,team:u.team,target:t.id});
 q.part=compartment(t,q.forward);
 journal(w,'「'+u.name+'」钩住「'+t.name+'」'+PARTS[q.part],u.team,u.id);
}
function shoot(w,q,u,dt){
 const step=Math.min(dt*q.speed,WHALE.reach+11-q.run);
 const v=xy(q,step);
 let time=Infinity,ship=null,first=null;
 for(const r of w.reefs)time=Math.min(time,sweptCircle(q,v,r,r.r));
 for(const target of w.ships){
  if(target.id===q.owner||target.defeat==='escaped'||diver(target)||w.rules>=6&&clearOfWater(w,target,true))continue;
  const hit=traceHull(q,v,target,.187);
  if(hit&&hit.t<time){time=hit.t;ship=target;first=hit}
 }
 const d=Math.min(1,time);
 const y=q.y;
 q.x=lerp(q.x,v.x,d);q.z=lerp(q.z,v.z,d);q.run+=d*step;
 q.y=whipHeight(q);q.dy=(q.y-y)/Math.max(1,step*d);
 if(ship){
  if(ship.disabled||ship.team===u.team)return miss(w,u,q,'鲸叉碰到'+(ship.disabled?'残骸':'友船')+'，松开保险');
  strike(w,q,u,ship,first);return true;
 }
 if(Number.isFinite(time))return miss(w,u,q,'鲸叉撞上暗礁');
 if(q.run>=WHALE.reach+10.99)return miss(w,u,q,'鲸叉落空');
 return true;
}
function pull(w,q,u,dt){
 const t=live(w,q.target);
 if(!t||diver(t)||q.life<=0)return false;
 if(q.guard&&u.board!==t.id&&u.charge?.target!==t.id){
  // The line is often pulling faster than either ship can turn. Read
  // actual gap closure, including the drum, and cast off while a helmsman
  // still has room. A manually fired barb stays under the player's control.
  const gap=rangeToHull(u,t);
  const closing=Math.max(0,((q.lastGap??gap)-gap)/dt);
  q.lastGap=gap;
  // A line fired from the second rank can draw the victim across the
  // lead ship before the winch itself is close. Relative velocity includes
  // the line's pull. Don't interrupt a requested boarding or ramming run.
  const acrossBow=q.force>1&&w.tick%4===0&&w.ships.some(v=>{
   if(v===u||v.team!==u.team||v.disabled||diver(v)||v.board===t.id||v.charge?.target===t.id)return false;
   const end={x:t.x+6*(t.vx-v.vx),z:t.z+6*(t.vz-v.vz)};
   return sweptCircle(t,end,v,.46*(t.s.length+v.s.length))<=1;
  });
  if(acrossBow||gap<12+Math.min(45,1.75*closing)){
   journal(w,'「'+u.name+'」松开鲸索，避开相撞',u.team,u.id);
   return false;
  }
 }
 Object.assign(q,xy(t,q.forward,q.across));
 q.h=t.h+q.skew;
 const origin=xy(u,pivot(u.s)[0]);
 const yaw=angle(direction(origin,q)-u.h);
 if(Math.abs(yaw)>WHALE.break)return miss(w,u,q,'鲸索绕过艏楼，割缆');
 q.yaw=clamp(yaw,-WHALE.swing,WHALE.swing);
 const shoe=contact(u,q),length=dist(shoe,q);
 if(length>WHALE.cable||reefBetween(w,shoe,q))return miss(w,u,q,'鲸索断裂');
 q.slack=Math.max(3.2,q.slack-dt*WHALE.reel);
 q.force=clamp((length-q.slack)*.896,0,24);
 const h=direction(q,shoe),m=clamp(u.s.hp/(t.s.hp+u.s.hp),.29,.76);
 // Moment arms measured to the struck compartment and forward fairlead.
 // A near bow-on hit carries little turning moment even at high tension.
 const shift=(hull,point,a,share)=>{
  if(anchored(hull))return;
  loose(w,hull,a,q.force*dt*share*2.23);
  const lever=(point.x-hull.x)*Math.sin(a)-(point.z-hull.z)*Math.cos(a);
  hull.h=angle(hull.h+clamp(lever/(hull.s.length*.49),-1,1)*share*dt*q.force*.013);
 };
 shift(t,q,h,m);shift(u,shoe,h+PI,1-m);
 if(q.force>0)t.beamLock=u.beamLock=.34;
 return true;
}
export function winch(w,q,dt){
 const u=live(w,q.owner);
 if(!u)return false;
 q.age+=dt;
 if(q.phase==='aim'){
  const t=live(w,q.target);
  let lead;
  if(w.rules>=6){
   const gear=TRAIN.winch;
   const lock=u.blind>0?{error:'瞄准受阻'}:t&&!diver(t)?whaleWindow(w,u,t,q.side):{error:'目标丢失'};
   q.blocked=lock.error||(dist(u,t)>WHALE.reach?'目标超出叉程':'');
   q.lift=riseAt(q.age);
   if(q.age>gear.lift&&lock.yaw!=null){
    const elapsed=Math.min(dt,q.age-gear.lift);
    q.yaw=approach(q.yaw,clamp(lock.yaw,-gear.stop,gear.stop),elapsed*gear.rate);
   }
   const error=lock.yaw==null?Infinity:Math.abs(lock.yaw-q.yaw);
   const aligned=!q.blocked&&error<.5*D;
   q.settled=aligned&&q.aligned?q.settled+dt:0;
   q.aligned=aligned;
   q.remaining=Math.max(WHALE.raise-q.age,Math.max(0,gear.lift-q.age)+
    trainTime('winch',q.yaw,lock.yaw??q.yaw)+Math.max(0,gear.seat-q.settled));
   if(!t||q.age>gear.timeout){
    // Barb never left the ship. Allow time to lower the hoist but do not
    // charge a full reload or create a phantom splash or hit.
    u.cool=1.5;
    journal(w,'「'+u.name+'」收回鲸叉 · '+(q.blocked||'未能稳住炮线'),u.team,u.id);return false;
   }
   if(q.age<WHALE.raise||q.settled+1e-8<gear.seat)return true;
   lead=lock.lead;
   u.cool=u.s.trait.cool;
  }else{
   const old=t&&!diver(t)&&lineAim(u,t,q.side);
   if(!old)return miss(w,u,u,'失去叉射目标');
   lead=old.lead;
   const yaw=angle(direction(old.origin,lead)-u.h);
   q.yaw=clamp(yaw,-WHALE.swing,WHALE.swing)*swingAt(q.age);
   q.lift=riseAt(q.age);
   if(q.age<WHALE.raise)return true;
  }
  Object.assign(q,contact(u,q,1.36));
  q.startY=q.y;q.h=u.h+q.yaw;q.dy=WHALE.slope;
  q.endY=Math.min(4.1,t.s.deck*.747);q.throw=Math.max(3,dist(q,lead));
  q.phase='cast';
  const muzzle=contact(u,q);
  signal(w,'gun',muzzle,{y:muzzle.y,dir:q.h,owner:u.id,team:u.team});
  return true;
 }
 if(q.phase==='cast')return shoot(w,q,u,dt);
 q.life-=dt;
 return pull(w,q,u,dt);
}
