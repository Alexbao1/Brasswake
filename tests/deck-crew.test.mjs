import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,startCareer,sortie,settle,validateState} from '../src/game/campaign.js';
import {TYPES,vessel,stats} from '../src/game/hulls.js';
import {founderPreview} from '../src/game/founder.js';
import {Convoy} from '../src/game/voyage.js';
import {assignCaptain,watchSnapshot} from '../src/game/captains.js';
import {hoist} from '../src/game/seaOrders.js';
import {practiceVolley} from '../src/game/watchDeck.js';
import {steerShip} from '../src/game/shiphandling.js';
import {logSeaHands,logBattleHands,logSeaPractice,checkHands,trainingOf,handsSummary,replyTime,seaTouch} from '../src/game/deckCrew.js';
import {createBattle,replay,step} from '../src/sim/battle.js';
import {spread} from '../src/sim/gunnery.js';
import {maintain,useRepair} from '../src/sim/devices.js';
import {channel} from '../src/sim/officers.js';
import {serialized,parseArchive} from '../src/ui/archive.js';

const read=c=>parseArchive(serialized(c));
const zero={gunnery:0,seamanship:0,repair:0,signals:0};
const train=(v,xp={})=>v.hands={...zero,at:0,battle:0,...xp};
const actions=c=>c.ships.map(v=>v.hands);
function underWay(){
 const c=newCampaign(),v=new Convoy(c);
 v.n.anchor='up';v.n.gear=2;
 return v;
}

test('四个班组人数由船型决定，未入籍样船和旧船均从零开始，预览不改船籍',()=>{
 for(const v of [...TYPES.map(t=>vessel(t,0)),founderPreview(42).flagship]){
  const before=structuredClone(v),{total,rows}=handsSummary(v);
  assert.equal(total,rows.reduce((n,r)=>n+r.count,0));
  assert.deepEqual(rows.map(r=>r.post),['甲板班','炮班','抢修班','旗手']);
  assert.ok(rows.every(r=>Number.isInteger(r.count)&&r.count>0&&!r.xp&&r.cap===1000&&!r.percent&&r.effect.includes('%')&&r.practice));
  assert.deepEqual(trainingOf(v),zero);
  assert.deepEqual(v,before);
 }
 const v=vessel('kite',1);
 assert.ok(handsSummary(v).total>handsSummary({type:'swift'}).total);
 train(v,{gunnery:500,seamanship:999.5,signals:250,repair:1000});
 assert.deepEqual(handsSummary(v).rows.map(r=>r.percent),[99,50,100,25]);
 assert.match(handsSummary(v).rows[1].effect,/15%/);
 assert.match(handsSummary(v).rows[2].effect,/持续抢修.*30%/);
 assert.match(handsSummary(v).rows[3].effect,/3%/);
 assert.equal(trainingOf(v).seamanship,.999);
});

test('三艘实船各记过水航程，储备船不分，中途保存和重复核算均不多计',()=>{
 const v=underWay();
 v.step(52);
 assert.ok(v.vessels.every(s=>s.hands.seamanship>0&&s.hands.signals>0));
 assert.ok(new Set(v.vessels.map(s=>s.hands.seamanship)).size>1);
 assert.equal(v.c.ships[2].hands,undefined);
 const fresh=new Convoy(read(v.c));
 const atSave=structuredClone(actions(fresh.c));
 for(let i=0;i<3;i++)logSeaHands(fresh,.15);
 assert.deepEqual(actions(fresh.c),atSave);
 v.step(36);fresh.step(36);
 assert.deepEqual(actions(fresh.c),actions(v.c));
 assert.ok(trainingOf(fresh.vessels[0]).seamanship>0);
 assert.ok(checkHands(read(fresh.c)));
});

