// Brasswake weapon trials. No save, renderer, network or wall clock is used
// in a simulated run. The UI is the subject of the comparison, not its oracle.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {D,dist,angle,direction,rng} from '../src/math.js';
import {TYPES,HULLS,vessel} from '../src/game/hulls.js';
import {fitting,batteryAt} from '../src/game/battery.js';
import {BATTLE_RULES,DRILL_BEARINGS,practiceSpec} from '../src/game/battleRules.js';
import {SCENARIOS,createBattle,tick,step,order} from '../src/sim/battle.js';
import {PARTS,STEP,spotted} from '../src/sim/world.js';
import {MORTAR_ARC} from '../src/game/ordnance.js';
import {summarizeDebrief} from '../src/sim/debrief.js';
import {salvo} from '../src/sim/guns.js';
import {bridgeSolution} from '../src/ui/bridge.js';
import {Command} from '../src/ui/command.js';

export const SEED=2236252006;
// This historical matrix compares a single key with one bank order.
// Rules 13+ require a second input, a camera and a world point. That
// matrix lives in tests/weapon-bridge110.test.mjs and uses the real HUD.
const DIRECT_Q=12;
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..','qa','weapon-trials');
const round=(n,k=2)=>n==null?null:Number(n.toFixed(k));
const ms=w=>Math.round(w.time*1000);
const degree=radians=>round(angle(radians)/D,3);
const off=(source,target)=>degree(direction(source,target)-source.h);
const id=unit=>unit?.id??null;
const unique=items=>[...new Set(items)];
const ensure=(condition,why)=>{if(!condition)throw Error(why)};
const keys={Q:'fire',G:'skill',B:'board',E:'attack'};

export function trialSpec({type,bearing='bow',other='regent',seed=SEED,rules=BATTLE_RULES,goal='rout',mirror=false,mixed=false}){
 ensure(TYPES.includes(type)&&TYPES.includes(other),'Unknown hull');
 ensure(DRILL_BEARINGS.some(b=>b[0]===bearing),'Unknown approach');
 const friends=[type,'winch'];
 if(mixed)friends[0]=fitting(fitting(vessel(type,1),0,1,-1),0,2,1);
 const spec=practiceSpec({...SCENARIOS[0],friends,enemies:[other,'freight'],bearing,seed,rules,goal});
 if(mirror)spec.approach.dz*=-1;
 return spec;
}

// Hold only the blue batteries and delegated abilities. The red AI, collisions,
// wind, speed, navigation, moving escorts and damage all use the live rules.
export function prepareTrial(p){
 const w=createBattle(trialSpec(p)),[u,escort,target]=w.ships;
 if(p.wound){
  const t=p.wound==='ally'?escort:target;
  t.hull=t.startHull=t.s.hp*.52;t.crew=.42;t.spirit=.41;
 }
 if(p.screen){
  Object.assign(escort,{x:u.x+p.screen,z:u.z,h:Math.PI/2,holdHeading:Math.PI/2,
   guide:0,path:[],auto:false,hold:true,speed:0,vx:0,vz:0});
  escort.trail=[{x:escort.x,z:escort.z,h:escort.h,d:0}];
 }
 if(p.reef)w.reefs.push({x:0,z:0,r:75});
 if(p.mark)target.mark=8;
 if(p.smoke)w.zones.push({kind:'smoke',x:0,z:0,r:66,life:7,total:7,id:++w.entity,team:1,owner:target.id});
 for(const cmd of ['toggle','abilities']){
  ensure(order(w,[1,2],cmd,{value:false})==='','Could not isolate blue fire');
 }
 if(p.autoFire)ensure(order(w,[1],'toggle',{value:true})==='','Auto fire failed');
 if(p.lock!==false)ensure(order(w,[u.id],'focus',{target:target.id})==='','Lock failed');
 return w;
}

// Use the game's real hotkeys, visible-target getter and command handlers.
// Only camera, redraw, notification and audio adapters are inert. No battle
// function or predicate is replaced. Each attempt also has an order log.
function station(w,lock){
 const errors=[];
 const d=Object.assign(Object.create(Command.prototype),{
  w,selection:[w.flag],targetId:lock?w.priority:0,paused:true,bridge:true,photo:false,
  pressed:new Set(),a:{audio:{play(){}},say(message){errors.push(message)}},updatePanel(){}
 });
 return {d,errors};
}
export function inspectBridge(w,lock=true){
 const {d}=station(w,lock);
 const s=bridgeSolution(w,d.leader,d.target,d.nearest),g=s.mount;
 return {
  target:id(s.target),locked:id(d.target),near:id(d.nearest),
  gunsReady:s.banks.reduce((n,b)=>n+(b.count||0),0),gunsTotal:s.banks.reduce((n,b)=>n+(b.total||0),0),
  q:s.ready.length>0,sides:s.ready.map(b=>b.side),qIds:s.ready.map(b=>id(b.target)),
  g:!!g.ready,gName:g.name,gStatus:g.status,gId:id(g.target),friend:id(g.ally),risk:id(g.risk),free:!!g.freeAim,
  arc:g.limited?g.angle:null,range:g.range??null,
  hintKey:s.advice.key||'',hint:s.advice.text,response:s.response
 };
}
export function press(w,key,{lock=true,shift=false}={}){
 ensure(Object.hasOwn(keys,key),'Unknown combat key');
 ensure(key!=='Q'||w.rules<=DIRECT_Q,'Rules 13+ require a water click after Q. Run tests/weapon-bridge110.test.mjs for point fire.');
 const {d,errors}=station(w,lock),n=w.commands.length;
 d.keydown({code:'Key'+key,repeat:false,ctrlKey:false,metaKey:false,shiftKey:shift,preventDefault(){}});
 const entry=w.commands[n];
 return {key,ok:!d.paused&&!errors.length,reason:errors[0]||'',cmd:entry?.key||null,
  target:entry?.args.target??0,at:ms(w),shift};
}

