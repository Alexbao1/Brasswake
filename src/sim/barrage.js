import {clamp,smooth,lerp,random,xy,angle,dist,direction,D,approach} from '../math.js';
import {TRAIN,mortarWindow,trainTime} from './navalMounts.js';
import {STOW,recoverAim,MORTAR_TRAVEL,MORTAR_ARC,ROCKET_STEP,pipes,trunnion,mortarTip,mortarTilt} from '../game/ordnance.js';
import {signal,loose,journal} from './world.js';
import {queueVolley,launched,drillFactor} from './gunnery.js';

// A range solution is fixed before the first launch. Moving out of the predicted
// footprint is a valid defence. No function here can read a target after release.
export function indirectOrder(w,u,t){
 const siege=u.device==='mortar',step=ROCKET_STEP;
 const solution=w.rules>=6&&siege?mortarWindow(w,u,t):null;
 const aim=solution?solution.train:siege?MORTAR_TRAVEL:.09;
 const speed=siege?119:144;
 const delta=(siege?3:52)*drillFactor(w,u),start=w.pending.length;
 const duration=Math.max(siege?1.21:.82,dist(u,t)/speed);
 for(let i=0;i<(siege?1:12);i++){
  const time=aim+i*step;
  const target={x:t.x+(t.vx||0)*(duration+time)+random(w,-delta,delta),z:t.z+(t.vz||0)*(duration+time)+random(w,-delta,delta)};
  w.pending.push({due:w.time+time,owner:u.id,indirect:true,index:i,target,duration});
  if(siege)u.siege={start:w.time,aim:target,yaw:0,pitch:STOW};
  if(solution)u.siege.remaining=aim;
 }
 queueVolley(w,u,t,start,siege?'mortar':'rocket');
}
export function traverse(w,u,dt){
 const {siege,s}=u;
 if(!siege)return;
 const age=w.time-siege.start;
 const fired=siege.kick!==undefined;
 const clock=w.rules>=6&&fired?w.time-siege.fired+MORTAR_TRAVEL:age;
 if((w.rules<6||fired)&&clock>3.42){u.siege=null;return}
 if(siege.kick!==undefined){
  const k=recoverAim(clock);
  siege.yaw=w.rules>=6?approach(siege.yaw,0,TRAIN.mortar.rate*dt):siege.fireYaw*k;
  siege.pitch=lerp(STOW,siege.firePitch,k);
  siege.kick=Math.max(0,siege.kick-dt);
  return;
 }
 const from=xy(u,trunnion(s)[0]);
 const local=angle(direction(from,siege.aim)-u.h);
 if(w.rules>=6){
  if(u.disabled||age>TRAIN.mortar.timeout){
   u.siege=null;
   if(!u.disabled){
    u.cool=2;
    journal(w,'「'+u.name+'」未能对准弹着点，收回臼炮',u.team,u.id);
   }
   return;
  }
  const q=TRAIN.mortar,tilt=mortarTilt(dist(from,siege.aim));
  siege.yaw=approach(siege.yaw,clamp(local,-q.stop,q.stop),q.rate*dt);
  siege.pitch=approach(siege.pitch,tilt,q.elevation*dt);
  siege.blocked=u.blind>0?'瞄准受阻':Math.abs(local)>q.stop?'抵达转架限位':'';
  const trained=!siege.blocked&&Math.abs(siege.yaw-local)<.35*D&&Math.abs(siege.pitch-tilt)<.35*D;
  siege.settled=trained&&siege.aligned?siege.settled+dt:0;
  siege.aligned=trained;
  siege.remaining=Math.max(MORTAR_TRAVEL-age,trainTime('mortar',siege.yaw,local,siege.pitch,tilt)+
    Math.max(0,q.seat-siege.settled));
  return;
 }
 const t=smooth((w.time-siege.start)/MORTAR_TRAVEL);
 siege.yaw=clamp(local,-MORTAR_ARC*D,MORTAR_ARC*D)*t;
 siege.pitch=lerp(STOW,mortarTilt(dist(from,siege.aim)),t);
}
export function release(w,u,g,projectile){
 const s=u.s,aim=g.target,siege=u.device==='mortar';
 if(siege&&!u.siege)return;
 const {yaw,pitch}=u.siege||{};
 const [x,y,z]=siege?mortarTip(s,yaw,pitch):pipes(s,g.index).mouth;
 const origin=xy(u,x,z);
 const d=Math.max(.1,dist(origin,aim)),range=siege?d:Math.max(.41,d);
 const bearing=siege?u.h+yaw:direction(origin,aim);
 const speed=range/g.duration;
 const height=siege?.25*(range*Math.tan(pitch)+y-1.34):55+range*.061;
 const shot=projectile(w,u,origin,y,bearing,range,speed,siege?'mortar':'rocket',siege?142:27.5,{
  height,startX:origin.x,startZ:origin.z,slot:g.index,vertical:!siege
 });
 launched(w,u,g,shot);
 u.score.shots++;u.flash=2.12;
 if(siege){
  if(w.rules>=6){u.siege.fired=w.time;u.cool=u.s.trait.cool}
  u.siege.kick=1;
  u.siege.fireYaw=yaw;u.siege.firePitch=pitch;
  loose(w,u,bearing+Math.PI,2.03);
  for(const f of [-1,1])for(const x of [-.22,.07,.22]){
   const vent=xy(u,s.length*x,s.beam*f*.54);
   signal(w,'splash',vent,{owner:u.id});
  }
 }else signal(w,'rocket',origin,{owner:u.id,team:u.team,y,dir:bearing});
}
