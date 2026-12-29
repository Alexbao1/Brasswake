import {dist,mod} from '../math.js';
import {tracksFor,validPatrolPhase,validPatrolWatch} from './patrolRoutes.js';
import {raidersFor,open} from './pilotage.js';
import {solarDay} from './almanac.js';

function entries(n,o,check){
 return !!o&&typeof o==='object'&&!Array.isArray(o)&&Object.entries(o).every(([id,v])=>
  tracksFor(n)[+id]?.id===Number(id)&&id===String(+id)&&check(v,+id));
}
export function validPatrolLog(n,day){
 if(n.patrolEdition!==undefined&&n.patrolEdition!==1)return false;
 if(n.patrolEdition===1&&(!Number.isSafeInteger(n.day)||n.day<1||n.day>day))return false;
 if(n.patrolPhase!==undefined&&!entries(n,n.patrolPhase,(x,id)=>validPatrolPhase(x)&&x>=0&&x<tracksFor(n)[id].period))return false;
 // A ship can put in and sail out again immediately. Check the chase
 // snapshot even at a berth if it will be carried to the next watch.
 if(n.v!==2||!n.underway&&(n.patrolEdition!==1||n.pursuit==null))return true;
 return entries(n,n.pursuit,w=>validPatrolWatch(w,n.time));
}

function restoreLookout(n){
 // A previous version saved a report while the old circuit was paused.
 // Resume the ship the captain was looking at, even before an interception.
 // No other ship gets this compatibility position or a new sighting.
 if(!n.report||n.pursuit?.[n.report.id])return;
 const {id,ship}=n.report,r=raidersFor(n)[id],p=n.survey?.reports?.[id];
 const a=n.time*.054+id*1.63,vx=-54*Math.sin(a),vz=39*Math.cos(a);
 const old=p&&Math.abs(n.time-p.at)<.5?p:{x:r.x+54*Math.cos(a),z:r.z+39*Math.sin(a)};
 if(dist(n.fleet[ship],old)>1400||!open(old,45)){
  n.report=null;delete n.seen[id];return;
 }
 n.pursuit[id]={x:old.x,z:old.z,h:Math.atan2(vz,vx),speed:Math.hypot(vx,vz)*.054};
}

// A day spent waiting in port costs one sky cycle. Days already paid for
// during a crossing are not charged twice. Never adjust an active watch,
// a saved fight, the sky, commerce, or the ship's own navigation clock.
export function openPatrolLog(n,day){
 const current=n.patrolEdition===1;
 if(!current&&n.v===2&&n.underway)restoreLookout(n);
 n.patrolEdition=1;
 if(n.underway)return;
 const entered=current&&Number.isSafeInteger(n.day)&&n.day>0?n.day:day;
 const elapsed=Math.max(0,day-entered);
 if(!elapsed)return current?n.pursuit:undefined;
 const phase=n.patrolPhase??={};
 for(const {id,period} of tracksFor(n)){
  phase[id]=mod((phase[id]??0)+elapsed*solarDay,period);
 }
}
