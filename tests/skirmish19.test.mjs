import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBattle,order,tick,step,replay,checkVictory} from '../src/sim/battle.js';
import {dist,D} from '../src/math.js';
import {gunWindow} from '../src/sim/guns.js';
import {bankOpening} from '../src/sim/navalBattery.js';
import {sideOf,STEP} from '../src/sim/world.js';
import {run} from '../qa/b15/skiff19/probe.mjs';
import {Command} from '../src/ui/command.js';
import {pressAim,releaseAim} from '../src/ui/battleAim.js';
import {firstFight} from '../src/ui/firstFight.js';
function controls(w){
 const [u,t]=w.ships;
 const d=Object.assign(Object.create(Command.prototype),{a:{options:{},audio:{play(){}},say(){}},
  w,view:{},hud:{hit:()=>t,contact:[]},selection:[u.id],targetId:0,paused:true,bridge:true,mode:'pilot',pressed:new Set(),updatePanel(){}});
 const key=code=>d.keydown({code,preventDefault(){}});
 const click=()=>{const p={x:10,y:10};releaseAim(d,pressAim(d,t,p),t,p,false)};
 return {d,key,click};
}

// The six recorded cruise contacts cover 1, 2, 3 seconds' reaction,
// each first waiting by the box, then getting under way immediately.
const cases=JSON.parse(readFileSync(new URL('../qa/Windows-1.9/inlet/skiffs.json',import.meta.url)));
function until(w,condition,seconds=90){
 const end=w.time+seconds;
 while(!w.outcome&&w.time<end&&!condition())tick(w);
 assert.ok(condition(),'unmet at '+w.time+'s: '+w.outcome?.reason);
}
function ready(w){
 const [u,t]=w.ships;
 return gunWindow(w,u,t).ready&&!bankOpening(w,u,sideOf(u,t));
}
const finish=w=>until(w,()=>w.outcome);
const copy=x=>JSON.parse(JSON.stringify(x));
const noPrize=w=>{
 const {prizes,log}=w.outcome;
 assert.deepEqual(prizes,[]);
 assert.equal(log[1].status,'safe');
 assert.equal(log[0].kills,0);
 assert.equal(log[0].boarded,0);
 assert.equal(w.ships[1].disabled,false);
};
function sameReplay(spec,w){
 const again=replay(copy(spec),copy(w.commands),w.tick);
 assert.deepEqual(again,w);
}
test('6 次真实接战 · 保留航迹、风帆、装填与实弹，只有湾口首战默认手动',()=>{
 assert.equal(cases.length,6);
 for(const spec of cases){
  const live=structuredClone(spec);
  live.approach.deck={id:1,port:15,star:11,skill:9,active:0};
  const old=structuredClone(live);delete old.bayRun;
  const plain=createBattle(old),w=createBattle(live),[p,t]=w.ships;
  assert.equal(w.rules,12);assert.equal(w.contact,'approach');
  assert.equal(w.bayRun.skiff,t.id);
  assert.equal(p.type,'freight');assert.equal(p.s.guns,3);
  assert.equal(t.type,'swift');assert.equal(p.s.drive,'sail');assert.equal(t.s.drive,'sail');
  assert.equal(p.fireAtWill,false);assert.equal(plain.ships[0].fireAtWill,true);
  assert.deepEqual([p.port,p.star,p.cool],[15,11,9]);
  for(const [i,u] of w.ships.entries()){
   for(const k of ['x','z','h','speed','canvas','shaft','wheel','rudder','rig','unlash','s','parts','hull','score'])
    assert.deepEqual(u[k],plain.ships[i][k],k);
  }
  assert.ok(Math.abs(dist(p,t)-Math.hypot(live.approach.dx,live.approach.dz))<1e-6);
  assert.equal(p.speed,live.approach.speed);
  assert.equal(t.speed,live.approach.patrol[0].speed);
  assert.equal(firstFight(plain,plain.ships[0]),null);
 }
});
test('Q 和左击均可实中两轮 · 各留三秒反应，首轮多发只算一次，退走前不结算',()=>{
 for(const [i,s] of cases.entries())for(const method of ['Q','left']){
  const w=createBattle(s),[u,t]=w.ships,{d,key,click}=controls(w);
  const start=structuredClone(w);
  assert.equal(gunWindow(w,u,t,sideOf(u,t)).ready,0);
  assert.equal(firstFight(w,u,null).text,(sideOf(u,t)<0?'左舷':'右舷')+'射界外 · 可撤离');
  assert.deepEqual(w,start);
  key('Space');assert.equal(d.paused,false);
  for(let n=1;n<=2;n++){
   until(w,()=>ready(w));
   if(n===1){
    assert.ok(w.time<=(i%2?21:10));
    assert.equal(sideOf(u,t),i%2?-1:1);
   }
   const cue=firstFight(w,u,t);
   assert.match(cue.text,/左击.*Q/);assert.match(cue.text,i%2?/左舷/:/右舷/);
   step(w,Math.round(3/STEP));
   assert.ok(ready(w));
   if(method==='Q')key('KeyQ');else click();
   assert.equal(u.lastVolley,w.time);
   assert.equal(w.bayRun.rounds,n-1);
   assert.equal(w.commands.filter(c=>c.key==='fire').length,n);
   until(w,()=>w.bayRun.rounds===n,3);
   if(n===1){
    const one=firstFight(w,u,d.target);
    assert.match(one.goal,/命中 1\/2 轮/);
    assert.match(one.text,/^[左右]舷装填 \d+ 秒$/);
    assert.ok(!w.bayRun.exit);
   }
  }
  assert.equal(w.outcome,null);assert.equal(w.bayRun.exit,'beat');
  assert.equal(t.fireAtWill,false);
  assert.deepEqual(firstFight(w,u,t),{goal:'快艇正在撤离',text:'已命中 2 轮'});
  const left={x:t.x,z:t.z};
  const fire=t.lastVolley;
  until(w,()=>w.bayRun.clear>0);
  const clear=w.bayRun.clear;
  checkVictory(w);checkVictory(w);assert.equal(w.bayRun.clear,clear);
  finish(w);
  assert.ok(w.time<=60&&t.lastVolley===fire);
  assert.ok(dist(t,left)>42&&dist(u,t)>155);
  assert.ok((t.x-u.x)*(t.vx-u.vx)+(t.z-u.z)*(t.vz-u.vz)>0);
  assert.ok(!w.events.some(e=>e.kind==='crash'));
  assert.equal(w.outcome.won,true);
  assert.equal(w.outcome.bayRun.duel,'beat');
  assert.equal(w.outcome.bayRun.repelled,true);
  assert.equal(w.outcome.bayRun.rounds,2);
  assert.equal(w.outcome.bayRun.hits,u.score.hits);
  assert.ok(u.score.hits>=2&&t.hull<t.startHull&&t.hull>0);
  assert.ok(u.hull>0&&u.hull<u.startHull);
  assert.equal(firstFight(w,u,t),null);
  noPrize(w);sameReplay(s,w);
 }
});