test('纵列用相邻船实际间距检查回旗，断开后的僚舰仍独立积累船艺',()=>{
 const v=underWay(),{n,vessels}=v;
 n.form='wake';
 for(const [i,p] of n.fleet.entries())Object.assign(p,{x:-i*n.pitch,z:0,speed:12,anchored:false});
 n.time=1;logSeaHands(v,1);
 const b=actions(v.c);
 assert.equal(b[0].signals,12/480);
 assert.equal(b[0].signals,b[3].signals);
 n.fleet[1].x-=4*n.pitch;n.fleet[2].x-=4*n.pitch;
 n.time=2;logSeaHands(v,1);
 for(const u of vessels){
  assert.equal(u.hands.signals,12/480);
  assert.equal(u.hands.seamanship,24/320);
 }
 n.form='screen';
 Object.assign(n.fleet[2],v.station(2));n.time++;
 logSeaHands(v,1);
 assert.equal(b[0].signals,24/480);assert.equal(b[1].signals,12/480);
 assert.equal(b[3].signals,24/480);
});

test('停泊、潮流横移、放艇、拖带、练习、战中及越界时间均不提供里程',()=>{
 const c=startCareer(),v=new Convoy(c),p=v.lead,n=v.n;
 Object.assign(p,{anchored:false,speed:0,vx:4,vz:-3});n.anchor='up';
 n.time=10;logSeaHands(v,.1);
 p.speed=10;
 for(const [o,k,x] of [[n,'anchor','drop'],[n,'lines',true],[n,'report',{}],[v,'drill',true],
   [n,'exerciseFront',{}],[n,'practiceShift',0],[c,'battle',{}],[p,'warp',2],[p,'warpSpeed',1],
   [p,'anchored',true],[p,'towing',true],[p,'speed',-61],[p,'speed',NaN],[p,'speed',Infinity]]){
  const old=o[k];o[k]=x;
  n.time++;logSeaHands(v,1);o[k]=old;
 }
 for(const dt of [0,-1,2,NaN,Infinity,'1'])logSeaHands(v,dt);
 assert.ok(!c.ships[0].hands);
 logSeaHands(v,1);
 assert.equal(c.ships[0].hands.seamanship,10/320);
 assert.equal(c.ships[0].hands.signals,0);
});

test('海上试射与修船只教各自前一成，不会降低已有实战经验',()=>{
 const c=startCareer(),v=c.ships[0],preview=vessel('kite',0);
 for(const k of ['reload','firework','__proto__',null])assert.equal(logSeaPractice(v,k),0);
 assert.equal(logSeaPractice(preview,'fire'),0);
 assert.ok(!v.hands&&!preview.hands);
 for(let i=0;i<100;i++){
  assert.equal(logSeaPractice(v,'fire'),i<5?20:0);
  assert.equal(logSeaPractice(v,'repair'),i<5?20:0);
 }
 assert.deepEqual(trainingOf(v),{...zero,gunnery:.1,repair:.1});
 v.hands.gunnery=430;v.hands.repair=99;
 assert.equal(logSeaPractice(v,'fire'),0);assert.equal(logSeaPractice(v,'repair'),1);
 assert.deepEqual(trainingOf(read(c).ships[0]),{...zero,gunnery:.43,repair:.1});
});

test('四种首航船左舷对码头不加经验，右舷整轮只算一次，装填中读档和练习航行不补发',()=>{
 for(const lead of ['kite','swift','winch','freight']){
  const c=startCareer({lead,seed:42}),v=new Convoy(c),flag=v.vessels[0];
  assert.ok(practiceVolley(v,-1).error);
  assert.equal(trainingOf(flag).gunnery,0);
  const shot=practiceVolley(v,1);
  assert.ok(shot.rounds.length>1);assert.equal(trainingOf(flag).gunnery,.02);
  const resume=new Convoy(read(c));
  assert.ok(practiceVolley(resume,1).error);
  assert.equal(trainingOf(resume.vessels[0]).gunnery,.02);
  for(let i=2;i<=6;i++){
   resume.step(resume.n.deck.star+.05);
   assert.ok(practiceVolley(resume,1).rounds.length>1);
   assert.equal(trainingOf(resume.vessels[0]).gunnery,.02*Math.min(i,5));
  }
  const drill=new Convoy(startCareer({lead,seed:42}));drill.drill=true;
  practiceVolley(drill,1);
  assert.equal(trainingOf(drill.vessels[0]).gunnery,0);
 }
});

