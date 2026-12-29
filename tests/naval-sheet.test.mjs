import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,engagePatrol,settle,validateState} from '../src/game/campaign.js';
import {Convoy,drive,targetOf} from '../src/game/voyage.js';
import {setSheet,sheetDrive} from '../src/game/seamanship.js';
import {steerShip} from '../src/game/shiphandling.js';
import {equip} from '../src/game/company.js';
import {xy,angle} from '../src/math.js';
import {parseArchive,serialized} from '../src/ui/archive.js';
import {createBattle,replay,step,order} from '../src/sim/battle.js';
import {STEP} from '../src/sim/world.js';
import {currentGear} from '../src/sim/navalHelm.js';
import {hullResponse} from '../src/game/shipSize.js';
import {fixShip} from '../src/game/reckoning.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' / '+b);
const motion=['h','speed','shaft','wheel','rudder','canvas','trim','leeway','sheet','sheetSet'];
// A real chart contact just across the wind. The lookout already reported
// this patrol. Only the initial positions and starting orders are staged.
function approach({lead='kite',notch=2,frames=12,lesson=false,motor=false,helm=1,initial=null,wing=null}={}){
 const c=newCampaign({lead,founder:{},seed:7321});
 if(motor)assert.equal(equip(c,c.ships.find(s=>s.id===c.fleet[1]),1,2),'');
 const v=new Convoy(c),{n,lead:u}=v;
 Object.assign(n,{time:203,anchor:'up',lines:false,guide:lesson,legMiles:1220});
 n.seen[0]=n.time;
 const p=targetOf(c,'e0'),h=angle(n.wind-Math.PI/2);
 for(const [i,q] of n.fleet.entries()){
  const speed=v.info[i].speed;
  Object.assign(q,xy(p,-321-138*i,0,h),{h,speed,shaft:speed,anchored:false,gear:3,canvas:1});
 }
 fixShip(n);assert.equal(drive(n,3),'');
 if(initial!=null)u.sheet=initial;
 if(wing!=null)assert.ok(setSheet(n.fleet[1],wing));
 if(notch!=null)assert.ok(setSheet(u,notch));
 for(let i=0;i<frames;i++)v.step(STEP,helm);
 assert.ok(!n.report&&v.forced==null);
 assert.equal(engagePatrol(c,0,lesson),'');
 validateState(c);
 const w=createBattle(c.battle.spec);
 return {c,n,w,u:w.ships[0],lead:u};
}

test('后帆 · 四型船实战和首战保留半途的帆索、舵角、余转与实速',()=>{
 for(const lead of ['kite','swift','freight','winch'])for(const lesson of [false,true]){
  const {w,u,c,n,lead:q}=approach({lead,lesson});
  assert.equal(w.contact,lesson?'lesson':'approach');
  assert.equal(currentGear(w,u),3);
  assert.ok(q.sheet>0&&q.sheet<1&&q.wheel>0&&q.rudder>0);
  const engine=c.battle.spec.approach.engines[0];
  close(engine.sheet,q.sheet);assert.equal(engine.sheetSet,2);
  for(const k of motion)close(u[k],q[k]);
  assert.ok(w.journal.some(line=>line.actor===u.id&&/松两格/.test(line.message)));
  // One more sea step, same wind, no current, hands off the wheel.
  // A lost order, a second speed penalty, or a reset wheel all diverge.
  const next=structuredClone(q);
  step(w);
  steerShip(next,u.s,{speed:u.s.speed,wind:w.wind,helm:0},STEP,{x:0,z:0},n.time+STEP);
  for(const k of motion)close(u[k],next[k]);
  assert.ok(u.sheet>q.sheet&&u.wheel>0&&u.wheel<q.wheel);
 }
});

test('后帆 · 指令早于第一帧也生效，推力、侧漂与舵力随实索位置变化',()=>{
 const go=notch=>{
  const {c,w,u}=approach({notch,frames:0});
  // Keep this comparison under the same mass and wind. The live patrol
  // can otherwise damage the crew before the second notch is reached.
  for(const boat of w.ships)boat.fireAtWill=false;
  const q=c.battle.spec.approach.engines[0];
  assert.equal(q.sheet,0);assert.equal(q.sheetSet,notch);
  step(w);
  close(u.sheet,Math.sign(notch)*STEP/(3.2*hullResponse(u.s)));
  // This is a full, healthy sail on a beam reach. Compare the shaft
  // demand against the existing polar at the *preceding* heading.
  step(w,114);
  const across=Math.sin(w.wind-u.h);
  step(w);
  assert.equal(u.hull,u.startHull);assert.equal(u.crew,1);
  assert.equal(u.sheet,notch);
  close(u.shaft,u.s.speed*sheetDrive(notch,across));
  return u;
 };
 const tight=go(-1),normal=go(0),eased=go(1),slack=go(2);
 assert.ok(normal.speed>eased.speed&&eased.speed>tight.speed&&tight.speed>slack.speed);
 assert.ok(tight.leeway>normal.leeway&&normal.leeway>eased.leeway&&eased.leeway>slack.leeway);
 assert.ok(tight.rudder<eased.rudder&&eased.rudder<slack.rudder);
});

