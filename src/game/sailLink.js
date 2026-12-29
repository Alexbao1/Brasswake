import {HULLS,stats} from './hulls.js';
import {hasOrigin} from './shipOrigins.js';

// A class can be ordered under sail, or drive on steam. Inspect the actual
// ship's equipment. The live helm checks range, orders, wind and cooldown.
export function sailSkill(v){
 if(!v||!Object.hasOwn(HULLS,v.type))return '';
 const s=stats(v),device=s.trait.device;
 return s.drive==='sail'&&(device==='kite'||device==='swift')?device:'';
}

export function canFollowSail(flag,wing){
 if(!flag||!wing||flag.id===wing.id||!hasOrigin(flag.faction)||flag.faction==='common'||flag.faction!==wing.faction)return false;
 const signal=sailSkill(flag);
 return !!signal&&signal===sailSkill(wing);
}
