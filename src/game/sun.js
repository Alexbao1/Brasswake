import {D,clamp,smooth,lerp} from '../math.js';
import {loft} from './lofts.js';

// Azimuth is measured in the deck plane, positive to starboard. Elevation
// is measured above the water. A protected lens sits at the parabolic focus.
export const SUN={arc:121,reach:790,span:8.12,azimuth:1.323,elevation:.827,rest:.719,warm:.91,min:-.581};
export function sunMount(s){
 const {length:L}=s,H=loft(s).H,r=.189*L;
 const origin=[.109*L,H+.232*L,0];
 return {origin,r,focal:r*.694,throat:r*.917,petals:16};
}
export function eyeOfDay(s,yaw,pitch){
 const {origin:[x,y,z],throat:l}=sunMount(s);
 const d=l*Math.cos(pitch);
 return [x+d*Math.cos(yaw),y+l*Math.sin(pitch),z+d*Math.sin(yaw)];
}
export function opticRehearsal(age){
 const turn=smooth(age/1.463)*smooth((6.41-age)/1.56);
 return {yaw:turn*(.542+.131*Math.sin(age*2.22)),pitch:lerp(SUN.rest,.096,turn),
  hot:smooth((age-.747)/.691)*smooth((5.011-age)/.383)};
}