function launchRecord(w,u,q){
 const side=q.side??0;
 // Inspect physical projectile tags and its world velocity, independently
 // of the UI advice and debrief. A plane bomb also uses the 'mortar' kind.
 const mount=side?'side':q.bowDistance>0&&Number.isInteger(q.slot)?'bow':
  q.kind==='mortar'&&q.vertical===false&&Number.isInteger(q.slot)?'mortar':
  q.kind==='rocket'&&q.vertical===true&&Number.isInteger(q.slot)?'rocket':
  q.kind==='mortar'?'air':q.kind;
 const heading=Math.atan2(q.dz,q.dx);
 const yaw=angle(heading-u.h-side*Math.PI/2)/D;
 const limit=side?batteryAt(u.s,side).arc:mount==='bow'?u.chase?.guns?.[q.slot]?.seat?.arc/D:mount==='mortar'?MORTAR_ARC:null;
 return {mount,at:ms(w),side,slot:q.station??q.slot??null,kind:q.kind,
  angle:degree(heading-u.h),heading:degree(heading),yaw:round(yaw,4),limit:Number.isFinite(limit)?round(limit,3):null};
}
const pose=u=>[round(u.x,1),round(u.z,1),degree(u.h),round(u.hull,1)];
const bank=(u,side)=>{const b=batteryAt(u.s,side);return {arc:b.arc,range:b.range,reload:round(b.reload)}};
export function geometry(w){
 const [u,,t]=w.ships;
 return {distance:round(dist(u,t),4),aspect:off(u,t),returnAspect:off(t,u),
  left:bank(u,-1),right:bank(u,1),speeds:[round(u.speed),round(t.speed)],
  ids:w.ships.map(s=>({id:s.id,type:s.type,name:s.name,length:s.s.length,beam:s.s.beam}))};
}
function teamGuns(w){
 const d=summarizeDebrief(w);
 if(!d)return null;
 const sections=[d.port,d.starboard,d.bow,...(d.barrage||[]).filter(a=>a.team===0)];
 return {
  fired:sections.reduce((a,s)=>a+s.shots,0),hits:sections.reduce((a,s)=>a+s.hits,0),
  port:d.port.shots,star:d.starboard.shots,bow:d.bow.shots,
  barrage:sections.slice(3).reduce((a,s)=>a+s.shots,0),
  through:d.rakes.count,depth:d.rakes.best?.parts||0
 };
}

function readAction(w,u,ally,t){
 return {at:ms(w),casts:u.score.casts,cool:round(u.cool),port:round(u.port),star:round(u.star),
  effect:round(u.effect),allyHp:round(ally.hull),allyCrew:round(ally.crew,3),allySpirit:round(ally.spirit,3),
  targetHp:round(t.hull),targetCrew:round(t.crew,3),targetSpirit:round(t.spirit,3)};
}
function input(p,w,key){
 const ui=inspectBridge(w,p.lock!==false),u=w.ships[0];
 const event=press(w,key,p);
 return {ui,event:{...event,queued:w.pending.filter(q=>q.owner===u.id).length,
  port:round(u.port),star:round(u.star),cool:round(u.cool),effect:round(u.effect),casts:u.score.casts,
  flights:w.flights.filter(q=>q.owner===u.id).length,cables:w.cables.filter(q=>q.owner===u.id).length}};
}
const stateChange=(w,u)=>[w.flights.filter(q=>q.owner===u.id),w.cables.filter(q=>q.owner===u.id)];
// Physical impacts carry the attacking team and affected hull, but no
// shooter id. Do not charge a support command for damage from a collision,
// treat a ricochet as the attacker's second hit or count friendly loss as
// damage to the enemy. Blast amounts can include bombs and naval mines.
function tallyImpacts(w,last,hist){
 for(let i=w.events.length-1;i>=0;i--){
  const e=w.events[i];if(e.id<=last)break;
  if(e.team!==0||!(e.amount>0)||!['hit','amount','detonate'].includes(e.kind))continue;
  const unit=w.ships[e.target-1];
  if(!unit||unit.id!==e.target)continue;
  const amount=e.kind==='hit'?'direct':'blast';
  const record=hist[e.target]??={target:e.target,team:unit.team,first:Math.round(e.t*1000),direct:0,blast:0,events:0};
  record[amount]+=e.amount;record.events++;
 }
 return w.event;
}
function impactSummary(hist){
 const records=Object.values(hist);
 const total=(team,kind)=>round(records.reduce((sum,t)=>sum+(t.team===team?t[kind]:0),0));
 const amount=team=>round(records.reduce((sum,t)=>sum+(t.team===team?t.direct+t.blast:0),0));
 return {enemy:amount(1),friendly:amount(0),direct:total(1,'direct'),blast:total(1,'blast'),
  targets:records.map(t=>({...t,direct:round(t.direct),blast:round(t.blast)})).sort((a,b)=>a.first-b.first)};
}

