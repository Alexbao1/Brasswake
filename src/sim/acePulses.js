import {angle,clamp,dist,direction,PI,xy} from '../math.js';
import {anchored,active,diver,loose,reefBetween,smokeBetween,signal,spotted,zone} from './world.js';
import {self,enemy} from './aceCard.js';
import {cutLoose} from './aceManeuvers.js';
import {area} from './guns.js';

function pulse(w,u,origin,bearing,radius,seconds){
 return ()=>{
  zone(w,u.device==='prism'?'flash':'pulse',origin,radius,seconds,u,
   {wave:u.device,bearing,passed:[]});
  u.mark=Math.max(u.mark,seconds+4);
  signal(w,'bell',origin,{owner:u.id,team:u.team,i:0});
 };
}
function search(w,u){
 return pulse(w,u,u,u.h,445,3.6);
}
function rescue(w,u){
 if(!active(w,u.team).some(v=>dist(u,v)<=340&&!diver(v)&&!reefBetween(w,u,v)&&
   (v.snare||v.coiled||v.surrender||w.cables.some(c=>c.target===v.id))))return '340 米内没有受困或被登舰的友船';
 return pulse(w,u,u,u.h,340,2.5);
}
const inWater=mine=>mine.kind==='mine'&&mine.life>0&&(mine.line===undefined||mine.wet);
function blast(w,u){
 if(!w.zones.some(z=>inWater(z)&&dist(u,z)<=240&&!reefBetween(w,u,z)))return '240 米内没有可引爆的水雷';
 return pulse(w,u,u,u.h,240,2);
}
function wash(w,u){
 const stern=xy(u,-u.s.length*.41),h=u.h+PI;
 if(!w.ships.some(t=>!t.disabled&&t.team!==u.team&&spotted(w,t,u.team)&&!diver(t)&&
  !anchored(t)&&dist(stern,t)<=165&&Math.abs(angle(direction(stern,t)-h))<1.31&&
  !reefBetween(w,stern,t)))return '船尾左右 75°、165 米内没有能推开的敌舰';
 return pulse(w,u,stern,h,165,1.9);
}
function glare(w,u,t){
 if(u.solar)return '先等聚光镜收回';
 if(Math.abs(angle(direction(u,t)-u.h))>121*PI/180)return '把目标转到聚光镜前方';
 if(smokeBetween(w,u,t)||reefBetween(w,u,t))return '烟幕或岛礁挡住了光';
 if(Math.cos(t.h-direction(u,t))>=-.12)return '敌舰已背向你，等它迎面驶来';
 return pulse(w,u,u,direction(u,t),535,1.8);
}
export const pulseCards={
 leviathan:self('摆尾破围','从船尾掀起 165 米扇浪。连友船也会被推开，本舰会现形。',wash),
 dredge:self('震链引雷','引爆 240 米内的水雷。近处爆炸也会殃及友舰。',blast),
 choir:self('长鸣辨位','听出 445 米内烟后的船位。礁石会挡声，自己也会暴露。',search),
 abbey:self('解缆钟','钟声传到时解开 340 米内友舰的缆绳、缠网和登船危机。',rescue),
 prism:enemy('眩光扇面','朝 535 米内一舰闪光。面向镜光的敌我炮手会短暂失明。',535,glare)
};
// Match the expanding ring already drawn by the fleet renderer. It is
// a moving front, not an invisible effect occupying the whole disk.
export function crossPulse(w,z,u){
 const radius=z.r*(1-z.life/z.total)**.744;
 if(z.wave==='dredge'){
  for(const mine of w.zones){
   if(!inWater(mine)||dist(z,mine)>radius||reefBetween(w,z,mine))continue;
   mine.life=0;area(w,u,mine,71,126,'mine');signal(w,'mine',mine);
  }
  return;
 }
 for(const v of w.ships){
  if(v.disabled||diver(v)||z.passed.includes(v.id))continue;
  const r=dist(z,v);
  if(r>radius)continue;
  z.passed.push(v.id);
  if(reefBetween(w,z,v))continue;
  if(z.wave==='abbey'){
   if(v.team!==z.team)continue;
   cutLoose(w,v);v.coiled=0;v.surrender=0;
   signal(w,'care',v,{team:v.team,target:v.id});
   continue;
  }
  if(v===u)continue;
  const h=direction(z,v),turn=Math.abs(angle(h-z.bearing));
  if(z.wave==='choir'&&v.team!==u.team)v.mark=Math.max(v.mark,7);
  if(z.wave==='prism'&&turn<.61&&!smokeBetween(w,z,v)&&Math.cos(v.h-h)<-.12){
   v.blind=Math.max(v.blind,w.weather==='squall'?1.8:4.5);
   signal(w,'ring',v,{owner:z.owner,target:v.id,team:z.team});
  }
  if(z.wave==='leviathan'&&turn<1.31&&!anchored(v)){
   loose(w,v,h,34*clamp(650/v.s.hp,.5,1.27)*(1-.5*r/z.r));
   signal(w,'splash',v,{team:v.team,target:v.id});
  }
 }
}
