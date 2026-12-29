import test from 'node:test';
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {dist,xy} from '../src/math.js';
import {createBattle,order,replay,step,tick} from '../src/sim/battle.js';
import {pointWindow} from '../src/sim/pointGunnery.js';
import {bellSpec} from '../src/game/bellBattle.js';
import {engagePatrol,settle} from '../src/game/campaign.js';
import {Convoy,targetOf,sailTo,brake,toggleAnchor,startSalvage} from '../src/game/voyage.js';
import {compareReady,fileLight} from '../src/game/coveEvents.js';
import {directContact} from '../src/game/watchDeck.js';
import {landTide} from '../src/game/firstTide.js';
import {firstFight} from '../src/ui/firstFight.js';
import {beginning,reload} from '../qa/Windows-1.9/inlet/voyages.mjs';
import {returnTrip} from '../qa/Windows-1.9/inlet/back.mjs';
import {watch} from '../qa/b15/replay110/control.mjs';

const shots=w=>w.commands.filter(c=>c.key==='fire');
const copy=data=>JSON.parse(JSON.stringify(data));
const sameReplay=(s,w)=>assert.deepEqual(replay(copy(s),copy(w.commands),w.tick),w);

test('同个断钟夜 · 旧版点船和 Q 即发，新版点船选敌、Q 及按钮只进瞄准、左击水面开炮',()=>{
 for(const mode of ['pilot','bow','chart']){
  const old={...bellSpec(),rules:12},spec=bellSpec();
  assert.equal(spec.rules,13);
  const a=watch(old,createBattle(old),mode),b=watch(old,createBattle(old),mode);
  a.click(a.hud.contact.find(item=>item.u.id===4).q);
  b.key('KeyQ');
  // The ruler's zero is explicit on a click and implicit on a keypress.
  assert.deepEqual(shots(a.w),[{tick:0,ids:[1],key:'fire',args:{target:4,trim:0}}]);
  assert.deepEqual(shots(b.w),[{tick:0,ids:[1],key:'fire',args:{target:4}}]);
  assert.equal(a.w.pending.length,6);assert.deepEqual(a.w.pending,b.w.pending);
  step(a.w,80);step(b.w,80);sameReplay(old,a.w);sameReplay(old,b.w);
  assert.deepEqual(a.w.events,b.w.events);
  assert.deepEqual(a.w.ships,b.w.ships);
  const w=createBattle(spec),d=watch(spec,w,mode),u=d.leader,t=w.ships[3];
  const item=d.hud.contact.find(item=>item.u===t);
  assert.equal(item.bank.ready,6);assert.ok(!item.ruler);
  d.click(item.q);
  assert.equal(d.targetId,4);assert.ok(d.paused);
  const snap=structuredClone(w);
  d.key('KeyQ');assert.ok(d.pointAim);
  const aim=xy(t,15),spot=d.at(aim);
  d.click(spot,2);assert.ok(!d.pointAim);
  d.command(['fire']);assert.ok(d.pointAim);
  d.key('Escape');assert.ok(!d.pointAim);
  assert.deepEqual(w,snap);assert.equal(w.pending.length,0);assert.equal(shots(w).length,0);
  d.command(['fire']);d.move({pointerId:7,button:0},spot);d.paint();
  assert.ok(d.labels.some(s=>/左舷6 门.*米.*秒/.test(s)));
  assert.equal(u.port,0);assert.equal(u.score.shots,0);
  d.click(spot);
  assert.ok(d.pointAim&&!d.paused);
  const [c]=shots(w);
  assert.equal(shots(w).length,1);assert.deepEqual(c.ids,[u.id]);
  assert.deepEqual(Object.keys(c.args),['point']);
  assert.ok(dist(c.args.point,aim)<1e-6);
  assert.equal(w.pending.length,6);assert.equal(u.score.shots,0);
  sameReplay(spec,w);
  step(w,80);assert.equal(u.score.shots,6);assert.equal(u.score.hits,6);
  sameReplay(spec,w);
 }
});

// Use a fixed chart waypoint, not the skiff's actual hidden position or
// a forced battle. Stop on the first eligible contact before lifting the log.
function outbound(){
 const v=beginning(32),{n,c,lead}=v;
 assert.ok(sailTo(n,{x:1513,z:1340}));
 for(let i=0;i<800;i++){
  v.step(.5);
  if(n.report)n.report=null;
  assert.equal(v.forced,null);
  const hit=directContact(lead,targetOf(c,'e0'),v.info[0],v.weather);
  if(hit){
   assert.ok(hit.range>250&&!hit.canBear);
   assert.equal(n.impacts,0);assert.ok(!c.battle&&!c.tide.lifted);
   return v;
  }
 }
 assert.fail('No eligible outbound contact');
}

function start(v){
 const {lead,c}=v;
 const delta=p=>({dx:p.x-lead.x,dz:p.z-lead.z});
 const offset=delta(xy(lead,0,-124));
 assert.equal(engagePatrol(c,0,false,'fire',offset),'');
 const spec=c.battle.spec,w=createBattle(spec),[u,t]=w.ships;
 assert.equal(spec.rules,13);assert.ok(w.bayRun.beforeHaul);
 assert.match(firstFight(w,u,t).goal,/击退快艇/);
 assert.doesNotMatch(firstFight(w,u,t).goal,/护住日志/);
 assert.ok(Math.abs(lead.h-u.h)<1e-7);
 const p={x:u.x+offset.dx,z:u.z+offset.dz};
 assert.ok(dist(t,p)>250);
 const plan=pointWindow(w,u,p);assert.equal(plan.ready,3);assert.ok(plan.opening>0);
 const d=watch(spec,w);
 d.key('KeyQ');assert.equal(shots(w).length,0);
 d.click(d.at(p));
 assert.equal(shots(w).length,1);
 assert.ok(dist(shots(w)[0].args.point,p)<1e-6);
 assert.equal(w.pending.length,0);assert.deepEqual(u.unlash.port.point,shots(w)[0].args.point);
 return w;
}