export function observe(p,w=prepareTrial((p.key??'Q')==='Q'?{rules:DIRECT_Q,...p}:p)){
 const [u,ally,t]=w.ships,action=p.key||'Q',wait=p.wait??0;
 const end=p.steps??200,full=p.paths!==false,begin=readAction(w,u,ally,t);
 const impacts={};
 let previousSignal=w.event;
 const track=[],shells=[],seen=new Set(),flights=new Set(),zones=new Set(),cables=new Set(),crashes=[];
 let command=null,firstHarm=null,firstReceived=null,firstContact=null,firstRepair=null,firstAir=null,firstBind=null,firstCast=null;
 let firstBoard=null,firstZone=null,firstCrew=null;
 let lastRam=0,previousEntry=w.entry,turnIssued=false,lastScore=0;
 const watch=()=>{
  const now=ms(w);
  const before=shells.length;
  const checkEvents=previousSignal!==w.event;
  if(checkEvents)previousSignal=tallyImpacts(w,previousSignal,impacts);
  const firstImpact=checkEvents&&Object.values(impacts).some(t=>t.first===now);
  for(const q of w.shots){
   if(q.owner!==u.id||q.bounced||seen.has(q.id))continue;
   seen.add(q.id);shells.push(launchRecord(w,u,q));
  }
  const [planes,lines]=stateChange(w,u);
  for(const q of planes){flights.add(q.id);firstAir??={at:now,target:q.target,kind:q.kind}}
  for(const q of lines){
   cables.add(q.id);
   if(q.phase==='cast')firstCast??={at:now,yaw:degree(q.h-u.h)};
   if(q.phase==='bound'||q.tow)firstBind??={at:now,target:q.target,part:PARTS[q.part]||null,tow:!!q.tow};
  }
  for(const z of w.zones)if(z.owner===u.id){zones.add(z.kind);firstZone??=now}
  if(u.score.boarded>0)firstBoard??=now;
  // Morale can recover passively, so only timestamp a visible crew gain.
  if(ally.crew>begin.allyCrew+.001)firstCrew??=now;
  if(u.score.damage>0)firstHarm??=now;
  if(u.score.taken>0)firstReceived??=now;
  if(u.score.hits>0)firstContact??=now;
  if(u.score.repairs>0)firstRepair??=now;
  if(!lastRam&&u.ramWait>0&&w.events.some(e=>e.kind==='crash'&&e.t===w.time)){
   const line=w.journal.find(q=>q.id>previousEntry&&q.actor===u.id&&/撞|钻破/.test(q.message)&&q.message.includes('−'));
   crashes.push({at:now,effect:round(u.effect),line:line?.message||'',delta:round(u.score.damage-lastScore)});
  }
  if(full&&(!w.tick||w.tick%10===0||w.outcome||w.tick===end||w.tick===wait||(!before&&shells.length)||
   firstCast?.at===now||firstBind?.at===now||firstAir?.at===now||firstHarm===now||
   firstZone===now||firstBoard===now||firstRepair===now||firstCrew===now||firstImpact||
   firstReceived===now||crashes.at(-1)?.at===now)){
   track.push([now,...w.ships.map(pose)]);
  }
  lastRam=u.ramWait;previousEntry=w.entry;lastScore=u.score.damage;
 };
 for(;;){
  if(!w.outcome&&w.tick===wait&&action!=='none')command=input(p,w,action);
  if(!w.outcome&&p.turn!=null&&w.tick===(p.turnAt??0)){
   turnIssued=order(w,[1],'turn',{amount:p.turn})==='';
  }
  watch();
  if(w.outcome||w.tick>=end)break;
  tick(w);
 }
 const guns=teamGuns(w);
 const last=readAction(w,u,ally,t);
 return {ui:command?.ui||null,input:command?.event||null,turnIssued,begin,last,
  first:shells[0]||null,projectiles:shells.length,kinds:unique(shells.map(q=>q.mount)),
  limitViolations:shells.filter(q=>q.limit!==null&&Math.abs(q.yaw)>q.limit+.001).length,
  guns,impacts:impactSummary(impacts),score:{...u.score,damage:round(u.score.damage),taken:round(u.score.taken),repairs:round(u.score.repairs)},
  escortShots:ally.score.shots,firstHarm,firstContact,firstReceived,firstRepair,
  targetState:t.defeat||'active',ownState:u.defeat||'active',
  allyDelta:round(ally.hull-begin.allyHp),targetDelta:round(t.hull-begin.targetHp),
  crewDelta:round(ally.crew-begin.allyCrew,3),rangeEnd:round(dist(u,t)),flights:flights.size,firstAir,
  cables:cables.size,firstCast,firstBind,zones:[...zones],firstZone,firstBoard,firstCrew,crashes,
  ...(full?{track,commands:w.commands,rounds:shells}:{}),
  ...(p.retainWorld?{world:w}:{})};
}

