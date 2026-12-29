import test from 'node:test';
import assert from 'node:assert/strict';
import {beginning,raised,reload} from '../qa/Windows-1.9/inlet/voyages.mjs';
import {returnTrip} from '../qa/Windows-1.9/inlet/back.mjs';
import {dist} from '../src/math.js';
import {Convoy,targetOf,nearby,drive,toggleAnchor,brake,sailTo,startSalvage,radius} from '../src/game/voyage.js';
import {engagePatrol,settle} from '../src/game/campaign.js';
import {landTide,liftLog} from '../src/game/firstTide.js';
import {firstLesson} from '../src/game/battleRules.js';
import {mateAtSea} from '../src/game/companion.js';
import {firstRoute,bayTask} from '../src/game/journey.js';
import {createBattle,replay,tick,order} from '../src/sim/battle.js';
import {firstFight} from '../src/ui/firstFight.js';

// The F prompt becomes available at 352 m. Until 350 m the lookout can
// still be quiet. Only the initial, manually steered approach hits both.
function atEdge(){
 const v=beginning(32),{c,n,lead}=v;
 toggleAnchor(n);v.step(4);drive(n,1);v.step(7);
 const p=targetOf(c,'e0');
 Object.assign(lead,{x:p.x-351.8,z:p.z});
 v.step(.01);
 const near=nearby(c),range=dist(lead,near);
 assert.equal(near.key,'e0');
 assert.ok(range>350&&range<=radius(near));
 assert.ok(firstLesson(c,0)&&!c.tide.lifted&&!n.report&&!v.contact&&!n.path.length);
 return v;
}

test('白鲸湾 · 首次主动接敌的提示可在瞭望报告之前绘制，起货后仍能提示护住日志',()=>{
 const {c}=atEdge();
 const query={near:'e0',target:'e0',auto:false,urgent:false};
 assert.equal(mateAtSea(c,query),null);
 assert.equal(mateAtSea(reload(c),query),null);
 const after=raised(32).c;
 assert.equal(mateAtSea(after,query).id,'bayChase');
 assert.equal(mateAtSea(after,{...query,urgent:true}),null);
});

test('白鲸湾 · 起货前接战与 1.9 旧战斗档使用同一目标，战后仍能找到白布箱并交还日志',()=>{
 let {c}=atEdge();
 assert.equal(engagePatrol(c,0,false),'');
 assert.equal(c.battle.spec.bayRun,true);
 assert.match(c.battle.spec.tip,/白布箱/);
 const opening=createBattle(c.battle.spec);
 assert.match(firstFight(opening,...opening.ships).goal,/击退快艇/);
 const legacy=structuredClone(c);
 legacy.tide.sawChaser=true; // Early sightings in the original 1.9 autosave.
 delete legacy.battle.spec.beforeHaul;
 legacy.battle.spec.tip='这艘快艇盯着箱子。打退它，或甩开它回家。';
 legacy.battle.record={at:0,commands:[],selection:[opening.flag],target:opening.priority,bridge:true,rate:1};
 c=reload(legacy);
 const {spec,record}=c.battle,w=replay(spec,record.commands,record.at);
 assert.deepEqual(w,opening);
 const withdrawing=createBattle(spec);
 assert.equal(order(withdrawing,[withdrawing.flag],'retreat'),'');
 assert.doesNotMatch(firstFight(withdrawing,...withdrawing.ships).goal,/日志/);
 for(let i=0;i<4000&&!w.outcome;i++)tick(w);
 assert.match(w.outcome.reason,/白布箱/);
 assert.doesNotMatch(w.outcome.reason,/带日志|回白鲸湾/);
 assert.equal(settle(c,w.outcome,w),'');
 c=reload(c);
 assert.ok(!c.tide.lifted&&!c.tide.paid&&!c.tide.duel);
 assert.equal(firstRoute(c),'c0');
 assert.ok(!c.tide.sawChaser);
 assert.match(bayTask(c)[0],/白布箱/);
 const v=new Convoy(c),{n,lead}=v;
 assert.ok(sailTo(n,targetOf(c,'c0')));
 for(let i=0;i<1600&&!c.tide.lifted;i++){
  v.step(.5);
  assert.equal(v.forced,null);
  if(!n.path.length&&n.anchor==='up'&&Math.abs(lead.speed)<1.4){brake(n);toggleAnchor(n)}
  if(!c.tide.lifted&&n.anchor==='down'&&!n.job&&Math.abs(lead.speed)<.25){
   assert.equal(startSalvage(c,0),'');
  }
 }
 assert.ok(c.tide.lifted&&!c.tide.paid);
 assert.equal(firstRoute(c),'p0');
 const home=returnTrip(reload(c));
 assert.ok(home.c?.tide.paid,home.failed);
 assert.equal(home.c.fleet.length,2);
 assert.equal(home.c.story.at,'t_bill');
 assert.equal(home.c.cruise.collected.filter(id=>id===0).length,1);
 assert.ok(!home.c.tide.duel&&!home.c.story.flags.evaded&&!home.c.story.flags.beat);
 const again=reload(home.c),balance=again.credits;
 assert.equal(landTide(again,0),0);
 assert.equal(again.credits,balance);
 assert.equal(again.fleet.length,2);
});

test('白鲸湾 · 仅驶过接敌圈也能看完提示，瞭望手随后正常报告，取箱前的目击不算护送',()=>{
 const v=beginning(32),{c,n,lead}=v;
 toggleAnchor(n);v.step(4);drive(n,1);v.step(7);
 const p=targetOf(c,'e0');
 Object.assign(lead,{x:p.x-360,z:p.z});
 assert.ok(dist(lead,p)>radius(p));
 let calls=0;
 for(let i=0;i<400&&!n.report;i++){
  v.step(.025);
  const near=nearby(c);
  if(near?.key!=='e0'||v.contact||n.report)continue;
  assert.ok(dist(lead,near)>350&&dist(lead,near)<=radius(near));
  assert.equal(mateAtSea(c,{near:near.key,urgent:false,auto:false}),null);
  calls++;
 }
 assert.ok(calls>0);
 assert.equal(n.report?.id,0);
 assert.ok(!c.battle&&!c.tide.sawChaser&&v.forced==null);
 // 1.9 could persist sighting a skiff here without ever starting a battle.
 c.tide.sawChaser=true;
 const old=reload(c);
 assert.ok(old.tide.sawChaser);
 assert.ok(liftLog(old,0,1));
 assert.ok(!old.tide.sawChaser);
 assert.equal(firstRoute(old),'p0');
});
