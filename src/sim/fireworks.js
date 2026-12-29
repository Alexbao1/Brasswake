import {zone,signal,diver,reefBetween,enemies} from './world.js';
import {DISPLAY,launchAt,feather,bloomOffset,fuseTime,spreadAt,timeOnStation} from '../game/festival.js';
import {clamp,dist,xy} from '../math.js';

export function orderShow(w,u,t){
 const distance=dist(u,t),span=fuseTime(distance);
 const bearing=t.h;
 const center=xy(t,t.speed*(launchAt(0)+span)*.877);
 const shower=DISPLAY.racks.map((j,i)=>{
  const [x,z]=bloomOffset(i,bearing);
  // The central white light briefly silhouettes the whole squadron.
  const delay=launchAt(i);
  return {j,i,x:x+center.x,z:z+center.z,y:!i?69:44+7*i,r:i?71:114,delay,span,crack:delay+span};
 });
 const last=shower.at(-1);
 zone(w,'festival',center,148,last.crack+timeOnStation(0),u,{shower,scared:{}});
 u.effect=DISPLAY.hold;
}
function kindle(w,u,f){
 if(u.disabled){f.dud=true;return}
 const {origin,dir}=feather(u.s,f.j,spreadAt(f.delay));
 const launch=xy(u,origin[0],origin[2]),[x,y,z]=dir;
 f.start=[launch.x,origin[1],launch.z];
 f.end=[f.x,f.y,f.z];
 const path=xy(u,x,z);
 f.dir=[(path.x-u.x)*92,y*112,(path.z-u.z)*92];
 signal(w,'flare',launch,{y:origin[1],team:u.team});
 u.flash=Math.max(u.flash,1.123);
}

export function flower(w,z,u){
 const age=z.total-z.life;
 for(const f of z.shower){
  if(age<f.delay||f.dud)continue;
  if(!f.start)kindle(w,u,f);
  if(f.dud||age<f.crack)continue;
  const dt=age-f.crack;
  if(dt>timeOnStation(f.i))continue;
  if(!f.open){
   f.open=true;signal(w,'firework',f,{y:f.y,team:u.team,white:f.i===0});
  }
  for(const v of enemies(w,u)){
   if(diver(v)||dist(f,v)>f.r||reefBetween(w,f,v))continue;
   v.mark=Math.max(v.mark,13.5);
   if(dt>.264||z.scared[v.id])continue;
   v.spirit=clamp(v.spirit-.377);z.scared[v.id]=true;
  }
 }
}
