import {xy,dist,sqdist} from '../math.js';
import {bowTip} from '../game/bow.js';
import {diver,traceHull,STEP} from '../sim/world.js';
import {intercept} from '../sim/guns.js';
import {aimForward,trackForward} from '../sim/chasers.js';

const offset=(p,u,t)=>({x:p.x+(u.vx||0)*t,z:p.z+(u.vz||0)*t});
// Advisory only. The slides are on a private copy. A ship can still turn
// between the forecast and the shot. No orders, recoil, RNG or cooldown.
export function bowWarning(w,u,target){
 if(!target||!['manta','lance'].includes(u.device))return null;
 const allies=w.ships.filter(f=>f.id!==u.id&&f.team===u.team&&!f.disabled&&!diver(f));
 if(!allies.length)return null;
 const hull={...u};
 aimForward({time:w.time,pending:[]},hull,target,intercept);
 let risk=null;
 for(const gun of hull.chase.guns){
  const {seat}=gun,{twin,delay,speed}=seat;
  const launch=Math.ceil((w.time+delay)/STEP)*STEP;
  Object.assign(hull,offset(u,u,launch-w.time));
  trackForward({time:launch},hull);
  const [x,y,z]=bowTip(seat,gun.yaw,gun.pitch);
  const from=xy(hull,x,z),distance=Math.max(7,dist(from,gun.target));
  // Only the lance penetrates the intended target. Do not flag an ally
  // beyond the target for a twin round which stops on its first hit.
  const range=twin?distance:806,step=STEP*speed;
  const height=Math.tan(gun.pitch)*distance+y-2.16;
  let prev=from,lastY=y;
  for(let i=0;i*step<range;i++){
   // advanceShots also moves the round during the actual launch tick.
   const age=launch-w.time+i*STEP,travel=(i+1)*step;
   if(risk&&age>=risk.eta)break;
   const next=xy(from,travel,0,hull.h+gun.yaw),q=Math.min(1,travel/distance);
   const nextY=y+(2.16-y)*q+height*q*(1-q);
   for(const f of allies){
    // Reserve a quarter metre for changes in muzzle height and speed
    // before launch. Treat the result as an early warning.
    const deck=f.s.deck+.25;
    if(lastY>deck+5&&nextY>deck+4.72)continue;
    const center=offset(f,f,age);
    if(sqdist(center,prev)>(f.s.length*.52+step)**2)continue;
    const hit=traceHull(prev,next,{...f,...center},.491);
    if(!hit)continue;
    const eta=age+hit.t*STEP;
    if(!risk||eta<risk.eta)risk={name:f.name,id:f.id,eta};
   }
   prev=next;lastY=nextY;
  }
 }
 return risk;
}
