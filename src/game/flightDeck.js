import {clamp,lerp,smooth,PI,angle} from '../math.js';

// All points are model coordinates. They are also used by the flight integrator,
// so a launch never teleports from a parked model to the ship's centre.
export const AIR_SLOTS=Object.freeze({osprey:3,gull:2,roost:2,hive:4});
export const apiary={
 span:.819,pivot:.209,gate:1.545,delay:1.064,interval:.561,rest:4.573,radius:.408,axle:.319,depth:.198
};
export const hiveDeck=s=>.214*s.length-.117*s.length*apiary.depth;
export function wingsOpen(s,d){
 return apiary.gate*smooth(d*1.554);
}
export function swarmDoors(t){
 const phase=t%lap('hive');
 return clamp(phase*.677)*clamp((lap('hive')-phase)*.677);
}
export function runway(s,x){
 const L=s.length;
 return s.deck+3.216+L*(.0147*x+.084*clamp((x-.153)/.386)**2.716);
}
export const runwayTilt=(s,x)=>Math.atan((runway(s,x+.003)-runway(s,x-.003))/(.006*s.length));
export function cradle(s,i){
 const {length:L,beam:B,deck:H,frame:key}=s;
 const f=i%2?1:-1;
 if(key==='osprey'){
  const x=.271-i*.167,l=.121*L;
  return {p:[L*x,runway(s,x)+l*.083,0],tilt:runwayTilt(s,x),l};
 }
 if(key==='roost'){
  const l=L*.382;
  return {p:[-L*f*.137,H+L*(.306-.026*f),f*.831*B],l,tilt:.031};
 }
 if(key==='gull'){
  const l=.116*L;
  return {p:[L*(i?.117:.323),i?l*.186:H+.109*L,0],l,tilt:0};
 }
 if(key==='hive'){
  const l=.117*L;
  return {p:[L*(i>1?-.154:.086),.214*L,.348*f*B],l,tilt:0};
 }
 return null;
}
export const launchingTime=type=>({osprey:.913,gull:1.172,roost:2.413,hive:1.14}[type]||0);
export function leaving(s,i,clock){
 const slot=cradle(s,i),{length:L,frame:key}=s,f=i%2?1:-1;
 const {p,l,tilt}=slot;
 const t=clamp(clock/launchingTime(key)),k=smooth(t);
 if(key==='osprey'){
  const x=lerp(p[0]/L,.563,t**1.5);
  return {p:[x*L,runway(s,Math.min(x,.54))+l*.083+L*.018*smooth((x-.473)/.088),0],tilt:runwayTilt(s,Math.min(.532,x))};
 }
 if(key==='gull'){
  const rise=smooth((t-.161)/.839);
  return {p:[lerp(p[0],L*.647,clamp((t-.151)/.849)**1.513),p[1]+L*.156*rise,0],tilt:.211*rise};
 }
 if(key==='roost'){
  return {p:[p[0]+L*.251*t*t,p[1]+L*.144*k,p[2]+L*.153*k*f],tilt:tilt+.126*4*k*(1-k)};
 }
 return {p:[p[0]+L*.219*t*t*t,p[1]+L*.324*k,p[2]+L*.054*f*smooth((t-.631)/.369)],tilt:tilt-.091*k};
}
// Inbound aircraft enter a net, a water lane or a mooring after reaching the carrier.
export const landingTime=type=>({osprey:1.162,gull:1.938,roost:2.847,hive:1.364}[type]||0);
export function landing(s,i,clock,from){
 const {length:L,frame:key}=s,f=i%2?1:-1;
 const slot=cradle(s,i),t=clamp(clock/landingTime(key)),k=smooth(t);
 const target=slot.p;
 const p=target.map((v,d)=>lerp(from.p[d],v,k));
 if(key==='gull'){
  const u=smooth(t/.58),depth=slot.l*.186;
  p[0]=lerp(from.p[0],L*.494,u)+smooth((t-.519)/.481)*(target[0]-.494*L);
  p[1]=lerp(from.p[1],depth,u)+smooth((t-.687)/.313)*(target[1]-depth);
  p[2]=lerp(from.p[2],0,u);
 }else if(key==='osprey'){
  p[1]+=Math.sin(PI*t)**2*L*.08;
 }else if(key==='roost'){
  p[2]+=f*L*.081*Math.sin(PI*t);
 }
 return {p,tilt:lerp(from.tilt??-.147,slot.tilt,k),yaw:lerp(from.yaw,0,key==='gull'?smooth(t/.469):k)};
}


