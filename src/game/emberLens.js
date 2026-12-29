import {bounds} from './archipelago.js';
import {markOrigin} from './paperLog.js';
import {bodyName,skyRule} from './skyLines.js';

export const films=3;
export const freshLens=()=>({left:films,prints:[]});
const within=x=>Number.isFinite(x)&&x>=0;
function onSheet(p){
 return p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.x>=bounds.left&&p.x<=bounds.right&&p.z>=bounds.top&&p.z<=bounds.bottom;
}
function validPrint(p){
 return !!p&&(p.combat==null||p.combat===true)&&within(p.at)&&within(p.t)&&Array.isArray(p.pair)&&p.pair.length===2&&
  p.pair.every(o=>o&&typeof o.body==='string'&&typeof o.name==='string'&&bodyName(o.body)===o.name&&
    within(o.alt)&&o.alt<=90)&&p.pair[0].body!==p.pair[1].body;
}
export function lensOK(e){
 return !!e&&Number.isInteger(e.left)&&e.left>=0&&e.left<=films&&Array.isArray(e.prints)&&e.prints.length<=6&&
  e.prints.every(validPrint)&&e.prints.length>=films-e.left&&
  (!Object.hasOwn(e,'pencil')||!!onSheet(e.pencil))&&
  (!Object.hasOwn(e,'lamp')||!!(e.lamp&&typeof e.lamp.name==='string'&&e.lamp.name.length<=48&&
   within(e.lamp.at)&&Number.isFinite(e.lamp.bearing)&&within(e.lamp.range)&&e.lamp.range<=80000));
}
export function expose(e,plate,combat=false){
 if(!lensOK(e)||!e.left||!validPrint(plate))return false;
 if(e.prints.some(p=>p.at===plate.at&&p.t===plate.t))return false;
 // A time stamp and two sextant readings suffice. Never copy the finder,
 // ship, almanac latitude or a calculated crossing into the exposure.
 const pair=plate.pair.map(({body,name,alt})=>({body,name,alt}));
 e.prints.push({at:plate.at,t:plate.t,pair,...(combat?{combat:true}:{})});
 if(e.prints.length>6)e.prints.shift();
 e.left--;
 return true;
}
export const lastPlate=n=>n.ember?.prints?.at(-1);

// A pencil cross updates the navigator's estimate, never the hull.
// Use the angular residuals at the spot chosen by the player, not the
// distance to a secret ship position. A stale print stays a dated mark.
export function enterCross(n,p,plate=lastPlate(n)){
 if(!plate||!n.ember?.prints.includes(plate)||!onSheet(p))return false;
 markOrigin(n,p);
 if(!n.plot||n.time<plate.at||n.plot.at>plate.at+.001)return true;
 const error=Math.hypot(...plate.pair.map((q,i)=>(skyRule.altitude(plate,i,p)-q.alt)*60*1852));
 // Old impressions cannot be used to wipe out the intervening drift.
 const age=Math.max(0,n.time-plate.at);
 if(age>45)return true;
 n.plot={x:p.x,z:p.z,fixX:p.x,fixZ:p.z,at:plate.at,miles:0,afloat:age,unlogged:Math.hypot(error,age*8)};
 return true;
}