test('实弹飞偏、无效按键与同一轮多发，均不可凑成两轮',()=>{
 const s=cases[0],w=createBattle(s),[p,t]=w.ships;
 const {click,key}=controls(w);
 click();key('KeyQ');
 assert.equal(p.lastVolley,-8);
 assert.equal(p.score.shots,0);
 until(w,()=>ready(w));
 assert.equal(order(w,[1],'fire',{target:t.id,trim:40}),'');
 step(w,50);
 assert.ok(p.score.shots>0);
 assert.equal(p.score.hits,0);
 assert.equal(w.bayRun.rounds,0);
 until(w,()=>ready(w));
 key('KeyQ');
 finish(w);
 assert.equal(w.bayRun.rounds,1);
 assert.equal(w.outcome.bayRun.duel,'evaded');
 assert.equal(w.outcome.retreated,true);
 noPrize(w);
 sameReplay(s,w);
 const one=createBattle(s);
 until(one,()=>ready(one));
 assert.equal(order(one,[1],'fire',{}),'');
 finish(one);
 assert.ok(one.ships[0].score.hits>=2);
 assert.equal(one.outcome.bayRun.rounds,1);
 assert.equal(one.outcome.won,false);
 assert.equal(one.outcome.bayRun.repelled,false);
});
test('C 切换炮手与手动，重放不会多打一轮',()=>{
 const s=cases[0],w=createBattle(s),[p,t]=w.ships,{key}=controls(w);
 key('KeyC');assert.equal(p.fireAtWill,true);
 key('KeyC');assert.equal(p.fireAtWill,false);
 until(w,()=>ready(w));step(w,10);
 assert.equal(p.score.shots,0);
 key('KeyC');assert.match(firstFight(w,p,t).text,/自动炮击/);
 until(w,()=>w.bayRun.rounds===1);
 key('KeyC');assert.equal(p.fireAtWill,false);
 until(w,()=>ready(w));key('KeyQ');finish(w);
 assert.equal(w.outcome.bayRun.repelled,true);
 assert.equal(w.commands.filter(c=>c.key==='fire').length,1);
 sameReplay(s,w);
});
test('装填尚未结束时提示与实际同舷，不可预支接战前的冷却',()=>{
 const s=structuredClone(cases[0]);
 s.approach.deck={id:1,port:0,star:12,skill:8,active:0};
 const w=createBattle(s),[p,t]=w.ships;
 step(w,9/STEP);
 assert.ok(p.star>0);
 assert.match(firstFight(w,p,t).text,/右舷装填/);
 assert.ok(order(w,[1],'fire',{target:t.id}));
 assert.equal(p.score.shots,0);
 until(w,()=>ready(w));
 assert.match(firstFight(w,p,t).text,/右舷可开火/);
 assert.equal(order(w,[1],'fire',{target:t.id}),'');
 until(w,()=>w.bayRun.rounds===1);
 sameReplay(s,w);
});
test('升旗、自己驶离、等候、烟幕撤出都无虚假胜奖，受创仍可能失能',()=>{
 for(const [i,s] of cases.entries()){
  for(const mode of ['idle','sail','smoke','run']){
   const w=createBattle(s),[p,t]=w.ships;
   if(mode==='sail')assert.equal(order(w,[1],'gear',{value:3}),'');
   if(mode==='smoke'){
    assert.equal(order(w,[1],'smoke'),'');
    assert.match(firstFight(w,p,null).text,/^快艇未辨明$/);
    assert.doesNotMatch(firstFight(w,p,t).text,/左舷|右舷|距离|撤走/);
   }
   if(mode==='smoke'||mode==='run'){
    assert.equal(order(w,[1],'retreat'),'');
    assert.match(firstFight(w,p,t).text,/撤离/);
    step(w,4/STEP);assert.equal(w.outcome,null);
   }
   finish(w);
   assert.equal(w.outcome.won,false);
   assert.equal(w.outcome.retreated,true);
   assert.equal(w.outcome.bayRun.duel,'evaded');
   assert.equal(w.outcome.bayRun.repelled,false);
   assert.equal(w.outcome.bayRun.rounds,0);
   assert.equal(p.score.shots,0);
   assert.ok(p.hull>0);
   assert.ok(dist(t,p)>285);
   assert.ok(!w.events.some(e=>e.kind==='crash'));
   if(mode==='idle')assert.equal(w.commands.length,0);
   if(mode==='run'&&i%2===0)assert.ok(w.time<45);
   noPrize(w);
   if(i===0)sameReplay(s,w);
  }
 }
 const damaged=structuredClone(cases[0]);damaged.friends[0].health=.15;
 const w=createBattle(damaged);finish(w);
 assert.equal(w.outcome.bayRun.duel,'lost');
 assert.equal(w.outcome.won,false);
 assert.ok(!w.outcome.retreated);
 assert.equal(w.ships[0].disabled,true);assert.ok(w.ships[1].score.hits>0);
 sameReplay(damaged,w);
});
test('6 起点 × 顺风、左横风、顶风、右横风 · 各自真实帆速下的手动齐射与脱离',()=>{
 for(const base of cases)for(const from of [0,-90,180,90]){
  const s={...base,wind:base.approach.heading+from*D};
  // A live sky overrides spec.wind. Remove only the moving weather source.
  delete s.skyOrigin;
  assert.equal(createBattle(s).wind,s.wind);
  for(const mode of ['fire2','run']){
   const v=run(s,mode,{limit:90});
   assert.equal(v.duel,mode==='fire2'?'beat':'evaded',JSON.stringify(v));
   assert.equal(v.crash,0);assert.ok(v.p>0&&v.t>0);
   assert.ok(v.near>40,'留出舷边间隔，避免在来船的迎风死角来回压舵');
   if(mode==='fire2'){
    assert.equal(v.volleys,2);assert.ok(v.hits>=2);
   }else assert.equal(v.volleys,0);
  }
 }
});
test('缺少标记、旧规则、无海上姿态或不同机型，走原巡逻战',()=>{
 const base=cases[0];
 const history=Array.from({length:11},(_,i)=>({rules:i+1}));
 for(const changes of [...history,{cruise:false},{enemySails:[]},{id:'other'},{approach:undefined}]){
  const s={...base,...changes};
  const plain={...s};delete plain.bayRun;
  const a=createBattle(s),b=createBattle(plain);
  assert.ok(!a.bayRun);
  step(a,15/STEP);step(b,15/STEP);
  assert.deepEqual(a,b);
  assert.equal(firstFight(a,a.ships[0],a.ships[1]),null);
 }
 const old={...base};delete old.bayRun;
 const w=createBattle(old);
 assert.equal(w.ships[0].fireAtWill,true);
 assert.ok(!w.bayRun);
 step(w,200/STEP);
 assert.ok(!w.outcome.bayRun);
 assert.equal(w.outcome.won,false);
 assert.ok(w.ships[0].disabled);
 sameReplay(old,w);
});
