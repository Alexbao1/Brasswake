import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,SCENARIOS,LEGACY_STRAIT,battleReport,order,replay,step,tick} from '../src/sim/battle.js';
import {BATTLE_RULES} from '../src/game/battleRules.js';
import {drillCommand} from '../src/game/drillCommand.js';
import {bellSpec,bellStatus} from '../src/game/bellBattle.js';
import {yardTrial} from '../src/game/yardTrial.js';
import {vessel} from '../src/game/hulls.js';
import {checkDevice} from '../src/sim/devices.js';
import {clearRun} from '../src/sim/navalTraffic.js';
import {spotted,defeat,sideOf} from '../src/sim/world.js';
import {gunWindow,gunSight} from '../src/sim/guns.js';
import {flagshipId} from '../src/sim/officers.js';
import {dist,xy} from '../src/math.js';
import {run} from '../qa/b15/bell19/evaluate.mjs';

const scenario=rules=>rules===12?{...bellSpec(),rules:12}:bellSpec();
const bell=rules=>createBattle(drillCommand(scenario(rules)));
const launch=(w,delay=0)=>{step(w,delay);assert.equal(order(w,[1],'skill',{target:4}),'')};
const gate=(w)=>{step(w,1441);return w.outcome.bell};
const events=(w,name)=>w.events.filter(e=>e.kind===name);
const strait=SCENARIOS.find(s=>s.id==='strait');

