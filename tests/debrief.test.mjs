import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {D,xy} from '../src/math.js';
import {newCampaign,engagePatrol,settle} from '../src/game/campaign.js';
import {Convoy,targetOf} from '../src/game/voyage.js';
import {fitting} from '../src/game/battery.js';
import {vessel} from '../src/game/hulls.js';
import {practiceSpec} from '../src/game/battleRules.js';
import {LEGACY_STRAIT,SCENARIOS,createBattle,order,replay,tick,step,battleReport} from '../src/sim/battle.js';
import {STEP,registerBoard} from '../src/sim/world.js';
import {advanceShots,guns,salvo,strike,projectile} from '../src/sim/guns.js';
import {device} from '../src/sim/devices.js';
import {summarizeDebrief} from '../src/sim/debrief.js';
import {debriefPanel} from '../src/ui/debrief.js';
import {serialized,parseArchive} from '../src/ui/archive.js';

const seed=2236252006;
const idle={x:0,z:0,h:0,speed:0,vx:0,vz:0,hold:true,holdHeading:0,guide:0,path:[],auto:false,autoOrders:false,fireAtWill:false};
const copy=v=>JSON.parse(JSON.stringify(v));
function sideDrill(type='kite',n=1,rules){
 return createBattle({rules,friends:[type],enemies:Array(n).fill('regent'),seed,ai:'cadet',reefs:[],wind:0,
  deployment:[idle,...Array.from({length:n},(_,i)=>({...idle,z:i?215:-215}))]});
}
function bowDrill(type,n=1,bearing=0){
 return createBattle({friends:[type],enemies:Array(n).fill('regent'),seed,ai:'cadet',reefs:[],wind:0,
  deployment:[idle,...Array.from({length:n},(_,i)=>({...idle,x:(252+199*i)*Math.cos(bearing*D),
   z:(252+199*i)*Math.sin(bearing*D),h:Math.PI/2,holdHeading:Math.PI/2}))]});
}
// Isolate the delayed release stage and exercise its time boundaries exactly.
function releaseAt(w,ms){
 w.time=ms/1000;w.tick=Math.round(w.time/STEP);
 guns(w,STEP);
}
// Sample a fixed tick without running new fire-control events while the
// fleet sails out. Completed fixtures still exercise the terminal report.
const report=w=>w.outcome||battleReport(w);
function finish(w){
 const d=summarizeDebrief(w);
 if(w.rules!==1)assert.deepEqual(report(w).debrief,d);
 return d;
}
const panel=w=>debriefPanel({...report(w),name:w.name});
function auto(w){
 assert.equal(order(w,w.ships.filter(u=>!u.team).map(u=>u.id),'auto',{value:true}),'');
 step(w,Math.ceil(w.limit/STEP)+1);assert.ok(w.outcome);
 return finish(w);
}
function opening(){
 const c=newCampaign({seed});
 c.watch.manual=true; // This fixture explicitly automates a multi-selection.
 const v=new Convoy(c);
 Object.assign(v.lead,xy(targetOf(c,'e0'),196,0,1.25),{h:.45});
 assert.equal(engagePatrol(c,0,true),'');
 return c;
}

test('复盘 · 撤退时未出膛的齐射不计，历史报告无摘要仍可返回',()=>{
 for(const rules of [5,6])for(const planned of [false,true]){
  const w=sideDrill('kite',1,rules);
  if(planned){
   assert.equal(order(w,[1],'fire',{target:2}),'');
   assert.ok(w.pending.length&&w.events.some(q=>q.kind==='volley'));
  }
  assert.equal(order(w,[],'retreat'),'');assert.equal(!!w.outcome,rules===5);
  const d=finish(w);
  assert.deepEqual(d.first,{ally:null,enemy:null,leadMs:null});
  assert.deepEqual(d.port,{salvos:0,shots:0,hits:0});
  assert.deepEqual(d.starboard,d.port);assert.equal(d.dual.count,0);
  assert.equal(d.rakes.count,0);assert.equal(d.bow.shots,0);
  assert.match(panel(w),/双方均未发射侧舷炮/);assert.doesNotMatch(panel(w),/NaN|Infinity|undefined/);
 }
 for(const row of [null,{}, {debrief:{version:0}},{debrief:{version:1}}]){
  assert.match(debriefPanel(row),/无逐炮记录/);assert.match(debriefPanel(row),/data-act="back"/);
 }
});
test('复盘 · 旧规则完成原战斗，全程不创建观察数据',()=>{
 const w=createBattle({...SCENARIOS[0],seed,rules:1});
 assert.equal(auto(w),null);
 assert.ok(w.ships.some(s=>s.score.shots>0));
 assert.ok(!('debriefTrace' in w));assert.ok(!('debrief' in w.outcome));
});

