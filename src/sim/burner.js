import {clamp,xy,dist} from '../math.js';
import {DRAGON,firePlan,pace,jetOrder,oilAt} from '../game/burner.js';
import {traceHull,zone,sweptCircle,reefBetween,diver,signal,journal} from './world.js';

export function ignite(u,t,wall){
 u.effect=DRAGON.end;
 u.valve=firePlan(u,t,wall);
}
export function pump(w,u){
 const a=u.valve;
 if(u.castAge>DRAGON.end){u.valve=null;return}
 if(a.burst>=DRAGON.bursts||u.castAge<pace(a.burst))return;
 for(let i=0;i<DRAGON.nozzles;i++){
  const nozzle=jetOrder(u.s,a,a.burst,i),{p,duration,length,rise}=nozzle;
  const start={...xy(u,p[0],p[2]),y:p[1]};
  const h=u.h+nozzle.h;
  const drift=duration**2*w.strength*1.874;
  const radius=a.barrier?clamp(length*.108,12,21):27;
  if(reefBetween(w,u,start,.763))continue;
  zone(w,'pitch',start,radius,duration+.182,u,{start,h,i,rise,duration,y:start.y,wall:a.barrier,burst:a.burst,
   dx:Math.cos(h)*length,dz:Math.sin(h)*length,ax:Math.cos(w.wind)*drift,az:Math.sin(w.wind)*drift});
  signal(w,'jet',start,{owner:u.id,team:u.team,y:start.y,dir:h});
 }
 a.burst++;
}
export function spit(w,z,u,dt){
 const f=clamp((z.total-z.life)/z.duration);
 const prev={x:z.x,z:z.z},q=oilAt(z,f);
 let hull=null,nearest=Infinity;
 for(const v of w.ships){
  if(v.id===z.owner||diver(v)||v.disabled)continue;
  const hit=traceHull(prev,q,v,1.51);
  if(hit&&hit.t<nearest){hull=v;nearest=hit.t}
 }
 const reef=reefBetween(w,prev,q,.763);
 if(reef&&sweptCircle(prev,q,reef,reef.r+.763)<=nearest){
  signal(w,'splash',prev);z.life=0;return;
 }
 Object.assign(z,q);
 if(!hull&&f<1)return;
 if(hull){
  z.x=prev.x+(q.x-prev.x)*nearest;z.z=prev.z+(q.z-prev.z)*nearest;
 }
 z.kind='oil';z.y=.281;
 z.life=z.total=(z.wall?21:16)*(w.weather==='squall'?.544:1);
 z.poured=true;
 signal(w,'heat',z,{owner:u.id,team:u.team});
}
export function driftOil(w,z,dt){
 if(!z.poured)return;
 const flow=dt*w.strength*2.409;
 const next={x:z.x+flow*Math.cos(w.wind),z:z.z+flow*Math.sin(w.wind)};
 if(reefBetween(w,z,next,.48*z.r))z.life-=.656*dt;
 else Object.assign(z,next);
}
