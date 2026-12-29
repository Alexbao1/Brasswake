import {GHOST,delay,launch,fork} from '../game/silver.js';
import {angle,xy} from '../math.js';
import {zone,reefBetween,signal} from './world.js';

export function reflect(w,u,f){
 u.effect=GHOST.open;u.silverSide=f;u.mirrors=[true,true,true];
 for(let i=0;i<3;i++){
  const {p}=launch(u.s,0,i,f),at=xy(u,p[0],p[2]);
  zone(w,'decoy',at,11,GHOST.life,u,{type:'ghost',i,side:f,count:1,h:u.h,roll:0,vx:0,vz:0,y:p[1],unfurled:false});
 }
}
export function silverFlight(w,z,u,dt){
 const age=z.total-z.life,old={x:z.x,z:z.z};
 const i=z.i,f=z.side;
 if(!z.free){
  if(u.disabled){z.life=0;return}
  const {p,yaw,progress,tilt}=launch(u.s,age,i,f);
  Object.assign(z,xy(u,p[0],p[2]));z.h=u.h+yaw;z.y=p[1];z.roll=tilt;
  if(progress===1){
   z.free=true;z.origin=u.h;
   signal(w,'splash',z);
  }
 }else{
  const now=age-delay(i)-GHOST.ramp;
  const {yaw,speed}=fork(now,i,f);
  z.h=angle(z.origin+yaw);
  z.vx=Math.cos(z.h)*speed;z.vz=Math.sin(z.h)*speed;
  z.x+=z.vx*dt;z.z+=z.vz*dt;
  z.unfurled=now>=GHOST.slip;
 }
 if(reefBetween(w,old,z,1.04)||Math.max(Math.abs(z.x),Math.abs(z.z))>w.bound){
  z.life=0;signal(w,'splash',z);
 }
}
