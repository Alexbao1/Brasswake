import {xy,dist,angle,clamp,direction,lerp} from '../math.js';
import {FIREBOAT,fireSeat} from '../game/ordnance.js';
import {zone,signal,reefBetween,journal} from './world.js';
import {overboard,wetDelay,CHIMES,seaburrSize} from '../game/ordnance.js';
export function castMines(w,u){
 for(const f of [-1,0,1]){
  const {p:[x,y,z]}=overboard(u.s,f,0);
  zone(w,'mine',xy(u,x,z),17,154,u,{fuse:wetDelay(f)+CHIMES.aboard+CHIMES.fall+CHIMES.wet,
   line:f,y,h:u.h,charge:seaburrSize(u.s)});
 }
}
export function payOut(w,z,u,dt){
 const {s}=u;
 const step=overboard(s,z.line,z.total-z.life);
 if(step.attached&&u.disabled){z.life=0;return}
 if(!step.attached&&!z.cast){
  z.cast={x:u.x,z:u.z,h:u.h};
 }
 const here=z.cast||u;
 const next=xy(here,step.p[0],step.p[2]);
 if(z.cast&&reefBetween(w,z,next,2)){
  z.life=0;signal(w,'splash',z);return;
 }
 z.fuse=Math.max(0,z.fuse-dt);z.h=here.h;
 z.x=next.x;z.z=next.z;z.y=step.p[1];z.roll=step.angle;
 if(step.wet&&!z.wet){
  z.wet=true;signal(w,'splash',z);
 }
 if(step.armed)z.fuse=0;
}


export function lowerBoat(w,q,u,dt){
 if(!u||u.disabled)return false;
 if(q.delay>0)q.delay=Math.max(0,q.delay-dt);
 else q.run+=dt;
 const seat=fireSeat(u.s,q.side,q.run);
 q.attachment=seat;
 const at=xy(u,seat.p[0],seat.p[2]);
 q.x=at.x;q.z=at.z;q.y=seat.p[1];q.h=angle(u.h+seat.yaw);
 q.bank=seat.bank;q.tilt=seat.tilt;
 if(q.run>=FIREBOAT.slip){
  q.attachment=null;
  q.phase='approach';
  signal(w,'splash',q);
 }
 return true;
}
export function quench(w,u){
 for(const q of w.flights){
  if(q.owner!==u.id)continue;
  signal(w,'splash',q);q.life=79;
 }
 w.flights=w.flights.filter(f=>f.owner!==u.id);
 u.effect=0;
 journal(w,'「'+u.name+'」扯断引线，火艇熄火。',u.team,u.id);
}