// The rally point is relative to the moving ship. Retrieve in an open quarter
// of sea and air, without sweeping through the flight tower or trailing lines.
export function rendezvous(s,i){
 const l=s.length,sign=i%2?1:-1;
 if(s.frame==='roost')return {p:[-.481*l,s.deck+.461*l,sign*l*.327],yaw:0};
 if(s.frame==='gull')return {p:[.922*l,.081*l,0],yaw:sign*PI};
 if(s.frame==='hive')return {p:[l*(i>1?-.284:.038),.503*l,.093*l*sign],yaw:0};
 return {p:[-.516*l,.383*l,.083*l*sign],yaw:0};
}
export function approachTime(s,i,from){
 const to=rendezvous(s,i);
 const d=Math.hypot(...to.p.map((v,j)=>v-from.p[j]));
 return Math.max(.784,d/(s.frame==='roost'?24.6:51.3),Math.abs(angle(to.yaw-from.yaw))*.624);
}
export function catchFlight(s,i,clock,from){
 const duration=approachTime(s,i,from);
 const to=rendezvous(s,i),t=clamp(clock/duration);
 if(t>=1)return landing(s,i,clock-duration,to);
 const l=s.length;
 const a=from.p,b=to.p;
 const k=smooth(t),bow=.49*l*3*t*(1-t)**2,stern=.43*l*3*t**2*(1-t);
 const x=lerp(a[0],b[0],k)+bow*Math.cos(from.yaw)-stern*Math.cos(to.yaw);
 const z=lerp(a[2],b[2],k)+bow*Math.sin(from.yaw)-stern*Math.sin(to.yaw);
 const height=lerp(a[1],b[1],k)+.112*l*Math.sin(PI*t)**2;
 const tangent=j=>6*t*(1-t)*(b[j]-a[j])+1.47*l*(3*t-1)*(t-1)*(j?Math.sin:Math.cos)(from.yaw)-1.29*l*t*(2-3*t)*(j?Math.sin:Math.cos)(to.yaw);
 const heading=Math.atan2(tangent(2),tangent(0));
 const mean=from.yaw+k*angle(to.yaw-from.yaw);
 const yaw=mean+clamp(angle(heading-mean),-.816,.816)*Math.sin(PI*t)*.731;
 return {p:[x,height,z],yaw,tilt:lerp(from.tilt||0,-.147,k),bank:lerp(from.bank||0,0,k)};
}

const rest=2.617;
export const lap=key=>key==='roost'?14.921:key==='hive'?12.846:10.43;
export function slingExtension(time){
 const t=time%lap('gull');
 return 1-clamp(t*5.771)*clamp((lap('gull')-rest-t)*4.981);
}

// A closed sea-trial circuit, with a continuous turn through the outgoing and
// incoming tangents. A blimp clears its own outrigger, a floatplane alights in
// front of its tender. Only a ship in port takes this illustrative itinerary.
export function trial(s,i,time){
 const base=cradle(s,i);
 const delay=s.frame==='hive'?apiary.delay+i*apiary.interval:i*.683,period=lap(s.frame);
 const t=(time%period)-delay;
 const off=launchingTime(s.frame),on=landingTime(s.frame);
 const start=leaving(s,i,off),l=s.length;
 const circuit=period-off-on-(s.frame==='hive'?apiary.rest:rest);
 if(t<0||t>off+circuit+on)return base;
 if(t<off)return leaving(s,i,t);
 const sign=i%2?1:-1,airship=s.frame==='roost',rescue=s.frame==='gull';
 const from=rendezvous(s,i);
 if(t>=off+circuit)return landing(s,i,t-off-circuit,from);
 const u=(t-off)/circuit;
 const way=(a,b,r)=>a+(b-a)*r;
 // Use two Hermite turns. Bridge the last few degrees by banking in the final.
 const track=e=>{
  const z=clamp(e),fall=smooth(z);
  const x=way(start.p[0],from.p[0],fall)+l*(rescue?.472*Math.sin(z*PI):.511*Math.sin(z*2*PI));
  const height=way(start.p[1],from.p[1],fall)+l*(airship?.093:.289)*Math.sin(z*PI);
  const beam=way(start.p[2],from.p[2],fall)+sign*l*(airship?.309:rescue?.613:.876)*Math.sin(PI*z)**2;
  return [x,height,beam];
 };
 const p=track(u),q=track(u+.002),r=track(u-.002);
 const yaw=Math.atan2(q[2]-r[2],q[0]-r[0]);
 return {p,yaw,tilt:lerp(start.tilt,-.143,smooth(u)),bank:sign*Math.sin(u*PI)*(airship?.076:.357)};
}
