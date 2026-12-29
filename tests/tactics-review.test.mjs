// Stable invariants only. Known defects are opt-in release checks below, never
// requirements that a new version reproduce bugs or hit a particular win rate.
import test from 'node:test';
import assert from 'node:assert/strict';
import {SEEDS,aspect,approach,obstruction,reloads,turns,equalLine,strait,
 contactCase,commandDriver,deploymentCheck,inputCheck,replayCheck,cruiseFight} from '../tools/tactics-review.mjs';
import {active} from '../src/sim/world.js';
import {createBattle,order,replay} from '../src/sim/battle.js';
import {engagePatrol,newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';

test('战术复核 · 固定距离，横舷拥有真炮位，首尾相对不能凭名称开火',()=>{
 for(const seed of SEEDS){
  const bow=aspect(seed,'bow'),beam=aspect(seed,'beam'),broad=aspect(seed,'parallel');
  assert.equal(beam.metres,bow.metres);assert.equal(beam.metres,broad.metres);
  assert.equal(bow.shots,0);assert.equal(bow.gunRed,null);
  assert.ok(beam.firstCount>0&&beam.gunBlue>beam.firstBlue&&beam.gunRed===null);
  assert.ok(beam.rakes>0&&beam.redLoss>broad.redLoss&&broad.gunRed!==null);
 }
});
test('战术复核 · 迎面出发的抢横位来自航点，直冲与转舵用同一支舰、同一接管时刻',()=>{
 const seed=SEEDS[0],straight=approach(seed,'straight',0,'line',true),turn=approach(seed,'north',0,'line',true);
 assert.deepEqual(straight.detail.path[0],turn.detail.path[0]);
 assert.deepEqual(straight.detail.commands[1],turn.detail.commands[1]);
 assert.equal(straight.row.ready,0);assert.equal(turn.row.ready,0);
 assert.ok(turn.row.gunBlue<turn.row.gunRed&&turn.row.gunBlue<straight.row.gunBlue);
});
test('战术复核 · 友舰、岛礁和烟幕分别影响射击许可及在途弹，照明不能穿岛',()=>{
 const m=Object.fromEntries(obstruction(SEEDS[0]).map(r=>[r.mode,r]));
 for(const name of ['friendly','reef','smoke','markedReef','smoke66']){
  const r=m[name];assert.ok(r.why&&r.result);assert.equal(r.auto,0);assert.equal(r.fired,0);
 }
 for(const name of ['open','markedSmoke','smoke64']){
  const r=m[name];assert.equal(r.why,'');assert.equal(r.result,'');assert.ok(r.auto&&r.fired);
 }
 assert.ok(m['flying-friendly'].friend>0);
 assert.equal(m['flying-friendly'].damage,0);assert.equal(m['flying-reef'].damage,0);
 assert.equal(m['flying-open'].damage,m['flying-smoke'].damage);
});
test('战术复核 · 左舷未装填完可以开右舷，单次无指定目标齐射能用双舷',()=>{
 for(const seed of SEEDS){
  const r=reloads(seed);
  assert.ok(r.before[0]>0);assert.equal(r.before[1],0);assert.ok(r.repeat);
  assert.equal(r.early,'');assert.ok(r.split[0]>0&&r.split[1]>r.split[0]);
  assert.ok(r.nextRight>r.next&&r.rightAtLeftReady>0);
  assert.ok(r.simultaneous.every(n=>n>0));assert.equal(r.shots,r.simultaneous[0]+r.simultaneous[1]);
  assert.ok(r.damage.every(d=>d>0));
 }
});
test('战术复核 · 纵列前进时连续过弯，领舰失能能交接剩余航点',()=>{
 const types=Array(4).fill('kite');
 for(const wind of [0,Math.PI,1.08]){
  const move=turns(SEEDS[0],types,wind);
  assert.ok(move.time>0&&move.maxMove<1.5&&move.movingPeak<40);
  const r=turns(SEEDS[0],types,wind,true);
  assert.ok(r.inherit.copied&&r.inherit.remaining.length>0);
  assert.equal(r.inherit.guide,2);assert.ok(r.time>0);
 }
});
test('战术复核 · 双纵列有独立航点，按种子重放可还原穿插和终局',()=>{
 const seed=SEEDS[1],a=equalLine(seed,'screen',0,true),b=equalLine(seed,'screen',0,true);
 assert.deepEqual(a,b);assert.equal(a.row.leaders,2);
 const orders=a.detail.commands.filter(c=>c.key==='course'&&!c.args.append);
 assert.deepEqual(orders.map(c=>c.ids),[[1,2,3],[4,5,6]]);
 assert.ok(orders[0].args.p.z*orders[1].args.p.z<0);
 const mixed=strait(seed,'cut',0,true);
 assert.equal(mixed.row.leaders,2);assert.equal(mixed.detail.terminal.log.length,22);
 assert.ok(mixed.row.time>0&&Number.isFinite(mixed.row.loss));
});
test('战术复核 · 远海请求有距离门槛，接战快照保留船契、双舷配装和分队选择能力',()=>{
 const c=newCampaign({seed:SEEDS[0]});new Convoy(c);
 assert.ok(engagePatrol(c,0));assert.equal(c.battle,null);
 for(const options of [{refit:true},{from:'north'},{from:'south'},{id:2}]){
  const r=deploymentCheck(SEEDS[0],options);
  assert.ok(r.identical);assert.deepEqual(r.start.map(u=>u.division),r.snap.map(a=>a[1]));
  const lead=r.group2After.find(v=>v.division===2);
  assert.equal(lead.guide,0);assert.equal(lead.path.length,1);
  assert.deepEqual(r.group2After[0].path,r.start[0].path);
 }
});
test('战术复核 · Tab 进入暂停，多次切换不应自行下令，舰队仍可分队集火',()=>{
 const {w,spec}=contactCase(SEEDS[2]),d=commandDriver(w);
 const key=code=>d.keydown({code,preventDefault(){}});
 key('Space');d.frame(.05);key('Tab');const at=w.tick;
 assert.ok(d.paused&&!d.bridge);d.frame(.1);assert.equal(w.tick,at);
 key('Digit2');assert.deepEqual(d.selection,active(w,0).filter(u=>u.division===2).map(s=>s.id));
 const t=d.nearest;assert.ok(t);d.aim(t.id);
 key('Tab');key('Tab');assert.equal(w.commands.length,1);
 assert.deepEqual(replay(spec,w.commands,w.tick),w);
 const other=createBattle(spec);
 assert.equal(order(other,[1],'auto',{value:true}),'');
 assert.ok(other.ships[0].auto&&other.ships[0].autoOrders);
});
test('战术复核 · 实舰分队、转向、快照跨读档及完整重放与原结算一致',()=>{
 for(const seed of SEEDS.slice(0,3)){
  const r=replayCheck(seed);
  for(const k of ['pausedAtStart','pausedOnTab','restoredFlag','noOrderOnSwitch','framesOK',
   'stateOK','terminalOK','archiveAfterOK','sameBattleRejected','coordsReturned','driftBounded','clockAdvanced','plotRetained','sameRoster','atSea']){
   assert.equal(r[k],true,k+' '+seed);
  }
  assert.equal(r.memories,1);assert.deepEqual(r.serials,r.logSerials);
  assert.ok(r.commands.find(c=>c.key==='course'&&c.args.append));
 }
});
test('战术复核 · 首航只开时间、单舰追击、全队托管和分队航线四种输入可区分',()=>{
 const trials=['free','pressE','auto','manual'].map(p=>cruiseFight(SEEDS[0],p,{},true));
 for(const r of trials)assert.ok(r.row.sameRoster&&r.row.time>0&&r.row.reason);
 const [free,attack,auto,manual]=trials.map(t=>t.detail.commands);
 assert.equal(free.length,0);assert.equal(attack[0].key,'attack');assert.equal(attack[0].ids.length,1);
 assert.equal(auto[0].key,'auto');assert.equal(auto[0].ids.length,3);
 assert.deepEqual(manual.map(q=>q.ids),[[1,2],[3],[3]]);
});

// Opt in to forward-looking integration criteria. This lets A see exactly which
// conditions are still red without making a defect a passing regression case.
if(process.env.BRASSWAKE_TACTICS_ACCEPT==='1'){
 test('待验收 · 旧战报不能消耗另一场的新请求',()=>{
  const x=replayCheck(SEEDS[0]).crossBattle;
  assert.ok(x.rejected&&x.untouched,JSON.stringify(x));
 });
 test('待验收 · 无有效目标的追击不得擅自启动模拟',()=>{
  const x=inputCheck(SEEDS[0]).rejected;
  if(!x.available)assert.ok(x.paused&&x.tick===0,JSON.stringify(x));
 });
 test('待验收 · 非教学接战保留两位独立领舰，换边接敌应改变相对几何',()=>{
  const a=deploymentCheck(SEEDS[0],{from:'north',guide:false});
  const b=deploymentCheck(SEEDS[0],{from:'south',guide:false});
  assert.equal(a.crossGroupLinks,0);assert.equal(a.leaders,2);
  assert.notDeepEqual([a.start,a.enemy],[b.start,b.enemy]);
 });
 test('待验收 · 失能舰在瞄准检查和低平弹碰撞中遵循相同阻挡期',()=>{
  for(const r of obstruction(SEEDS[0]).filter(q=>/^flying-(wreck|prize)/.test(q.mode))){
   assert.equal(!!r.why,r.damage===0,r.mode);
  }
 });
 test('待验收 · 混速纵列停船 40 秒后各舰守住阵位，避免持续绕圈',()=>{
  for(const ships of [Array(4).fill('kite'),['swift','heron','bastion','regent']]){
   for(let i=0;i<8;i++){
    const trial=turns(SEEDS[0],ships,Math.PI*i/4);
    assert.ok(trial.time>0&&trial.samples.some(v=>v.time>=trial.time+40));
    assert.ok(trial.samples.filter(v=>v.time>=trial.time+40).every(v=>v.gap<=32),ships+' '+i);
   }
  }
 });
}
