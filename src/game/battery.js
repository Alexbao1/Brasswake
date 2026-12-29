import {PI,D,angle,clamp,smooth,xy} from '../math.js';

// A license covers both galleries, but a captain can send either set back to the
// magazine. A missing starboard override always means a mirror of the port fit.
export const BROADSIDES=['左舷','双舷','右舷'];
export const selected=(v,slot,side=0)=>!slot&&side>0?(v.starFit??v.fit[0]):v.fit[slot];
export function fitting(v,slot,index,side=0){
 const out={...v,fit:[...v.fit]};
 const star=selected(v,0,1);
 out.fit[slot]=index;
 if(slot===0){
  if(side>0)out.fit[0]=v.fit[0];
  const other=side<0?star:index;
  if(other!==out.fit[0])out.starFit=other;
  else delete out.starFit;
 }
 return out;
}
export const batteryAt=(s,side)=>side>0&&s.starboard?s.starboard:s;
export const viewBank=(s,side)=>side>0&&s.starboard?{...s,...s.starboard}:s;
export const stationsAt=(u,side)=>side>0&&u.rightPoints?u.rightPoints:u.points;
export const oppositeGuns=s=>s.starboard!=null;
export function batterySpecs(s,barrel=0){
 let {bore,range,arc,reload}=s,velocity=156+bore*1.25;
 switch(barrel){
  case 1:range*=1.28;arc-=7;reload*=1.14;velocity*=1.34;break;
  case 2:bore*=1.32;arc+=8;range*=.74;velocity*=.81;break;
  case 3:reload*=.76;bore*=.88;break;
 }
 return {barrel,bore,range:Math.round(range),arc,reload,velocity};
}
export function installBatteries(s,left=0,right=left){
 if(right!==left)s.starboard=batterySpecs(s,right);
 Object.assign(s,batterySpecs(s,left));
 s.cargo-=(left===3?4:0)+(right===3?4:0);
}
// A turning gun pivots over the forward traverse pin. The recoil cylinder and
// the muzzle travel together. Coordinates are local to the ship before roll.
export const positionOf=(q,f,deploy=0,yaw=0,kick=0)=>{
 const r=q.throw||0;
 const rise=r-kick;
 return [q.x-f*Math.sin(yaw)*rise,q.y,f*(q.lateral+(q.extension||0)*deploy+(rise*(Math.cos(yaw)-1)-kick))];
};
export const gunOrigin=(u,q,f,yaw=0)=>{
 const [x,,z]=positionOf(q,f,u.deployment,yaw);
 return xy(u,x,z);
};
export const limitYaw=(u,f,h)=>clamp(angle(h-u.h-f*PI*.5),-batteryAt(u.s,f).arc*D,batteryAt(u.s,f).arc*D);
const cycles=[
 {train:.262,kick:.451,returnTime:1.66},
 {train:.376,kick:.624,returnTime:2.13},
 {train:.171,kick:.357,returnTime:1.502},
 {train:.195,kick:.297,returnTime:.782}
];
export const cycleOf=barrel=>cycles[barrel];
export function batteryPose(cycle,age,yaw,load=0){
 const advance=smooth(1+age/cycle.train);
 const recovery=smooth((age-.31)/cycle.returnTime);
 const stroke=age<0?0:smooth(age/.084)*(1-smooth((age-.147)/cycle.returnTime));
 return {yaw:yaw*advance*(1-recovery),kick:cycle.kick*stroke,pump:clamp(load)};
}
