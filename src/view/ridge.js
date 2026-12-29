import {groundSample} from '../game/archipelago.js';
import {clamp,smooth} from '../math.js';

// The last street doubles as the retaining wall for the uphill cottages.
// Keep a level run behind the courthouse before climbing to the mill.
export const ridgeWalk=14.51,ridgeFloor=15.41;
export function lane(land,x){
 return land.r-139.1-32.9*smooth((x-131)/47);
}
const mills=new WeakMap();
export function ridgeMill(land){
 if(!mills.has(land)){
  const x=178,z=lane(land,x);
  const y=clamp(groundSample(land,x,z).height+2.7,18,33);
  mills.set(land,{x,y,z});
 }
 return mills.get(land);
}
export function laneTop(land,x){
 return ridgeWalk+(ridgeMill(land).y-ridgeWalk)*clamp((x-136)/32);
}

// Upper bound for soil only. The earth is cut back behind the retaining
// wall, never raised to make the street float above a low shoreline.
export function terraceCeiling(land,x,z){
 const d=land.r-z;
 if(d<128||d>197||x< -149||x>202)return Infinity;
 let limit=Infinity;
 if(x<=143&&d<=157)limit=ridgeWalk-1.04+.067*Math.max(0,d-142);
 if(x>128){
  if(x<176&&Math.abs(z-lane(land,x))<12)limit=Math.min(limit,laneTop(land,x)-2.1);
  const p=ridgeMill(land);
  if(Math.hypot(p.x-x,p.z-z)<22)limit=Math.min(limit,p.y-1.08);
 }
 return limit;
}
export function inVillage(land,x,z){
 const d=land.r-z;
 if(x< -158||x>210||d<112||d>212)return false;
 if(x<150&&d<172)return true;
 return x>121&&Math.abs(z-lane(land,x))<32;
}
