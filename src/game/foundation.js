import {PI,clamp,smooth,xy} from '../math.js';

// The four towers have separate mount geometry. The supporting leg travels
// below them. Only the outside half of each race clears the superstructure.
export const KEEP={life:22,settle:2.26,round:4.84,reach:479,slew:.927,range:1.51};
export function bastions(s){
 const L=s.length,M=L/112,H=s.deck+2.122;
 return [-1,1].flatMap((side,k)=>[-1,1].map((end,i)=>({
  side,end,k:k*2+i,x:end*.215*L,z:side*(.555*s.beam),y:H+10.331*M,
  radius:5.44*M,length:7.37*M,rest:side*PI*.5
 })));
}
export const ageAt=u=>u.effect>0?KEEP.life-u.effect:KEEP.life;
export function legDepth(age,k){
 return smooth((age-k*.277)/1.437)*smooth((KEEP.life-age-(3-k)*.141)/1.126);
}
export const lowered=age=>age>=KEEP.settle&&age<=KEEP.life-1.55;
export const deflection=(age,side,end)=>side*end*.616*Math.sin(clamp((age-KEEP.settle)/6)*PI);
export function towerPoint(u,b,heading,kick=0){
 const base=xy(u,b.x,b.z);
 const len=b.length-kick;
 return {x:base.x+Math.cos(heading)*len,z:base.z+Math.sin(heading)*len,y:b.y};
}