test('复盘 · 炮位因失明中止或延迟，首轮时间取第一发真实出膛',()=>{
 for(const cancelled of [true,false]){
  const w=sideDrill(),[u]=w.ships;
  assert.equal(order(w,[1],'fire',{target:2}),'');
  const n=w.pending.length;
  u.blind=1;releaseAt(w,Math.ceil(Math.min(...w.pending.map(g=>g.due))*20)*50);
  assert.ok(w.pending.length>0&&w.pending.length<n);
  assert.equal(summarizeDebrief(w).first.ally,null);
  const left=w.pending.length;if(!cancelled)u.blind=0;
  releaseAt(w,900);
  const d=finish(w);
  assert.equal(d.port.shots,cancelled?0:left);assert.equal(d.port.salvos,cancelled?0:1);
  assert.equal(d.first.ally?.atMs,cancelled?undefined:900);
  assert.equal(d.first.leadMs,null);assert.equal(w.debriefTrace.orders.length,0);
 }
});
test('复盘 · 双方同一步实发没有先后，同一秒内仍能分清 50 毫秒',()=>{
 for(const [seed,delta] of [[1,0],[2,-50],[3,50]]){
  const w=sideDrill(),[blue,red]=w.ships;
  w.seed=seed;
  assert.equal(salvo(w,blue,-1,red),true);assert.equal(salvo(w,red,1,blue),true);
  step(w,20);
  const d=finish(w);
  assert.equal(d.first.leadMs,delta);
  assert.match(panel(w),delta===0?/同时开火/:delta>0?/我方早 0.05 秒/:/敌方早 0.05 秒/);
 }
});
test('复盘 · 一舰两舷按实发配对，恰好两秒算一次，多一步即超窗',()=>{
 for(const gap of [0,2000,2050]){
  const w=sideDrill('kite',2),[u,a,b]=w.ships;
  assert.ok(salvo(w,u,-1,a));
  if(!gap)assert.ok(salvo(w,u,1,b));
  releaseAt(w,750);
  if(gap){assert.ok(salvo(w,u,1,b));releaseAt(w,750+gap)}
  const d=finish(w);
  assert.equal(d.dual.windowMs,2000);assert.equal(d.dual.count,+(gap<=2000));
  if(d.dual.first)assert.equal(d.dual.first.starboardMs-d.dual.first.portMs,gap);
  assert.equal(d.port.salvos,1);assert.equal(d.starboard.salvos,1);
  assert.equal(d.port.shots,7);assert.equal(d.starboard.shots,7);
 }
});
test('复盘 · 两舰各开一侧不算双舷，额外半轮不重复占用对舷齐射',()=>{
 const w=createBattle({friends:['kite','kite'],enemies:['regent','regent'],seed,ai:'cadet',reefs:[],
  deployment:[idle,{...idle,x:200},{...idle,z:-215},{...idle,x:200,z:215}]});
 const [one,two,left,right]=w.ships;
 assert.ok(salvo(w,one,-1,left));assert.ok(salvo(w,two,1,right));releaseAt(w,900);
 assert.equal(finish(w).dual.count,0);
 const extra=sideDrill('regent',2),[u,l,r]=extra.ships;
 assert.ok(salvo(extra,u,-1,l));assert.ok(salvo(extra,u,-1,l,true));assert.ok(salvo(extra,u,1,r));
 const total=extra.pending.length;releaseAt(extra,1300);
 const d=finish(extra);
 assert.equal(d.port.salvos,2);assert.equal(d.starboard.salvos,1);
 assert.equal(d.dual.count,1);assert.equal(d.port.shots+d.starboard.shots,total);
});
test('复盘 · 混装按实际首发舷的射界记录，命中与装备、船体损伤分开',()=>{
 const hull=fitting(fitting(vessel('kite',67),0,1,-1),0,2,1);
 for(const [id,side,arc] of [[2,-1,27],[3,1,42]]){
  const w=sideDrill(hull,2);
  assert.equal(order(w,[1],'fire',{target:id}),'');step(w,80);
  const d=finish(w),bank=side===-1?d.port:d.starboard;
  assert.equal(d.first.ally.side,side);assert.equal(d.first.ally.arc,arc);
  assert.equal(bank.shots,w.ships[0].score.shots);
  assert.equal(bank.hits,w.ships[0].score.hits);assert.ok(bank.hits>0&&bank.hits<=bank.shots);
 }
});

