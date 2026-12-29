import {contactHorizon} from '../game/breacher.js';
import {shellDown,submerged} from '../game/biometry.js';
import {clamp,coords,sqdist} from '../math.js';
import {footprints} from './cradle.js';
import {signal,journal,unit,loose} from './world.js';

// Reflections use the very same hull facets as ordinary shell entry. Custody of
// the projectile changes once so an incoming gunner can be hit by the rebound.
export function glancing(w,shot,t,hit,p){
 if(!shellDown(t)||shot.bounced)return false;
 if(!['solid','hot','chain'].includes(shot.kind)||hit.incidence>.763)return false;
 const normal=t.h+Math.atan2(hit.side,hit.normal);
 const dx=Math.cos(normal),dz=Math.sin(normal),dot=shot.dx*dx+shot.dz*dz;
 if(dot>-.001)return false;
 const length=Math.max(59,Math.min(229,(shot.range*.67-shot.travel*.453)*.768));
 const ux=shot.dx-2*dot*dx,uz=shot.dz-2*dot*dz;
 const source=unit(w,shot.owner);
 if(source&&source.team!==t.team)source.score.hits++;
 const height=clamp(shot.y,2.21,6.77);
 Object.assign(shot,{x:p.x+.143*ux,z:p.z+.143*uz,y:height,startY:height,owner:t.id,team:t.team,dx:ux,dz:uz,
  range:length,h:Math.atan2(uz,ux),travel:0,height:1.317,lit:false,kind:'solid',
  power:shot.power*.52,speed:shot.speed*.73,bowDistance:0,bounced:true,through:[]});
 t.score.rebounds=(t.score.rebounds||0)+1;
 if(w.time-(t.lastGlance??-8)>3.74){
  journal(w,'「'+t.name+'」的螺甲弹开了炮弹',t.team,t.id);t.lastGlance=w.time;
 }
 signal(w,'glance',p,{target:t.id,owner:t.id,team:t.team,y:height,heading:shot.h});
 return true;
}
// The diver cannot open its pressure bell through another keel. A crew which
// runs its ballast timer out underneath a convoy must clear the shadow first.
export function occupied(w,u){
 if(!submerged(u))return null;
 for(const body of w.ships){
  if(body===u||body.defeat==='escaped'||submerged(body)||sqdist(body,u)>(contactHorizon(u.s)+contactHorizon(body.s)+1.25)**2)continue;
  const a=footprints(u)[0];
  for(const b of footprints(body)){
   const nearest=(p,h)=>{
    const x=h.b.x-h.a.x,z=h.b.z-h.a.z;
    const f=clamp((x*(p.x-h.a.x)+z*(p.z-h.a.z))/(x*x+z*z||1));
    return (p.x-h.a.x-f*x)**2+(p.z-h.a.z-f*z)**2;
   };
   const cover=(a.r+b.r+1.24)**2;
   if(Math.min(nearest(a.a,b),nearest(a.b,b),nearest(b.a,a),nearest(b.b,a))<=cover)return body;
   const cross=(h,p)=>(h.b.x-h.a.x)*(p.z-h.a.z)-(h.b.z-h.a.z)*(p.x-h.a.x);
   if(cross(a,b.a)*cross(a,b.b)<0&&cross(b,a.a)*cross(b,a.b)<0)return body;
  }
 }
 return null;
}
export function easeOut(w,u,dt){
 const ship=occupied(w,u);
 if(ship){
  if(!u.obstructed)journal(w,'「'+u.name+'」上方有船，保持潜航并向舷外排水侧移',u.team,u.id);
  const f=coords(ship,u).r;
  loose(w,u,ship.h+(f<0?-1:1)*Math.PI*.5,dt*7.53);
 }
 u.obstructed=ship?.id||0;
 return !!ship;
}
