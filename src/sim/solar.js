import {clamp,lerp,angle,direction,approach,D,dist,xy} from '../math.js';
import {SUN,eyeOfDay,sunMount} from '../game/sun.js';
import {signal,journal,live,engaged,harm,diver,sweptCircle,traceHull,spotted} from './world.js';

export function focus(w,u,t){
 u.effect=SUN.span;
 u.solar={target:t.id,start:w.time,yaw:0,pitch:SUN.rest,hot:0};
 if(w.rules>=6)u.solar.sight={x:t.x,z:t.z};
}
export function shadowLine(w,u,start,end){
 let at=1,body=null,block='';
 const clip=(d,q,k)=>{if(d<at){at=d;body=q;block=k}};
 for(const z of w.zones)if(z.kind==='smoke'&&z.life>0)
  clip(sweptCircle(start,end,z,z.r),null,'smoke');
 for(const reef of w.reefs)clip(sweptCircle(start,end,reef,reef.r),null,'reef');
 for(const q of w.ships){
  if(u===q||q.defeat==='escaped'||diver(q)||q.disabled&&w.time-(q.outTime??0)>15)continue;
  const hit=traceHull(start,end,q,.086);
  if(!hit||hit.t>=at)continue;
  const height=q.s.deck+q.s.length*(q.s.sail>.256?.472:.173);
  if(lerp(start.y,end.y,hit.t)>height)continue;
  clip(hit.t,q,q.disabled?'wreck':q.team===u.team?'ally':'hull');
 }
 const point={x:lerp(start.x,end.x,at),y:lerp(start.y,end.y,at),z:lerp(start.z,end.z,at)};
 return {point,body,block};
}
export function illuminate(w,u,dt){
 const g=u.solar;
 if(!g)return;
 g.hot=0;g.strike=null;g.obstacle='';
 const t=live(w,g.target);
 if(!engaged(u,'prism')||!t||diver(t)){
  g.yaw=approach(g.yaw,0,dt*SUN.azimuth);g.pitch=approach(g.pitch,SUN.rest,dt*SUN.elevation);
  if(!g.yaw&&g.pitch===SUN.rest){u.solar=null;u.effect=0}
  return;
 }
 const {origin:[x,y]}=sunMount(u.s),pivot=xy(u,x);
 const dy=t.s.deck*.927-y;
 if(w.rules>=6&&spotted(w,t,u.team))g.sight={x:t.x,z:t.z};
 const sight=g.sight||t;
 const d=dist(pivot,sight),yaw=angle(direction(pivot,sight)-u.h),pitch=Math.atan2(dy,d);
 const a=SUN.arc*D;
 g.yaw=approach(g.yaw,clamp(yaw,-a,a),dt*SUN.azimuth);
 g.pitch=approach(g.pitch,Math.max(SUN.min,pitch),dt*SUN.elevation);
 const error=Math.hypot(g.yaw-yaw,g.pitch-pitch);
 g.hot=clamp((w.time-g.start)/SUN.warm)*clamp(1-error/1.143);
 if(error>.0001||g.hot<1||dist(u,sight)>SUN.reach+22)return;
 const [fx,fy,fz]=eyeOfDay(u.s,g.yaw,g.pitch);
 const start={...xy(u,fx,fz),y:fy},end={x:sight.x,y:y+dy,z:sight.z};
 const {point,body,block}=shadowLine(w,u,start,end);
 g.strike=point;g.obstacle=block;
 if(block==='hull'){
  const amp=w.weather==='squall'?.321:w.weather==='mist'?.49:1;
  const energy=dt*14.38*amp;
  harm(w,u,body,energy,{fire:dt*2.34*amp});
  if(g.last!==body.id){
   g.last=body.id;
   if(body.id!==t.id)journal(w,'「'+body.name+'」横穿日珥的焦线，截住光束',u.team,u.id);
  }
  if(w.tick%10===0)signal(w,'glance',point,{owner:u.id,target:body.id,team:u.team,y:point.y});
 }
}
