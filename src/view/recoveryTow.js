import {smooth,lerp,clamp} from '../math.js';

// Points are in the DeckWork root, which translates with the flagship.
// Only sampling converts to world metres. The tow destination is the worker.
export function recoveryTow(sea,base,start,end,u,standOff=3){
 const dx=end.x-start.x,dz=end.z-start.z,d=Math.max(.01,Math.hypot(dx,dz));
 const off=clamp(standOff/d,.01,.36),clear=Math.min(.32,13/d);
 const cast=smooth(u/.21),lift=smooth((u-.78)/.13),board=smooth((u-.89)/.11);
 const run=clear*cast+(1-off-clear)*smooth((u-.21)/.57)+off*board;
 const x=start.x+dx*run,z=start.z+dz*run;
 const water=(sea?.height(x+base.x,z+base.z)??0)-.32;
 const lower=smooth((u-.105)/.105);
 const skim=lerp(start.y+.85*4*cast*(1-cast),water,lower);
 const high=Math.max(water,end.y)+.81;
 return {x,z,y:lerp(lerp(skim,high,lift),end.y,smooth((u-.955)/.045))};
}
