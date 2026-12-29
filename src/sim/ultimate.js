import {angle,direction,dist} from '../math.js';
import {active,danger,diver,enemies,journal,live,locked,signal,spotted,sweptCircle} from './world.js';
import {flight} from './devices.js';
import {hiveClearance,strikeLine} from './strikeWing.js';
import {enemy} from './aceCard.js';
import {batteryCards} from './aceBatteries.js';
import {arcCards} from './aceArcs.js';
import {sortieCards} from './aceSorties.js';
import {helmCards} from './aceManeuvers.js';
import {pulseCards} from './acePulses.js';

// Optional single-battle orders. The cards carry no mutable state. Preview,
// commands and the opposing captain all have to pass the same check.
const cards={
 ...batteryCards,
 ...arcCards,
 ...sortieCards,
 ...helmCards,
 ...pulseCards,
 hive:enemy('穿阵轰炸','选 180–820 米内敌舰。三架攻击机沿预判航线分批投弹，留意友舰。',820,
  (w,u,t)=>hiveClearance(w,u,true)||(()=>flight(w,u,t,3,strikeLine(u,t))),180)
};
export function aceOf(u){
 const key=typeof u==='string'?u:u?.device??u?.s?.trait?.device??u?.trait?.device??u?.type;
 return Object.hasOwn(cards,key)?cards[key].info:null;
}
function planAce(w,u,target){
 if(!(w?.rules>=12))return '旧战局没有绝技';
 if(w.outcome)return '战斗已结束';
 if(!u||live(w,u.id)!==u)return '舰船已失能';
 const card=aceOf(u);
 if(!card)return '本舰没有绝技';
 if(u.aceUsed)return '本战已用过绝技';
 if(!Number.isSafeInteger(target)||target<0)return '请确认目标';
 if(locked(u)&&u.device!=='ray'&&u.device!=='nautilus')return '先恢复甲板作业';
 const t=live(w,target);
 if(card.aim==='enemy'){
  if(!t||t.team===u.team||diver(t)||!spotted(w,t,u.team))return '请指定仍在视野内的敌舰';
  if(u.blind>0)return '瞄准受阻';
  const d=dist(u,t);
  if(d>card.range||d<card.near)return card.near?'选择 '+card.near+'–'+card.range+' 米内敌舰':'靠近至 '+card.range+' 米内';
 }else if(target)return '此绝技无需指定目标';
 return cards[u.device].plan(w,u,t);
}
export function checkAce(w,u,target=0){
 const plan=planAce(w,u,target);
 return typeof plan==='function'?'':plan;
}
export function aceRun(w,u,target=0){
 return u?.device==='hive'&&!checkAce(w,u,target)?strikeLine(u,live(w,target)):null;
}
export function useAce(w,u,target=0){
 const action=planAce(w,u,target);
 if(typeof action!=='function')return action;
 const card=aceOf(u);
 action();
 u.aceUsed=true;u.aceName=card.name;u.score.casts++;
 signal(w,'device',u,{owner:u.id,team:u.team,type:u.device,label:card.name,ultimate:true});
 journal(w,'「'+u.name+'」 · '+card.name,u.team,u.id);
 return '';
}

// The player's captains never spend a single-use order, even in pursuit.
// Opposing captains wait for a reason and share a short reaction interval
// so a line of ships cannot unload all its reserves on the opening frame.
export function opposingAce(w,u){
 if(!u.team||!u.autoOrders||u.disabled||u.aceUsed||w.rules<12||w.ai==='cadet'||
    w.time<18||w.time<(w.nextReserve??0))return;
 const card=aceOf(u);
 if(!card)return;
 const allies=active(w,u.team).filter(v=>v!==u);
 const foes=enemies(w,u).filter(v=>spotted(w,v,u.team)).sort((a,b)=>dist(u,a)-dist(u,b));
 const risk=danger(u)<.55,stern=v=>Math.abs(angle(direction(u,v)-u.h))>2.12;
 const near=foes[0]&&dist(u,foes[0])<236;
 const close=threat=>allies.some(a=>dist(a,threat)<118);
 if(card.aim==='self'){
  const reason={
   ark:allies.some(a=>!a.kits&&danger(a)<.67),gull:true,roost:true,abbey:true,mint:true,
   dock:allies.some(a=>danger(a)<.45)&&!near,mirror:risk,vigil:risk&&near,
   cyclone:!near&&w.zones.some(q=>q.kind==='smoke'&&dist(u,q)<202),
   citadel:risk&&near,nautilus:!!u.snare,ray:near,
   diver:near&&foes.some(stern),leviathan:near&&foes.some(t=>stern(t)&&dist(u,t)<190),
   furnace:near&&stern(foes[0])&&!close(foes[0]),revel:risk,
   choir:w.weather==='mist'||risk,
   dredge:w.zones.some(z=>z.kind==='mine'&&dist(z,u)<=240&&foes.some(v=>dist(v,z)<89)&&!close(z)),
   auger:w.zones.some(z=>(z.kind==='mine'||z.kind==='net')&&dist(z,u)<180)
  };
  if(!reason[u.device]||useAce(w,u))return;
 }else{
  let committed=false;
  for(const t of foes){
   const d=dist(t,u);
   if(d>card.range||d<card.near)continue;
   const group=foes.some(v=>v!==t&&dist(v,t)<148);
   if(u.device==='hive'){
    if(!group&&t.snare<2&&!(risk&&d<520))continue;
    const {a,b,radius}=strikeLine(u,t);
    if(allies.some(v=>sweptCircle(a,b,v,radius+v.s.length*.5)<=1))continue;
   }else if(u.device==='dawn'||u.device==='clock'){
    if(w.weather!=='mist'&&!group&&!risk)continue;
   }else if(['osprey','skiff','raft','forge','weaver'].includes(u.device)){
    if(!u.cool||close(t))continue;
   }else if(!risk&&!(near&&u.cool))continue;
   if(!useAce(w,u,t.id)){committed=true;break}
  }
  if(!committed)return;
 }
 w.nextReserve=w.time+9;
}
