// The watch sets the basic yard angle. The captain moves only the after
// sheet, by up to three marks. All angles here are TRUE wind off the bow.
// The base polar already prices the hull's best point of sail. These are
// small, dimensionless corrections to that polar, not a second wind field.
import {D,clamp,lerp,smooth} from '../math.js';
import {NO_GO,windAngle} from './propulsion.js';

export function sheetPower(sheet,across,a){
 const k=clamp(sheet||0,-1,2);
 if(!k)return 1;
 // Keep the original beam reach (and pre-v8 actions) bit for bit.
 const q=Math.abs(k);
 const beam=1-q*(k<0?.043:.022+.021*(q-1))*(.55+.45*Math.abs(across));
 if(!Number.isFinite(a))return beam;
 const deg=Math.abs(a)/D;
 if(deg>=82&&deg<=98)return beam;
 // Below a close reach, sheeting in lets the sail draw. The same
 // setting stalls the sail on a broad reach. Neutral is always usable.
 const fromBeam=deg<82?smooth((82-deg)/24):smooth((deg-98)/30);
 const run=smooth((deg-145)/25);
 const tight=deg<82?.046:lerp(-.09,-.133,run);
 const one=deg<82?-.077:lerp(.044,.031,run);
 const two=deg<82?-.156:lerp(-.014,.062,run);
 const change=k<0?-k*tight:k<=1?k*one:lerp(one,two,k-1);
 return lerp(beam,1+change,fromBeam);
}

// Read the actual line in transit. In the small overlap between two
// useful settings both draw. A telltale must not nag for a trivial gain.
export function clothState(u,wind){
 if((u.canvas||0)<.08||u.anchored||u.moored||!Number.isFinite(wind))return 'idle';
 const a=Math.abs(windAngle(u.h,wind));
 if(a<=NO_GO)return 'irons';
 const side=Math.sin(wind-u.h),k=u.sheet||0;
 const now=sheetPower(k,side,a);
 let best=now,mark=k;
 for(let i=-1;i<=2;i++){
  const push=sheetPower(i,side,a);
  if(push>best){best=push;mark=i}
 }
 if(best-now<=.011)return 'drawing';
 return k<mark?'tight':'loose';
}

// Propeller discharge helps an immersed rudder on a short burst ahead.
// No shaft motion, no wash. Sternway never creates a free pivot at rest.
export function propWash(u,s){
 if(s.drive!=='screw'||!(u.shaft>0&&u.speed>.06))return 0;
 return smooth((u.speed-.06)/.53)*clamp(u.shaft/(s.speed*.35))*
        (1-smooth(u.speed/(s.speed*.58)));
}

// A swimming hull can coast with fins folded. As the tail stops beating,
// a deliberate turn opens the pectoral fins. It trades way for curvature.
export function finSpread(u,s){
 if(s.drive!=='living'||!(u.speed>.15))return 0;
 const glide=1-smooth(Math.abs(u.shaft??u.speed)/(s.speed*.34));
 return glide*smooth((Math.abs(u.wheel||0)-.18)/.69)*smooth((u.speed-.15)/(s.speed*.17));
}
