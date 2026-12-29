import test from 'node:test';
import assert from 'node:assert/strict';
import {vessel} from '../src/game/hulls.js';
import {contactSnapshot,deckSnapshot} from '../src/game/battleRules.js';
import {restoreDeck,validDeck,validWingDeck,runDeck,batteryBlock,seaDeployment} from '../src/game/watchDeck.js';
import {createBattle,step,order,endBattle,battleReport,replay} from '../src/sim/battle.js';
import {sailingSkill} from '../src/sim/navalSail.js';
import {channel} from '../src/sim/officers.js';
import {maintain} from '../src/sim/devices.js';
import {locked} from '../src/sim/world.js';

const sail=(type,id)=>({...vessel(type,id),drivetrain:'sail'});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
function convoy(flag=sail('kite',83),training){
 const ids=[83,91,67,12];
 const cruise={underway:true,fleet:ids.map((id,i)=>({id,x:0,z:80*i,h:0,speed:6})),
   deck:{id:83,port:21,star:7,skill:27,active:5},
   sailSignals:[{id:12,delay:1,cool:0,active:0},{id:67,delay:0,cool:14,active:0},{id:91,delay:0,cool:21,active:8}]};
 const c={fleet:ids,cruise};
 const friends=[flag,sail('swift',91),sail('kite',67),sail('swift',12)].map(v=>training?{...v,training}:v);
 const spec={rules:10,cruise:true,approach:contactSnapshot(c,{x:590,z:0,h:0}),reefs:[],friends,enemies:['swift'],
   officers:{v:1,posts:[]}};
 return {c,spec};
}

test('交锋快照按舷号继承两舷与跟帆实效，空白或仍在传达的旗号不算已发动',()=>{
 const {c,spec}=convoy(),a=spec.approach;
 assert.deepEqual(a.deck,c.cruise.deck);
 assert.deepEqual(a.wingDeck,[{id:91,active:8,skill:21},{id:67,active:0,skill:14}]);
 c.cruise.deck.skill=0;c.cruise.sailSignals[2].active=1;
 assert.equal(a.deck.skill,27);assert.equal(a.wingDeck[0].active,8);
 const w=createBattle(spec),[f,p,q,r]=w.ships;
 assert.deepEqual([f.port,f.star,f.cool,f.effect],[21,7,27,5]);
 assert.deepEqual([p.effect,p.cool,q.effect,q.cool,r.effect,r.cool],[8,21,0,14,0,0]);
 assert.equal(f.score.casts+p.score.casts,0);
 assert.ok(order(w,[f.id],'skill'),'不能绕过从海上带进来的冷却');
 assert.equal(order(w,[f.id],'helm',{value:1}),'');
 step(w,10);
 close(f.castAge,4.5);close(p.castAge,1.5);
 const rebuilt=replay(JSON.parse(JSON.stringify(spec)),JSON.parse(JSON.stringify(w.commands)),w.tick);
 assert.deepEqual(rebuilt,w);
 endBattle(w,true,'抵达');
 assert.ok(validDeck(w.outcome.deck,83));
 assert.ok(validWingDeck(w.outcome.wingDeck,c.fleet));
 restoreDeck(c,w.outcome);
 const d=c.cruise.deck;
 close(d.star,6.5);close(d.port,20.5);close(d.active,4.5);close(d.skill,26.5);
 const signal=c.cruise.sailSignals.find(q=>q.id===91);
 close(signal.active,7.5);close(signal.cool,20.5);
 const next=createBattle({...spec,approach:contactSnapshot(c,{x:620,z:0,h:0})});
 close(next.ships[0].star,6.5);close(next.ships[1].effect,7.5);
});

test('换场不跳过收翼和收壳 · 炮门随机构打开，只有收壳暂停装填',()=>{
 for(const [type,threshold] of [['ray',.032],['nautilus',.02]]){
  const {c,spec}=convoy(vessel(type,83));
  Object.assign(c.cruise.deck,{active:0,retract:.7});
  spec.approach=contactSnapshot(c,{x:590,z:0,h:0});
  const w=createBattle(spec),u=w.ships[0];
  assert.equal(u.deployment,.7);assert.ok(locked(u));
  assert.equal(u.effect,0);assert.ok(order(w,[1],'fire',{target:5}));
  step(w,10);
  close(u.deployment,.7-.5*.677);assert.ok(locked(u));
  close(u.port,type==='ray'?20.5:21);
  endBattle(w,false,'撤离');
  const d=w.outcome.deck;
  assert.equal(d.active,0);assert.equal(d.retract,u.deployment);
  const next={...spec,approach:{...spec.approach,deck:d}};
  const resumed=createBattle(JSON.parse(JSON.stringify(next))),ship=resumed.ships[0];
  assert.ok(locked(ship));
  const remaining=Math.ceil((d.retract-threshold)/(.05*.677));
  step(resumed,remaining-1);assert.ok(locked(ship));
  step(resumed);assert.ok(!locked(ship));
  step(resumed,2);assert.ok(!('retract' in battleReport(resumed).deck));
 }
});

