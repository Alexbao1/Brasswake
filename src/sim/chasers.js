import {angle,clamp,dist,direction,xy} from '../math.js';
import {bowSeat,bowTip} from '../game/bow.js';
import {loose,signal} from './world.js';
import {queueVolley,launched} from './gunnery.js';

// The target's course is recorded when the order is given. The crew can
// compensate for own movement only until it reaches the stop of the slide.
export function aimForward(w,u,t,intercept,ace=false){
 const twin=u.device==='manta';
 const start=w.pending.length;
 u.chase={start:w.time,guns:[]};
 if(ace)u.chase.ace=true;
 for(let i=0;i<(twin?2:1);i++){
  const seat=bowSeat(u.s,i);
  const {delay,pivot,speed,length}=seat;
  const origin=xy(u,pivot[0]+length,pivot[2]);
  const forecast={...t,x:t.x+(t.vx||0)*delay,z:t.z+(t.vz||0)*delay};
  const target=intercept(origin,forecast,speed);
  u.chase.guns.push({target,yaw:0,pitch:seat.rest,seat});
  w.pending.push({due:w.time+delay,owner:u.id,forward:true,index:i});
 }
 queueVolley(w,u,t,start,'bow');
 if(!ace)u.effect=twin?2.4:3.32;
}
export function trackForward(w,u){
 const age=u.chase.age=w.time-u.chase.start;
 if(age>3.612){u.chase=null;return}
 for(const g of u.chase.guns){
  const {target,seat}=g;
  if(g.fired)continue;
  const {pivot:[x,y,z],arc,twin,length,speed}=seat;
  const at=xy(u,x,z);
  const range=Math.max(.7,dist(at,target)-length);
  const yaw=angle(direction(at,target)-u.h);
  const heading=angle(direction(xy(u,x),target)-u.h);
  // At point-blank range the two slides must not cross the keel.
  const local=twin?heading+clamp(angle(yaw-heading),-.159,.159):yaw;
  g.yaw=clamp(local,-arc,arc);
  g.pitch=twin?clamp((2.16-y+4.9*(range/speed)**2)/(range+length),-.04,.083)
   :clamp((2.16-y+2.673*(range/speed)**2)/(range+length),-.009,.035);
 }
}
export function shootForward(w,u,order,projectile){
 const chase=u.chase;
 if(!chase)return;
 const g=chase.guns[order.index],{seat,target,yaw,pitch}=g;
 const {speed,twin}=seat;
 const [x,y,z]=bowTip(seat,yaw,pitch);
 const p=xy(u,x,z),bearing=u.h+yaw,d=Math.max(7,dist(p,target));
 const range=twin?d:806;
 const height=(Math.tan(pitch)*d+y-2.16)/4;
 g.fired=true;
 if(chase.ace){
  // Split load from one bore. These are individual tracers, not instant
  // cone damage. A friendly, a cliff or a closed shell can catch them.
  const fan=twin?1:2;
  for(let j=-fan;j<=fan;j++){
   const heading=bearing+j*(twin?.068:.051);
   const shot=projectile(w,u,p,y,heading,d,speed,twin?'grape':'chain',twin?5.7:21,
    {height,bowDistance:d,startX:p.x,startZ:p.z,slot:order.index,split:true,boreHeading:bearing,subRound:j!==0});
   launched(w,u,order,shot);u.score.shots++;
  }
 }else{
  const shot=projectile(w,u,p,y,bearing,range,speed,twin?'solid':'lance',twin?61.21:117,
   {height,bowDistance:d,startX:p.x,startZ:p.z,slot:order.index});
  launched(w,u,order,shot);
  u.score.shots++;
 }
 u.flash=2.32;
 loose(w,u,bearing+Math.PI,twin?.525:2.614);
 if(!twin)for(const f of [-1,1]){
  signal(w,'splash',xy(u,-.26*u.s.length,f*.678*u.s.beam),{owner:u.id});
 }
}