test('后帆 · 一舰收紧、一舰放松，反向换挡走完全程，交接两侧均可重放，战后还原航海帆令',()=>{
 const {c,n}=approach({lead:'freight',initial:-1,frames:0,notch:2,wing:-1});
 const original=structuredClone(n.fleet),spec=c.battle.spec;
 spec.limit=20;
 const w=createBattle(spec),[u,other]=w.ships;
 function resume(){
  c.battle.record={at:w.tick,commands:structuredClone(w.commands)};
  const saved=parseArchive(serialized(c)),b=saved.battle;
  assert.deepEqual(replay(b.spec,b.record.commands,b.record.at),w);
  assert.deepEqual(n.fleet,original);
  return saved;
 }
 step(w,22);assert.equal(order(w,[1],'helm',{value:1}),'');
 step(w,18);assert.equal(order(w,[1],'helm',{value:0}),'');
 step(w,24);resume();
 assert.equal(other.sheet,-1);assert.ok(u.sheet> -1&&u.sheet<2);
 step(w,56);assert.equal(u.sheetSet,2);assert.ok(u.sheet<2);
 const delta=STEP/(3.2*hullResponse(u.s));
 while(u.sheet<2&&w.time<12)step(w);
 assert.equal(u.sheet,2);resume();
 step(w);assert.equal(u.sheetSet,0);close(u.sheet,2-delta);
 step(w,20);assert.ok(u.sheet>0&&u.sheet<2);resume();
 step(w,400);assert.ok(w.outcome);assert.equal(u.sheet,0);assert.equal(other.sheet,0);
 const saved=resume();
 assert.equal(settle(saved,w.outcome),'');
 const v=new Convoy(parseArchive(serialized(saved)));
 assert.equal(v.lead.sheet,-1);assert.equal(v.lead.sheetSet,2);
 assert.equal(v.n.fleet[1].sheetSet,-1);
 assert.equal(drive(v.n,2),'');v.step(STEP);
 close(v.lead.sheet,-1+delta);
});

test('后帆 · 战前已下达回常位的命令无需重新等待，未调帆与旧记录不补设定',()=>{
 const returning=approach({initial:1.4,frames:0,notch:0});
 step(returning.w);assert.ok(returning.u.sheet<1.4&&returning.u.sheet>1);
 for(const lesson of [false,true]){
  const {c,w}=approach({notch:null,lesson});
  const {engines}=c.battle.spec.approach;
  assert.ok(engines.every(q=>!('sheet' in q)&&!('sheetSet' in q)));
  assert.ok(w.ships.every(a=>!('sheet' in a)&&!('sheetSet' in a)));
  assert.ok(!w.journal.some(e=>e.message.includes('后帆')));
  // Resuming a battle must never read a live chart order.
  setSheet(c.cruise.fleet[0],-1);
  const b=parseArchive(serialized(c)).battle;
  step(w,151);assert.deepEqual(replay(b.spec,[],w.tick),w);
 }
});

test('后帆 · 拒绝冒用动力舰、残缺、越界或非整数的交战帆令',()=>{
 const {c}=approach({motor:true});
 assert.equal(c.cruise.fleet[1].drive,'paddle');
 assert.ok(!('sheet' in c.battle.spec.approach.engines[1]));
 for(const change of [{sheet:-1.1},{sheet:2.1},{sheet:Infinity},{sheet:null},{sheet:'1'},{sheet:undefined},
  {sheetSet:-2},{sheetSet:3},{sheetSet:.5},{sheetSet:'0'},{sheetSet:NaN},{sheetSet:undefined}]){
  const copy=structuredClone(c);
  Object.assign(copy.battle.spec.approach.engines[0],change);
  assert.throws(()=>validateState(copy),/车钟|舵角|帆索/);
  assert.throws(()=>parseArchive(serialized(copy)),/车钟|舵角|帆索/);
 }
 Object.assign(c.battle.spec.approach.engines[1],{sheet:1,sheetSet:1});
 assert.throws(()=>validateState(c),/车钟|舵角|帆索/);
});