test('提前收翼保留真实展开量，不将收合重新算成施放，普通船和激活中的技能不带 retract',()=>{
 const {spec}=convoy(vessel('ray',83));
 spec.approach.deck.active=11.4;spec.approach.deck.retract=.9;
 const w=createBattle(spec),u=w.ships[0];
 close(u.deployment,.6*.677);assert.ok(!('retract' in battleReport(w).deck));
 assert.equal(order(w,[1],'skill'),'');assert.equal(u.effect,0);
 const d=battleReport(w).deck;
 close(d.retract,u.deployment);
 const next=createBattle({...spec,approach:{...spec.approach,deck:d}});
 assert.ok(locked(next.ships[0]));assert.equal(next.ships[0].score.casts,0);
 const plain=createBattle({...spec,friends:[vessel('kite',83),...spec.friends.slice(1)],approach:{...spec.approach,deck:d}});
 assert.equal(plain.ships[0].deployment,0);assert.ok(!('retract' in battleReport(plain).deck));
});

test('战斗与航行逐步对照 · 技能结束和炮门露出各占一部分时间，不能提前一拍开炮或多装填',()=>{
 for(const type of ['ray','nautilus'])for(const active of [.05,.389,0]){
  const {c,spec}=convoy(vessel(type,83)),n=c.cruise;
  Object.assign(n.deck,{active,...(!active?{retract:.029}:{})});
  spec.approach=contactSnapshot(c,{x:590,z:0,h:0});
  const w=createBattle(spec),u=w.ships[0],v={n,info:[u.s]};
  for(let k=1;k<=43;k++){
   step(w);runDeck(v,.05);
   assert.equal(locked(u),!!batteryBlock(v),type+' '+active+' step '+k);
   close(u.deployment,seaDeployment(v));
   close(u.port,n.deck.port);close(u.star,n.deck.star);
   close(battleReport(w).deck.retract??0,n.deck.retract??0);
  }
  assert.ok(!locked(u));assert.deepEqual(replay(spec,w.commands,w.tick),w);
 }
});

test('舰技依实际机构延续，冲角和水翼有限时，明轮转身不跨场景重演',()=>{
 for(const [type,max] of Object.entries({kite:9,bastion:7,auger:10,ray:12,vigil:14,nautilus:14,clipper:14,swift:0,winch:0})){
  const {spec}=convoy(vessel(type,83));
  spec.approach.deck.active=14;
  const w=createBattle(spec),u=w.ships[0];
  assert.equal(u.effect,max,type);assert.equal(u.cool,27);
  step(w,10);
  const out=battleReport(w);
  close(out.deck.active,Math.max(0,max-.5));close(out.deck.skill,26.5);
  close(out.deck.port,type==='nautilus'?21:20.5);
  assert.equal(u.score.casts,0);
 }
 const {spec}=convoy(sail('swift',83));
 assert.equal(createBattle(spec).ships[0].effect,5);
 spec.friends[1]=vessel('swift',91);
 const w=createBattle(spec);
 assert.equal(w.ships[1].effect,0);
 assert.ok(!battleReport(w).wingDeck.some(v=>v.id===91));
});

test('调换舷号、负值和非有限数不传播，规则 1–9 不消费新快照',()=>{
 assert.equal(deckSnapshot({id:84},83),null);
 assert.equal(deckSnapshot({id:0},0),null);
 assert.deepEqual(deckSnapshot({id:83,port:400,star:NaN,active:Infinity,skill:-2},83),
  {id:83,port:240,star:0,active:0,skill:0});
 const {spec}=convoy(undefined,{repair:1,signals:.5});
 for(let rules=1;rules<=9;rules++){
  const next={...spec,rules},before=structuredClone(next);
  delete before.approach.deck;delete before.approach.wingDeck;
  for(const s of before.friends)delete s.training;
  assert.deepEqual(step(createBattle(next),30),step(createBattle(before),30));
 }
 const w=createBattle({...spec,approach:{...spec.approach,deck:{...spec.approach.deck,id:91}}});
 assert.equal(w.ships[0].cool,0);
 assert.equal(w.ships[1].cool,21);
});

test('同一艘船的侧帆与前帆按实风、帆令和舵况取舍，动力改装不再借风',()=>{
 const [kite,swift]=createBattle(convoy().spec).ships;
 const go=(u,wind,press=1)=>sailingSkill(u.s,0,wind,press);
 assert.ok(go(kite,0).error);assert.ok(go(kite,Math.PI).error);
 assert.ok(go(kite,Math.PI/2,0).error);close(go(kite,Math.PI/2).ratio,1.24);
 assert.ok(go(swift,Math.PI/2).error);assert.equal(go(swift,Math.PI).error,'');
 assert.ok(go(swift,Math.PI).backJib);assert.equal(go(createBattle().ships[0],0),null);
});

test('同伤同装对照，训练只加快持续修理和正常旗号，乘员伤亡仍独立计算',()=>{
 function load(training){
  const {spec}=convoy(undefined,training);
  spec.friends[0].health=.45;
  const w=createBattle(spec),[f,u]=w.ships,before=f.hull;
  Object.assign(u,{x:f.x+320,z:f.z});
  const ticks=channel(w,u,'focus').ticks;
  assert.equal(order(w,[f.id],'repair'),'');
  const first=f.hull;
  for(let i=0;i<40;i++)maintain(w,f,.05);
  return {ticks,burst:first-before,gain:f.hull-first,crew:f.crew,record:f.training};
 }
 const base=load(),trained=load({signals:1,repair:1,gunnery:-1,seamanship:2});
 close(base.burst,trained.burst);close(base.gain*1.3,trained.gain);
 assert.equal(base.crew,trained.crew);
 assert.ok(Math.abs(trained.ticks-base.ticks*.76)<1);
 assert.deepEqual(trained.record,{signals:1,repair:1,gunnery:0,seamanship:1});
});
