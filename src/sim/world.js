import {batteryAt,viewBank} from '../game/battery.js';
import {boardingHeightOK} from '../game/airspace.js';
import {windAt} from '../game/gust.js';
import {canvasArea} from '../game/loom.js';
import {foldingBlocks,submerged,valvesClosed,shellDown} from '../game/biometry.js';
import {sections} from './cradle.js';
import {span} from '../game/lofts.js';
import { TAU, PI, D, clamp, lerp, angle, coords, dist, sqdist, xy, direction, pickBy, random } from '../math.js';
import { stats, gunLayout, vessel } from '../game/hulls.js';

export const STEP=.05;
export const WEATHER_NAME={fair:'晴朗',sunset:'晚霞',mist:'海雾',squall:'雷雨',dusk:'晨昏',moon:'月夜'};
export const AMMO={
 solid:{name:'实心弹',text:'打穿船板，沿弹道毁坏连续舱段。',speed:1,reach:1,scatter:1,power:1},
 chain:{name:'链弹',text:'钩断帆索和操舵链，减速并阻碍转向。',speed:.86,reach:.87,scatter:1.21,power:.44},
 grape:{name:'霰弹',text:'近距离清甲板，削弱船员，适合准备登舰。',speed:.92,reach:.64,scatter:1.58,power:.19},
 hot:{name:'燃烧弹',text:'点火烧灼，迫使对方抢修。雨天容易熄灭。',speed:.94,reach:.91,scatter:1.16,power:.68}
};
export const FORMS={wake:'单纵列',abreast:'横阵',stagger:'右梯队',port:'左梯队',wedge:'楔阵',twins:'双纵列',loose:'散开'};
export const PARTS=['舵舱','后炮廊','轮机','前炮廊','艏舱'];
export const DOCTRINES=['自卫','机动接敌','占位待命','靠舷夺船'];
export function makeUnit(spec,id,team=0,faction){
 const v=typeof spec==='string'?vessel(spec,id):spec;
 if(typeof spec==='string'&&faction)v.faction=faction;
 const {type,name,paint,fit,skin,division=1,health=1}=v,s=stats(v);
 if(Number.isFinite(v.lading))s.lading=clamp(v.lading);
 const points=gunLayout(s),rightPoints=s.starboard?gunLayout(viewBank(s,1)):null;
 const b=size=>Math.max(.33,Math.min(size,1));
 const lifebar=clamp(health,.15,1);
 return {id,serial:v.id,keel:v.keel,strain:v.strain,type,device:s.trait.device,name:name||s.first,paint:paint??s.trait.paint,fit:fit?.slice()||[0,0,0,0],skin:skin||0,s,points,rightPoints,mount:s.mount,work:s.work,aux:null,auxCool:0,starFit:v.starFit,galleries:{port:[],star:[]},team,division,
  ...(s.faction?{faction:s.faction}:{}),
  ...(v.drivetrain?{drivetrain:v.drivetrain}:{}),
  ...(v.relics?.length?{relics:[...v.relics]}:{}),
  hull:s.hp*lifebar,startHull:s.hp*lifebar,crew:1,spirit:1,rig:1,parts:Array(5).fill(b(lifebar+.28)),fire:0,disabled:false,defeat:'',surrender:0,
  x:spec.x||0,z:spec.z||0,h:spec.h||0,vx:0,vz:0,speed:0,rudder:0,slideX:0,slideZ:0,throttle:1,
  path:[],guide:0,slot:0,form:'wake',spacing:1,trail:[],goal:null,hold:false,auto:!!team,attack:0,focus:0,escort:0,protected:false,
  port:0,star:0,ammo:'solid',fireAtWill:true,fireOrder:0,smokes:s.smokes,kits:s.kits,repair:0,cool:0,effect:0,turnLeft:0,mark:0,coiled:0,blind:0,snare:0,hot:0,board:0,scuttle:0,beamLock:0,stagger:0,flash:0,deployment:0,
  intent:'',turnBias:0,preferred:team?1:-1,holdHeading:null,ramWait:0,hitBy:0,lastVolley:-8,
  score:{hits:0,shots:0,kills:0,damage:0,taken:0,boarded:0,repairs:0,crossed:0,casts:0}};
}
export const unit=(w,id)=>w.ships[id-1];
export const live=(w,id)=>{const u=unit(w,id);return u&&!u.disabled?u:null};
export const active=(w,team)=>w.ships.filter(u=>u.team===team&&!u.disabled);
export const enemies=(w,u)=>w.ships.filter(t=>t.team!==u.team&&!t.disabled);
export const closest=(w,u,enemy=true)=>pickBy(w.ships.filter(t=>!t.disabled&&t.id!==u.id&&(t.team!==u.team)===enemy),t=>sqdist(t,u));
export const danger=(u)=>u.hull/u.s.hp;
export const engaged=(u,key)=>u.device===key&&u.effect>0&&!u.disabled;
export const diver=submerged;
// The hull and any prize crew leave the play area together. Rule 1 only
// retired them for projectile collision, and is kept for old battle replays.
export const clearOfWater=(w,u,projectile=false)=>u.defeat==='escaped'||
 (u.disabled&&(projectile||w.rules!==1)&&w.time-(u.outTime??0)>15);
