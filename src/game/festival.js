import {clamp,lerp,smooth,PI,TAU} from '../math.js';

export const DISPLAY={racks:[0,-1,1,-2,2],start:.861,step:.227,hold:2.318,cycle:7.714};
export const plumeAge=u=>u.effect>0?DISPLAY.hold-u.effect:DISPLAY.hold+1;
export const spreadAt=t=>smooth(t/.73)*smooth((DISPLAY.hold-t)/.444);
export const launchAt=i=>DISPLAY.start+DISPLAY.step*i;
export function feather(s,j,d){
 const k=Math.abs(j),l=s.length;
 const hinge=[l*(-.271-.017*k),l*(.139-.012*k),s.beam*.121*j];
 const twist=j*(.393+.153*d),dip=.081*(1-d),rise=1.049-.213*k;
 // Local profile lies in a vertical plane. Twin vanes protect the central
 // flare conduit, which opens at the very tip of each peacock feather.
 const shaft=t=>{
  const draw=.335+.082*k;
  const g=t*t*(.35+1.257*(1-t));
  const y=.786*t-.119*Math.sin(PI*t)-.031*Math.sin(2*PI*t);
  return [-draw*l*(t-.351*g),l*(.117*t+rise*.447*y),0];
 };
 const tip=shaft(1);
 const point=([x,y,z])=>{
  const h=x*Math.sin(dip)+y*Math.cos(dip);
  return [hinge[0]+x*Math.cos(dip)-y*Math.sin(dip),hinge[1]+h*Math.cos(twist)-z*Math.sin(twist),hinge[2]+h*Math.sin(twist)+z*Math.cos(twist)];
 };
 const origin=point(tip);
 const tangent=point(shaft(.983));
 const dir=origin.map((x,i)=>x-tangent[i]),span=Math.hypot(...dir);
 return {hinge,shaft,twist,dip,tip,origin,dir:dir.map(x=>x/span)};
}
export const bloomOffset=(i,h)=>{
 const j=DISPLAY.racks[i];
 const a=h+Math.sign(j)*(Math.abs(j)===1?1.83:.614);
 const r=!j?0:Math.abs(j)===1?65:87;
 return [r*Math.cos(a),r*Math.sin(a)];
};
// Precomputed parabola-like Hermite path. After ignition no state on the
// ship or the target can change the aim of a flare.
export function flareArc(a,b,d,t){
 const u=clamp(t),p=1-u;
 return a.map((x,j)=>lerp(x,b[j],smooth(u))+d[j]*u*p*p+(j===1?u*p*128:0));
}
export const fuseTime=r=>1.28+Math.min(590,r)/191;
export const timeOnStation=i=>i===0?2.777:2.266;
