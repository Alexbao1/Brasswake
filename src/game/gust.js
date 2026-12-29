import {PI,TAU,clamp,smooth,lerp} from '../math.js';
export const GUST={start:.714,seconds:3.291,reach:300,tail:42,axis:2.664,cooldown:.781};
export const ageOf=u=>u.effect>0?GUST.seconds-u.effect:0;
export const reversal=t=>smooth(t/.746)*smooth((GUST.seconds-t)/.786);
export const blastRadius=t=>Math.max(0,(t-GUST.start)/(GUST.seconds-GUST.start)*(GUST.reach+GUST.tail));
export const roller=(t,i)=>GUST.axis*(1+i*.143)*(1-reversal(t)*4.317);
export function tower(s,i){
 return {x:.052+.233*i,height:s.length*(i===0?.389:i<0?.301:.261),r:s.length*(i===0?.053:.044)};
}
// The cross-flow caught by these three rotor sails peaks on a beam reach.
// Reverse thrust empties the pressure vessel, leaving only the steam engine.
export function windAt(w,u,h){
 const angle=h-w.wind;
 if((u.device??u.type)==='cyclone'){
  const broad=Math.abs(Math.sin(angle)),astern=Math.cos(angle);
  return clamp(.513+w.strength*(broad*.934+.198*astern),.313,1.68)*(1-reversal(ageOf(u)));
 }
 return clamp(.99+Math.cos(angle)*.631*w.strength,.152,1.78);
}
