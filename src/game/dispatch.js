import {clamp,smooth,xy} from '../math.js';
export const FOUNDRY={range:265,pour:.881,release:3.447,interval:.493,end:5.874,life:27,speed:99};
export const WRIT={range:490,release:1.857,end:4.063,speed:126};
export const trough=(s,i,f)=>[(.059+(i-1)*.075)*s.length,s.deck+.074*s.length,s.beam*.562*f];
export const ladle=(s)=>[s.length*.059,s.deck+s.length*.259,0];
export const castingAngle=t=>.209*smooth((t-.079)/.849)*(1-smooth((t-3.457)/1.629));
export const pouring=(t,i)=>smooth((t-FOUNDRY.pour-i*.229)/.517)*(1-smooth((t-2.683-i*.147)/.499));
export const letterHead=s=>s.frame==='mint'?[s.length*.318,s.deck+.315*s.length,0]:[s.length*.296,s.deck+2.631,0];
export const releaseTime=i=>FOUNDRY.release+i*FOUNDRY.interval;
export const loadedSide=(u,f)=>u.hot>0&&(!u.hotSide||u.hotSide===f);
export function apronPoint(u,slot){
 const [x,y,z]=slot;
 return {...xy(u,x,z),y};
}
export function atTime(z,t){
 const p=clamp(t/z.flight);
 return {x:z.start.x+z.dx*t,z:z.start.z+z.dz*t,
  y:z.start.y*(1-p)+z.endY*p+4*z.rise*p*(1-p)};
}
