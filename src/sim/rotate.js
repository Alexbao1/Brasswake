import {clamp,angle,TAU,PI,ease} from '../math.js';
import {turned,SPIN,wound,wheelSpeed} from '../game/flywheel.js';
import {journal,signal} from './world.js';

export function spin(w,u,side,manual=true){
 // This is a helm order. Cancel the old course, keeping the focus and
 // gunnery policy. New orders entered during the stroke survive braking.
 if(manual)Object.assign(u,{guide:0,path:[],attack:0,board:0,auto:false,escort:0,holdHeading:u.h,goal:null});
 const f=u.flywheel??={fore:0,aft:0};
 f.x=Math.cos(u.h);f.z=Math.sin(u.h);
 f.dir=side>0?1:-1;f.energy=0;f.age=0;
 u.turnLeft=PI*f.dir;u.effect=SPIN.duration;
 signal(w,'steam',u,{owner:u.id,team:u.team,h:u.h,l:u.s.length,y:u.s.deck+4.7});
}
export function brake(w,u,manual=true){
 const f=u.flywheel;
 u.turnLeft=0;u.effect=0;u.rudder=0;
 u.holdHeading=u.h;u.goal=null;
 if(manual)journal(w,'「'+u.name+'」抱闸 · 转过 '+Math.round(turned(f.age)*180/PI)+'°，留意余滑',u.team,u.id);
 f.age=-1;f.settle=3.81;
 signal(w,'steam',u,{owner:u.id,team:u.team,h:u.h,l:u.s.length,y:u.s.deck+4.7});
}
// Water resists yaw. With the clutch engaged, inertia carries the centre
// forward even when the bow already points over the old track. Tugs and
// impacts still contribute their own impulses via slideX/slideZ in helm.
export function clutch(w,u,dt){
 const f=u.flywheel??={energy:1,fore:0,aft:0,age:-1,dir:0};
 if(u.disabled){f.age=-1;return}
 const engagement=f.age>=0;
 if(engagement&&w.rules>=6&&u.speed<.45){
  brake(w,u,false);return;
 }
 if(engagement){
  const next=Math.min(f.age+dt,SPIN.duration);
  const change=(turned(next)-turned(f.age))*f.dir;
  u.h=angle(u.h+change);
  u.turnLeft-=change;
  u.rudder=0;f.age=next;
  if(f.age>=SPIN.duration-1e-6)brake(w,u,false);
 }else if(Math.abs(u.rudder)<.027&&Math.abs(u.spin||0)<.041&&u.speed>2.4){
  // The counter-rotating wheels take power from the driving shaft.
  // A long coast in neutral is motion through water, not available work.
  const drive=w.rules>=10?Math.min(u.speed,Math.max(0,u.shaft??0)):u.speed;
  f.energy=clamp(wound(u)+dt*clamp(drive/(u.s.speed*.694))*(.35+.65*u.parts[2])/SPIN.run);
 }
 for(const d of [-1,1]){
  const key=d<0?'aft':'fore';
  f[key]=(f[key]+dt*wheelSpeed(f.energy,d,f.age,f.dir))%TAU;
 }
 if(f.x===undefined)return;
 const drag=engagement?.307:1.273;
 f.x=ease(f.x,Math.cos(u.h),drag,dt);f.z=ease(f.z,Math.sin(u.h),drag,dt);
 if(!engagement&&((f.settle-=dt)<=0||Math.hypot(f.x-Math.cos(u.h),f.z-Math.sin(u.h))<.037)){
  delete f.x;delete f.z;
 }
}
export function slip(u){
 const f=u.flywheel;
 return u.disabled||f?.x===undefined?null:f;
}
