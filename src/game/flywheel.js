import {clamp,PI,smooth,TAU} from '../math.js';
import {loft,WHEEL} from './lofts.js';

// A loaded pair of wheels can reverse the ship once. The clutch releases
// over a fixed stroke, so the headings are identical at all frame rates.
export const SPIN=Object.freeze({duration:3.36,lockout:.35,run:16.4,...WHEEL});
export const turned=age=>PI*smooth(age/SPIN.duration);
export const canBrake=u=>(u.device??u.type)==='gyro'&&!u.disabled&&u.effect>0&&Math.abs(u.turnLeft)>.0001&&u.castAge>=SPIN.lockout-1e-6;
export const wound=u=>u.flywheel?.energy??1;
export function axle(s,d){
 const L=s.length,{H}=loft(s);
 return {origin:[d*L*SPIN.centre,H+L*.061,0],r:L*SPIN.radius,d};
}
export function wheelSpeed(energy,d,age,dir){
 if(age<0)return d*(.566+7.061*energy);
 const a=smooth(age/.758),b=smooth((age-2.214)/1.038);
 return d*(d===dir?7.627-7.061*a:7.627-7.061*b);
}
export function trialSpin(age){
 const motion=age%7.517;
 const energy=smooth((motion-SPIN.duration)/3.734);
 return {energy,age:motion<SPIN.duration?motion:-1,dir:age%15.034<7.517?-1:1};
}
