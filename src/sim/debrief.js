// After-action telemetry. All mutable data lives on this battle only. Pending
// orders, shells, events and scores belong to the simulation and stay read-only.
import {batteryAt} from '../game/battery.js';
import {bowArc} from '../game/bow.js';
import {MORTAR_ARC} from '../game/ordnance.js';
import {angle,D} from '../math.js';

const WINDOW_MS=2000;
const stamp=w=>Math.round(w.time*1000);
const text=s=>Array.from(String(s??'').slice(0,48)).slice(0,20).join('');
const actor=u=>({id:u.id,name:text(u.name)});
const bank=()=>({salvos:0,shots:0,hits:0});
const battery=(trace,side)=>side<0?trace.port:trace.starboard;
const empty=()=>({
 orders:[],waiting:{},air:{},first:{ally:null,enemy:null},
 port:bank(),starboard:bank(),dual:{windowMs:WINDOW_MS,count:0,first:null},
 forward:[],barrage:[],
 rakes:{count:0,best:null}
});

// No shots are credited here. Retain just enough metadata to match the first
// barrel that actually fires, even for overlapping half salvos or a blind ship.
export function noteSalvo(w,u,side,n){
 if(w.rules===1)return;
 const trace=w.debriefTrace??=empty(),due={};
 let last=0;
 for(let i=w.pending.length-n;i<w.pending.length;i++){
  const gun=w.pending[i];
  due[gun.index]=gun.due;last=Math.max(last,gun.due);
 }
 trace.orders.push({owner:u.id,side,due,last});
}
export function closeBatteries(w){
 const trace=w.debriefTrace;
 if(trace?.orders.length)trace.orders=trace.orders.filter(o=>o.last>w.time);
}

// Match chronologically, one actual salvo to at most one opposite salvo. More
// than one volley can be waiting on the same bank (e.g. overlapping skills).
function pair(trace,u,side,atMs){
 const wait=trace.waiting[u.id]??={side,times:[]};
 while(wait.times.length&&atMs-wait.times[0]>WINDOW_MS)wait.times.shift();
 if(!wait.times.length||wait.side===side){
  wait.side=side;wait.times.push(atMs);return;
 }
 const prior=wait.times.shift();
 trace.dual.count++;
 trace.dual.first??={...actor(u),portMs:side<0?atMs:prior,starboardMs:side>0?atMs:prior};
}
export function noteDischarge(w,u,gun,shot){
 if(w.rules===1)return;
 const trace=w.debriefTrace??=empty(),side=gun.side;
 const atMs=stamp(w),team=u.team?'enemy':'ally';
 trace.first[team]??={...actor(u),side,atMs,arc:batteryAt(u.s,side).arc};
 const index=trace.orders.findIndex(o=>o.owner===u.id&&o.side===side&&o.due[gun.index]===gun.due);
 if(index>=0){
  trace.orders.splice(index,1);
  if(!u.team){
   battery(trace,side).salvos++;
   pair(trace,u,side,atMs);
  }
 }
 if(u.team)return;
 battery(trace,side).shots++;
 trace.air[shot.id]={owner:u.id,side,targets:[]};
}

// Both shootForward and barrage.release tag a physical launcher. A bomb
// dropped from a glider also has kind='mortar', but has no launcher slot.
export function noteMountedShot(w,u,shot){
 if(w.rules===1||!Number.isInteger(shot.slot))return;
 const bow=shot.bowDistance>0&&(shot.split||(u.device==='manta'&&shot.kind==='solid')||
  (u.device==='lance'&&shot.kind==='lance'));
 const mortar=u.device==='mortar'&&shot.kind==='mortar'&&shot.vertical===false;
 const rockets=u.device==='organ'&&shot.kind==='rocket'&&shot.vertical===true;
 if(!bow&&!mortar&&!rockets)return;
 const trace=w.debriefTrace??=empty(),group=bow?trace.forward:trace.barrage;
 const action=text(shot.split?u.aceName:u.s.trait.action);
 let mount=group.findIndex(m=>m.team===u.team&&m.device===u.device&&m.first.action===action);
 if(mount===-1){
  const first={...actor(u),atMs:stamp(w),action};
  if(!rockets){
   first.arc=bow?bowArc(u.device):MORTAR_ARC;
   first.offset=Math.round(angle((shot.boreHeading??shot.h)-u.h)/D*10)/10;
  }
  mount=group.push({team:u.team,device:u.device,first,shots:0,hits:0,contacts:0,mostTargets:0})-1;
 }
 group[mount].shots++;
 trace.air[shot.id]={owner:u.id,side:0,mount,indirect:!bow,targets:[]};
}

function hitOnce(gun,flight,target){
 if(flight.targets.includes(target.id))return false;
 if(!flight.targets.length)gun.hits++;
 flight.targets.push(target.id);
 if(!flight.side){
  gun.contacts++;
  gun.mostTargets=Math.max(gun.mostTargets,flight.targets.length);
 }
 return true;
}

