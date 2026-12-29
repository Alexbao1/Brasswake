import {dist} from '../math.js';
import {HULLS} from './hulls.js';
import {shipSize} from './shipSize.js';
import {ORIGINS,patrolOrigin} from './shipOrigins.js';
import {typeName} from './shipNames.js';
import {rivalAt} from './captains.js';
import {scoutBrief} from './scoutBrief.js';
import {chartObjects,raiders,raidersFor,cacheAt,cargoMark,safePoint} from './pilotage.js';
import {knownLight} from './lights.js';
import {fogAt} from './lookout.js';
import {observer,sightRange,cargoReach} from './survey.js';

// Read the apparent bow from the reporting ship, not the enemy's route or
// AI orders. A turning ship can change aspect. This isn't a CPA prediction.
function aspect(ship,p){
 if(!ship||!Number.isFinite(p.h)||!Number.isFinite(p.speed)||Math.abs(p.speed)<.5)return;
 const x=p.x-ship.x,z=p.z-ship.z;
 if(x*x+z*z<1)return;
 const vx=Math.cos(p.h)*p.speed,vz=Math.sin(p.h)*p.speed;
 const along=x*vx+z*vz,across=x*vz-z*vx;
 if(Math.abs(along)>=Math.abs(across))return along<0?'closing':'away';
 return across<0?'port':'starboard';
}
// No exact weapon loadouts, hit points or battle rolls cross this boundary.
// Class estimates are based on what can actually be seen at this range.
export function readContact(c,p,fog=fogAt(c)){
 const n=c.cruise,limit=sightRange(fog);
 const {range,spotter}=observer(n,p,limit);
 const isolated=n.report?.id===p.id&&n.report.isolated;
 const sight=isolated?0:range/limit;
 if(sight>1)return {tier:0,title:'失去目视',detail:'',signal:''};
 const motion=aspect(n.fleet[spotter],p);
 if(sight>.68)return {tier:1,motion,title:'远处的帆影',detail:'还看不清有几艘',signal:'想绕开就趁早转向，给身后的船留点地方。'};
 if(sight>.36){
  const forms=Array.from(new Set(p.types.map(t=>shipSize(HULLS[t]))));
  return {tier:2,motion,title:'陌生船队',detail:forms.join('、')+'船 · 约 '+p.types.length+' 艘',signal:'还辨不清船型，别急着追。'};
 }
 const expert=rivalAt(c,p.id),brief=scoutBrief(c,p);
 return {tier:3,motion,origin:ORIGINS[patrolOrigin(p.id)].name,title:(expert?expert.name+' · ':'')+p.name,detail:brief.fleet||typeName(p.types[0]),signal:[brief.level,brief.tip].filter(Boolean).join(' · ')};
}
export function reportedMark(c,id){
 const n=c.cruise,last=n.survey?.reports?.[id];
 if(n.respite[id]>c.day)return null;
 if(last&&last.day===c.day&&n.time-last.at<=900){
  const dt=Math.max(0,n.time-last.at);
  const ago=dt<60?Math.floor(dt)+' 秒前':Math.floor(dt/60)+' 分钟前';
  return {x:last.x,z:last.z,kind:'trace',name:'最后目击',note:ago+'看见的帆影'};
 }
 return null;
}
// The first patrol is a tip from the port. Sailing to its charted patch
// of sea cannot follow a moving ship below the horizon.
export function saltBank(c){
 const n=c.cruise;
 if(n.passage||c.trips||n.respite[0]||n.lessonUsed||c.at!==0||!n.guide)return null;
 const {x,z}=raiders[0];
 return {x,z,key:'e0',id:0,kind:'trace',name:'盐滩',note:'港里有人说，这一带有黑旗出没。'};
}
export function chartSightings(c,raw=chartObjects(c)){
 const fog=fogAt(c),intel=new Map(),visible=[],echoes=[];
 const n=c.cruise;
 for(const p of raw){
  if(p.kind==='enemy'){
   const q=readContact(c,p,fog);
   intel.set(p.key,q);
   if(!q.tier){
    const mark=reportedMark(c,p.id);
    if(mark)echoes.push({...mark,lastId:p.id});
    continue;
   }
   visible.push({...p,name:q.title,intel:q});
  }else if(p.kind==='port'||p.spoils||n.survey?.finds.includes(p.id)){
   visible.push(cargoMark(n,p));
  }
 }
 return {visible,echoes,intel,fog};
}
// A captain can share a rumour about a stretch of water. It is a fixed
// rendezvous, never the enemy's live track or a pin on undiscovered loot.
function rumour(c,key,state){
 const enemy=key.startsWith('tip'),id=Number(key.slice(enemy?3:5));
 const n=c.cruise,p=enemy?raidersFor(n)[id]:cacheAt(n,id);
 if(!p||(enemy?n.respite[id]>c.day:n.collected.includes(id)))return null;
 const known=state.visible.find(o=>o.key===p.key);
 if(known)return known;
 if(enemy&&id>=6)return null;
 // The logbook gives the opening search area. A second captain must
 // not turn an unseen raft or patrol into a much tighter chart fix.
 if(n.passage&&id===0)return null;
 const d=enemy?290:118,sign=id%2?1:-1;
 const {x,z}=safePoint({x:p.x+sign*d,z:p.z-d*.59},94);
 return {x,z,key,kind:'trace',name:enemy?'传闻中的巡航海域':'漂流物出没的海域',
  note:enemy?'巡航范围 · 待目击':'漂流货箱 · 待目击'};
}
export function captainTarget(c,key){
 const state=chartSightings(c),known=state.visible.find(p=>p.key===key);
 if(known||!key)return known;
 if(/^[ec][0-9]$/.test(key))return rumour(c,(key[0]==='e'?'tip':'shoal')+key[1],state);
}
export function sailingTarget(c,key,snapshot){
 const state=snapshot||chartSightings(c);
 if(key?.startsWith('lamp'))return knownLight(c.cruise,key);
 if(/^(tip|shoal)[0-9]$/.test(key))return rumour(c,key,state);
 const found=state.visible.find(p=>p.key===key);
 if(found||!key?.startsWith('e'))return found;
 return state.echoes.find(p=>'e'+p.lastId===key)||(key==='e0'?saltBank(c):null);
}
export function visibleCargo(n,p,fog){
 p=cargoMark(n,p);
 return observer(n,p,cargoReach(n,p,fog)).spotter>=0;
}
