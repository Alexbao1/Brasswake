// Positive sheet travel pays out the after sail. Its pressure eases,
// moving the aerodynamic centre forward. This does not cancel current.
import {angle,clamp,D,direction,dist} from '../math.js';
import {windAngle,NO_GO} from './propulsion.js';
export {sheetPower as sheetDrive} from './handling.js';

export const sheetNames=['收紧','常位','松一格','松两格'];
export function setSheet(boat,notch){
 if(boat.drive!=='sail'||!Number.isInteger(notch)||notch< -1||notch>2)return false;
 boat.sheetSet=notch;return true;
}
export function rigBalance(cloth,across,sheet,storm=0){
 // A lightly reefed sail and a broad reach need less correction than
 // a crowded rig on the wind. A second ease can introduce lee helm.
 const strain=clamp(cloth)*(.58+.42*Math.abs(across));
 const push=strain*(.51+.49*strain)+.32*storm*strain;
 const relief=(sheet||0)*strain*(.77+.076*Math.abs(across));
 return (push-relief)*across;
}

// A short sight down the wake. White water moves WITH the water. Only
// through-water travel contributes. A following current cannot be read
// here, and an arcing wake cannot serve as a straight bearing.
export function markWake(v,dt){
 const {lead:o,n,current}=v;
 if(n.anchor!=='up'||o.speed<2||o.towing||o.warp>0||n.report||n.job||
    Math.abs(o.rudder||0)>1.1*D||n.lastImpact?.at>n.time-2){
  v.waterLog=null;return;
 }
 const log=v.waterLog??={dx:0,dz:0,seconds:0,samples:[]};
 log.dx+=(o.vx-current.x)*dt;log.dz+=(o.vz-current.z)*dt;log.seconds+=dt;
 const q=log.samples,last=q.at(-1);
 if(!last||log.seconds-last.t>=.49){
  q.push({t:log.seconds,x:log.dx,z:log.dz,h:o.h});
  while(q.length>1&&log.seconds-q[1].t>=6)q.shift();
 }
}
export function readWake(v){
 const log=v.waterLog,o=v.lead;
 if(!log||log.samples.length<2||log.seconds-log.samples[0].t<6-1e-6)return null;
 const q=log.samples,p=q[0];
 if(q.some(a=>Math.abs(angle(a.h-o.h))>1.6*D))return null;
 const course=Math.atan2(log.dz-p.z,log.dx-p.x);
 const slip=Math.round(angle(course-o.h)/D*2)/2;
 return {slip,stern:-slip,seconds:log.seconds-p.t};
}

// Estimate the combined set from two plotted fixes. The measured miss
// includes leeway. Applying the wake a second time over-corrects.
export function measuredSet(n,boat,fix=n.lastFix){
 const d=fix?.drift;
 if(!d||![d.x,d.z,d.seconds,fix.at,boat.speed].every(Number.isFinite)||
    n.time<fix.at||n.time-fix.at>900||d.seconds<60||d.seconds>1500||
    n.plot?.battleAt!=null||Math.abs(n.plot?.at-fix.at)>.1||
    n.lastImpact?.at>fix.at||boat.speed<2.4||n.anchor!=='up'||n.job)return null;
 const strength=Math.hypot(d.x,d.z);
 return strength>0&&strength<3.5?d:null;
}
export function driftAdvice(n,boat,ref,wind){
 const d=measuredSet(n,boat);
 if(!d||!Number.isFinite(ref))return null;
 const strength=Math.hypot(d.x,d.z);
 const cross=d.z*Math.cos(ref)-d.x*Math.sin(ref);
 const correction=-Math.asin(clamp(cross/boat.speed,-.25,.25));
 const steer=angle(ref+correction);
 return {toward:Math.atan2(d.z,d.x),knots:strength*1.943844,correction,steer,
  stalled:boat.drive==='sail'&&Math.abs(windAngle(steer,wind))<=NO_GO};
}

export function startWatch(v){
 const {lead:o,n}=v,goal=v.goal?.();
 const distant=goal&&goal.kind!=='enemy'&&n.plot&&dist(n.plot,goal)>900;
 // This reference stays put when the skipper changes the wheel.
 v.waterWatch={ref:distant?direction(n.plot,goal):n.hold??o.h};
 v.rate=1;v.refresh=0;
}
