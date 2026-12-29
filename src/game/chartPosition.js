// The portable chart follows a single log. Camera height, pilot toggles
// and a mouse click cannot re-locate the ship in open water.
import {dist} from '../math.js';
import {berths} from './archipelago.js';
import {clear,cargoMark,cargoReach} from './pilotage.js';

export function shoreMarks(ship){
 // Only the inner roads give a free cross-check from the two pier flags.
 // A known port on the far side of an island is not a sight.
 for(const b of berths){
  if(Math.abs(ship.x-b.x)>520||Math.abs(ship.z-b.z)>520)continue;
  if(dist(ship,b)<=520&&clear(ship,b,0))return b;
 }
 return null;
}
export const estimated=n=>!!(n.plot&&!shoreMarks(n.fleet[0]));
export const chartOrigin=n=>estimated(n)?n.plot:n.fleet[0];
export function observedLocally(n,p,fog=false){
 if(!p)return false;
 if(p.kind==='enemy')return !!p.intel?.tier;
 if(p.kind==='barge')return !!p.inSight;
 if(p.kind!=='port'&&p.kind!=='cache')return false;
 const lead=n.fleet[0],reach=p.kind==='port'?(fog?690:1660):cargoReach(n,p,fog);
 p=cargoMark(n,p);
 return dist(lead,p)<=reach&&clear(lead,p,p.kind==='cache'&&n.passage&&p.id===0?2:0);
}
export const rangeOrigin=(n,p,fog=false)=>observedLocally(n,p,fog)?n.fleet[0]:chartOrigin(n);
export function relativeMark(n,p,fog=false){
 const lead=n.fleet[0],from=rangeOrigin(n,p,fog);
 p=cargoMark(n,p);
 return from===lead?p:{x:lead.x+p.x-from.x,z:lead.z+p.z-from.z};
}
export function plotRadius(n){
 const p=n.plot;
 if(!p)return 0;
 const elapsed=p.afloat??Math.max(0,n.time-p.at);
 // This is an uncertainty allowance, never the actual missing vector.
 return Math.round(Math.hypot(p.miles*.042,elapsed*.43,p.unlogged||0));
}
export function recentBattle(n){
 const at=n.plot?.battleAt;
 return at!=null&&n.time>=at&&n.time-at<300;
}
export function dueSight(n){
 if(!estimated(n)||n.path?.length||n.approach||n.job||n.sight)return false;
 const radius=plotRadius(n);
 // Stop repeating the urgent warning after five minutes. The unverified
 // position still blocks the offshore pilot until an actual fix.
 return radius>540||recentBattle(n)&&radius>=35;
}
