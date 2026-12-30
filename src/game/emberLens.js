import {bounds} from './archipelago.js';
import {markOrigin} from './paperLog.js';
import {bodyName,skyRule} from './skyLines.js';
import {isRing,ringReference,ringOffset,northDegree,eastDegree,meridianX} from './polarSight.js';

export const films=3;
export const freshLens=()=>({left:films,prints:[]});
const within=x=>Number.isFinite(x)&&x>=0;
function onSheet(p){
 return p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.x>=bounds.left&&p.x<=bounds.right&&p.z>=bounds.top&&p.z<=bounds.bottom;
}
function validPrint(p){
 if(p?.kind==='ring')return isRing(p);
 return !!p&&(p.combat==null||p.combat===true)&&within(p.at)&&within(p.t)&&Array.isArray(p.pair)&&p.pair.length===2&&
  p.pair.every(o=>o&&typeof o.body==='string'&&typeof o.name==='string'&&bodyName(o.body)===o.name&&
    within(o.alt)&&o.alt<=90)&&p.pair[0].body!==p.pair[1].body;
}
export function lensOK(e){
 return !!e&&Number.isInteger(e.left)&&e.left>=0&&e.left<=films&&Array.isArray(e.prints)&&e.prints.length<=6&&
  e.prints.every(validPrint)&&e.prints.length>=films-e.left&&
  (!Object.hasOwn(e,'setAt')||within(e.setAt))&&
  (!Object.hasOwn(e,'pencil')||!!onSheet(e.pencil))&&
  (!Object.hasOwn(e,'lamp')||!!(e.lamp&&typeof e.lamp.name==='string'&&e.lamp.name.length<=48&&
   within(e.lamp.at)&&Number.isFinite(e.lamp.bearing)&&within(e.lamp.range)&&e.lamp.range<=80000));
}
export function expose(e,plate,combat=false){
 if(!lensOK(e)||!e.left||!validPrint(plate))return false;
 if(e.prints.some(p=>p.at===plate.at&&p.t===plate.t))return false;
 // The ship, its true position and any solved crossing stay out of the
 // exposure. Old paired sights may remain alongside ring impressions.
 const {kind,at,t,clock,alt,ring}=plate;
 const print=isRing(plate)?{kind,at,t,clock,alt,ring}:
  {at,t,pair:plate.pair.map(({body,name,alt})=>({body,name,alt}))};
 if(combat)print.combat=true;
 e.prints.push(print);
 if(e.prints.length>6)e.prints.shift();
 e.left--;
 return true;
}
export const lastPlate=n=>n.ember?.prints?.findLast(p=>!!p.pair);

// A pencil cross updates the navigator's estimate, never the hull.
// Use the angular residuals at the spot chosen by the player, not the
// distance to a secret ship position. A stale print stays a dated mark.
export function enterCross(n,p,plate=lastPlate(n)){
 if(!plate||!n.ember?.prints.includes(plate)||!onSheet(p))return false;
 markOrigin(n,p);
 if(!n.plot||n.time<plate.at||n.plot.at>plate.at+.001)return true;
 // A hand mark alone remains a pencil mark. Only an actual annotated
 // exposure can reset dead reckoning, and only to the user's own point.
 if(isRing(plate)&&plate.thread==null)return true;
 const error=isRing(plate)?Math.hypot(
  p.z-(35-plate.alt)*northDegree,
  (p.x-meridianX)-eastDegree*ringOffset(plate.thread,ringReference(plate.clock))
 ):Math.hypot(...plate.pair.map((q,i)=>(skyRule.altitude(plate,i,p)-q.alt)*60*1852));
 // Old impressions cannot be used to wipe out the intervening drift.
 const age=Math.max(0,n.time-plate.at);
 if(age>45)return true;
 n.plot={x:p.x,z:p.z,fixX:p.x,fixZ:p.z,at:plate.at,miles:0,afloat:age,unlogged:Math.hypot(error,age*8)};
 return true;
}