function auditCommands(w,lock){
 const ui=inspectBridge(w,lock);
 const result={Q:press(structuredClone(w),'Q',{lock}),G:press(structuredClone(w),'G',{lock})};
 return {ui,...result};
}
export function compareInput(ui,Q,G){
 const alerts=[];
 if(ui.q!==Q.ok)alerts.push('Q 接令与可用提示不一致');
 if(ui.g!==G.ok)alerts.push('G 接令与可用提示不一致');
 if(ui.hintKey==='Q'&&!Q.ok||ui.hintKey==='G'&&!G.ok)alerts.push('推荐了无法接令的动作');
 if(Q.ok&&/还需[左右]转|还差[左右]转/.test(ui.hint))alerts.push('舷炮可发，仍要求转向');
 if(G.ok&&ui.gId&&ui.arc!==null&&/对准此舰还差/.test(ui.hint))alerts.push('定向舰技可发，仍要求转向');
 return alerts;
}

export function matrixCase({type,bearing,seed=SEED,other='regent',rules=DIRECT_Q,paths=true}){
 const p={type,bearing,seed,other,rules,paths},w=prepareTrial(p);
 const start=geometry(w);
 const q=observe({...p,key:'Q'},structuredClone(w)),g=observe({...p,key:'G'},structuredClone(w));
 const free=auditCommands(prepareTrial({...p,lock:false}),false);
 const repeat={};
 for(const key of ['Q','G']){
  const z=structuredClone(w),first=press(z,key);
  if(first.ok){
   const panel=inspectBridge(z),next=press(z,key);
   repeat[key]={ready:key==='Q'?panel.q:panel.g,accepted:next.ok,reason:next.reason,name:key==='Q'?'舷炮':panel.gName};
  }
 }
 const flags=compareInput(q.ui,q.input,g.input);
 for(const msg of compareInput(free.ui,free.Q,free.G))flags.push('未锁定 · '+msg);
 if(q.ui.gunsReady!==q.input.queued)flags.push('预瞄门数与实排队不一致');
 for(const [key,r] of Object.entries(repeat))if(r.ready!==r.accepted)flags.push(key+' 冷却或二段动作提示不符');
 if(q.input.ok&&(!q.input.queued||!q.first||q.first.mount!=='side'))flags.push('Q 接令后无舷炮实发');
 for(const a of [q,g]){
  if(a.projectiles!==a.score.shots)flags.push(a.input.key+' 舰炮计数与飞行物采样有差异');
  if(a.limitViolations)flags.push(a.input.key+' 出膛角偏出炮座');
  if(a.escortShots)flags.push('僚舰有射击，队级炮表不代表旗舰');
  if(a.guns&&a.guns.hits>a.guns.fired)flags.push('有效命中超过实发');
 }
 const u=w.ships[0];
 if(['manta','lance'].includes(u.device)&&g.input.ok&&
  (g.first?.mount!=='bow'||g.kinds.includes('side')))flags.push('舰艏直射炮路径与实发不符');
 if(u.device==='mortar'&&g.input.ok&&g.first?.mount!=='mortar')flags.push('臼炮路径与实发不符');
 return {type,bearing,start,ui:q.ui,Q:q,G:g,free,repeat,flags:unique(flags)};
}

export function runMatrix(options={}){
 const types=options.types||TYPES;
 return types.flatMap(type=>DRILL_BEARINGS.map(([bearing])=>matrixCase({...options,type,bearing})));
}
export function matrixSummary(rows){
 const totals=group=>({
  rows:group.length,Q:group.filter(r=>r.Q.input.ok).length,G:group.filter(r=>r.G.input.ok).length,
  qReady:group.filter(r=>r.ui.q).length,gReady:group.filter(r=>r.ui.g).length,
  launchesQ:group.filter(r=>r.Q.first).length,launchesG:group.filter(r=>r.G.first).length,
  shells:group.reduce((n,r)=>n+r.Q.projectiles+r.G.projectiles,0),
  issues:group.filter(r=>r.flags.length).length
 });
 return {...totals(rows),types:unique(rows.map(r=>r.type)).length,
  byBearing:Object.fromEntries(DRILL_BEARINGS.map(([key])=>[key,totals(rows.filter(r=>r.bearing===key))]))};
}

