import {SLIPWAY,slide,running,flightCheck} from './slipway.js';
import {PI,TAU,clamp,lerp,smooth,angle} from '../math.js';

// Boat coordinates are shared by the shipyard, the actual wells and the
// recovery winch. Starboard and port each have a cradle, one crew serves both.
export const tenders={
 skiff:{lift:SLIPWAY.expand+SLIPWAY.run+SLIPWAY.lag},
 garden:{x:0,z:.926,y:.073,l:.184,water:.051,lift:1.984,rear:0,release:.172},
 ark:{x:.017,z:.833,y:.156,l:.219,water:.051,lift:3.163,rear:.017,release:.175}
};
export const waterSide=i=>i%2?1:-1;
export function berth(s,i){
 if(s.frame==='skiff')return slide(s,i,0,0);
 const {x,y,z,l}=tenders[s.frame];
 return {p:[s.length*x,s.length*y,s.beam*z*waterSide(i)],l:l*s.length,yaw:0,tilt:0,bank:0,tackle:[0,0]};
}
export function davit(s,i,time,spread){
 if(s.frame==='skiff')return running(s,i,time,spread);
 const slot=berth(s,i),spec=tenders[s.frame],side=waterSide(i);
 const t=clamp(time/spec.lift),f=s.length;
 const swing=smooth(t/.513),lower=smooth((t-.238)/.524),slip=smooth((t-.611)/.389);
 const p=slot.p;
 if(s.frame==='ark'){
  const swing=smooth(t/.397),fall=smooth((t-.219)/.453),slip=smooth((t-.679)/.321);
  const retract=smooth((t-.68)/.32);
  const span=s.beam*.278*swing*side;
  p[1]=lerp(p[1]+.013*f*Math.sin(PI*swing),slot.l*spec.water,fall);
  p[2]+=span+side*spec.release*f*slip;
  slot.tackle=[(p[1]-f*spec.y)*(1-retract),span*(1-retract)];
  return slot;
 }
 const release=spec.release*f;
 p[0]+=slip*f*(.017-spec.rear);
 p[1]=lerp(p[1],slot.l*spec.water,lower)+.013*f*Math.sin(PI*swing);
 p[2]+=side*(s.beam*.247*swing+release*slip);
 slot.bank=side*(.083*Math.sin(swing*PI)-.059*Math.sin(lower*PI));
 // A pair of nested steam cylinders follows the skids down. Once the
 // boat is floating, the two shoes fold back into the hull.
 const clear=1-smooth((t-.734)/.266);
 slot.tackle=[(p[1]-s.length*spec.y)*clear,side*s.beam*.247*swing*clear];
 slot.tilt=.086*Math.sin(PI*slip);
 return slot;
}
export function rendezvous(s,i){
 const b=davit(s,i,tenders[s.frame].lift);
 b.p[0]-=s.length*.341;
 return b;
}
export const grappleDuration=(s,i,from)=>{
 const a=rendezvous(s,i);
 return Math.max(.78,Math.hypot(...a.p.map((v,j)=>v-from.p[j]))*.061,Math.abs(angle(from.yaw))*.624);
};
export function haulIn(s,i,t,from){
 const {lift}=tenders[s.frame],duration=grappleDuration(s,i,from);
 const to=rendezvous(s,i),f=smooth(t/duration);
 if(t<duration){
  return {...to,p:to.p.map((v,j)=>lerp(from.p[j],v,f)),yaw:angle(from.yaw)*(1-f)};
 }
 if(t<duration+1.631){
  const a=smooth((t-duration)/1.631);
  to.p[0]+=.341*s.length*a;
  return to;
 }
 return davit(s,i,lift-(t-duration-1.631),1);
}
export const lineDuration=(s,i,from)=>grappleDuration(s,i,from)+1.631+tenders[s.frame].lift;
export const wellLap=12.63;
export function cutterTrial(s,i,time){
 if(s.frame==='skiff')return flightCheck(s,i,time);
 const offset=i===1?0:wellLap;
 const t=(time+offset)%(2*wellLap);
 const l=tenders[s.frame].lift;
 if(t>=wellLap)return berth(s,i);
 if(t<l)return davit(s,i,t);
 const home=wellLap-l;
 if(t>home)return davit(s,i,wellLap-t);
 const f=waterSide(i),span=home-l,p=davit(s,i,l);
 const k=clamp((t-l)/span);
 const phase=k*TAU;
 p.p[0]+=Math.sin(phase)*.372*s.length;
 p.p[2]+=f*(1-Math.cos(phase))*.217*s.length;
 p.bank=f*Math.sin(PI*k)**2*.127;
 p.yaw=Math.atan2(f*.217*Math.sin(phase),.372*Math.cos(phase));
 return p;
}
