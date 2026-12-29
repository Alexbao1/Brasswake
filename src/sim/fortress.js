import {angle,clamp,dist,direction,xy,pickBy} from '../math.js';
import {bastions,KEEP,ageAt,lowered,towerPoint} from '../game/foundation.js';
import {projectile,intercept} from './guns.js';
import {blockedMount} from './navalMounts.js';
import {enemies,canSee,diver,reefBetween,smokeBetween,journal,signal} from './world.js';

export function dropPiles(u){
 u.effect=KEEP.life;
 u.redoubts=bastions(u.s).map(b=>({pivot:b,heading:b.rest,delay:0,target:0,shot:-10}));
}
export function fortify(w,u,dt){
 const list=u.redoubts;
 if(!list)return;
 const age=ageAt(u),set=lowered(age)&&(w.rules>=6?Math.abs(u.speed):u.speed)<.87;
 const targets=set?enemies(w,u).filter(t=>!diver(t)&&dist(u,t)<KEEP.reach&&canSee(w,u,t)):[];
 if(set&&!u.seated){
  for(const {pivot:p} of list)signal(w,'splash',xy(u,p.x,p.z));
  journal(w,'「'+u.name+'」四桩入床，外堡开始索敌',u.team,u.id);
 }
 u.seated=set;
 for(const a of list){
  const {pivot:b}=a,base=xy(u,b.x,b.z),norm=u.h+b.rest;
  a.delay=Math.max(0,a.delay-dt);
  const solutions=[];
  for(const t of targets){
   const aim=intercept(base,t,202),h=direction(base,aim);
   if(Math.abs(angle(h-norm))>KEEP.range||reefBetween(w,base,aim)||smokeBetween(w,base,aim))continue;
   if(w.rules>=6&&blockedMount(w,u,t,base,aim,.49))continue;
   solutions.push({id:t.id,h,aim,score:dist(base,t)+(u.focus===t.id?-500:0)+(a.target===t.id?-64:0)});
  }
  const solution=pickBy(solutions,q=>q.score);
  const want=solution?.h??norm,delta=angle(want-u.h-a.heading);
  a.heading=angle(a.heading+clamp(delta,-KEEP.slew*dt,KEEP.slew*dt));
  a.target=solution?.id||0;
  if(!solution||a.delay>0||Math.abs(delta)>.018)continue;
  const h=u.h+a.heading,tip=towerPoint(u,b,h);
  projectile(w,u,tip,tip.y,h,dist(tip,solution.aim),202,'solid',27,{rampart:b.k});
  a.delay=KEEP.round;a.shot=w.time;u.score.shots++;
 }
 if(!u.effect&&list.every(a=>Math.abs(angle(a.pivot.rest-a.heading))<.012))u.redoubts=null;
}