// These are sensitivity probes, not win conditions. A degree of tolerance
// at one pivot does not imply that an entire gallery has the same limit.
export function edgeSweep({types=TYPES,seed=SEED,rules=DIRECT_Q}={}){
 const result={tested:0,accepted:0,partial:0,empty:0,issues:0,examples:[]};
 for(const type of types)for(const bearing of ['line','cross']){
  const base=prepareTrial({type,bearing,other:'swift',seed,rules});
  for(const side of [-1,1])for(const sign of [-1,1])for(const inset of [-1,0,1,3]){
   const w=structuredClone(base),[u,,t]=w.ships;
   const arc=batteryAt(u.s,side).arc;
   u.h=u.holdHeading=angle(direction(u,t)-side*Math.PI/2+sign*(arc-inset)*D);
   u.vx=u.speed*Math.cos(u.h);u.vz=u.speed*Math.sin(u.h);
   const ui=inspectBridge(w),attempt=press(w,'Q');
   const actual=w.pending.filter(g=>g.owner===u.id).length;
   result.tested++;if(actual)result.accepted++;
   if(actual&&actual<ui.gunsTotal)result.partial++;
   if(!actual&&inset>0&&dist(u,t)<=batteryAt(u.s,side).range)result.empty++;
   if(ui.q!==attempt.ok||ui.gunsReady!==actual||!!actual!==attempt.ok){
    result.issues++;
    if(result.examples.length<16)result.examples.push({type,bearing,side,sign,inset,ui,attempt,actual});
   }
  }
 }
 return result;
}

export function fogCase(rules=BATTLE_RULES,seed=SEED){
 const spec={...SCENARIOS.find(q=>q.id==='aviation'),rules,seed};
 const w=createBattle(spec);step(w,29);
 const u=w.ships[0],enemies=w.ships.filter(q=>q.team===1);
 const visible=enemies.filter(q=>spotted(w,q)).map(id);
 const ui=inspectBridge(w,false),event=press(w,'G',{lock:false});
 const launched=w.flights.filter(f=>f.owner===u.id).map(f=>f.target);
 const cool=u.cool,casts=u.score.casts,at=w.tick;
 step(w,360);
 return {rules,seed,at,visible,enemies:enemies.length,ui,event,launched,casts,cool,
  end:w.tick,damage:round(u.score.damage),shots:u.score.shots,contacts:u.score.hits};
}

export function movingCase(type,rules=DIRECT_Q){
 const stop=type==='manta'?69:120;
 const w=prepareTrial({type,bearing:'line',other:'swift',seed:SEED,rules});
 order(w,[1],'turn',{amount:-25});step(w,stop);
 const [u,,t]=w.ships,ui=inspectBridge(w),start=geometry(w),before=w.seed;
 const event=press(w,'Q');
 return {type,rules,tick:stop,ui,start,event,portArc:u.s.arc,offset:degree(direction(u,t)-u.h+Math.PI/2),
  queued:w.pending.filter(g=>g.owner===u.id).length,sameSeed:w.seed===before};
}
export function layeredCase(rules=BATTLE_RULES){
 const w=prepareTrial({type:'regent',other:'regent',seed:SEED,bearing:'exposed',rules});
 order(w,[1],'turn',{amount:-25});step(w,100);order(w,[1],'turn',{amount:-25});step(w,146);
 const u=w.ships[0],ui=inspectBridge(w),seed=w.seed,casts=u.score.casts,cool=u.cool;
 const event=press(w,'G');
 const queued=w.pending.filter(g=>g.owner===u.id).map(q=>q.index);
 return {rules,ui,event,queued,tick:w.tick,casts:u.score.casts-casts,cool:round(u.cool-cool),
  sameSeed:w.seed===seed,spentEmpty:event.ok&&!queued.length&&u.cool>cool};
}

export function diagnosticCases({rules=DIRECT_Q}={}){
 const fog=[...new Set([3,rules])].map(v=>fogCase(v));
 const moving=['manta','dredge'].map(type=>movingCase(type,rules));
 const layered=layeredCase(rules);
 const terrain=[];
 for(const [type,obstacle,mark] of [
  ['mortar','reef',false],['mortar','reef',true],['lance','reef',true],
  ['organ','reef',false],['osprey','reef',true],['prism','smoke',true]
 ]){
  const p={type,bearing:'bow',rules,mark,[obstacle]:true,lock:false};
  const w=prepareTrial(p),visible=w.ships.filter(t=>t.team&&spotted(w,t)).map(id);
  const x=observe({...p,key:'G',paths:false},w);
  terrain.push({type,obstacle,mark,visible,ready:x.ui.g,status:x.ui.gStatus,accepted:x.input.ok,reason:x.input.reason,
   cool:x.input.cool,shots:x.score.shots,damage:x.score.damage});
 }
 const problems=[];
 const current=fog.at(-1);
 if(!current.visible.length&&current.event.ok)problems.push('未发现敌舰时能派出滑翔机');
 if(moving.some(row=>row.ui.q!==row.event.ok||row.ui.gunsReady!==row.queued))problems.push('转舵边缘的炮位提示不一致');
 if(layered.spentEmpty)problems.push('分层齐射消耗冷却但没有炮位排队');
 if(terrain.some(row=>row.ready!==row.accepted))problems.push('遮挡条件下的 G 可用提示不一致');
 return {fog,moving,layered,terrain,problems};
}

