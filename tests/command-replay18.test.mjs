import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,sortie,settle} from '../src/game/campaign.js';
import {createBattle,step,replay} from '../src/sim/battle.js';
import {Command} from '../src/ui/command.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {crashSample} from '../qa/b15/crash-sample.mjs';
import {repairSample} from '../qa/b15/repair-sample.mjs';
import {impactSample} from '../qa/b15/impact-sample.mjs';
import {gunnerySample} from '../qa/b15/gunnery-sample.mjs';

function resume(c){
 const {spec,record}=c.battle;
 return replay(spec,record.commands,record.at);
}
function store(c,w){
 c.battle.record={at:w.tick,commands:structuredClone(w.commands),selection:[w.flag],target:0,bridge:true,rate:.25};
 const copy=parseArchive(serialized(c));
 assert.deepEqual(resume(copy),w);
 return copy;
}
function helm(c,w){
 return Object.assign(Object.create(Command.prototype),{w,spec:c.battle.spec,selection:[w.flag],
  targetId:0,bridge:true,mode:'chart',paused:true,pressed:new Set(['KeyD']),rate:.25,updatePanel(){},
  a:{c,options:{},audio:{play(){}},say(text,error){if(error)assert.fail(text)}}});
}
for(const rules of [11,12,13])test('生涯实发两面令旗 · 规则 '+rules+' 暂停封存、分批回旗、换阵再读与后续战果一致',()=>{
 const c=newCampaign();
 assert.equal(sortie(c,'patrol',0),'');
 assert.equal(c.battle.spec.rules,13);
 if(rules<13)c.battle.spec.rules=rules;
 const w=createBattle(c.battle.spec),d=helm(c,w),[lead,left,right]=w.ships;
 assert.equal(w.rules,rules);assert.equal(w.officers.flag,lead.id);
 const before=structuredClone(lead),post=key=>d.command(['wing',key]);
 post('strike');post('form');post('abreast');
 assert.equal(w.tick,0);assert.ok(d.paused&&d.pressed.has('KeyD'));
 assert.deepEqual(w.commands.map(q=>q.key),['pennant','fleetForm']);
 assert.ok(w.commands.every(q=>q.ids.length===1&&q.ids[0]===lead.id));
 assert.deepEqual(lead,before);
 const ordered=[left,right].sort((a,b)=>a.watch.pendingForm.due-b.watch.pendingForm.due);
 const [first,last]=ordered.map(u=>u.watch.pendingForm.due);
 assert.ok(left.watch.pending&&first>0&&last>first);
 store(c,w);
 step(w,first+1);
 assert.equal(ordered[0].watch.formation,'abreast');
 assert.equal(ordered[1].watch.formation,'wedge');
 assert.equal(ordered[1].watch.pendingForm.form,'abreast');
 store(c,w);
 post('wake');post('guard');
 const again=store(c,w),parallel=resume(again);
 step(w,95);step(parallel,95);
 for(const {watch:q} of [left,right]){
  assert.equal(q.formation,'wake');assert.equal(q.tactic,'guard');assert.ok(!q.pending&&!q.pendingForm);
 }
 assert.deepEqual(parallel,w);
 step(w,12000);step(parallel,12000);
 assert.ok(w.outcome);assert.deepEqual(parallel,w);
 assert.equal(settle(again,parallel.outcome,parallel),'');
 assert.equal(parseArchive(serialized(again)).battle,null);
});

test('离港首战 · 当前规则保留撞击、留在战场与正常收尾，历史重点镜头另跑',()=>{
 const c=crashSample(12,11),w=resume(c);
 assert.equal(w.rules,11);step(w,12);
 assert.ok(w.events.some(e=>e.kind==='crash'&&e.closing>12));
 step(w,64);assert.ok(!w.outcome);
 store(c,w);step(w,12000);assert.ok(w.outcome);
 assert.equal(settle(c,w.outcome,w),'');
 assert.ok(parseArchive(serialized(c)).cruise);
});

test('三类历史定步场景 · 不用新操舵结果倒推旧水花、抢修与断舰时刻',()=>{
 for(const [c,at] of [[crashSample(),212],[repairSample(),565],[impactSample('victory'),2053],[gunnerySample('fire'),1000]]){
  const w=resume(c);assert.equal(w.rules,10);assert.equal(w.tick,at);
  assert.ok(!w.outcome);store(c,w);
 }
});
