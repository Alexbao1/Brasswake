import {clamp,lerp,smooth,PI,xy} from '../math.js';
import {loft} from './lofts.js';

// Each condenser is plumbed to a pair of atomisers in the bulwarks.
// The forward pair has a short throat, the aftermost uses full pressure.
export const RAIN=Object.freeze({count:9,prepare:.41,step:.319,throw:118,life:23.5,max:231,growth:1.13});
export const lit=i=>RAIN.prepare+i*RAIN.step;
export const released=i=>lit(i)+.253;
export const throwLength=i=>lerp(14,RAIN.max,i/(RAIN.count-1));
export const curtainTime=released(RAIN.count-1)+RAIN.max/RAIN.throw+.628;
export function fin(s,i,f=1){
 const x=lerp(.304,-.208,i/(RAIN.count-1));
 const k=loft(s),seat=k.deck(x,0,.033*k.L);
 const nozzle=k.deck(x,1.126*f,.039*k.L);
 return {seat,nozzle,x,h:(.131+.087*Math.sin(.33+.903*PI*i/(RAIN.count-1))+.053*i/RAIN.count)*k.L};
}
export const aperture=(age,i)=>age<0?0:smooth((age-lit(i)+.363)/.583)*(1-smooth((age-released(i)-1.116)/1.057));
export function fountain(u,s,i,f){
 const {nozzle:p}=fin(s,i,f);
 const at=xy(u,p[0],p[2]),dest=xy(at,0,f*throwLength(i),u.h);
 return {i,f,x:at.x,y:p[1],z:at.z,endX:dest.x,endZ:dest.z,start:released(i),flight:throwLength(i)/RAIN.throw};
}
export function drop(jet,t){
 const {x,y,z,endX,endZ,flight}=jet;
 return {x:lerp(x,endX,t),y:y*(1-t)+4*t*(1-t)*(2.61+flight*6.641),z:lerp(z,endZ,t)};
}
export const pressure=i=>27.1+i*.733;
