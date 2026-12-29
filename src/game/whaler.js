import {D,clamp,smooth,xy,lerp} from '../math.js';
import {loft} from './lofts.js';

// The launcher turns only above the bow cheeks. The spool remains under the
// waist, and feeds a hollow, telescoping gudgeon inside the forward cabin.
export const WHALE={raise:.86,speed:163,reach:330,cable:415,reel:23,hold:12,
 arc:96,swing:108*D,break:129*D,slip:.971,slope:.093,shank:.145};
export const extension=(s,lift)=>s.length*.064*lift;
export const stretch=(s,t)=>s.length*WHALE.shank*t;
export const bar=(s,t)=>[stretch(s,t),WHALE.slope*stretch(s,t),0];
export const pivot=s=>loft(s).deck(.303,0,s.length*.081);
export const riseAt=t=>smooth(t/(WHALE.raise*.744));
export const swingAt=t=>smooth((t-.251)/(WHALE.raise-.251));
export function sheave(s,heading,lift,t=.812){
 const [x,y]=pivot(s),[d,e]=bar(s,t);
 return [x+Math.cos(heading)*d,y+extension(s,lift)+e,Math.sin(heading)*d];
}
export function contact(u,q,t=.812){
 const [f,y,r]=sheave(u.s,q.yaw,q.lift,t);
 return {...xy(u,f,r),y};
}
export const payOut=(w,u)=>u?.device==='winch'&&!u.disabled?w.cables.find(c=>c.owner===u.id&&c.phase==='bound'):null;
export function trialCast(age){
 const fly=clamp((age-WHALE.raise)/.986),reel=clamp((age-2.148)/1.733);
 const finish=1-smooth((age-3.966)/WHALE.slip);
 const yaw=-1.104*swingAt(age)*finish;
 const lift=riseAt(age)*finish;
 const distance=fly*(1-.641*reel);
 return {phase:fly>=1?'bound':fly>0?'cast':'aim',lift,yaw,distance};
}
export function whipHeight(q){
 const t=clamp(q.run/q.throw);
 return lerp(q.startY,q.endY,t*t)+Math.sin(Math.PI*t)*3.1;
}
