import {beak} from '../game/breacher.js';
import {submerged} from '../game/biometry.js';
import {clamp,angle,xy,coords,sqdist} from '../math.js';
import {CRADLE,opening,span} from '../game/lofts.js';

// Keel sections drive physically distinct collision hulls including the channel
// between the two pontoons. A ship can sail between them in either direction.
export function sections(u){
 if(u.device!=='dock')return [{center:0,width:span(u.s,u.deployment)}];
 const c=(CRADLE.center+CRADLE.stroke*(u.deployment||0))*u.s.beam;
 const width=u.s.beam*CRADLE.beam;
 return [{center:c,width},{center:-c,width}];
}
export function footprints(u,fullBeam=false){
 const forms=sections(u).map(({center,width})=>{
  const r=width*(fullBeam ? .5 : .48),n=u.s.length*.473-r;
  return {a:xy(u,-n,center),b:xy(u,n,center),r};
 });
 const blade=beak(u.s);
 if(blade){
  const {root,tip,radius:r}=blade;
  forms.push({a:xy(u,root),b:xy(u,tip-r),r,beak:true});
  if(u.device==='auger'){
   forms.push({a:xy(u,root-.043*u.s.length),b:xy(u,root+.078*u.s.length),r:u.s.beam*.276,beak:true});
  }
 }
 return forms;
}
export function lane(dock,ship){
 if(dock===ship||dock.device!=='dock'||ship.device==='dock'||ship.defeat==='escaped')return null;
 const {f,r}=coords(dock,ship),delta=angle(ship.h-dock.h);
 const spread=span(ship.s,ship.deployment),gap=opening(dock.s,dock.deployment);
 const hull=spread+.91*Math.max(0,ship.s.length-spread)*Math.abs(Math.sin(delta));
 const spare=(gap-hull)*.5-Math.abs(r);
 return {f,r,delta,spread,gap,hull,spare};
}
export function berthed(dock,ship){
 const a=lane(dock,ship);
 return !!a&&a.spare>=-.251&&Math.abs(a.f)<=dock.s.length*.326;
}
// A mechanical interlock refuses to close on an occupied slip. The shipwright
// stops the pair of pontoons even if there is a drifting, disabled ship inside.
export function blockedSlip(w,dock){
 for(const s of w.ships){
  if(s===dock||s.defeat==='escaped'||submerged(s))continue;
  if(sqdist(dock,s)>((s.s.length+dock.s.length)*.528)**2)continue;
  const pos=coords(dock,s);
  const d=angle(s.h-dock.h),B=span(s.s,s.deployment),r=B*.491;
  const fore=.466*s.s.length-r;
  const reach=fore*Math.abs(Math.cos(d))+r;
  if(Math.abs(pos.f)>dock.s.length*.487+reach)continue;
  const side=Math.min(fore,Math.max(0,dock.s.length*.485+reach-Math.abs(pos.f)));
  if(Math.abs(pos.r)<opening(dock.s,dock.deployment)*.5+r+side*Math.abs(Math.sin(d)))return true;
 }
 return false;
}
// Normal helm orders through the opening should not trigger evasive steering.
// Once the pilot has actually lined up the keel, the leads only trim the yaw.
export function throughSlip(ship,dock,heading){
 if(dock.device!=='dock'||dock.deployment<.23||ship.auto||ship.guide)return null;
 const a=lane(dock,ship);
 if(!a||a.spread+1>a.gap||Math.abs(Math.sin(a.delta))>.258)return null;
 const f=Math.cos(a.delta)>0?1:-1;
 const ahead=-a.f*f;
 if(ahead<-15||Math.abs(a.r)>Math.max(0,a.gap-a.spread)*.38+clamp(ahead-48,0,115)*.163)return null;
 if(Math.abs(Math.sin(heading-dock.h))>.342)return null;
 const steer=clamp(-a.r*f/Math.max(31,ahead-32),-.147,.147);
 return angle(dock.h+(f<0?Math.PI:0)+steer);
}
