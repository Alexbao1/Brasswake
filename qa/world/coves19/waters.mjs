// QA boat centres in metres, not ship destinations or player pins.
import {baySites} from '../../../src/game/world/baySites.js';
import {cacheAt,clear} from '../../../src/game/pilotage.js';
import {berths} from '../../../src/game/archipelago.js';
import {relayRock} from '../../../src/game/world/meridian.js';
import {sightRange} from '../../../src/game/survey.js';
import {dist} from '../../../src/math.js';

export const box=cacheAt({passage:{bay:true}},0);
export const pilots={
 vane:[578,269],white:[1186,552],yellow:[1186,552],
 station:[2220,1480],belfry:[3540,2580],salt:[2480,2940],nets:[3560,3720],
 veil:[5180,4250],wreck:[5580,5370],blow:[6970,5990],dome:[8340,7070],arch:[9188,8899]
};
export function eye(p){
 const [x,z]=pilots[p.key];
 return {x,z,h:Math.atan2(p.z-z,p.x-x)};
}

export const patrolWaters=[{x:2300,z:4600,r:760},{x:11022,z:7245,r:900}];
// Conservative local footprint independent of optional 3-D modules.
export const footprints=baySites.flatMap(p=>(p.key==='white'?[0,65,135]:[0]).map(d=>({
 key:p.key,x:p.x+d*Math.cos(p.h),z:p.z+d*Math.sin(p.h),r:p.key==='white'?4:12
})));
export function gap(a,b,q){
 const x=b.x-a.x,z=b.z-a.z;
 const t=Math.max(0,Math.min(1,((q.x-a.x)*x+(q.z-a.z)*z)/(x*x+z*z||1)));
 return Math.hypot(q.x-a.x-x*t,q.z-a.z-z*t)-(q.r||0);
}

export const shortOf=(from,to,d)=>{
 const r=d/dist(from,to);
 return {x:to.x-(to.x-from.x)*r,z:to.z-(to.z-from.z)*r};
};
const home=berths[0],arch=baySites.find(p=>p.key==='arch');
export const runs={
 box:[home,box],
 bell:[box,shortOf(box,relayRock,310)],
 bridge:[home,shortOf(home,arch,230)],
 salt:['station','salt','nets','veil','wreck','blow','dome','arch'].map(key=>eye({key})),
 post:['station','belfry','veil','wreck','blow','dome','arch'].map(key=>eye({key}))
};
// Static envelopes, not the live ship's field of view. Check a clear ray
// every 25 m. Absence of fog is not proof the player has looked that way.
export function sweep(legs,cap=sightRange(false),recognize=false){
 let length=0,maxGap=0,gap=0,peak=0,lit=0;
 const seen=new Set();
 for(let j=1;j<legs.length;j++){
  const a=legs[j-1],b=legs[j],span=dist(a,b),steps=Math.ceil(span/25);
  for(let i=1;i<=steps;i++){
   const p={x:a.x+(b.x-a.x)*i/steps,z:a.z+(b.z-a.z)*i/steps};
   let visible=0;
   for(const q of baySites){
    // Stop on the near face if a live build includes mark colliders.
    if(dist(p,q)>(recognize?Math.min(q.reach,cap):cap)||!clear(p,shortOf(p,q,16),2))continue;
    seen.add(q.key);visible++;
   }
   peak=Math.max(peak,visible);
   if(visible){lit+=span/steps;gap=0}
   else gap+=span/steps;
   maxGap=Math.max(maxGap,gap);
  }
  length+=span;
 }
 return {m:Math.round(length),pct:Math.round(lit*100/length),maxGap:Math.ceil(maxGap),peak,seen:[...seen]};
}
