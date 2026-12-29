import {angle,clamp,dist,xy,direction,D} from '../math.js';
import {WHALE,pivot} from '../game/whaler.js';
import {MORTAR_TRAVEL,MORTAR_ARC,STOW,trunnion,mortarTilt} from '../game/ordnance.js';
import {reefBetween,smokeBetween,traceHull,spotted,diver,clearOfWater} from './world.js';

// Pin stops are measured at the actual socket. Port and starboard stops are
// not adjacent: the carriage cannot take a shortcut through the deckhouse.
export const TRAIN=Object.freeze({
 winch:{stop:WHALE.swing,rate:48*D,lift:.25,seat:.15,timeout:4.2},
 mortar:{stop:MORTAR_ARC*D,rate:42*D,elevation:71*D,seat:.15,timeout:4.25}
});
export const rotary=(w,u)=>w.rules>=6&&(u.device==='winch'||u.device==='mortar');
export function mountOrigin(u){
 return xy(u,u.device==='winch'?pivot(u.s)[0]:trunnion(u.s)[0]);
}
// Range is measured from ship centre; the mechanical stop turns about the
// deck socket. Intersect its ray with the range circle for charting.
export function mountBoundary(u,origin,radius,yaw){
 const h=u.h+yaw,dx=origin.x-u.x,dz=origin.z-u.z;
 const b=dx*Math.cos(h)+dz*Math.sin(h);
 return xy(origin,Math.sqrt(Math.max(0,radius*radius-dx*dx-dz*dz+b*b))-b,0,h);
}
export function blockedMount(w,u,t,start,end,margin=.2){
 if(reefBetween(w,start,end,margin))return '岛礁阻挡';
 if(!(t.mark>0)&&dist(u,t)>65&&smokeBetween(w,start,end))return '烟幕挡住炮线';
 for(const b of w.ships){
  if(b===u||b===t||diver(b)||clearOfWater(w,b)||b.team!==u.team&&!b.disabled)continue;
  if(traceHull(start,end,b,margin))return b.disabled?'残骸挡住炮线':'友舰挡住炮线';
 }
 return '';
}
function checkStop(q,yaw){
 const excess=Math.abs(yaw)-q.stop;
 if(excess<=1e-8)return '';
 return '转架限位 ±'+Math.round(q.stop/D)+'° · 还差'+Math.ceil(excess/D)+'°';
}

// The lift can rise while the barb slews. A short settling dwell follows
// alignment. A moving ship must still be visible when the catch releases.
export function spearWindow(w,u,t,line){
 if(!spotted(w,t,u.team))return {error:'需要先发现敌舰'};
 const {origin,lead}=line,q=TRAIN.winch;
 const yaw=angle(direction(origin,lead)-u.h);
 const error=checkStop(q,yaw)||blockedMount(w,u,t,origin,lead);
 const train=Math.max(WHALE.raise,q.lift+Math.abs(yaw)/q.rate+q.seat);
 return {error,yaw,train,origin,lead};
}

// A high-angle mortar receives an observed position and velocity. Project
// the point at impact, including time to train. No active homing in flight.
export function mortarWindow(w,u,t){
 if(!spotted(w,t,u.team))return {error:'需要先发现敌舰'};
 const q=TRAIN.mortar,origin=mountOrigin(u),flight=Math.max(1.21,dist(u,t)/119);
 let train=MORTAR_TRAVEL,yaw,pitch,lead;
 for(let i=0;i<3;i++){
  lead={x:t.x+(t.vx||0)*(flight+train),z:t.z+(t.vz||0)*(flight+train)};
  yaw=angle(direction(origin,lead)-u.h);
  pitch=mortarTilt(dist(origin,lead));
  train=Math.max(MORTAR_TRAVEL,q.seat+Math.max(Math.abs(yaw)/q.rate,Math.abs(pitch-STOW)/q.elevation));
 }
 return {error:checkStop(q,yaw),origin,lead,yaw,pitch,train,flight};
}

export function trainTime(key,yaw,aim,pitch=0,elevation=0){
 const q=TRAIN[key];
 return Math.max(Math.abs(aim-yaw)/q.rate,q.elevation?Math.abs(elevation-pitch)/q.elevation:0);
}
export function mountState(w,u){
 if(!rotary(w,u))return null;
 const spear=u.device==='winch',part=spear?w.cables.find(c=>c.owner===u.id&&c.phase):u.siege;
 if(!part||spear&&part.phase==='bound'||!spear&&part.kick!==undefined)return null;
 if(spear&&part.phase==='cast')return {status:'鲸叉飞行中',pending:true};
 const yaw=part.yaw??0;
 const sign=yaw<0?'左':'右';
 const remaining=clamp(part.remaining??(spear?WHALE.raise:MORTAR_TRAVEL),.05,5);
 return {status:part.blocked||'转架 '+(Math.ceil(remaining*10)/10).toFixed(1)+' 秒',
  detail:sign+Math.round(Math.abs(yaw)/D)+'° · '+(spear?(part.side>0?'后舱':'前舱'):'高抛'),pending:true};
}