// Only a genuine side discharge enters the attribution table. For these
// fixtures the collision itself is controlled to isolate armour and damage.
function liveRound(){
 const w=sideDrill('kite',2);
 assert.equal(order(w,[1],'fire',{target:2}),'');step(w,16);
 assert.ok(w.shots.length);
 return w;
}
test('复盘 · 纵贯以实际连续伤及的舱位为准，过量火力不虚增舱数',()=>{
 const trace={normal:0,side:1,incidence:1,length:160,from:-50,df:1};
 for(const low of [false,true]){
  const w=liveRound(),t=w.ships[1],shot=w.shots[0];
  if(low)t.hull=.1;
  shot.power=42;
  strike(w,shot,t,trace,t);
  const d=finish(w);
  assert.ok(w.ships[0].score.crossed>0);
  assert.equal(d.port.hits,1);
  assert.equal(d.rakes.count,low?0:1);
  if(!low){
   assert.ok(d.rakes.best.parts>=3);
   assert.equal(Math.abs(d.rakes.best.to-d.rakes.best.from)+1,d.rakes.best.parts);
   assert.match(panel(w),/debriefSketch/);
  }else assert.equal(d.rakes.best,null);
 }
});
test('复盘 · 跳弹、友伤、舰外武器不归到直接命中的舷炮',()=>{
 const w=liveRound(),enemy=w.ships[1],shot=w.shots[0];
 const trace={normal:0,side:1,incidence:1,length:12,from:0,df:0};
 const ally=w.ships[2];ally.team=0;
 strike(w,shot,ally,trace,ally);assert.ok(ally.hull<ally.startHull);
 assert.equal(summarizeDebrief(w).port.hits,0);
 Object.assign(shot,{team:1,owner:enemy.id,bounced:true});
 strike(w,shot,ally,trace,ally);
 const untracked=projectile(w,w.ships[0],{x:0,z:0},4,0,211,170,'solid',25,{rampart:1});
 strike(w,untracked,enemy,trace,enemy);
 assert.ok(enemy.hull<enemy.startHull);
 const d=finish(w);assert.equal(d.port.hits,0);assert.equal(d.bow.hits,0);
});
test('复盘 · 同一弹重复处理不重记，有效命中的炮弹不能超过实际出膛数',()=>{
 const w=liveRound(),enemy=w.ships[1],shot=w.shots[0];
 for(let i=0;i<2;i++)strike(w,shot,enemy,{normal:0,side:1,incidence:1,length:12,from:0,df:0},enemy);
 assert.equal(summarizeDebrief(w).port.hits,1);
 for(let i=0;i<90;i++)advanceShots(w,STEP);
 assert.equal(Object.keys(w.debriefTrace.air).length,0);
 const d=finish(w);assert.ok(d.port.hits<=d.port.shots);
});
test('复盘 · 贯星一发连穿三舰，蝠鲼双炮保留实发方向与炮座限位',()=>{
 for(const [type,bearing,arc,shots,contacts] of [['lance',0,12,1,3],['manta',16,24,2,2]]){
  const w=bowDrill(type,3,bearing);
  assert.equal(order(w,[1],'skill',{target:2}),'');
  const wait=type==='lance'?24:10;step(w,wait);
  assert.equal(summarizeDebrief(w).bow.shots,0);
  tick(w);
  const actual=(w.shots[0].h-w.ships[0].h)/D;
  step(w,100);const d=finish(w);
  assert.equal(d.bow.shots,shots);assert.equal(d.bow.hits,shots);
  assert.equal(d.bow.contacts,contacts);assert.equal(d.bow.first.arc,arc);
  assert.equal(d.bow.first.atMs,(wait+1)*50);
  assert.ok(Math.abs(actual-d.bow.first.offset)<=.051);
  assert.equal(d.first.ally,null);assert.equal(d.port.shots+d.starboard.shots,0);
  assert.equal(d.dual.count,0);
  assert.match(panel(w),/舰艏炮首发方向/);assert.match(panel(w),/debriefFold/);
  assert.doesNotMatch(panel(w),/抢横位|必须转舵|未达标|失分/);
 }
 const miss=bowDrill('lance');assert.equal(device(miss,miss.ships[0],miss.ships[1]),'');
 miss.ships[1].z=140;step(miss,100);
 const d=finish(miss);assert.equal(d.bow.shots,1);assert.equal(d.bow.hits,0);
});
test('复盘 · 同船同装备从四个方向接敌，各方只记录能够打出的那一组炮',()=>{
 for(const type of ['manta','lance'])for(const bearing of ['bow','line','cross','exposed']){
  const spec=practiceSpec({...SCENARIOS[0],friends:[type],enemies:['regent'],bearing,seed});
  const w=createBattle(spec),forward=bearing==='bow'||bearing==='exposed';
  const reply=bearing==='line'||bearing==='exposed';
  assert.equal(order(w,[1],'skill',{target:w.priority})==='',forward);
  assert.equal(order(w,[1],'fire',{target:w.priority})==='',!forward);
  step(w,70);
  const d=finish(w);
  assert.equal(!!d.first.ally,!forward);assert.equal(!!d.first.enemy,reply);
  assert.equal(d.first.leadMs!==null,bearing==='line');
  assert.equal(d.bow.shots,forward?(type==='lance'?1:2):0);
  assert.equal(d.bow.hits>0,forward);assert.equal(d.port.hits>0,!forward);
  assert.equal(d.starboard.shots,0);assert.equal(d.dual.count,0);
  assert.doesNotMatch(panel(w),/抢横位|必须转舵|未达标|失分/);
  assert.deepEqual(report(replay(spec,w.commands,w.tick)).debrief,d);
 }
});
test('复盘 · 演练途中查看不会提前结战，飞行中的艏炮续打后才取得命中记录',()=>{
 const spec=practiceSpec({...SCENARIOS[0],friends:['lance'],enemies:['regent'],bearing:'bow',seed});
 const w=createBattle(spec);
 assert.equal(order(w,[1],'skill',{target:w.priority}),'');step(w,26);
 const before=structuredClone(w),mid={...battleReport(w),preview:true,name:w.name};
 const body=debriefPanel(mid);
 assert.deepEqual(w,before);assert.equal(w.outcome,null);
 assert.equal(mid.debrief.bow.shots,1);assert.equal(mid.debrief.bow.hits,0);
 assert.match(body,/演练中/);assert.match(body,/开战 → 当前/);
 assert.doesNotMatch(body,/开战 → 结束|战斗结束/);
 step(w,44);const d=finish(w);
 assert.equal(d.bow.hits,1);assert.equal(mid.debrief.bow.hits,0);
 assert.equal(order(w,[],'retreat'),'');
 step(w,Math.ceil(w.limit/STEP)+1);assert.ok(w.outcome);
 assert.match(panel(w),/开战 → 结束/);
 assert.deepEqual(w.outcome,replay(spec,w.commands,w.tick).outcome);
});
test('复盘 · 混编双向射击各自分炮型，敌舰艏炮不会计入我方命中与纵贯',()=>{
 for(const ours of [true,false]){
  const opposing=[0,200].map(z=>({...idle,x:248,z,h:Math.PI,holdHeading:Math.PI}));
  const w=createBattle({friends:['lance','manta'],enemies:['lance','manta'],ai:'cadet',seed,reefs:[],
   deployment:[idle,{...idle,z:200},...opposing]});
  for(const [i,j] of [[0,2],[1,3],[2,0],[3,1]]){
   if(ours||i>=2)assert.equal(device(w,w.ships[i],w.ships[j]),'');
  }
  step(w,120);const d=finish(w);
  for(const record of ours?[d.bow,d.enemyBow]:[d.enemyBow]){
   assert.equal(record.shots,3);assert.equal(record.hits,3);
   assert.deepEqual(record.types.map(r=>[r.arc,r.shots,r.hits]),[[24,2,2],[12,1,1]]);
  }
  assert.equal(d.port.shots+d.starboard.shots,0);
  if(!ours){assert.equal(d.bow.hits,0);assert.equal(d.rakes.count,0)}
  assert.match(panel(w),/敌方舰艏炮/);assert.match(panel(w),/分炮型/);
  const detached=summarizeDebrief(w);detached.enemyBow.types[0].shots=900;
  assert.deepEqual(summarizeDebrief(w),d);
  assert.equal(d.rakes.count,w.ships.slice(0,2).reduce((v,u)=>v+u.score.crossed,0));
 }
});
test('复盘 · 臼炮和舰载火箭实弹入水，一发伤多舰分开统计，航空投弹保持独立',()=>{
 for(const [type,n] of [['mortar',1],['organ',12],['osprey',3]]){
  const spec={seed,friends:[type],enemies:['regent','swift'],reefs:[],ai:'cadet',
   deployment:[idle,{...idle,x:320},{...idle,x:320,z:40}]};
  const w=createBattle(spec);
  assert.equal(order(w,[1],'skill',{target:2}),'');
  assert.equal(summarizeDebrief(w).barrage,undefined);
  step(w,30);
  const preview=summarizeDebrief(w);
  if(type!=='osprey'){
   assert.equal(preview.barrage[0].shots,n);
   assert.equal(preview.barrage[0].hits,0);
  }
  step(w,170);const d=finish(w);
  assert.equal(w.ships[0].score.shots,n);assert.ok(w.ships[0].score.hits>n);
  assert.equal(d.bow.shots,0);assert.equal(d.port.shots+d.starboard.shots,0);
  assert.equal(d.rakes.count,0);assert.equal(d.dual.count,0);
  assert.deepEqual(report(replay(spec,w.commands,w.tick)),report(w));
  if(type==='osprey'){
   assert.equal(d.barrage,undefined);assert.match(panel(w),/滑翔轰炸/);
   assert.doesNotMatch(panel(w),/高角臼炮|管风琴火箭/);continue;
  }
  const [m]=d.barrage;
  assert.equal(m.team,0);assert.equal(m.device,type);assert.equal(m.shots,n);
  assert.equal(m.hits,n);assert.equal(m.contacts,w.ships[0].score.hits);assert.equal(m.mostTargets,2);
  assert.equal(preview.barrage[0].hits,0);
  assert.ok(panel(w).includes(`爆炸命中 <b>${m.hits}</b> 发`));
  assert.ok(panel(w).includes(`伤及 <b>${m.contacts}</b> 艘次`));
  if(type==='mortar'){
   assert.equal(m.first.arc,79);assert.match(panel(w),/臼炮首发方向/);
   assert.equal(m.contacts,2);assert.equal(m.hits,1);
  }else{
   assert.equal(m.first.arc,undefined);assert.doesNotMatch(panel(w),/首发方向/);
  }
  const copy=summarizeDebrief(w);
  copy.barrage[0].first.name='测试';copy.barrage[0].contacts=0;
  assert.deepEqual(summarizeDebrief(w),d);
 }
});
test('复盘 · 曲射炮撤销、脱靶、友伤和敌方来弹不冒充我方命中',()=>{
 for(const mode of ['withdraw','friend','miss','enemy']){
  const enemy=mode==='enemy';
  const w=createBattle({seed,friends:['mortar'],enemies:['mortar'],reefs:[],ai:'cadet',
   deployment:[idle,{...idle,x:360,h:Math.PI,holdHeading:Math.PI}]});
  const gun=w.ships[+enemy],target=w.ships[+!enemy];
  assert.equal(device(w,gun,target),'');
  if(mode==='withdraw'){step(w,10);assert.equal(finish(w).barrage,undefined);continue}
  step(w,24);
  if(mode==='friend')target.team=gun.team;
  if(mode==='miss')target.z=150;
  // Isolate the area-damage step even when changing the target's allegiance
  // would otherwise end the scenario on the next victory check.
  for(let i=0;i<100;i++)advanceShots(w,STEP);
  const d=finish(w),[b]=d.barrage;
  assert.equal(b.team,+enemy);assert.equal(b.hits,+enemy);assert.equal(b.contacts,+enemy);
  assert.equal(target.hull<target.startHull,mode!=='miss');
  assert.equal(d.bow.shots+d.port.shots+d.starboard.shots,0);
  if(enemy)assert.match(panel(w),/敌方高角臼炮/);
  assert.equal(Object.keys(w.debriefTrace.air).length,0);
 }
});

