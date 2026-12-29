// A fine order on a powered flagship is a setting on the machinery, not
// a speed governor. A new course, a sea change or a turn can spoil the match.
// No escort positions, current vectors or future wind enter the estimate.
import {gearFor,gearFraction} from '../sim/navalMotion.js';
import {sailFactor,driveNames} from './propulsion.js';

const powered=u=>u?.drive!=='sail'&&Object.hasOwn(driveNames,u?.drive);
const markOK=q=>Number.isInteger(q)&&q>=20&&q<=100&&q%5===0;
const reserved=q=>q===35||q===68||q===100||q===0||q===-30;
const freeHelm=n=>n?.underway&&Object.hasOwn(driveNames,n.fleet?.[0]?.drive)&&n.anchor==='up'&&!n.job&&
 !n.path?.length&&!n.split&&!n.fleet[0].warp&&n.approach?.stage!=='pilot';
export function validPace(n){
 const q=n.cruiseMark;
 return q==null||!!freeHelm(n)&&validLever(n,q)&&!reserved(q)&&leverGear(q)===n.gear;
}
const validLever=(n,q)=>Number.isFinite(q)&&Number.isInteger(q*10)&&q<=100&&q>=(powered(n.fleet[0])?-30:0);
const leverGear=q=>q<0?-1:q>0?Math.max(1,gearFor(q/100)):0;
export function setPace(n,q){
 return powered(n?.fleet?.[0])&&markOK(q)&&setLever(n,q);
}
export function setLever(n,q){
 if(!freeHelm(n)||n.report||!validLever(n,q))return false;
 delete n.launch;
 n.gear=leverGear(q);
 if(reserved(q))delete n.cruiseMark;
 else n.cruiseMark=q;
 return true;
}
export function requestedFraction(n){
 return n.cruiseMark==null?gearFraction(n.gear):n.cruiseMark/100;
}
// W and S always move in the requested direction. At 60% a single W
// picks up the regular 68% notch, while at 70% that same W orders full.
export function stepGear(n,step){
 const mark=n.cruiseMark;
 if(mark==null)return n.gear+step;
 if(mark<0)return step>0?0:-1;
 return step>0?(mark<35?1:mark<68?2:3):(mark>68?2:mark>35?1:0);
}
function fleetMark(v){
 const {n,info,vessels,wind}=v,lead=n.fleet?.[0];
 if(!lead||!info||!vessels||info.length<2||!Number.isFinite(wind)||!Number.isFinite(lead.h))return null;
 const along=Math.cos(lead.h-wind);
 let slow=Infinity,own=0;
 for(let i=0;i<info.length;i++){
  const s=info[i],capacity=s.speed*(.8+.2*vessels[i]?.health);
  // Estimate a sustained run from the ship register and wind off our bow.
  // A sail escort can still choose a different sheet or have to tack.
  const pull=s.drive==='sail'?sailFactor(lead.h,wind):1+along*(s.sail||0)*.14;
  if(i===0)own=capacity*pull;
  else slow=Math.min(slow,capacity*pull);
 }
 if(!(own>0)||!Number.isFinite(slow))return null;
 return Math.min(100,Math.max(0,5*Math.round(20*slow/own)));
}
export function paceReading(v){
 const n=v?.n,locked=!freeHelm(n)||!powered(n.fleet[0])||!!n.report;
 const setting=n&&!n.split?Math.max(0,Math.round(requestedFraction(n)*100)):0;
 return {setting,limit:locked?null:fleetMark(v),locked};
}
