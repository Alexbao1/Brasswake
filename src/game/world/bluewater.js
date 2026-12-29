import {bayBodies} from './bayBodies.js';
// sea-mile@1. Spatial ceiling only. The helm owns the switch, straight-run
// eligibility, clock, displacement cap and translation of the whole convoy.
import {smooth} from '../../math.js';
import {berths,bounds,islands} from '../archipelago.js';
import {mealSite} from '../mealSite.js';
import {cacheAt,caches,raidersFor} from '../pilotage.js';
import {tracksFor,patrolFrame} from '../patrolRoutes.js';
import {fronts,movingFront} from '../weather.js';
import {coastClearance} from './coasts.js';

const ramp=2600,shore=1150;
const fixed=[
 ...bayBodies.map(p=>({x:p.x,z:p.z,r:p.r+1250})),
 ...berths.map(p=>({x:p.x,z:p.z,r:1900})),
 {x:mealSite.x,z:mealSite.z,r:mealSite.r+1700},
 // The outermost shoal tooth is 22.5 m beyond its source circle. Include
 // the slope as well as the 1040 m lookout, and the 1700 m tower sight.
 ...islands.map(p=>({x:p.x,z:p.z,r:p.r+(p.beacon?1750:shore+100)})),
 // Full transverse tide and eastern flow discs from coasts.passageAt.
 {x:20000,z:-12800,r:4050},{x:99000,z:-5000,r:7050}
];

// Avoid taking roots for distant candidates. 'left' is the smallest free
// distance to a protected area so far, capped at the end of the ramp.
function gap(left,p,q,r){
 const dx=p.x-q.x,dz=p.z-q.z,d2=dx*dx+dz*dz;
 return d2>=(r+left)**2?left:Math.sqrt(d2)-r;
}

export function openWaterScale(v){
 const {n,c}=v,ships=n.fleet,p=ships?.[0];
 const day=c?.day??n.day??1,time=n.time??0;
 if(!Number.isFinite(day)||!Number.isFinite(time))return 1;
 if(!p||n.underway===false||n.anchor&&n.anchor!=='up'||n.job||n.detail||n.report||
    n.launch||n.lines||c?.battle||v.forced!=null||v.contact||v.threat||
    v.weather&&v.weather!=='fair'&&v.weather!=='clear')return 1;

 // A disc around the lead contains every keel, including a straggler.
 // Translate it rigidly: a bow outside the flagship's corridor still wins.
 let cover=0;
 for(let i=0;i<ships.length;i++){
  const u=ships[i],s=v.info?.[i];
  if(u.warp>0)return 1;
  const hull=Math.max(s?.length??u.length??60,s?.beam??0)*.5;
  cover=Math.max(cover,Math.hypot(u.x-p.x,u.z-p.z)+hull);
 }
 let left=Math.min(ramp+cover,p.x-bounds.left-shore,bounds.right-p.x-shore,
  p.z-bounds.top-shore,bounds.bottom-p.z-shore);
 if(!(left>cover))return 1;
 for(const b of fixed){
  left=gap(left,p,b,b.r);
  if(left<=cover)return 1;
 }
 left=Math.min(left,coastClearance(p,left+shore)-shore);
 if(!(left>cover))return 1;

 // n.path contains remaining pilot legs. v.path is a wake behind the ship.
 if(n.path)for(const q of n.path)left=gap(left,p,q,1250);
 const detours=v.detours??n.navigation?.detours;
 if(detours)for(const leg of detours){
  if(leg&&leg.expires>=time)for(const q of leg.path)left=gap(left,p,q,1250);
 }
 // A pencil destination is measured from dead reckoning. Moving a mark
 // must not turn the scale change into a probe of the true flagship fix.
 if(n.mark)left=gap(left,n.plot??p,n.mark,1250);
 for(const b of caches){
  if(!n.collected?.includes(b.id))left=gap(left,p,n.floats?.[b.id]??cacheAt(n,b.id),1050);
 }
 if(n.floats)for(const id in n.floats){
  const q=n.floats[id];
  if(+id>=caches.length&&q?.left)left=gap(left,p,q,1050);
 }
 if(!(left>cover))return 1;

 for(const route of tracksFor(n)){
  const id=route.id;
  if(n.respite?.[id]>day)continue;
  if(n.route==='tip'+id)left=gap(left,p,raidersFor(n)[id],1250);
  const watch=n.pursuit?.[id],reach=left+1500;
  // The corridor bounds include the fleet pad. A pursuit can leave it.
  if(!watch&&(p.x<route.left-reach||p.x>route.right+reach||
             p.z<route.top-reach||p.z>route.bottom+reach))continue;
  const enemy=watch??patrolFrame(route,time+(n.patrolPhase?.[id]??0));
  left=gap(left,p,enemy,1500+route.pad);
  if(left<=cover)return 1;
 }

 // Respect weatherField's replacement front during manoeuvre exercises.
 // Include the leading pressure gradient, tide and any escort inside a bank.
 if(v.cloud)left=Math.min(left,v.cloud.range-650);
 if(n.exerciseFront)left=gap(left,p,n.exerciseFront,n.exerciseFront.r+650);
 else for(const source of fronts){
  const reach=left+source.r+710+650;
  if(Math.abs(p.x-source.x)>reach||Math.abs(p.z-source.z)>reach)continue;
  const b=movingFront(source,day,time);
  left=gap(left,p,b,b.r+650);
  if(left<=cover)return 1;
 }
 return left>cover?1+15*smooth((left-cover)/ramp):1;
}