test('复盘 · 俘获、护送与冲角启用分别采用任务目标、目标舰况和已确认行动',()=>{
 const capture=createBattle({seed,friends:['winch'],enemies:['freight'],reefs:[],goal:'capture',ai:'cadet',
  deployment:[idle,{...idle,x:150}]});
 assert.ok(registerBoard(capture,capture.ships[0],capture.ships[1],2,true));step(capture,1);
 const won=finish(capture);
 assert.equal(won.goal,'capture');assert.equal(won.objective.status,'prize');
 assert.equal(won.fleet.boarded,1);assert.equal(won.first.ally,null);
 assert.match(panel(capture),/接管 1 艘/);assert.match(panel(capture),/迫使目标降旗/);
 const guard=createBattle({...SCENARIOS.find(q=>q.id==='convoy'),seed});
 const saved=finish(guard);
 assert.equal(saved.objective.id,guard.flag);assert.equal(saved.objective.remaining,Math.round(guard.ships[0].hull));
 assert.match(panel(guard),/护送领航船/);
 const ram=bowDrill('bastion');
 assert.equal(order(ram,[1],'skill'),'');step(ram,10);
 const data=finish(ram);
 assert.equal(data.fleet.featured.casts,1);assert.equal(data.bow.shots,0);
 assert.match(panel(ram),/撞角突进/);assert.match(panel(ram),/舰技启动 1 次 · G 撞角突进/);
});

