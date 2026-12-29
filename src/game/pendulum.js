import {TAU,PI,clamp,smooth} from '../math.js';
import {loft} from './lofts.js';

// Two mechanical pendulums are set to the harbour and ship clocks. The
// outbound signal waits for the two indicators to meet at twelve.
export const CHIME=Object.freeze({swing:1.26,reach:220,delay:.81,duration:1.63,echo:.39,cool:18});
export const firstBell=CHIME.delay+CHIME.duration;
export const secondBell=firstBell+CHIME.echo;
export const silence=secondBell+CHIME.duration+.14;
export const sweepRadius=age=>CHIME.reach*clamp(age/CHIME.duration);
export function faceOf(s,f){
 const {length:L,beam:B}=s;
 const h=loft(s).H;
 const radius=.118*L;
 return {origin:[.013*L,h+.26*L,B*.436*f],radius,f};
}
export function hands(time,motion,f){
 const age=motion??-1;
 const tide=TAU*time,ready=smooth(age/CHIME.delay);
 const reset=smooth((age-secondBell)/CHIME.duration);
 const active=age>0&&(age<silence);
 const lock=active?ready*(1-reset):0;
 const phase=time*PI/CHIME.swing+(f<0?0:.55);
 const target=age*PI/CHIME.swing;
 const swing=.423*Math.sin(phase+Math.atan2(Math.sin(target-phase),Math.cos(target-phase))*lock);
 const ring=(smooth((age-CHIME.delay)/.23)-smooth((age-CHIME.delay-.296)/.39));
 return {hour:(-.995+.071*Math.sin(.038*tide))*(1-lock),
  minute:(1.004+.536*Math.sin(.067*tide))*(1-lock),
  second:tide/19.61,swing,lock,ring,active};
}