test('船艺只缓和风浪偏航，旗令时间合并两船旗手，换任船长不会转移经验',()=>{
 const v=underWay(),{c,n,vessels:[a,b]}=v;
 assert.equal(hoist(c,'wake'),'');const wait=n.signal.replies[0];
 n.signal=null;
 const p={...v.lead,speed:8,shaft:8,h:.27,anchored:false,canvas:1};
 const panel=()=>{
  const q={...p};
  steerShip(q,stats(a),{speed:8,helm:0,wind:1.9},.1,{x:0,z:0},31,a);
  return q;
 };
 const rookie=panel();
 assert.equal(seaTouch(a),1);assert.equal(replyTime(a,b),1);
 train(a,{seamanship:1000,signals:1000});
 assert.equal(seaTouch(a),.84);
 assert.ok(Math.abs(panel().h-p.h)<Math.abs(rookie.h-p.h));
 assert.ok(Math.abs(replyTime(a,b)-.93)<1e-9);
 train(b,{signals:1000});
 assert.equal(replyTime(a,b),.86);
 assert.equal(hoist(c,'wake'),'');
 assert.ok(n.signal.replies[0]<wait);
 const before=structuredClone(actions(c));
 const [left,right]=c.fleet.slice(1);
 n.underway=false;
 const next=c.watch.posts[right].captain;
 assert.equal(assignCaptain(c,left,next,'guard',2),'');
 assert.equal(c.watch.posts[left].captain,next);
 assert.deepEqual(actions(c),before);
});

test('船班实效与港内一致，战损比例独立，首轮抢修不变，旧战不读新加成',()=>{
 function run(xp,rules){
  const c=newCampaign();
  for(const v of c.ships)train(v,{signals:xp,gunnery:xp,repair:xp});
  sortie(c,'patrol',0);
  const w=createBattle({...c.battle.spec,officers:watchSnapshot(c),rules});
  const [u,b]=w.ships;
  assert.equal(u.crew,1);
  const cone=spread(w,u),reply=channel(w,b,'strike').ticks;
  u.hull=u.s.hp*.44;
  assert.equal(useRepair(w,u),'');
  const first=u.hull;
  maintain(w,u,.05);
  return {cone,reply,first,amount:u.hull-first};
 }
 const base=run(0,10),full=run(1000,10);
 assert.ok(Math.abs(full.cone/base.cone-.7)<1e-10);
 assert.ok(full.reply<base.reply&&full.reply>=25);
 assert.equal(full.first,base.first);
 assert.ok(Math.abs(full.amount/base.amount-1.3)<1e-10);
 assert.deepEqual(run(0,9),run(1000,9));
});

test('生涯实战按舷号和阵营结算，快照与读档复演相同，同份战报仅一次',()=>{
 const c=newCampaign();logSeaPractice(c.ships[0],'fire');
 assert.equal(sortie(c,'patrol',0),'');
 const {spec}=c.battle;
 assert.deepEqual(spec.friends[0].training,{...zero,gunnery:.02});
 const w=createBattle(spec);step(w,157);
 c.battle.record={commands:w.commands,at:w.tick};
 const resumed=read(c),r=replay(resumed.battle.spec,w.commands,w.tick);
 assert.deepEqual(actions(c),actions(resumed));
 step(w,10000);step(r,10000);
 assert.ok(w.outcome);
 assert.deepEqual(w.outcome,r.outcome);
 assert.ok(w.outcome.log.some(a=>a.team&&a.serial===c.ships[3].id));
 assert.equal(settle(c,w.outcome),'');assert.equal(settle(resumed,r.outcome),'');
 assert.deepEqual(actions(c),actions(resumed));
 const before=structuredClone(actions(c));
 assert.ok(settle(c,w.outcome));logBattleHands(c,w.outcome);
 assert.deepEqual(actions(c),before);
 for(const v of c.ships){
  const row=w.outcome.log.find(a=>!a.team&&a.serial===v.id);
  if(!row){assert.ok(!v.hands);continue}
  assert.equal(v.hands?.gunnery??0,(v.id===1?20:0)+Math.min(140,2*row.shots+5*Math.min(row.shots,row.hits)));
 }
 assert.ok(validateState(read(c)));
});

