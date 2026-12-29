import test from 'node:test';
import assert from 'node:assert/strict';
import {SCENARIOS,createBattle,step,order,checkVictory,replay,battleReport} from '../src/sim/battle.js';
import {DRILL_BEARINGS,practiceSpec} from '../src/game/battleRules.js';
import {engagePatrol,newCampaign,settle} from '../src/game/campaign.js';
import {Convoy,targetOf} from '../src/game/voyage.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {dist,xy,D} from '../src/math.js';
import {bridgeSolution} from '../src/ui/bridge.js';
import {objective,deviceSolution,weaponsTip} from '../src/ui/tacticalAdvice.js';

const spec=(type,bearing='bow',enemy='lance',goal='rout')=>practiceSpec({...SCENARIOS[0],goal,
 friends:[type,'winch'],enemies:[enemy,'freight'],bearing});
const aim=w=>bridgeSolution(w,w.ships[0],w.ships[2],w.ships[2]);
test('同距离换接敌方向 · 我方可用舷炮、敌舰能还击与否分别判定',()=>{
 const original=structuredClone(SCENARIOS);
 for(const [bearing] of DRILL_BEARINGS){
  const w=createBattle(spec('kite',bearing,'kite')),s=aim(w);
  assert.equal(w.contact,'drill');
  assert.equal(Math.round(dist(w.ships[0],w.ships[2])),320);
  assert.equal(s.ready.length,Number(['line','cross'].includes(bearing)),bearing);
  assert.equal(s.response.includes('可还击'),['line','exposed'].includes(bearing),bearing);
  assert.equal(order(w,[1],'fire',{target:3})==='',!!s.ready.length,bearing);
 }
 assert.deepEqual(SCENARIOS,original);
 assert.equal(practiceSpec(SCENARIOS[1]),SCENARIOS[1]);
});

test('舰艏双炮和贯穿巨铳 · 正面提示来自独立射界，实弹入舱且不计为舷炮',()=>{
 for(const [type,arc,range,shots] of [['manta',24,492,2],['lance',12,719,1]]){
  const c=spec(type),w=createBattle(c),[u,,t]=w.ships;
  const before=structuredClone(w),s=aim(w);
  assert.deepEqual(w,before);
  assert.equal(s.advice.key,'G');assert.equal(s.ready.length,0);
  assert.equal(s.mount.angle,arc);assert.equal(s.mount.range,range);
  assert.match(s.response,/敌舷炮射界外.*贯穿巨铳/);
  assert.equal(order(w,[1],'skill',{target:t.id}),'');
  assert.match(aim(w).advice.text,/瞄准/);
  step(w,73);
  assert.ok(t.hull<t.s.hp);assert.equal(u.score.shots,shots);assert.ok(u.cool>0);
  assert.notEqual(aim(w).advice.key,'G');
  const live=structuredClone(w),preview=battleReport(w);
  assert.deepEqual(w,live);
  assert.equal(order(w,[],'retreat'),'');assert.equal(w.outcome,null);
  assert.deepEqual(preview.debrief,battleReport(w).debrief);
  const {bow,port,starboard}=preview.debrief;
  assert.equal(bow.shots,shots);assert.ok(bow.hits>=1);
  assert.equal(port.shots+starboard.shots,0);
  assert.deepEqual(battleReport(replay(c,w.commands,w.tick)),preview);
  step(w,Math.ceil(w.limit*20)+1);
  assert.ok(w.outcome);
  assert.deepEqual(replay(c,w.commands,w.tick+1).outcome,w.outcome);
 }
});

test('锁定优先、冷却、岛礁和烟幕 · 不把能操作装置写成能够击中目标',()=>{
 const w=createBattle(spec('lance')),[u,,t,v]=w.ships;
 Object.assign(v,xy(u,264,0,u.h+27*D));
 assert.equal(bridgeSolution(w,u,null,t).mount.target.id,t.id);
 assert.equal(bridgeSolution(w,u,v,t).mount.ready,false);
 assert.notEqual(order(w,[1],'skill',{target:v.id}),'');
 w.reefs=[{x:0,z:0,r:17}];t.mark=1;
 assert.equal(aim(w).mount.ready,false);
 assert.notEqual(order(w,[1],'skill',{target:t.id}),'');
 const mortar=createBattle(spec('mortar'));mortar.reefs=w.reefs;mortar.ships[2].mark=1;
 assert.equal(aim(mortar).advice.key,'G');
 assert.equal(order(mortar,[1],'skill',{target:3}),'');
 const mirror=createBattle(spec('prism'));
 mirror.ships[2].mark=1;mirror.zones.push({kind:'smoke',x:0,z:0,r:60,life:2});
 assert.equal(aim(mirror).mount.ready,false);
 const f=createBattle(spec('furnace'));
 const fire=deviceSolution(f,f.ships[0],null);
 assert.ok(fire.freeAim&&!fire.hitWindow);
 assert.notEqual(aim(f).advice.key,'G');
});

test('撞角、支援和夺船 · 作战任务与获胜判定优先于舷炮窗口',()=>{
 const ram=createBattle(spec('bastion'));
 assert.match(aim(ram).advice.text,/冲刺/);
 const support=createBattle(spec('ark'));support.ships[1].hull*=.52;
 assert.match(aim(support).advice.text,/支援/);
 assert.match(weaponsTip(support.ships[0]),/友舰/);
 const capture=createBattle(spec('manta','bow','lance','capture'));
 capture.ships[2].crew=.46;
 assert.match(objective(capture),/夺取/);
 assert.equal(aim(capture).advice.key,'B');
 for(const goal of ['guard','breakout','survive','capture','flag']){
  const w=createBattle(spec('manta','bow','lance',goal));
  if(w.gate)Object.assign(w.ships[0],{x:w.gate.x+1,z:w.gate.z});
  else if(goal==='survive')w.time=w.limit;
  else Object.assign(w.ships[2],{disabled:true,defeat:goal==='capture'?'prize':'disabled'});
  checkVictory(w);
  assert.equal(w.outcome.won,true,goal);assert.equal(w.outcome.debrief.port.shots,0);
  assert.equal(w.outcome.debrief.starboard.shots,0);
 }
});

test('量天和鲸钩的自选首战教学能按 G，真实航向、旧教学与结算存读均保留',()=>{
 for(const lead of ['mortar','winch'])for(const lesson of [true,false]){
  const c=newCampaign({lead}),v=new Convoy(c);
  Object.assign(v.lead,xy(targetOf(c,'e0'),196,0,1.25),{h:.45});
  assert.equal(engagePatrol(c,0,lesson),'');
  const saved=parseArchive(serialized(c)),s=saved.battle.spec,w=createBattle(s);
  assert.equal(!!s.approach.trainingRange,lesson);
  if(lesson){
   assert.equal(bridgeSolution(w,w.ships[0],null,w.ships[3]).advice.key,'G');
   assert.equal(order(w,[1],'skill'),'');
   const prev=structuredClone(s);delete prev.approach.trainingRange;
   assert.equal(order(createBattle(prev),[1],'fire'),'');
  }else assert.ok(Math.abs(w.ships[0].h-.45)<1e-6);
  assert.equal(order(w,[],'retreat'),'');assert.equal(w.outcome,null);
  step(w,Math.ceil(w.limit*20)+1);assert.ok(w.outcome);
  assert.equal(settle(saved,w.outcome),'');
  const restored=parseArchive(serialized(saved));
  assert.deepEqual(restored.memories[0].debrief,w.outcome.debrief);
  assert.deepEqual(restored.reportBattle.debrief,w.outcome.debrief);
 }
});