const crossGroup=(type,key)=>DRILL_BEARINGS.map(([bearing,label])=>({label,type,bearing,key}));
export const SERIES=[
 {id:'beam',title:'鸢尾的侧舷炮',ask:'同样按 Q，改变接敌方向会发生什么？',
  note:'只改变接敌方位。目标是否能还击、射入哪一段船体，都由实际航迹和弹道决定。',cases:crossGroup('kite','Q')},
 {id:'forward',title:'贯星的舰艏铳',ask:'保持炮型不变，舰艏是否仍能瞄准目标？',
  note:'G 使用独立炮座。命中弹数和受伤舰次分开记录，一发可以伤及多舰。',cases:crossGroup('lance','G')},
 {id:'gunnery',title:'同一条迎头航线',ask:'相同方向下更换旗舰，发射方式如何变化？',
  note:'320 米迎头按 G。舰体、炮座、速度和装甲随舰型一起变化，不能据此单独给火炮排序。',
  cases:['manta','lance','mortar','winch'].map(type=>({type,key:'G',label:HULLS[type].trait.action}))},
 {id:'training',title:'移动目标与转舵',ask:'蝠鲼抢先打、等候再打和左转后再打有什么区别？',
  note:'对手换成雨燕。三组都从并行开始，共用十秒观察期。“左转”是 0 秒下达一次左转 25°，没有强行设定舰艏角度。',
  base:{type:'manta',bearing:'line',other:'swift',key:'Q'},
  cases:[{label:'立即 Q'},{label:'直航至 3.45 秒',wait:69},{label:'先左转再等 3.45 秒',turn:-25,wait:69}]},
 {id:'ram',title:'石楠的撞角',ask:'提前冲刺能否把加速留到接触的一刻？',
  note:'同一条迎头航线，观察 16 秒。接触需本舰撞击冷却变化和同一步碰撞事件，冲刺启动不等于撞中。并列显示本舰所受伤害。',
  base:{type:'bastion',key:'G',steps:320},
  cases:[{label:'保持航向',key:'none'},{label:'立即冲刺'},{label:'等 6 秒',wait:120},{label:'等 9 秒',wait:180}]},
 {id:'rescue',title:'舷侧掩护与救援',ask:'艇队到达后，修的是舰体还是在救人？',
  note:'受创组按初始舰体 52%、船员 42%、士气 41% 设置鲸钩。记录旗舰提供的舰体修复量、僚舰船员变化和拖缆。没有开火也可以完成支援。',
  base:{key:'G',wound:'ally'},
  cases:[{label:'完整友舰',type:'ark',wound:null},{label:'抢修艇',type:'ark'},
   {label:'水面救援',type:'gull'},{label:'医护艇',type:'garden'},{label:'拖带',type:'tug'}]},
 {id:'prize',title:'候鸟与夺船',ask:'远程登舰和靠舷接管需要什么条件？',
  note:'任务为夺船，目标改为驮鲸。受创组只改目标的初始舰体、船员、士气至 52%、42%、41%。对照 25 秒或提前结战。B 接令只代表开始靠近。',
  base:{type:'roost',other:'freight',goal:'capture',steps:500},
  cases:[{label:'完好目标 · G',key:'G'},{label:'受创目标 · G',key:'G',wound:'target'},
   {label:'完好目标 · B',key:'B'},{label:'受创目标 · B',key:'B',wound:'target'}]},
 {id:'tow',title:'鲸钩的受力点',ask:'同一目标，瞄准前舱或后舱会改变实际着钩位置吗？',
  note:'鲸叉从真实炮位射出。首次咬合的舱位由实体碰撞确定，指向后舱不保证能绕过舰艏。试验结束不把牵引折算为炮伤。',
  base:{type:'winch',key:'G',steps:80},
  cases:[{label:'并行 · G',bearing:'line'},{label:'并行 · Shift + G',bearing:'line',shift:true},
   {label:'迎头 · G'},{label:'迎头 · Shift + G',shift:true}]},
 {id:'screen',title:'友舰会不会挡住火线',ask:'同样能按 G，友舰经过炮口时会发生什么？',
  note:'只在遮挡组把友方鲸钩横放于两领舰之间，距我舰 156 米，停车并解除跟随。分列我方直击和爆炸给友军和敌军造成的总伤害。敌伤包括被一弹贯穿的后排。旗舰伤害账可能含友伤。',
  base:{key:'G',steps:100},
  cases:['manta','lance','mortar'].flatMap(type=>[{type,label:HULLS[type].name+' · 净空'},
   {type,label:HULLS[type].name+' · 横挡',screen:156}])},
 {id:'auto',title:'自动炮击的归因',ask:'鲸叉出索时，侧舷炮是谁下的令？',
  note:'只有旗舰的自动炮击开关不同。鲸叉发射单列，炮表只记录真实炮弹。开着自动炮击时按 G 不代表每颗弹都来自该舰技。',
  base:{type:'winch',bearing:'line',steps:80},
  cases:[{label:'关自动 · 只按 G',key:'G'},{label:'开自动 · 只按 G',key:'G',autoFire:true},
   {label:'开自动 · 不发令',key:'none',autoFire:true}]},
 {id:'refit',title:'左右舷混装',ask:'换到同一艘鸢尾的另一侧，仍在有效射程内吗？',
  note:'混装为左侧白鹤、右侧红莲。右侧接敌只镜像领舰相对方位，不镜像编队、风与随舰，伤害不作左右舷强弱判断。',
  base:{type:'kite',bearing:'line',key:'Q'},
  cases:[{label:'制式 · 左舷'},{label:'混装 · 左舷',mixed:true},{label:'制式 · 右舷',mirror:true},
   {label:'混装 · 右舷',mirror:true,mixed:true}]}
];

