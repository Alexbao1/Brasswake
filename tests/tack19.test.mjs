import test from 'node:test';
import assert from 'node:assert/strict';
import {D,dist,xy,angle} from '../src/math.js';
import {createBattle,tick,step,order,replay} from '../src/sim/battle.js';
import {station} from '../src/sim/helm.js';
import {trafficAlert,yieldToHelm} from '../src/sim/navalTraffic.js';
import {NavalCalls} from '../src/ui/navalCalls.js';
import {fleetSpec} from '../tools/naval-sailing.mjs';
import {turns,SEEDS} from '../tools/tactics-review.mjs';
import {observe,prepareTrial,trialSpec} from '../tools/weapon-trials.mjs';

const guard=wind=>({...fleetSpec({wind}),officers:{v:1,posts:[{serial:2,tactic:'guard',captain:'yan'}]}});
const replayed=(s,w)=>assert.deepEqual(replay(s,JSON.parse(JSON.stringify(w.commands)),w.tick),w);

test('驻停换阵 · 逐步采样两翼，回旗前无虚假避让，收令和停靠均来自真实航迹',()=>{
 for(const wind of [-90,90]){
  const s=guard(wind),w=createBattle(s),[flag,mate,other]=w.ships;
  const voice=new NavalCalls();
  assert.equal(voice.sample(w,flag),null);
  assert.equal(order(w,[1],'pennant',{tactic:'rear',ship:2}),'');
  const due=mate.watch.pending.due;
  assert.ok(due>1);
  while(w.tick<due-1){
   tick(w);
   assert.equal(voice.sample(w,flag),null);
   assert.equal(mate.watch.tactic,'guard');
  }
  tick(w);
  assert.equal(voice.sample(w,flag).id,mate.id);
  assert.equal(voice.sample(w,flag).kind,'signal');
  assert.equal(mate.watch.tactic,'rear');
  assert.equal(other.watch.tactic,'guard');
  step(w,2600-w.tick);
  assert.equal(w.events.filter(e=>e.kind==='crash').length,0);
  for(const u of [mate,other]){
   assert.ok(dist(u,station(w,u))<32);
   assert.ok(Math.abs(u.speed)<.15);
  }
  replayed(s,w);
 }
});

test('阵位限制只影响预测增速 · 真实惯性、手操船、异队船和穿越停船的路线仍要避让',()=>{
 const w=createBattle(guard(90)),[flag,u]=w.ships;
 tick(w);
 const forward={h:0,speed:11},stop=xy(u,33);
 const resolve=(own,v,point)=>yieldToHelm({...w,ships:[own,v]},own,forward,point);
 assert.equal(resolve(u,flag,stop),forward);
 assert.equal(resolve(u,flag,xy(u,220)).intent,'避让友舰');
 assert.equal(resolve(u,{...flag,helm:0},stop).intent,'避让友舰');
 assert.equal(resolve(u,{...flag,id:4},stop).intent,'避让友舰');
 const fast={...u,speed:9,vx:9,vz:0};
 assert.equal(resolve(fast,flag,stop).intent,'避让友舰');
 assert.equal(resolve({...fast,guide:0,helm:0},flag,stop),forward);
 // A real hazard at short range still gets an urgent bridge warning.
 const near={...flag,...xy(fast,73)};
 assert.equal(trafficAlert({...w,ships:[fast,near]},fast)?.ship,near);
 assert.equal(resolve(fast,near,stop).intent,'避让友舰');
});