export const locked=u=>valvesClosed(u)||foldingBlocks(u);
export const anchored=u=>engaged(u,'dock')||engaged(u,'citadel');
export const width=u=>span(u.s,u.deployment);
export const waterSpeed=(w,u,h=u.h)=>u.s.speed*(w.rules>=7&&u.s.drive==='sail'?canvasArea(u)*u.rig:1-u.s.sail+u.s.sail*canvasArea(u)*u.rig*windAt(w,u,h))*(.44+.56*u.parts[2])*(.72+.28*u.crew);
export const reach=(u,f=0)=>(!f&&u.s.starboard?Math.max(u.s.range,u.s.starboard.range):batteryAt(u.s,f).range)*AMMO[u.ammo].reach;
export const arc=(u,f=0)=>batteryAt(u.s,f).arc*D;
export const sideKey=side=>side<0?'port':'star';
export const sideOf=(u,t)=>angle(direction(u,t)-u.h)<0?-1:1;
export const deltaAim=(u,t,side=sideOf(u,t))=>angle(direction(u,t)-u.h-side*PI*.5);
export const inArc=(u,t,side=sideOf(u,t),allow=0)=>Math.abs(deltaAim(u,t,side))<=arc(u,side)+allow;
export const sight=(w,u)=>w.weather==='mist'?325:w.weather==='squall'?485:w.weather==='dusk'?545:w.weather==='moon'?750:1200;
export const reload=(u,f=0)=>batteryAt(u.s,f).reload/(.52+.48*u.crew)/(.57+.215*(u.parts[1]+u.parts[3]));
export function journal(w,message,team=-1,actor=0){
 w.journal.push({t:w.time,message,team,actor,id:++w.entry});
 if(w.journal.length>120)w.journal.shift();
}
export function signal(w,kind,p,props={}){
 w.events.push({kind,x:p.x,z:p.z,t:w.time,id:++w.event,...props});
 if(w.events.length>500)w.events.splice(0,100);
}
export function zone(w,kind,p,r,life,owner,extra={}){
 const z={kind,x:p.x,z:p.z,r,life,total:life,owner:owner.id,team:owner.team,id:++w.entity,...extra};
 w.zones.push(z);return z;
}
export function sweptCircle(a,b,c,r){
 const dx=b.x-a.x,dz=b.z-a.z,ox=a.x-c.x,oz=a.z-c.z;
 const len=dx*dx+dz*dz,d=ox*dx+oz*dz,g=ox*ox+oz*oz-r*r;
 if(g<=0)return 0;
 const det=d*d-len*g;
 if(det<0||d>0||len<.0000001)return Infinity;
 const t=(-d-Math.sqrt(det))/len;
 return t>=0&&t<=1?t:Infinity;
}
export function reefBetween(w,a,b,margin=0){
 for(const q of w.reefs)if(sweptCircle(a,b,q,q.r+margin)<=1)return q;
 return null;
}
export function smokeBetween(w,a,b){
 for(const q of w.zones)if(q.kind==='smoke'&&q.life>0&&sweptCircle(a,b,q,q.r)<=1)return q;
 return null;
}
export function canSee(w,u,t,raw=false){
 if(!t||t.disabled||diver(t))return false;
 if(reefBetween(w,u,t))return false;
 if(t.mark>0&&!raw)return true;
 const d=sqdist(t,u);
 if(engaged(t,'vigil')&&d>117*117&&!raw)return false;
 if(d>1.01*sight(w,u)**2&&!raw)return false;
 return d<=65*65||!smokeBetween(w,u,t);
}
export function spotted(w,t,team=0){
 if(team===t.team||t.disabled)return true;
 if(diver(t))return false;
 if(t.mark>0||t.flash>0)return true;
 return w.ships.some(u=>u.team===team&&!u.disabled&&canSee(w,u,t));
}
// Clip against the convex waterline in keel coordinates. The exit coordinate
// is intentionally not cropped to this step. It determines how much timber,
// and how many transverse bulkheads, a shell would have to cross.
export function traceHull(a,b,u,extra=0){
 const p=coords(u,a),q=coords(u,b);
 if(u.device!=='dock')return clip(p,q,u.s.length,width(u),extra);
 let hit=null;
 for(const {center,width:breadth} of sections(u)){
  const h=clip({f:p.f,r:p.r-center},{f:q.f,r:q.r-center},u.s.length,breadth,extra);
  if(h&&(!hit||h.t<hit.t)){h.r+=center;hit=h}
 }
 return hit;
}
function clip(p,q,size,breadth,extra){
 const df=q.f-p.f,dr=q.r-p.r;
 const L=size*.493+extra,B=breadth*.509+extra;
 let entry=-Infinity,exit=Infinity,normal=0,side=0,incidence=0;
 const length=Math.hypot(df,dr);
 if(length<.00001)return null;
 function plane(nx,ny,d){
  const dot=df*nx+dr*ny,offset=d-p.f*nx-p.r*ny;
  if(Math.abs(dot)<1e-8)return offset>=0;
  const t=offset/dot;
  if(dot<0){
   if(t>entry){
    entry=t;normal=nx;side=ny;
    incidence=-dot/(Math.hypot(nx,ny)*length);
   }
  }else if(t<exit)exit=t;
  return exit>=entry&&entry<=1&&exit>=0;
 }
 if(!plane(1,0,L)||!plane(-1,0,L)||!plane(0,1,B)||!plane(0,-1,B))return null;
 const slope=.25*L/B;
 for(const f of [-1,1]){
  if(!plane(1,f*slope,L+.041*L)||!plane(-1,f*slope*.513,L+.052*L))return null;
 }
 const t=Math.max(0,entry);
 return {t,from:p.f+df*t,to:p.f+df*exit,r:p.r+dr*t,side,normal,incidence,length:(exit-t)*length,df:df/length};
}
export const compartment=(u,f)=>clamp(Math.floor((f/u.s.length+.5)*5),0,4);
export function rangeToHull(a,b){
 const h=direction(a,b);
 const support=(u,h)=>Math.abs(Math.cos(h-u.h))*u.s.length*.411+Math.abs(Math.sin(h-u.h))*width(u)*.49;
 return dist(a,b)-support(a,h)-support(b,h);
}
export function resetDamage(u,amt,w,source,parts=.23,crew=.048){
 if(u.disabled)return;
 const hp=Math.min(u.s.hp-u.hull,Math.max(0,amt));
 u.hull+=hp;u.parts=u.parts.map(h=>clamp(h+parts));u.crew=clamp(u.crew+crew);
 u.spirit=clamp(u.spirit+crew*1.33);u.rig=clamp(u.rig+parts*.87);
 if(source)source.score.repairs+=hp;
}
export function defeat(w,t,u,reason='disabled'){
 if(!t||t.disabled)return;
 if(w.rules>=9&&reason==='disabled'){
  // Presentation evidence that would otherwise disappear when the fire
  // is put out and the attacker sails away. Recovery, prizes and salvage
  // still use the same defeat code and can never delete a collected hull.
  const side=u&&u!==t?Math.sign(Math.sin(direction(t,u)-t.h)):0;
  t.casualty={side:side||Math.sign(t.parts[1]-t.parts[3])||1,fire:t.fire};
 }
 t.disabled=true;t.outTime=w.time;t.defeat=reason;t.fire=0;t.effect=0;t.board=0;t.repair=0;
 if(w.rules>=10&&t.charge){
  // A hired tug can refloat a ship. Never revive its prior attack order.
  delete t.charge;t.attack=0;t.focus=0;t.goal=null;
 }
 t.turnLeft=0;t.snare=0;t.guide=0;t.flash=0;
 if(w.priorities)w.priorities[t.id]=0;
 if(u&&u.team!==t.team){
  u.score.kills+=1;
  if(reason==='prize')u.score.boarded++;
 }
 const text=reason==='prize'?'降旗，已被接管':reason==='escaped'?'驶出了封锁线':'失去战斗力';
 journal(w,'「'+t.name+'」'+text,t.team,t.id);
 signal(w,reason==='prize'?'prize':'down',t,{target:t.id,team:t.team});
}
export function harm(w,u,t,amount,{part,crew=0,panic=0,fire=0}={}){
 if(t.disabled)return 0;
 if(shellDown(t)){amount*=.213;fire=0;crew*=.17;panic*=.19}
 const hp=Math.min(t.hull,Math.max(0,amount));
 if(w.rules>=6&&hp>0)t.underFire=w.tick;
 t.hull-=hp;t.score.taken+=hp;t.hitBy=u?.id||t.hitBy;
 if(u)u.score.damage+=hp;
 if(part!=null)t.parts[part]=clamp(t.parts[part]-hp/t.s.hp*3.77);
 t.crew=clamp(t.crew-crew,.061,1);
 t.spirit=clamp(t.spirit-panic-hp/t.s.hp*.416);
 t.fire=clamp(t.fire+fire,0,23);
 if(t.hull<=.001)defeat(w,t,u);
 return hp;
}
export function loose(w,p,dir,speed){
 p.slideX+=Math.cos(dir)*speed;p.slideZ+=Math.sin(dir)*speed;
}
export function registerBoard(w,u,t,amount,force=false,source=u){
 if(!t||t.disabled||diver(t)||shellDown(t)||u.disabled||locked(u))return false;
 if(w.rules>=7&&!boardingHeightOK(source,t))return false;
 t.surrender+=amount;t.spirit=clamp(t.spirit-amount*.331);
 const threshold=.44+.28*t.spirit+.21*t.crew+.34*danger(t);
 if(t.surrender>=threshold&&(force||t.spirit<.64||danger(t)<.53||t.crew<.62)){
  defeat(w,t,u,'prize');return true;
 }
 return false;
}
export const canBoard=(t)=>!t.disabled&&(danger(t)<.54||t.crew<.61||t.spirit<.51);
