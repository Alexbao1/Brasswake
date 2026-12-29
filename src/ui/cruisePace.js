import {angle,clamp,dist} from '../math.js';
import {openWaterScale} from '../game/world/bluewater.js';
import {rateLimit} from '../game/reckoning.js';

import {supplyAt} from '../game/roadsteadCall.js';
import {berths} from '../game/archipelago.js';

// A watch starts after an uninterrupted leg, not after the last mouse event.
// Dwell is real time. The distance gate integrates through-water speed before
// chart compression so a drifting/stopped boat can't start a fast clock.
export const cruiseEntry={seconds:18,metres:180,leg:1600};
export function takeHelm(v){
 v.steadySeconds=0;v.steadyMetres=0;v.fastWatch=false;v.expectedRate=1;
 if(v.convoy){v.convoy.straightRun=0;v.convoy.chartScale=1}
 if(v.rate!==1)v.refresh=0;
 v.rate=1;
}
function shortLeg(n,l,active){
 if(supplyAt(n,active?620:1050))return true;
 const last=n.path?.at(-1)??n.mark;
 if(last&&dist(l,last)<(active?650:cruiseEntry.leg))return true;
 if(berths.some(p=>Math.abs(l.x-p.x)<950&&dist(l,p)<(active?530:950)))return true;
 // The entire box-and-back shakedown is local. An expedition past the
 // entrance can still engage a long watch without having done the lesson.
 return n.passage?.bay&&dist(l,berths[0])<2100;
}
export function paceWatch(v,dt,steer=0){
 const {n,lead:l,convoy:q}=v;
 const auto=v.a.options.autoCruise!==false;
 if(v.autoSetting!==auto){v.autoSetting=auto;takeHelm(v)}
 const bend=Math.abs(l.rudder||0)>.05||n.path?.length&&dist(n.path[0],l)<Math.max(100,l.speed*9);
 const passing=bend&&n.path?.length>1&&n.going?.startsWith('p')&&!n.approach&&!q.contact&&!q.bank&&!q.weather;
 if(steer||v.drill||n.anchor!=='up'||n.signal||n.detail||n.report||n.job||
    n.sight>0||l.warp>0||l.speed<1.4||q.threat||q.slow||q.handover||q.forced!=null||
    q.obstructed||n.approach?.stage==='helm'||n.launch||n.turnLeft!=null||
    !n.path?.length&&(n.hold==null||Math.abs(angle(l.h-n.hold))>.18)||
    bend&&!passing||shortLeg(n,l,v.fastWatch)||v.instrument){
  takeHelm(v);return 1;
 }
 // A stopped simulation consumes no dwell time. Looking round, spyglass,
 // wheel zoom, a camera blend and the shutter are not helm orders.
 if(!dt||v.a.modal||v.paused||v.panel)return v.rate;
 const cap=Math.min(passing?2:8,rateLimit(q));
 if(cap<=1){takeHelm(v);return 1}
 if(v.expectedRate>1&&v.rate===1)takeHelm(v);
 const step=clamp(dt,0,.25);
 const t=v.steadySeconds=Math.min(40,(v.steadySeconds||0)+step);
 v.steadyMetres=Math.min(500,(v.steadyMetres||0)+step*l.speed);
 if(!v.fastWatch&&t+1e-6>=cruiseEntry.seconds&&v.steadyMetres+1e-6>=cruiseEntry.metres&&!passing){
  v.fastWatch=true;v.steadySeconds=cruiseEntry.seconds;
 }
 const age=v.steadySeconds-cruiseEntry.seconds;
 q.spatialLimit=openWaterScale;
 q.straightRun=passing||!v.fastWatch||v.a.options.shorterSea===false?0:clamp((age-6)/7);
 const rate=!auto||!v.fastWatch?1:Math.min(cap,age<6?2:age<12?4:8);
 if(v.rate!==rate)v.refresh=0;
 v.expectedRate=v.rate=rate;
 return rate;
}