function store(c,w){
 c.battle.record={at:w.tick,commands:copy(w.commands),selection:[1],target:0,mode:'chart',bridge:true,rate:.5};
 const a=reload(c),{spec,record}=a.battle,again=replay(spec,record.commands,record.at);
 assert.deepEqual(again,w);return {c:a,w:again};
}

test('首航灯前 · 不可达点不消耗航次；原点预令续读，实发三炮落水后脱离，再捞日志返港',t=>{
 const v=outbound(),{lead}=v,initial=v.c.credits;
 const along=xy(lead,99);
 for(const offset of [{dx:NaN,dz:0},{dx:1000,dz:800},{dx:along.x-lead.x,dz:along.z-lead.z}]){
  const before=structuredClone(v.c);
  assert.ok(engagePatrol(v.c,0,false,'fire',offset));
  assert.ok(isDeepStrictEqual(v.c,before),'拒绝开火必须原样保留航次');
 }
 let c=v.c,w=start(v);
 ({c,w}=store(c,w));
 const open=w.ships[0].unlash.port.at;
 step(w,open-1);
 // The skiff clears its four guns first. The freight ship's order must
 // stay on its original bank even while the opponent is training.
 assert.deepEqual(w.pending.map(g=>g.owner),[2,2,2,2]);
 assert.ok(!w.shots.some(g=>g.owner===1));
 ({c,w}=store(c,w));
 tick(w);assert.deepEqual(w.pending.map(g=>g.owner),[2,2,2,2,1,1,1]);
 step(w,140-w.tick);
 assert.deepEqual(w.ships[0].fireControl.groups[0].rounds.map(q=>q.result),['water','water','water']);
 assert.equal(w.bayRun.rounds,0);assert.equal(w.ships[0].score.hits,0);
 assert.equal(order(w,[w.flag],'retreat'),'');
 step(w,100);assert.ok(!w.outcome);
 ({c,w}=store(c,w));
 step(w,1900);assert.ok(w.outcome.retreated&&!w.outcome.won);
 assert.match(w.outcome.reason,/白布箱/);assert.doesNotMatch(w.outcome.reason,/日志/);
 assert.equal(settle(c,w.outcome,w),'');assert.equal(c.credits,initial);
 c=reload(c);
 assert.ok(!c.tide.lifted&&!c.tide.duel&&!c.tide.paid&&!c.tide.bounty);
 const onward=new Convoy(c),{n}=onward,box=targetOf(c,'c0');
 assert.ok(sailTo(n,box));
 for(let i=0;i<1200&&!c.tide.lifted;i++){
  onward.step(.5);if(n.report)n.report=null;
  assert.equal(onward.forced,null);
  if(!n.path.length&&Math.abs(onward.lead.speed)<.4&&n.anchor==='up'){
   brake(n);toggleAnchor(n);
  }
  if(n.anchor==='down'&&dist(onward.lead,box)<125){
   assert.equal(startSalvage(c,0),'');
   onward.step(n.job.total+1);
  }
 }
 assert.ok(c.tide.lifted&&compareReady(onward));
 assert.equal(fileLight(onward,'white'),true);assert.equal(n.ember.left,3);
 const res=returnTrip(reload(c));
 assert.ok(res.c,res.failed);assert.equal(res.n.impacts,0);
 c=reload(res.c);assert.equal(c.tide.paid,true);assert.equal(c.tide.duel,'');
 assert.equal(c.credits-initial,460);assert.equal(c.fleet.length,2);
 assert.equal(landTide(c,0),0);assert.equal(reload(c).credits-initial,460);
 t.diagnostic(JSON.stringify({beforeHaul:true,open,seconds:w.time,shots:w.ships[0].score.shots,
  hits:w.ships[0].score.hits,returnAt:res.n.time,gain:c.credits-initial}));
});

test('真实战斗记录 · 正常点射可读，越界坐标、复合目标、伪造发令舰和向旧版混入新指令都会被拒',()=>{
 const v=outbound(),w=start(v),{c}=store(v.c,w);
 const good=c.battle.record.commands[0];
 assert.deepEqual(Object.keys(good.args),['point']);
 for(const mutate of [
  q=>q.args.point.x=w.bound+.01,q=>q.args.point.z=-w.bound-.01,
  q=>q.args.point.x='0',q=>q.args.point.z=null,q=>delete q.args.point.z,
  q=>q.args.point.y=0,q=>q.args.target=2,q=>q.args.trim=0,
  q=>q.ids=[1,1],q=>q.ids=[2],q=>q.ids=[],q=>q.ids=[1.5],
  (_,b)=>b.spec.rules=12
 ]){
  const bad=structuredClone(c);
  mutate(bad.battle.record.commands[0],bad.battle);
  assert.throws(()=>reload(bad),/交战委任或旗令记录异常/);
 }
 assert.deepEqual(reload(c).battle.record.commands,[good]);
});