test('复盘 · 首航跨保存、命令重演、真实结算和历史战报只写一次',()=>{
 const c=opening(),spec=c.battle.spec,w=createBattle(spec);
 assert.equal(w.contact,'lesson');
 assert.equal(order(w,[1],'fire'),'');
 step(w,3);
 // Save mid-salvo. Only the replay inputs, never the observer, go into battle.record.
 c.battle.record={at:w.tick,commands:copy(w.commands),selection:[1],target:0,bridge:true,rate:1,view:[0,0,0,1,900]};
 const raw=serialized(c);assert.ok(!raw.includes('debriefTrace'));
 const fresh=parseArchive(raw),record=fresh.battle.record;
 const resumed=replay(fresh.battle.spec,record.commands,record.at);
 for(const obj of [w,resumed])auto(obj);
 assert.deepEqual(w.outcome,resumed.outcome);
 assert.deepEqual(replay(spec,w.commands,w.tick).outcome,w.outcome);
 assert.ok(w.outcome.debrief.port.shots+w.outcome.debrief.starboard.shots>0);
 assert.equal(settle(c,w.outcome),'');assert.equal(settle(fresh,resumed.outcome),'');
 assert.deepEqual(c.reportBattle.debrief,w.outcome.debrief);
 const body=serialized(c);assert.ok(!body.includes('debriefTrace'));
 const saved=parseArchive(body);assert.equal(saved.memories.length,1);
 assert.deepEqual(saved.memories[0].debrief,w.outcome.debrief);
 const prev=copy(saved);
 assert.ok(settle(saved,w.outcome));assert.deepEqual(copy(saved),prev);
 assert.equal(debriefPanel(saved.memories[0]),debriefPanel(fresh.reportBattle));
});
test('复盘 · 教学、新 13 舰与旧 22 舰演练全程托管，重复读摘要与中间态恢复无副作用',()=>{
 for(const source of [LEGACY_STRAIT,...SCENARIOS.filter(q=>['training','strait'].includes(q.id))]){
  const spec={...source,seed},w=createBattle(spec);
  assert.equal(w.ships.length,source.id==='training'?4:source===LEGACY_STRAIT?22:13);
  assert.equal(order(w,w.ships.filter(s=>!s.team).map(s=>s.id),'auto',{value:true}),'');
  while(w.tick<1600&&!w.outcome&&!w.shots.some(s=>s.team===0&&s.side))tick(w);
  assert.ok(w.shots.some(s=>s.team===0&&s.side));
  const resumed=copy(w);
  step(w,15000);step(resumed,15000);
  const d=finish(w);assert.deepEqual(d,finish(resumed));
  assert.deepEqual(w.outcome,replay(spec,w.commands,w.tick).outcome);
  assert.ok(d.first.ally&&d.first.enemy);
  assert.ok(d.port.hits<=d.port.shots&&d.starboard.hits<=d.starboard.shots);
  const snapshot=copy(w);
  const temp=summarizeDebrief(w);temp.port.shots=0;temp.first.ally.name='不应回写';
  if(temp.rakes.best)temp.rakes.best.parts=0;
  assert.deepEqual(summarizeDebrief(w),d);assert.deepEqual(copy(w),snapshot);
  assert.ok(Buffer.byteLength(JSON.stringify(d))<4096);
  assert.equal(copy(d).version,1);
 }
});
test('复盘 · 舰名与报告标题均转义，超长名称不会扩大摘要或添加操作按钮',()=>{
 const w=sideDrill('kite',2);
 const attack='<img src=x>"\'&';
 w.ships.forEach(u=>{u.name=attack+'海'.repeat(2000)});
 assert.equal(order(w,[1],'fire'),'');step(w,80);
 const d=finish(w);
 assert.ok(Buffer.byteLength(JSON.stringify(d))<4096);
 const html=debriefPanel({...report(w),name:attack,reason:attack});
 assert.match(html,/&lt;img src=x&gt;&quot;&#39;&amp;/);
 assert.ok(!html.includes('<img'));assert.equal((html.match(/data-act=/g)||[]).length,1);
 assert.equal((html.match(/data-act="back"/g)||[]).length,1);
 assert.deepEqual(copy(d),d);
});
test('复盘 · 独立进程移除全部观察调用后，各步随机数、事件、完整抽样战场和战果一致',()=>{
 const probe=fileURLToPath(new URL('../qa/debrief/compare.mjs',import.meta.url));
 const run=args=>{
  const p=spawnSync(process.execPath,[probe,...args],{encoding:'utf8',timeout:120000});
  assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout);
 };
 const muted=run(['--plain','--mounts']),observed=run(['--mounts']);
 assert.notEqual(muted.guns,observed.guns);assert.equal(muted.source,observed.source);
 assert.equal(observed.rows.length,10);
 assert.deepEqual(observed.rows,muted.rows);
});