// area() can also be triggered by mines or aircraft. Only the original shell
// observed above, after positive hull damage to an opponent, qualifies.
export function noteExplosion(w,shot,target,damage){
 const trace=w.debriefTrace,flight=trace?.air[shot.id];
 if(!flight?.indirect||flight.owner!==shot.owner||shot.team===target.team||!(damage>0))return;
 hitOnce(trace.barrage[flight.mount],flight,target);
}

// strike() has just applied a compartment's damage. Never infer the traversed
// count from armourPass: defeat can stop the loop before reaching the last one.
export function noteCompartment(w,shot,target,part,index,damage){
 const trace=w.debriefTrace,flight=trace?.air[shot.id];
 if(!flight||flight.indirect||flight.owner!==shot.owner||shot.bounced||shot.team===target.team||!(damage>0))return;
 if(index===0){
  const gun=flight.side?battery(trace,flight.side):trace.forward[flight.mount];
  if(!hitOnce(gun,flight,target))return;
  flight.from=part;flight.parts=0;flight.damage=0;
 }
 if(shot.team||flight.targets.at(-1)!==target.id||flight.parts!==index||damage<=flight.damage)return;
 flight.damage=damage;flight.parts++;
 if(flight.parts<3)return;
 if(flight.parts===3)trace.rakes.count++;
 if(flight.parts>(trace.rakes.best?.parts??0)){
  trace.rakes.best={...actor(w.ships[flight.owner-1]),side:flight.side,target:text(target.name),
   atMs:stamp(w),from:flight.from,to:part,parts:flight.parts};
 }
}

// Keep only current in-flight provenance. A rebound belongs to the defender
// after glancing(), so it is no longer an original gunner's direct hit.
export function retireShells(w){
 const trace=w.debriefTrace;
 if(!trace)return;
 const live={};
 for(const shot of w.shots){
  const f=trace.air[shot.id];
  if(f&&!shot.bounced)live[shot.id]=f;
 }
 trace.air=live;
}

// Store each confirmed mount type separately. Do not ascribe a mixed fleet's
// total to the first ship. Two bow mounts with two load types each.
function bowRecord(trace,team,ships){
 const types=trace.forward.filter(m=>m.team===team);
 const mounts=ships.filter(u=>u.device==='manta'||u.device==='lance').length;
 const out={shots:0,hits:0,contacts:0,mostTargets:0,mounts,first:null};
 for(const m of types){
  out.first??={...m.first};
  out.shots+=m.shots;out.hits+=m.hits;out.contacts+=m.contacts;
  out.mostTargets=Math.max(out.mostTargets,m.mostTargets);
 }
 if(types.length>1)out.types=types.map(({first,shots,hits,contacts})=>({
  action:first.action,arc:first.arc,shots,hits,contacts
 }));
 return out;
}

function fleet(ships){
 const result={total:ships.length,active:0,start:0,end:0};
 for(const u of ships){
  if(!u.disabled)result.active++;
  result.start+=u.startHull;result.end+=u.hull;
 }
 result.start=Math.round(result.start);
 result.end=Math.round(result.end);
 return result;
}
function objective(w){
 const id=['capture','flag'].includes(w.goal)?w.priority:['guard','breakout','survive'].includes(w.goal)?w.flag:0;
 const u=w.ships[id-1];
 return u?{...actor(u),status:text(u.defeat||'safe'),remaining:Math.round(u.hull),capacity:Math.round(u.s.hp)}:null;
}

// This is a bounded snapshot, never a reference to live state or an event log.
// Names are capped independently of UI validation. The same operation can run
// at a checkpoint, after endBattle, or following a JSON round trip.
export function summarizeDebrief(w){
 if(w.rules===1)return null;
 const t=w.debriefTrace??empty();
 const ally=w.ships.filter(u=>!u.team),enemy=w.ships.filter(u=>u.team);
 let featured=null,casts=0,boarded=0,repairs=0;
 for(const u of ally){
  casts+=u.score.casts;boarded+=u.score.boarded;repairs+=u.score.repairs;
  if(u.score.casts>(featured?.casts??0)){
   featured={...actor(u),action:text(u.s.trait.action),casts:u.score.casts,ram:u.device==='bastion'||u.device==='auger'};
  }
 }
 const {ally:a,enemy:b}=t.first;
 const enemyBow=bowRecord(t,1,enemy);
 return {
  version:1,goal:text(w.goal),objective:objective(w),
  fleet:{ally:fleet(ally),enemy:fleet(enemy),casts,boarded,repairs:Math.round(repairs),featured},
  first:{ally:a&&{...a},enemy:b&&{...b},leadMs:a&&b?b.atMs-a.atMs:null},
  port:{...t.port},starboard:{...t.starboard},
  dual:{...t.dual,first:t.dual.first&&{...t.dual.first}},
  bow:bowRecord(t,0,ally),enemyBow:enemyBow.shots?enemyBow:null,
  ...(t.barrage?.length?{barrage:t.barrage.map(m=>({...m,first:{...m.first}}))}:{}),
  rakes:{count:t.rakes.count,best:t.rakes.best&&{...t.rakes.best}}
 };
}
