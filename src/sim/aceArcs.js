import {angle,dist,direction,xy,D} from '../math.js';
import {reefBetween,signal,zone} from './world.js';
import {projectile} from './guns.js';
import {enemy,self} from './aceCard.js';

// All points are fixed in world coordinates on commitment. Lofted loads
// remain visible ordnance and can hit a ridge on their way down.
function volley(w,u,points,payload,speed){
 const line=points.filter(p=>!reefBetween(w,p,p,2));
 if(!line.length)return '落点都在岸上';
 return ()=>{
  for(const [i,p] of line.entries()){
   const origin=xy(u,.14*u.s.length,(i%2?1:-1)*u.s.beam*.25);
   const d=dist(origin,p);
   projectile(w,u,origin,u.s.deck+2,direction(origin,p),Math.max(d,1),speed,
    'mortar',0,{height:Math.min(103,12+d*.18),payload,subRound:i!==0});
  }
  u.flash=Math.max(u.flash,3);
 };
}
const projected=(t,seconds)=>({x:t.x+t.vx*seconds,z:t.z+t.vz*seconds});
function starShell(w,u,t){
 const center=projected(t,dist(u,t)/137);
 const launch=volley(w,u,[-1,0,1].map(i=>xy(center,i*121,0,t.h)),'flare',137);
 if(typeof launch!=='function')return launch;
 return ()=>{launch();u.mark=Math.max(12,u.mark)};
}
function curtain(w,u,t){
 if(w.pending.some(s=>s.owner===u.id&&s.indirect))return '等火箭架放空';
 const point=projected(t,dist(u,t)/136+3);
 const h=direction(u,point);
 return volley(w,u,[-2,-1,0,1,2].map(i=>xy(point,-41,i*73,h)),'smoke',136);
}
function crucibles(w,u,t){
 if(u.pour)return '先等锻炉送完弹匣';
 const point=projected(t,dist(u,t)/107+3.5);
 return volley(w,u,[-1,0,1].map(i=>xy(point,0,i*43,t.h)),'oil',107);
}
function seine(w,u,t){
 if(u.effect>0)return '等舰尾绞盘收妥';
 if(Math.abs(angle(direction(u,t)-u.h))>65*D)return '目标需在船头左右 65° 内';
 const p=projected(t,dist(u,t)/86+2);
 const fire=volley(w,u,[-1,0,1].map(i=>xy(p,0,i*47,t.h)),'net',86);
 if(typeof fire!=='function')return fire;
 return ()=>{fire();u.stagger=Math.max(u.stagger,5)};
}
function lanterns(w,u){
 const cast=volley(w,u,[-1,0,1].map(i=>xy(u,-85-34*Math.abs(i),i*87)),'decoy',66);
 if(typeof cast!=='function')return cast;
 return ()=>{cast();zone(w,'flash',u,21,.9,u)};
}
function mooring(w,u){
 if(u.speed<2)return '先带起船速，给自己留出退路';
 const fire=volley(w,u,[-2,-1,0,1,2].map(i=>xy(u,-66,i*39)),'mine',63);
 if(typeof fire!=='function')return fire;
 return ()=>{fire();signal(w,'steam',u,{owner:u.id,team:u.team,h:u.h,l:u.s.length,y:u.s.deck+3})};
}
export const arcCards={
 dawn:enemy('破晓灯列','选 740 米内一舰。三枚照明弹照亮航路，双方都会现形。',740,starShell),
 organ:enemy('烟幕排箭','向 620 米内敌舰前方铺五道烟，敌我都难瞄准。',620,curtain),
 forge:enemy('熔渣封渡','向 330 米内敌舰前方抛三罐熔油，风会把火带回船边。',330,crucibles),
 weaver:enemy('迎头撒网','正前方 280 米内打出横网，绞车会拖慢本舰五秒。',280,seine),
 revel:self('海灯佯退','向船尾撒出三盏诱炮灯，起火的亮光会暴露自己。',lanterns),
 diver:self('深钟留雷','在水面带速向身后抛五枚水雷，落水两秒后才会触发。',mooring)
};