test('驮鲸斜风停车 · 尾艇不在距阵位一船长之外空报避让，防撞和惯性照常计算',()=>{
 const s=fleetSpec({lead:'freight',wind:-40}),w=createBattle(s),[f,b,c]=w.ships;
 assert.equal(order(w,[1,2,3],'course',{p:{x:f.x+595,z:0},form:'wake'}),'');
 let arrival=0,closest=Infinity;
 while(w.time<320&&!w.outcome){
  tick(w);
  closest=Math.min(closest,dist(f,b),dist(b,c),dist(f,c));
  if(!f.path.length&&!arrival)arrival=w.tick;
  if(arrival&&w.tick>arrival+80*20)break;
 }
 assert.ok(arrival>0&&closest>70);
 assert.ok(!w.events.some(e=>e.kind==='crash'));
 for(const u of [b,c]){
  assert.ok(dist(u,station(w,u))<50);
  assert.ok(Math.abs(u.speed)<.15);
  assert.notEqual(u.intent,'避让友舰');
 }
 replayed(s,w);
});

test('重舰过弯 · 左右两向各保留船体间隙，斜风和换旗后都回稳',()=>{
 const types=['swift','heron','bastion','regent'];
 for(const z of [610,-408])for(const [wind,transfer] of [[67.5,false],[157.5,true],[202.5,true]]){
  const data=turns(SEEDS[1],types,wind*D,transfer,{seconds:330,route:[[120,101],[120,z],[655,z]]});
  assert.equal(data.near,0);
  if(transfer)assert.ok(data.inherit.copied);
  const after=data.samples.filter(q=>q.time>=data.time+40);
  assert.ok(after.length>5);
  assert.ok(after.every(q=>q.gap<=32&&Math.abs(q.last.speed)<=.15));
 }
});

test('320 米真实演练 · 同一敌舰能侧向让开，修舵截击才算有效冲角，不算炮伤',()=>{
 const series=[{rules:11,wait:0,hit:true},{wait:0},{wait:100},{wait:100,turn:5},{wait:100,turn:-5,hit:true}];
 for(const {hit,...input} of series){
  const p={type:'bastion',key:'G',steps:320,retainWorld:true,...input};
  const s=trialSpec(p),q=observe(p),w=q.world;
  assert.equal(w.contact,'drill');
  assert.equal(q.input.ok,true);
  assert.equal(q.impacts.enemy,0);
  assert.equal(q.guns.hits,0);
  const strike=w.events.find(e=>e.kind==='crash'&&e.a===1&&e.b===3);
  if(hit){
   assert.equal(q.crashes.length,1);
   assert.ok(strike&&!strike.friendly&&strike.hitA>0&&strike.hitB>0);
   assert.ok(strike.closing>10);
   assert.ok(Math.abs(q.score.damage-strike.hitB)<.01);
   assert.match(strike.actionA,/冲角|撞偏|撞穿/);
  }else{
   assert.ok(!strike&&q.score.damage===0&&q.crashes.length===0);
   assert.ok(Math.abs(w.ships[2].z)>10&&Math.abs(angle(w.ships[2].h-Math.PI))>10*D);
  }
  replayed(s,w);
 }
});

test('实舵与友伤 · 压左舵两秒、回中再冲锋，友船横挡仍双向受损且不给战功',()=>{
 const spec={type:'bastion'},w=prepareTrial(spec);
 assert.equal(order(w,[1],'helm',{value:-1}),'');
 step(w,40);
 assert.equal(order(w,[1],'helm',{value:0}),'');
 step(w,60);
 assert.equal(order(w,[1],'skill',{target:3}),'');
 step(w,220);
 const strike=w.events.find(e=>e.kind==='crash'&&e.a===1&&e.b===3);
 assert.ok(strike&&!strike.friendly&&strike.hitB>strike.hitA&&strike.hitA>0);
 replayed(trialSpec(spec),w);
 const q=observe({...spec,key:'G',wait:100,turn:-5,screen:156,steps:320,retainWorld:true});
 const e=q.world.events.find(e=>e.kind==='crash'&&e.a===1&&e.b===2);
 assert.ok(e?.friendly&&e.hitA>0&&e.hitB>0);
 assert.equal(q.score.damage,0);
 assert.ok(q.allyDelta<0&&q.targetDelta===0);
});
