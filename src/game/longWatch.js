import {angle,clamp} from '../math.js';

// At sea one local metre can cover several chart metres. The same translation
// goes to every hull and the local formation trail. Helm, rig, signals, guns,
// sea state, calendar and physical separation keep the ordinary ship clock.
// Only the separable safety function reads geography. Never apply to a save
// being validated, a replay or another caller of Convoy.step().
export function offshoreRun(v,x,z,dt,helm,assisted){
 const {n,lead:l}=v;
 const distance=Math.hypot(l.x-x,l.z-z);
 v.chartScale=1;
 if(!v.spatialLimit||!v.straightRun||dt>.051||!distance||helm||v.side||n.launch||
   l.speed<2.5||n.anchor!=='up'||n.job||n.signal||n.detail||n.report||n.sight||
   l.warp>0||v.handover||v.alert||v.threat||v.slow||v.obstructed||v.roll?.delay>145||
   n.lastImpact?.at>n.time-4||n.split&&n.split.port!==n.split.starboard||
   n.fleet.some(u=>u.anchored||u.warp>0)||v.avoid?.some(Boolean)||
   Math.abs(l.rudder||0)>.042||(!assisted&&(n.hold==null||Math.abs(angle(n.hold-l.h))>.105)))return;
 const limit=v.spatialLimit(v);
 if(!(limit>1))return;
 const extra=Math.min((Math.min(16,limit)-1)*clamp(v.straightRun),10/distance);
 const dx=(l.x-x)*extra,dz=(l.z-z)*extra;
 const forward=(l.speed-(l.warpSpeed||0))*dt*extra;
 for(const u of n.fleet){u.x+=dx;u.z+=dz}
 for(const u of n.wake){u.x+=dx;u.z+=dz}
 // Dead reckoning integrates ordered heading, not the translated true point.
 // Keep leeway and set accumulated, including the folded distance.
 n.plot.x+=Math.cos(l.h)*forward;n.plot.z+=Math.sin(l.h)*forward;
 n.plot.miles+=Math.abs(forward);
 n.plot.afloat=(n.plot.afloat??Math.max(0,n.time-n.plot.at))+extra*dt;
 const travelled=extra*distance;
 n.sailed+=travelled;n.legMiles+=travelled;if(!assisted)n.handMiles+=travelled;
 v.chartScale=1+extra;
 v.shiftX=(v.shiftX||0)+dx;v.shiftZ=(v.shiftZ||0)+dz;
}
