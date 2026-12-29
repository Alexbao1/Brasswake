import test from 'node:test';
import assert from 'node:assert/strict';
import {raised,pack,reload} from '../qa/Windows-1.9/inlet/voyages.mjs';
import {meet,returnTrip} from '../qa/Windows-1.9/inlet/back.mjs';
import {settle,actStory} from '../src/game/campaign.js';
import {tick,order,replay,createBattle} from '../src/sim/battle.js';
import {xy,dist} from '../src/math.js';
import {pointWindow} from '../src/sim/pointGunnery.js';
import {Convoy} from '../src/game/voyage.js';
import {watch} from '../qa/b15/replay110/control.mjs';
import {read,chapter,markPresented,chapterDue} from '../src/game/story.js';
import {compareReady,fileLight} from '../src/game/coveEvents.js';
import {firstFight} from '../src/ui/firstFight.js';
import {landTide} from '../src/game/firstTide.js';
import {signalIdentity,friendlyPlan} from '../src/ui/signalPlans.js';
import {bellSpec} from '../src/game/bellBattle.js';
import {captainOf} from '../src/game/captains.js';

// No teleport, altered ship, forced verdict, or player save. Only the
// historical fixtures pin the rule recorded at patrol contact.
for(const rules of [12,13])for(const route of ['hold','sail','escape']){
 const escape=route==='escape',moving=route!=='hold';
 const title=escape?'撤离与夜班':moving?'行进中击退与日班':'停船击退与日班';
 test('完整生涯 · 规则 '+rules+' 驮鲸起航捞日志、实海'+title+'，读档后交货一次',t=>{
 let c=reload(raised(32).c);
 const v=new Convoy(c);
 const money=c.credits,hull=c.fleet[0];
 assert.equal(c.fleet.length,1);
 assert.ok(c.tide.lifted&&!c.tide.paid&&!c.tide.sight&&compareReady(v));
 assert.deepEqual(v.n.ember,{left:3,prints:[]});
 if(!escape){
  assert.equal(fileLight(v,'yellow'),true);
  assert.equal(fileLight(v,'white'),true);
  assert.equal(fileLight(v,'white'),false);
  assert.equal(c.tide.sight,'white');
  assert.equal(c.credits,money);
 }
 assert.deepEqual(v.n.ember,{left:3,prints:[]});
 let w=meet(v,moving);
 assert.ok(w?.bayRun);assert.ok(c.battle.spec.bayRun);
 assert.equal(c.battle.spec.rules,13);
 if(rules===12){
  c.battle.spec.rules=12;
  c=reload(c);
  w=createBattle(c.battle.spec);
 }
 assert.equal(w.rules,rules);
 assert.ok(w.ships[0].s.drive==='sail'&&w.ships[0].s.guns===3&&!w.ships[0].fireAtWill);
 assert.ok(w.ships[1].type==='swift'&&!w.bayRun.beforeHaul);
 if(escape)assert.equal(order(w,[w.flag],'retreat'),'');
 let resume=false,shots=0,due=null,continuedAt=0;
 const fired=[];
 while(w.tick<3000&&!w.outcome){
  const [b,p]=w.ships;
  if(!escape&&shots<2&&rules===12&&firstFight(w,b,p)?.text.includes('左击')){
   assert.equal(order(w,[b.id],'fire',{target:p.id}),'');
   shots++;fired.push(w.tick);
  }
  if(!escape&&shots<2&&rules===13){
   const bank=pointWindow(w,b,p);
   if(due===null&&bank.ready&&!bank.opening){
    assert.match(firstFight(w,b,p).text,/Q 瞄准/);
    due=w.tick+60;
   }
   if(w.tick===due){
    // Three simulated seconds after the shot becomes available, put
    // the cursor four metres forward along the observed skiff's keel.
    const aim=xy(p,4),d=watch(c.battle.spec,w,shots?'chart':'pilot');
    const before=structuredClone(w);
    if(shots)d.command(['fire']);else d.key('KeyQ');
    assert.deepEqual(w,before);
    assert.ok(d.pointAim&&d.paused);
    assert.match(firstFight(w,b,p,true).text,/左键/);
    d.click(d.at(aim));
    assert.ok(!d.paused&&d.pointAim);
    const cmd=w.commands.at(-1);
    assert.equal(cmd.key,'fire');assert.deepEqual(Object.keys(cmd.args),['point']);
    assert.ok(dist(cmd.args.point,aim)<1e-6);
    assert.equal(w.bayRun.rounds,shots);
    shots++;fired.push(w.tick);due=null;
   }
  }
  tick(w);
  if(!resume&&(escape?w.time>=5:shots===1&&(rules===12||w.shots.some(q=>q.owner===b.id&&q.waterPoint)))){
   resume=true;continuedAt=w.tick;
   c.battle.record={at:w.tick,commands:structuredClone(w.commands),selection:[w.flag],target:p.id,bridge:true,rate:.5,mode:'pilot'};
   c=reload(c);
   const {spec,record}=c.battle,again=replay(spec,record.commands,record.at);
   assert.equal(spec.rules,rules);
   assert.equal(c.tide.sight,escape?'':'white');assert.equal(c.cruise.ember.left,3);
   assert.deepEqual(again,w);
   w=again;
  }
 }
 assert.ok(resume);assert.ok(w.outcome);
 const out=w.outcome;
 assert.equal(shots,escape?0:2);
 assert.equal(w.commands.filter(q=>q.key==='fire').length,shots);
 assert.equal(c.credits,money);assert.equal(c.tide.paid,false);
 assert.equal(out.won,!escape);assert.equal(!!out.retreated,escape);
 assert.equal(out.bayRun.rounds,escape?0:2);
 assert.equal(out.bayRun.repelled,!escape);
 assert.ok(!w.ships[1].disabled);assert.deepEqual(out.prizes,[]);
 assert.equal(settle(c,out,w),'');assert.equal(c.reportBattle.income,escape?0:180);
 assert.equal(c.tide.duel,escape?'evaded':'beat');
 assert.equal(!!c.tide.bounty,!escape);
 assert.equal(settle(c,out,w),'没有待结算的海战');
 assert.equal(c.credits,money+(escape?0:180));
 c=reload(c);
 const sea=c.cruise.fleet[0],lead=w.ships[0];
 assert.equal(c.cruise.gear,0);assert.equal(sea.gear,0);
 if(route==='sail'){
  assert.ok(lead.speed>3&&lead.canvas>.3);
  for(const k of ['speed','shaft','rudder','canvas','trim','leeway'])assert.equal(sea[k],lead[k],k);
 }else{
  assert.equal(sea.speed,0);assert.equal(sea.canvas,0);
 }
 const coast={speed:sea.speed,canvas:sea.canvas};
 assert.equal(landTide(c,0),0);
 const r=returnTrip(c);
 assert.ok(r.c,r.failed);assert.equal(r.n.impacts,0);
 assert.equal(c.at,0);assert.equal(c.cruise.underway,false);
 assert.equal(c.tide.paid,true);assert.equal(c.fleet.length,2);
 assert.equal(c.fleet[0],hull);assert.equal(c.story.at,'t_bill');
 assert.equal(chapterDue(c,pack),true);
 const pin=chapter(pack,c.story,c.at);
 assert.match(pin.goal,/卸货栈桥.*收据/);assert.doesNotMatch(pin.goal,/找带白布/);
 markPresented(c,pack);c=reload(c);
 assert.equal(chapterDue(c,pack),false);
 assert.equal(c.story.at,'t_bill');assert.equal(c.story.done,false);
 const gain=escape?340:640;
 assert.equal(c.credits-money,gain);assert.equal(landTide(c,0),0);
 for(let i=0;i<2;i++){
  c=reload(c);read(pack,c.story,c.at,999);
  assert.equal(actStory(c,pack,i?0:Number(escape)),'');
  assert.equal(c.story.at,escape?'t_night':'t_day');
 }
 c=reload(c);assert.equal(c.credits-money,gain);assert.ok(c.story.done);
 assert.equal(landTide(c,0),0);assert.equal(c.credits-money,gain);assert.equal(c.fleet.length,2);
 t.diagnostic(JSON.stringify({rules,route,fired,continuedAt,encounter:out.bayRun,seconds:w.time,coast,returnAt:r.n.time,impacts:r.n.impacts,gain,story:c.story.at,fleet:c.fleet.length}));
});
}
test('新版旗令 · 友舰舷号与船长来自当前任命，不泄漏敌舰身份',()=>{
 const w=createBattle(bellSpec()),mate=w.ships[1],enemy=w.ships[3];
 mate.serial=47;
 assert.equal(signalIdentity(mate),'47 号 · '+captainOf(mate.watch.captain).name);
 mate.watch.captain='mira';assert.equal(signalIdentity(mate),'47 号 · 米拉');
 assert.ok(friendlyPlan(w,mate).includes(signalIdentity(mate)));
 assert.equal(signalIdentity(enemy),'');
 assert.equal(friendlyPlan(w,enemy),'');
});
