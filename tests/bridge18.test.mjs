import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,sortie,validateState} from '../src/game/campaign.js';
import {setCommand,checkSignals} from '../src/game/captains.js';
import {drillCommand} from '../src/game/drillCommand.js';
import {yardTrial} from '../src/game/yardTrial.js';
import {vessel} from '../src/game/hulls.js';
import {Command} from '../src/ui/command.js';
import {scenario} from '../src/ui/landing.js';
import {createBattle,SCENARIOS} from '../src/sim/battle.js';
import {serialized,parseArchive} from '../src/ui/archive.js';

test('演练的正常入口 · 六张战役卡与自定编组，默认掌旗舰，可明确切回手动',()=>{
 for(const exercise of SCENARIOS){
  const saved=structuredClone(exercise);
  assert.match(scenario({exercise}),/data-act="drillCommand"[^>]*>.*旗舰委任/);
  assert.match(scenario({exercise,drillManual:true}),/data-act="drillCommand"[^>]*>.*全舰手动/);
  const commissioned=drillCommand(exercise),w=createBattle(commissioned);
  assert.equal(w.officers.flag,1);
  assert.equal(w.ships[0].watch,undefined);
  for(const u of w.ships.slice(1,exercise.friends.length)){
   const post=commissioned.officers.posts.find(p=>p.serial===u.serial);
   assert.equal(u.watch.tactic,post.tactic);
   assert.equal(u.watch.captain,post.captain);
  }
  assert.equal(createBattle(drillCommand(exercise,true)).officers,undefined);
  assert.deepEqual(saved,exercise);
 }
 const custom=SCENARIOS.at(-1);
 assert.match(scenario({exercise:custom,customizing:true,side:'friends',selectFamily:-1}),/data-act="drillCommand"/);
 assert.equal(drillCommand({...custom,rules:10}).officers,undefined);
});

test('船台与图鉴试航 · 借船的临时船号不等于战斗编号时也能委任',()=>{
 for(const id of [1,2,8]){
  const original=vessel('kite',id),before=structuredClone(original);
  const spec=drillCommand(yardTrial(original,'fair')),w=createBattle(spec);
  assert.equal(w.ships[1].watch.captain,'yan');
  assert.equal(w.ships[1].serial,spec.friends[1].id);
  assert.notEqual(w.ships[1].serial,id);
  assert.deepEqual(original,before);
 }
});

function patrol(manual=false){
 const c=newCampaign();assert.equal(setCommand(c,manual),'');
 assert.equal(sortie(c,'patrol',0),'');
 return c;
}
test('港内接战 · 沿用出港岗位。接令与否经真实归档保留，改船号或调包岗位会被拒',()=>{
 const c=patrol(),s=c.battle.spec;
 assert.equal(s.officers.posts[1].serial,c.fleet[2]);
 assert.equal(s.officers.posts[0].captain,c.watch.posts[c.fleet[1]].captain);
 assert.notEqual(s.officers.posts[0],c.watch.posts[c.fleet[1]]);
 assert.ok(createBattle(s).officers);
 assert.equal(patrol(true).battle.spec.officers,undefined);
 if(s.rules===11)assert.deepEqual(parseArchive(serialized(c)).battle.spec.officers,s.officers);
 for(const change of [p=>p.manual=true,p=>p.posts[c.fleet[1]].tactic='rear']){
  const bad=structuredClone(c);change(bad.watch);assert.throws(()=>validateState(bad));
 }
 const old=structuredClone(c);old.battle.spec.rules=10;
 assert.throws(()=>validateState(old));
 delete old.battle.spec.officers;assert.ok(validateState(old));
});

test('布阵记录 · 只接受新委任战的旗舰通道和三种合法阵位',()=>{
 const spec={...patrol().battle.spec,rules:11};
 const cmd={key:'fleetForm',tick:1,ids:[1],args:{form:'abreast'}};
 const check=(s,v)=>checkSignals({spec:s,record:{at:10,commands:[{...cmd,...v}]}});
 for(const form of ['wake','abreast','wedge'])assert.equal(check(spec,{args:{form}}),true);
 for(const args of [null,{},'wake',{form:'loose'},{form:'wake',target:4}])assert.equal(check(spec,{args}),false);
 for(const ids of [[],[1,2],[0],[99]])assert.equal(check(spec,{ids}),false);
 for(const spec2 of [{...spec,officers:null},{...spec,rules:10},{...spec,friends:[spec.friends[0]]}])
  assert.equal(check(spec2,{}),false);
});

test('舰桥开合只改展示，传令不抢舵、不改锁定、不强行恢复暂停',()=>{
 const spec={...drillCommand(SCENARIOS[0]),rules:11},w=createBattle(spec),log=[];
 const d=Object.assign(Object.create(Command.prototype),{w,bridge:true,selection:[1],targetId:3,
  a:{say(){}},paused:true,pressed:new Set(['KeyD']),updatePanel(){},send(key,args){log.push([key,args]);return true}});
 const post=x=>d.command(['wing',x]);
 post('form');assert.equal(d.wingForms,true);assert.equal(log.length,0);
 post('wake');post('strike');post('guard');post('resume');
 assert.deepEqual(log,[['fleetForm',{form:'wake'}],...['strike','guard','resume'].map(t=>['pennant',{tactic:t}])]);
 assert.ok(!d.wingForms&&d.paused&&d.pressed.has('KeyD'));assert.equal(d.targetId,3);
 post('retreat');w.withdrawal={};post('retreat');post('cancel');w.withdrawal=null;post('cancel');
 assert.deepEqual(log.slice(4),[['retreat',{}],['retreat',{cancel:true}]]);
 d.tools={active:true};post('strike');d.tools=null;w.rules=10;post('strike');assert.equal(log.length,6);
});