const avg=rows=>round(rows.reduce((s,x)=>s+x,0)/rows.length);
const band=rows=>[round(Math.min(...rows)),avg(rows),round(Math.max(...rows))];
function values(x){
 const c=x.crashes[0];
 return {ok:x.input?.ok??null,fired:x.guns?.fired||0,hits:x.guns?.hits||0,through:x.guns?.through||0,
  enemy:x.impacts.enemy,friendly:x.impacts.friendly,
  shots:x.score.shots,contacts:x.score.hits,damage:x.score.damage,taken:x.score.taken,repairs:x.score.repairs,
  allyDelta:x.allyDelta,targetDelta:x.targetDelta,crewDelta:x.crewDelta,boarded:x.score.boarded,crash:c?.at??null,drive:c?c.effect>0:null,bound:x.firstBind?.part||null};
}
export function seedBank(seed=SEED,n=12){
 ensure(Number.isSafeInteger(n)&&n>=1&&n<=32,'Use 1..32 paired samples');
 const next=rng(seed^0x76ac4e17),list=[seed];
 while(list.length<n){
  const candidate=next()*4294967296>>>0;
  if(candidate&&!list.includes(candidate))list.push(candidate);
 }
 return list;
}
export function runSeries({seed=SEED,n=12,rules=DIRECT_Q,series=SERIES}={}){
 const seeds=seedBank(seed,n);
 return series.map(({id,title,ask,note,base,cases})=>({id,title,ask,note,cases:cases.map(c=>{
  const p={other:'regent',bearing:'bow',steps:200,seed,rules,...base,...c};
  const world=prepareTrial(p),start=geometry(world),run=observe(p,world);
  const samples=[values(run),...seeds.slice(1).map(seed=>values(observe({...p,seed,paths:false})))];
  const all=k=>samples.map(x=>x[k]);
  return {plan:p,start,run,samples,stats:{success:samples.filter(q=>q.ok).length,
   enemy:band(all('enemy')),friendly:band(all('friendly')),
   damage:band(all('damage')),taken:band(all('taken')),shots:avg(all('shots')),
   fired:avg(all('fired')),hits:avg(all('hits')),through:avg(all('through')),
   allyDelta:avg(all('allyDelta')),targetDelta:avg(all('targetDelta')),
   repairs:avg(all('repairs')),crew:avg(all('crewDelta').map(x=>x*100)),
   captures:all('boarded').filter(n=>n>0).length,contacts:all('crash').filter(t=>t!=null).length,
   powered:all('drive').filter(Boolean).length}};
 })}));
}

// The oracle here is an actual additional half volley on a disposable copy.
// The fixed geometry has only one target, inside the bank's nominal cone,
// with no rock, decoy or friendly ship on its line. Varying transverse lead,
// damage and loading time isolates the even-numbered mounting constraint.
export function layerSweep({seed=SEED,rules=BATTLE_RULES}={}){
 const sample={tested:0,ready:0,empty:0,whileReloading:0,issues:0,examples:[]};
 const initial=prepareTrial({type:'regent',other:'swift',bearing:'line',seed,rules});
 initial.reefs=[];
 for(const side of [-1,1])for(const sign of [-1,1])for(const inset of [.1,.6,1,2,6])
 for(const speed of [-18,-12,0,12,18])for(const damaged of [false,true])for(const reload of [0,8]){
  const w=structuredClone(initial),[u,,t,escort]=w.ships;
  const h=side*Math.PI/2+sign*(u.s.arc-inset)*D;
  Object.assign(t,{x:u.x+320*Math.cos(h),z:u.z+320*Math.sin(h),vx:speed,vz:0,h:speed<0?Math.PI:0,speed:Math.abs(speed)});
  escort.x=930;
  if(damaged)u.parts[1]=u.parts[3]=.41;
  u.port=u.star=reload;
  const copy=structuredClone(w),cu=copy.ships[0],expected=salvo(copy,cu,side,copy.ships[2],true);
  const ui=inspectBridge(w),start=w.seed,attempt=press(w,'G');
  const slots=state=>state.pending.filter(q=>q.owner===1).map(q=>q.index);
  const actual=slots(w),direct=slots(copy);
  sample.tested++;
  if(expected){sample.ready++;if(reload)sample.whileReloading++}else sample.empty++;
  if(ui.g!==expected||attempt.ok!==expected||actual.join()!==direct.join()||actual.some(i=>i%2)||
    (expected?w.seed!==copy.seed:u.cool!==0||u.score.casts!==0||w.seed!==start)){
   sample.issues++;
   if(sample.examples.length<8)sample.examples.push({side,sign,inset,speed,damaged,reload,expected,attempt,actual,direct});
  }
 }
 return sample;
}