for(const rules of [12,13])test('断钟夜 · 规则 '+rules+' 航线、左舷炮位与机组首屏可用，不抢玩家首发',()=>{
 const w=bell(rules),[f,c,a,r]=w.ships;
 assert.equal(scenario(rules).rules,rules);
 assert.equal(w.rules,rules);assert.equal(w.limit,72);
 assert.equal(w.flag,1);assert.equal(w.priority,4);
 assert.deepEqual([f.type,f.name,c.type,c.name],['hive','六月雪','freight','满仓']);
 assert.ok(w.officers&&a.watch&&c.watch&&c.protected&&!f.protected);
 assert.ok(r.charge&&r.charge.target===c.id);
 assert.notEqual(r.s.drive,'sail');
 assert.ok(spotted(w,r,0)&&checkDevice(w,f,r)==='');
 assert.equal(sideOf(f,r),-1);assert.equal(gunWindow(w,f,r,-1).ready,f.points.length);
 assert.ok(gunSight(w,f,r));
 assert.deepEqual(bellStatus(w),{cargo:2,saved:false,hull:c.s.hp,nets:0});
 assert.deepEqual(battleReport(w).bell,bellStatus(w));
 assert.equal(w.outcome,null);assert.equal(w.tick,0);
 step(w,200);
 assert.equal(f.score.shots,0);assert.equal(f.score.casts,0);
 assert.ok(c.x>-275&&c.path.length);
 assert.ok(!events(w,'crash').length&&!w.ships.some(s=>s.disabled));
 assert.deepEqual(createBattle(scenario(rules)),bell(rules));
});
test('四机按序离舰、投网、实际触网、回收；预览和未触网不能算功',()=>{
 const w=bell(),r=w.ships[3];
 assert.equal(order(w,[1],'skill',{}),'');
 assert.equal(w.flights.length,4);
 assert.ok(w.flights.every(q=>q.flightPhase==='rail'&&q.target===4));
 const away=[],cargo=w.ships[1];
 let firstNet=null,firstCatch=null;
 for(let i=0;i<200;i++){
  tick(w);
  for(const q of w.flights)if(q.flightPhase==='away'&&q.y>25&&!away[q.i])away[q.i]=w.time;
  if(w.zones.some(z=>z.kind==='net')&&!firstNet)firstNet=w.time;
  if(r.snare>0&&!firstCatch)firstCatch=w.time;
  if(!firstCatch)assert.equal(bellStatus(w).nets,0);
 }
 assert.equal(away.filter(Boolean).length,4);
 assert.ok(away.every((t,i)=>t<5&&(!i||t>away[i-1])));assert.ok(firstNet<firstCatch&&firstCatch<10);
 assert.equal(bellStatus(w).nets,1);assert.equal(cargo.snare,0);
 assert.equal(w.journal.filter(e=>e.message.includes('拦网缠住')).length,1);
 assert.ok(!w.ships.some(u=>u.disabled));assert.equal(events(w,'crash').length,0);
 step(w,160);
 assert.equal(w.flights.filter(q=>q.owner===1).length,0);
 assert.ok(w.ships[0].cool>0);
 assert.deepEqual(replay(bellSpec(),w.commands,w.tick),w);
});
for(const rules of [12,13])test('相同初态 · 规则 '+rules+' 减速影响交会，不以按键或命中次数直接判胜',()=>{
 const none=bell(rules),net=bell(rules),fire=bell(rules),both=bell(rules);
 launch(net);launch(both);
 for(const w of [fire,both]){
  const args=rules===12?{target:4}:{point:xy(w.ships[3],15)};
  assert.equal(order(w,[1],'fire',args),'');
  assert.deepEqual(w.commands.at(-1).args,args);
 }
 for(const w of [none,net,fire,both])step(w,280);
 assert.ok(net.ships[3].speed+1<none.ships[3].speed);
 assert.equal(net.outcome,null);
 for(const w of [none,net,fire,both]){
  const result=gate(w);
  assert.ok(w.time>30&&w.time<=72);assert.equal(result.saved,w.outcome.won);
  assert.equal(result.hull,w.ships[1].hull);
  if(result.saved)assert.ok(w.ships[1].x>=w.gate.x&&!w.ships[1].disabled);
  assert.deepEqual(result,bellStatus(w));
  assert.deepEqual(replay(scenario(rules),w.commands,w.tick),w);
 }
 assert.equal(none.outcome.won,false);assert.equal(net.outcome.won,true);
 assert.equal(fire.outcome.bell.nets,0);assert.equal(fire.outcome.won,true);
 assert.ok(events(none,'crash').some(e=>e.a===2&&e.b===4));
 assert.ok(!events(net,'crash').some(e=>e.a===2&&e.b===4));
 assert.ok(net.outcome.bell.hull>none.outcome.bell.hull);
 assert.ok(both.outcome.bell.hull>fire.outcome.bell.hull);
});
test('不是一帧抢答 · 等几秒再投网也能过；真的迟到不能用触网次数换胜利',()=>{
 for(const seconds of [1,4,7]){
  const w=bell();launch(w,seconds*20);
  assert.equal(gate(w).saved,true);
 }
 const timed=bell();launch(timed);step(timed,220);
 assert.equal(bellStatus(timed).nets,1);
 timed.gate.x=900;
 assert.equal(gate(timed).saved,false);
 assert.equal(timed.time,72);assert.ok(timed.ships[1].hull>0);
});
test('救货轮而非保旗舰 · 传旗后仍看实际货轮，普通护航沿用原条件',()=>{
 const w=bell();defeat(w,w.ships[0]);tick(w);
 assert.equal(w.outcome,null);assert.equal(flagshipId(w),2);
 defeat(w,w.ships[1]);tick(w);
 assert.equal(w.outcome.bell.saved,false);
 const q=createBattle(SCENARIOS.find(s=>s.id==='convoy'));
 assert.equal(bellStatus(q),null);
 defeat(q,q.ships[0]);tick(q);
 assert.equal(q.outcome.won,false);assert.ok(!('bell' in q.outcome));
});
for(const rules of [12,13])test('碎日海峡 · 规则 '+rules+' 两列保持各自航路，贯星能打艏炮，第二列以机群支援',()=>{
 assert.equal(BATTLE_RULES,13);
 const spec=drillCommand(rules===12?{...strait,rules:12}:strait),w=createBattle(spec),[f,b,c,d,e,g]=w.ships;
 assert.equal(w.rules,rules);
 assert.equal(w.ships.length,13);
 assert.ok(dist(f,b)>=180&&dist(b,c)>=180&&dist(d,e)>=180&&dist(e,g)>=180);
 assert.equal(checkDevice(w,f,w.ships[9]),'');
 assert.equal(order(w,[1],'skill',{target:10}),'');
 step(w,220);assert.equal(f.score.casts,1);
 assert.ok(f.score.shots>0);
 assert.equal(b.guide,f.id);assert.equal(e.guide,d.id);
 assert.ok(!clearRun(w,e));assert.equal(e.score.casts,0);
 assert.equal(events(w,'crash').length,0);
 assert.equal(order(w,[1],'pennant',{ships:[5],tactic:'strike'}),'');
 const due=e.watch.pending.due;
 step(w,due-w.tick-1);assert.equal(e.column,4);tick(w);
 assert.ok(!e.column);assert.equal(c.column,1);
 step(w,490);assert.ok(g.score.casts>0);
 assert.deepEqual(replay(spec,w.commands,w.tick),w);
});
test('同一批舰型与新演练对照 · 早段双边不自撞，轻舰有活着开炮、脱离的窗口',()=>{
 const old=run(LEGACY_STRAIT,{horizon:30});
 assert.equal(old.rules,11);assert.equal(old.ships.length,22);
 assert.ok(old.crashes.some(e=>e.team===0)&&old.crashes.some(e=>e.team===1));
 const same=run({...LEGACY_STRAIT,rules:12},{horizon:30});
 assert.equal(same.crashes.length,0);
 for(const plan of ['watch','strike','focus','auto']){
  const q=run(strait,{horizon:65,plan,detail:true});
  assert.equal(q.early.length,0);
  assert.ok(!q.crashes.some(c=>c.team!==2),plan);
  if(plan==='watch'){
   for(const id of [3,12]){
    assert.ok(q.intents[id].includes('拉开再战'));
    assert.ok(q.ships[id-1][4]>0&&q.ships[id-1][2]>0);
   }
  }
 }
});
test('试航及演练 · 进入前 25 秒不以挤成一团或直接失能开局',()=>{
 const trials=['swift','freight','kite','hive','lance','bastion'].map(k=>yardTrial(vessel(k,1),'fair'));
 for(const spec of [...trials,...SCENARIOS])for(const manual of [true,false]){
  const q=run(spec,{horizon:25,manual});
  assert.equal(q.early.length,0,spec.id);
  assert.ok(!q.crashes.some(c=>c.team===0||c.team===1),spec.id);
 }
});
test('鲸索 · 在无人单独操作时解缆避撞，不剥夺手动收缆',()=>{
 for(const manual of [false,true])for(const bearing of ['bow','exposed']){
  const w=createBattle(drillCommand({...SCENARIOS[0],bearing},manual));
  step(w,500);
  assert.equal(w.ships[1].score.casts,1);
  assert.ok(w.journal.some(e=>e.actor===2&&e.message.includes('松开鲸索')));
  assert.equal(events(w,'crash').length,0);
 }
 const spec=drillCommand({...SCENARIOS[0],bearing:'bow'},true);
 const w=createBattle(spec);
 assert.equal(order(w,[2],'abilities',{value:false}),'');
 step(w,104);
 assert.equal(order(w,[2],'skill',{target:3}),'');
 assert.equal(w.cables[0].owner,2);assert.ok(!w.cables[0].guard);
 step(w,145);
 assert.equal(w.cables[0]?.phase,'bound');
 assert.equal(order(w,[2],'skill',{}),'');
 assert.equal(w.cables.length,0);
 assert.deepEqual(replay(spec,w.commands,w.tick),w);
});
