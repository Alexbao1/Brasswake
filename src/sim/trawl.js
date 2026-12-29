import {LOOM,meshAt,netHalf} from '../game/loom.js';
import {xy,dist,lerp} from '../math.js';
import {reefBetween,signal,zone} from './world.js';

export function trawl(w,u){
 const origin={x:u.x,z:u.z,h:u.h};
 const link=w.entity+1;
 for(let i=-LOOM.count;i<=LOOM.count;i++){
  const [x,y,r]=meshAt(u.s,i,0);
  zone(w,'net',xy(u,x,r),netHalf(0),41,u,{y,i,origin,link,fuse:LOOM.land,h:u.h});
 }
 u.effect=LOOM.length;
}
export function spread(w,z,u){
 const age=z.total-z.life;
 if(age>LOOM.open+LOOM.land+.06)return;
 const [x,y,r]=meshAt(u.s,z.i,age);
 const p=xy(z.origin,x,r);
 if(reefBetween(w,z,p,1.06)){
  z.life=0;
  signal(w,'splash',z);return;
 }
 if(z.fuse>0&&age>=LOOM.land)signal(w,'splash',p);
 z.x=p.x;z.z=p.z;z.y=y;z.r=netHalf(age);z.fuse=LOOM.land-age;
}