test('回旗看实际执行数，修复看实际耐久，忽略重复、敌舰、未参战船与单纯受损',()=>{
 const c=newCampaign();sortie(c,'patrol',0);
 const {spec}=c.battle;
 spec.officers={posts:[{serial:2},{serial:4}]};
 const log=c.ships.map(({id:serial,type})=>({serial,type,team:0,max:500,taken:480}));
 Object.assign(log[1],{shots:12,hits:5,officer:{orders:2},repairs:80});
 Object.assign(log[2],{shots:275,hits:240,repairs:300});
 log.push({...log[1]},{...log[1],serial:4,team:1},{...log[1],serial:-1});
 const result={battleId:spec.battleId,prizes:[],log};
 for(const id of ['trial','training']){
  spec.id=id;logBattleHands(c,result);
  assert.ok(actions(c).every(h=>!h));
 }
 spec.id='patrol';
 logBattleHands(c,{...result,battleId:'other'});
 assert.ok(actions(c).every(h=>!h));
 logBattleHands(c,result);logBattleHands(c,result);
 const [flag,escort,reserve,last]=actions(c);
 assert.equal(flag.signals,48);assert.equal(escort.signals,48);
 assert.equal(escort.repair,58);assert.equal(escort.gunnery,49);
 assert.equal(flag.repair,0);assert.equal(flag.gunnery,0);
 assert.equal(last,undefined);assert.equal(reserve,undefined);
});

test('全项封顶，越界战绩、演练、旧规则与空白旧档均不补发',()=>{
 const c=read(newCampaign()),v=c.ships[0];
 assert.deepEqual(trainingOf(v),zero);
 sortie(c,'patrol',0);
 const {spec}=c.battle;
 const a={team:0,serial:v.id,type:v.type,shots:Infinity,hits:NaN,max:0,repairs:8};
 const r={battleId:spec.battleId,prizes:[],log:[a]};
 logBattleHands(c,r);assert.equal(v.hands,undefined);
 Object.assign(a,{shots:100,hits:45,max:500,repairs:180});
 spec.rules=9;
 // Before rule 11 a port sortie carried no signalled captain posts.
 assert.throws(()=>read(c),/交战委任/);
 delete spec.officers;
 for(const q of spec.friends)delete q.training;
 const legacy=read(c);
 logBattleHands(legacy,r);
 assert.equal(legacy.ships[0].hands,undefined);
 const f=underWay(),u=f.vessels[0];
 train(u,{seamanship:999.999,signals:999.999,gunnery:999,repair:999});
 for(const p of f.n.fleet)Object.assign(p,{speed:10,anchored:false});
 f.n.time=1;logSeaHands(f,1);
 sortie(f.c,'patrol',0);
 logBattleHands(f.c,{...r,battleId:f.c.battle.spec.battleId});
 assert.deepEqual(trainingOf(u),{seamanship:1,gunnery:1,repair:1,signals:1});
});

test('读档拒绝伪造训练、越界经验、倒填时钟、复本、影子船班和快照替换',()=>{
 const v=underWay();v.step(20);
 const c=v.c;
 assert.ok(c.ships[0].hands);
 for(const value of [null,[],{},'a',-1,Infinity]){
  const bad=structuredClone(c);bad.ships[0].hands=value;
  assert.equal(checkHands(bad),false);
 }
 for(const delta of [{at:c.cruise.time+1},{battle:1},{gunnery:999.9},{repair:'1'},{signals:1001},
   {seamanship:NaN},{gunnery:-1},{crew:2}]){
  const bad=structuredClone(c);
  Object.assign(bad.ships[0].hands,delta);
  assert.equal(checkHands(bad),false);
 }
 assert.equal(sortie(c,'patrol',0),'');
 assert.ok(checkHands(read(c)));
 for(const alter of [
  s=>s.ships[0].training=zero,
  s=>s.ships[0].hands.battle=s.battleSerial,
  s=>delete s.battleSerial,
  s=>s.cruise.fleet[0].hands=s.ships[0].hands,
  s=>s.battle.spec.friends[0].hands=s.ships[0].hands,
  s=>s.battle.spec.friends[0].training.gunnery=1,
  s=>s.battle.spec.friends[1].training.unknown=1,
  s=>delete s.battle.spec.friends[0].training,
  s=>s.battle.spec.friends[1].id=1,
  s=>s.battle.spec.friends.push({type:'swift',id:-1,training:zero})
 ]){
  const bad=structuredClone(c);alter(bad);
  assert.equal(checkHands(bad),false);assert.throws(()=>read(bad),/船员/);
 }
});
