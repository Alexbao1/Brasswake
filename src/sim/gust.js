import {PI,lerp,clamp,dist,angle,direction} from '../math.js';
import {GUST,blastRadius} from '../game/gust.js';
import {zone,signal,reefBetween,loose,diver,anchored} from './world.js';

// A departing squall travels from the point at which the brakes release.
// The screen is physically displaced and can obscure a different line of fire.
export function reverse(w,u){
 u.effect=GUST.seconds;
 zone(w,'gust',u,0,GUST.seconds,u,{fired:false,hit:{},plume:{},bearing:u.h});
}
export function gustFront(w,z,u){
 const age=z.total-z.life;
 if(!z.fired){
  if(u.disabled){z.life=0;return}
  z.x=u.x;z.z=u.z;z.bearing=u.h;
  if(age<GUST.start)return;
  z.fired=true;
  signal(w,'squall',z,{team:u.team});
 }
 z.r=blastRadius(age);
 for(const v of w.ships){
  if(v.id===z.owner||z.hit[v.id]||v.disabled||diver(v))continue;
  const radius=dist(v,z);
  if(radius>GUST.reach||radius>z.r)continue;
  z.hit[v.id]=true;
  if(reefBetween(w,z,v)||anchored(v))continue;
  const bearing=direction(z,v);
  const flow=angle(bearing-v.h);
  const force=clamp(616/v.s.hp,.57,1.33)*(.312+.688*Math.abs(Math.sin(flow)))*
    (1-.36*radius/GUST.reach)*(1+v.s.sail*v.rig*.47);
  loose(w,v,bearing,46*force);
  // Windage at the bow, unlike a radial scalar stun, makes the rudder fight
  // a yaw only when there is a transverse component to the wind.
  v.h=angle(v.h+.347*Math.sin(flow)*force);
  signal(w,'gust',v,{team:v.team,target:v.id});
 }
 for(const cloud of w.zones){
  if(cloud.kind!=='smoke'||z.plume[cloud.id])continue;
  const radius=dist(z,cloud);
  if(radius>GUST.reach||radius>z.r)continue;
  z.plume[cloud.id]=true;
  if(reefBetween(w,z,cloud))continue;
  const bearing=radius<4?z.bearing:direction(z,cloud);
  cloud.flowX=(cloud.flowX||0)+Math.cos(bearing)*136;
  cloud.flowZ=(cloud.flowZ||0)+Math.sin(bearing)*136;
  cloud.life=Math.min(cloud.life,9.716);
  cloud.r*=.783;
 }
}
export function driftSmoke(cloud,dt){
 if(!cloud.flowX&&!cloud.flowZ)return;
 cloud.x+=cloud.flowX*dt;cloud.z+=cloud.flowZ*dt;
 const drag=Math.exp(-dt*1.564);
 cloud.flowX*=drag;cloud.flowZ*=drag;
}
