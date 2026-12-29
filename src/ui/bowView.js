import {angle,clamp,PI} from '../math.js';

// The watch sketch is drawn in camera space. North belongs to the compass
// and the paper chart. The free look is measured from the moving bow.
export function followBow(previous,h,dt,rate=1){
 const aft=h+PI;
 if(!Number.isFinite(previous))return aft;
 const turn=angle(aft-previous);
 const lag=turn*Math.exp(-5.8*clamp(dt,0,.25)*clamp(Math.sqrt(rate),1,3));
 return previous+turn-clamp(lag,-.21,.21);
}
export function localFrame(o,bearing){
 const c=Math.cos(bearing),s=Math.sin(bearing);
 return {
  right:p=>(p.z-o.z)*c-(p.x-o.x)*s,
  down:p=>(o.x-p.x)*c+(o.z-p.z)*s,
  heading:h=>angle(h-bearing-PI/2)
 };
}
