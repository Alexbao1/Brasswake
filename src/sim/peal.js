import {xy,dist,clamp} from '../math.js';
import {PEAL,bell,pealRadius} from '../game/peal.js';
import {zone,journal,reefBetween,signal,diver} from './world.js';
export function toll(u){
 u.effect=PEAL.duration;u.peal=0;
}
export function strike(w,u){
 const i=u.peal;
 if(!u.effect||i>=3||!(PEAL.duration-u.effect>=PEAL.timing[i]))return;
 const p=xy(u,bell(u.s,i).x);
 zone(w,'bell',p,PEAL.span,PEAL.span/PEAL.speed+.121,u,{i,passed:[]});
 u.mark=Math.max(u.mark,3.118);u.peal++;
 signal(w,'bell',p,{i,team:u.team,owner:u.id});
}
export function attend(w,z){
 const radius=pealRadius(z.total-z.life);
 for(const u of w.ships){
  if(u.team!==z.team||u.disabled||dist(u,z)>radius||z.passed.includes(u.id))continue;
  z.passed.push(u.id);
  if(dist(u,z)<radius-8||diver(u)||reefBetween(w,z,u))continue;
  let worked=false;
  if(z.i===0){
   worked=u.fire>0;u.fire=0;
  }else if(z.i===1){
   worked=u.crew<1;u.crew=clamp(u.crew+.31);
  }else{
   worked=u.spirit<1||u.surrender>0;
   u.spirit=clamp(u.spirit+.217);u.surrender*=.44;
  }
  if(worked)signal(w,'device',u,{target:u.id,label:['启泵灭火','召回伤员','集合甲板'][z.i],team:u.team});
 }
}