// A warning is advisory. Rounds from the same side may cross a stationary
// escort when the player deliberately fires. Count the actual impact event,
// not any loss to the escort (red fire, morale loss and collisions persist).
export function screenSweep({seed=SEED,rules=BATTLE_RULES}={}){
 return ['manta','lance'].map(type=>{
  const rows=[];
  for(let screen=104;screen<=232;screen+=2){
   const w=prepareTrial({type,screen,seed,rules});
   const ui=inspectBridge(w),shot=press(w,'G');
   step(w,100);
   const hits=w.events.filter(e=>e.kind==='hit'&&e.team===0&&e.target===2&&e.amount>0);
   rows.push({screen,ready:ui.g,accepted:shot.ok,warning:ui.risk===2,
    recommended:ui.hintKey==='G',hurt:hits.length>0,
    damage:round(hits.reduce((s,e)=>s+e.amount,0)),first:hits.length?Math.round(hits[0].t*1000):null});
  }
  const distances=fn=>rows.filter(fn).map(r=>r.screen);
  return {type,rows,tested:rows.length,warned:distances(r=>r.warning).length,
   hurt:distances(r=>r.hurt).length,missed:distances(r=>r.hurt&&!r.warning),
   safe:distances(r=>r.warning&&!r.hurt),
   conflicts:distances(r=>r.ready!==r.accepted||r.warning&&r.recommended)};
 });
}

export function runSuite({seed=SEED,other='regent',n=12}={}){
 const rules=DIRECT_Q;
 ensure(Number.isInteger(seed)&&seed>0&&seed<=0xffffffff,'Seed must be an integer in 1..4294967295');
 ensure(TYPES.includes(other),'Opponent must be a registered hull key');
 const seeds=seedBank(seed,n);
 const rows=runMatrix({seed,other,rules}),summary=matrixSummary(rows);
 const controls=runSeries({seed,n,rules});
 const diagnostics=diagnosticCases({rules}),edges=edgeSweep({seed,rules}),layers=layerSweep({seed,rules});
 const screens=screenSweep({seed,rules});
 const issues=[...diagnostics.problems];
 for(const s of screens)if(s.conflicts.length)issues.push(HULLS[s.type].name+'的友伤提示与接令或建议冲突');
 if(summary.issues)issues.push(summary.issues+' 个接敌组合需复核');
 if(edges.issues)issues.push(edges.issues+' 个舷炮边缘样本不一致');
 if(layers.issues)issues.push(layers.issues+' 个分层齐射样本不一致');
 return {schema:1,rules,inputMode:'direct-q',seed,other,seeds,bearings:DRILL_BEARINGS,
  hulls:TYPES.map(key=>{const t=HULLS[key];return {key,name:t.name,role:t.role,device:t.trait.device,
   action:t.trait.action,tip:t.trait.combat}}),
  setup:{gap:320,step:STEP,seconds:10,weather:SCENARIOS[0].weather,wind:SCENARIOS[0].wind,
   wing:'winch',redWing:'freight',keySteps:['toggle:false','abilities:false','focus:3']},
  summary,rows,controls,diagnostics,edges,layers,screens,issues};
}

export function reportPage(data){
 const template=readFileSync(join(root,'viewer.html'),'utf8');
 const content=JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
 ensure(template.split('__TRIAL_DATA__').length===2,'Expected exactly one report data slot');
 const page=data.inputMode==='direct-q'?template.replaceAll('舰种战术验收','舰种战术验收 · 规则 '+data.rules+' 单键齐射'):template;
 return page.replace('__TRIAL_DATA__',()=>content);
}
function main(args){
 const options={};let folder='',strict=false;
 if(args.includes('--help')){
  console.log('node tools/weapon-trials.mjs [--out=NAME] [--seed=NUMBER] [--other=HULL] [--samples=1..32] [--strict]');
  console.log('Historical direct-Q report (rules 12). For screen aim run node --test tests/weapon-bridge110.test.mjs');
  console.log('No output path means a read-only run. NAME must be a new directory inside qa/weapon-trials.');
  return;
 }
 for(const arg of args){
  if(arg==='--strict'){strict=true;continue}
  const match=/^--(seed|samples|other|out)=([a-zA-Z0-9_-]+)$/.exec(arg);
  ensure(match,'Invalid option '+arg);
  const [,key,value]=match;
  if(key==='out')folder=value;
  else if(key==='other')options.other=value;
  else options[key==='samples'?'n':'seed']=Number(value);
 }
 const data=runSuite(options);
 if(folder){
  const out=join(root,folder),page=reportPage(data);
  mkdirSync(out);
  writeFileSync(join(out,'results.json'),JSON.stringify(data)+'\n',{flag:'wx'});
  writeFileSync(join(out,'index.html'),page,{flag:'wx'});
 }
 console.log(JSON.stringify({rules:data.rules,inputMode:data.inputMode,seed:data.seed,other:data.other,summary:data.summary,
  groups:data.controls.length,controlRuns:data.controls.reduce((n,g)=>n+g.cases.length,0)*data.seeds.length,
  edges:data.edges,layers:data.layers,screens:data.screens.map(({rows,...s})=>s),issues:data.issues,output:folder?'qa/weapon-trials/'+folder:null},null,2));
 if(strict&&data.issues.length)process.exitCode=1;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)main(process.argv.slice(2));
