import {clamp,lerp,smooth,PI} from '../math.js';
export const LOOM={length:4.931,open:3.42,width:44,count:3,land:.816,hang:9.23};
export const swingAge=u=>u.effect>0?LOOM.length-u.effect:LOOM.length;
export const furled=t=>smooth(t/.911)*smooth((LOOM.length-t)/1.27);
export function rollAt(t){
 return clamp(t/LOOM.open)*.311+smooth(t/LOOM.open)*.689;
}
export const canvasArea=u=>(u.device??u.type)==='weaver'?1-furled(swingAge(u))*.797:1;
export const heave=t=>smooth((t-LOOM.land)/LOOM.open);
export function spindle(s){
 return {p:[-.443*s.length,s.deck+.194*s.length,0],r:s.length*.077,gauge:s.beam*.411};
}
export function fairlead(s,i){
 const {p,r,gauge}=spindle(s);
 return [p[0]-r*.911,p[1]-.401*r,i/LOOM.count*gauge*.871];
}
export function meshAt(s,i,t){
 const slot=fairlead(s,i);
 const sink=smooth(t/LOOM.land);
 const pull=heave(t);
 const width=LOOM.width*i;
 return [slot[0]-sink*.166*s.length-pull*(.226+.227*Math.cos(i*PI/6))*s.length,
  lerp(slot[1],.366,sink),lerp(lerp(slot[2],slot[2]*1.834,sink),width,pull)];
}
export const netHalf=t=>(.143+.857*heave(t))*LOOM.width*.526;
