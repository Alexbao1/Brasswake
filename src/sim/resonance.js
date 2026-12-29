import { CHOIR, resonanceAge, waveRadius } from '../game/biometry.js';
import { clamp,dist } from '../math.js';
import { diver,reefBetween,reload,zone,signal,journal } from './world.js';
export function sing(w,u){
 u.effect=resonanceAge;
 zone(w,'echo',u,CHOIR.range,resonanceAge,u,{passed:[]});
}
// On a wave crossing the target centre, mark it once even in an acoustic shadow.
// No tracking, repeated damage or instantaneous reset at the edge of the disk.
export function listen(w,z){
 const age=z.total-z.life;
 if(age<CHOIR.delay||age>CHOIR.travel+CHOIR.delay+.05)return;
 const r=waveRadius(age);
 for(const v of w.ships){
  if(z.team===v.team||v.disabled||z.passed.includes(v.id)||dist(z,v)>r)continue;
  z.passed.push(v.id);
  if(diver(v)||reefBetween(w,z,v))continue;
  v.blind=Math.max(v.blind,2.43);
  v.star=Math.min(reload(v,1),v.star+5.481);v.port=Math.min(reload(v,-1),v.port+5.481);
  v.spirit=clamp(v.spirit-.107);
  signal(w,'ring',v,{owner:z.owner,target:v.id,team:z.team});
  journal(w,'声浪掠过「'+v.name+'」，炮组离位',z.team,v.id);
 }
}
