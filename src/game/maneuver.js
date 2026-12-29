import {maxYaw,steerage,advanceDrive,gearFraction} from '../sim/navalMotion.js';
import {hullResponse} from './shipSize.js';
import {clamp} from '../math.js';

// A reference radius, not a minimum turning circle. Half-telegraph
// through-water speed in a beam wind, full rudder, no reverse or thrusters.
export function turnRadius(s){
 const speed=s.speed*gearFraction(2);
 const rate=maxYaw(s)*steerage({speed},s,hullResponse(s))*(1-.09*clamp(s.lading||0));
 return Math.round(speed/Math.max(.001,rate));
}

// Open-water stopping estimate from the exact same drive. No tide, anchor,
// engine reversal or tug. Do not run it in the physics loop or for NPCs.
export function coastRun(s,speed,shaft=speed){
 const state={h:0,speed,shaft};
 let distance=0,seconds=0;
 while((Math.abs(state.speed)>.25||Math.abs(state.shaft)>.25)&&seconds<140){
  advanceDrive(state,s,{speed:0,wind:Math.PI/2,helm:0,inertial:true},.2);
  distance+=Math.abs(state.speed)*.2;seconds+=.2;
 }
 return {distance,seconds};
}
