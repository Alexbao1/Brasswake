import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,order,replay,step,checkVictory,battleReport} from '../src/sim/battle.js';
import {STEP,defeat,spotted,zone,harm} from '../src/sim/world.js';
import {WITHDRAW,withdrawalLine} from '../src/sim/navalWithdrawal.js';
import {changeBridge} from '../src/sim/officers.js';
import {approach} from '../tools/naval-trials.mjs';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {settle} from '../src/game/campaign.js';
import {dist} from '../src/math.js';

const idle={x:0,z:0,h:0,speed:0,guide:0,hold:true,holdHeading:0,path:[],fireAtWill:false,autoOrders:false,auto:false};
const fixture=(crew=true,more={})=>({rules:6,ai:'cadet',friends:['kite','swift','kite'],enemies:['freight'],
 seed:26743,wind:0,reefs:[],officers:crew?{v:1,posts:[]}:undefined,
 deployment:[idle,{...idle,x:-100,z:85},{...idle,x:-100,z:-85},{...idle,x:-920}],...more});
const recall=w=>assert.equal(order(w,[],'retreat'),'');
const isolated=()=>{
 const w=createBattle(fixture(false));
 recall(w);w.withdrawal.auto=false;
 const [f,a,b,t]=w.ships;
 f.x=190;a.x=90;b.x=-10;
 return {w,f,a,b,t};
};

test('撤离令 · 3~5 版战局沿用即时旧战报，新战局下令与到达分开',()=>{
 for(const rules of [3,4,5]){
  const w=createBattle(fixture(false,{rules}));
  recall(w);assert.equal(w.outcome.reason,'主动撤离');assert.equal(w.tick,0);
 }
 for(const crew of [false,true]){
  const s=fixture(crew),w=createBattle(s);
  recall(w);
  assert.equal(w.outcome,null);assert.equal(w.commands.length,1);
  assert.equal(w.withdrawal.travel,0);assert.ok(w.ships[0].path.length);
  if(crew){
   assert.equal(w.withdrawal.recalled.length,2);assert.match(withdrawalLine(w),/等候回旗/);
   assert.ok(w.ships.slice(1,3).every(u=>u.watch.pending?.tactic==='rear'&&u.watch.tactic!=='rear'));
  }
  const before=structuredClone(w);
  assert.match(order(w,[],'retreat'),/已下达/);assert.deepEqual(w,before);
  step(w,120);assert.equal(w.outcome,null);
  if(crew)assert.ok(w.ships.slice(1,3).every(u=>u.watch.tactic==='rear'&&!u.watch.pending));
  assert.deepEqual(replay(s,w.commands,w.tick),w);
  step(w,3600);
  assert.equal(w.outcome?.won,false);assert.match(w.outcome?.reason||'',/已收拢/);
  assert.ok(w.withdrawal.travel>=WITHDRAW.travel);assert.equal(w.withdrawal.stragglers,0);
  assert.ok(w.withdrawal.clear>=WITHDRAW.quiet/STEP);
  assert.deepEqual(replay(s,w.commands,w.tick),w);
 }
});
test('撤离令 · 自动领航时撤销恢复原车钟而非瞬间恢复船速，手动再接管则保留新挡位',()=>{
 for(const gear of [-1,0,1,2,3]){
  const s=fixture(),w=createBattle(s),f=w.ships[0];
  assert.equal(order(w,[1],'gear',{value:gear}),'');
  const throttle=f.throttle;
  recall(w);step(w,50);
  const now={speed:f.speed,shaft:f.shaft,wheel:f.wheel,h:f.h};
  assert.ok(f.speed>0);
  assert.equal(order(w,[],'retreat',{cancel:true}),'');
  assert.equal(f.throttle,throttle);assert.equal(f.helm,0);
  assert.deepEqual({speed:f.speed,shaft:f.shaft,wheel:f.wheel,h:f.h},now);
  assert.deepEqual(f.path,[]);assert.equal(f.auto,false);
  recall(w);step(w,5);
  assert.equal(order(w,[1],'gear',{value:1}),'');
  assert.equal(order(w,[],'retreat',{cancel:true}),'');
  assert.equal(f.throttle,.35);
  assert.deepEqual(replay(s,w.commands,w.tick),w);
 }
});
test('撤离令 · 手动停车不替玩家偷跑，取消后不复活航线或抹掉更晚的旗令',()=>{
 const s=fixture(),w=createBattle(s);
 assert.ok(order(w,[],'retreat',{cancel:true}));recall(w);
 assert.equal(order(w,[1],'gear',{value:0}),'');
 assert.equal(w.withdrawal.auto,false);assert.equal(w.ships[0].path.length,0);
 step(w,240);assert.equal(w.withdrawal.travel,0);assert.equal(w.outcome,null);
 assert.equal(order(w,[1],'pennant',{ship:2,tactic:'strike'}),'');
 assert.equal(order(w,[],'retreat',{cancel:true}),'');assert.equal(w.withdrawal,undefined);
 step(w,120);
 assert.equal(w.ships[1].watch.tactic,'strike');assert.equal(w.ships[2].watch.tactic,'guard');
 assert.equal(w.ships[0].speed,0);
 assert.deepEqual(replay(s,w.commands,w.tick),w);
});
test('撤离令 · 每个实际时步最多计一次安全，受到新伤要从头脱离',()=>{
 const {w,f,t}=isolated();
 for(let i=0;i<500;i++)checkVictory(w);
 assert.equal(w.withdrawal.clear,1);assert.equal(w.outcome,null);
 const wait=WITHDRAW.quiet/STEP;
 for(let i=1;i<wait-1;i++){w.tick++;checkVictory(w)}
 assert.equal(w.outcome,null);
 w.tick++;harm(w,t,f,1);checkVictory(w);
 assert.equal(w.withdrawal.reason,'fire');assert.equal(w.withdrawal.clear,0);
 for(let i=0;i<wait-1;i++){w.tick++;checkVictory(w)}
 assert.equal(w.outcome,null);w.tick++;checkVictory(w);
 assert.match(w.outcome.reason,/脱离/);
});
test('撤离令 · 分散、阻隔、缆索、战斗缠斗和在途旗令都阻止清场',()=>{
 const {w,f,a,b,t}=isolated();
 const check=expected=>{
  w.tick++;checkVictory(w);assert.equal(w.withdrawal.reason,expected);assert.equal(w.outcome,null);
  if(expected!=='clear')assert.equal(w.withdrawal.clear,0);
 };
 b.x=-520;check('rally');assert.equal(w.withdrawal.stragglers,1);
 b.x=-10;check('clear');
 Object.assign(a,{x:f.x-246,z:0});Object.assign(b,{x:f.x-488,z:0});
 assert.ok(dist(f,b)>WITHDRAW.chain);check('clear');
 w.reefs.push({x:b.x+121,z:0,r:49});check('rally');w.reefs=[];
 w.cables.push({owner:4,target:b.id,phase:'bound'});check('cable');w.cables=[];
 b.coiled=3;check('cable');b.coiled=0;
 t.x=b.x-205;check('pursuit');
 zone(w,'smoke',{x:b.x-102,z:0},29,8,a);check('clear');
 t.x=b.x-103;check('pursuit');t.x=-1000;w.zones=[];
 b.watch={pending:{tactic:'rear'},tactic:'strike'};check('signals');
 b.watch.pending=null;check('recall');b.watch.tactic='focus';check('recall');
 b.watch.tactic='rear';check('clear');
});
test('撤离令 · 自动领航不读取未发现的追兵坐标，旗舰交接后重计航程',()=>{
 const s=fixture(),w=createBattle(s),t=w.ships.at(-1);
 t.x=300;t.z=0;
 zone(w,'smoke',{x:130,z:0},105,12,w.ships[0]);
 const other=structuredClone(w);other.ships.at(-1).z=68;
 for(const q of [w,other]){assert.equal(spotted(q,q.ships.at(-1)),false);recall(q)}
 assert.deepEqual(w.withdrawal.destination,other.withdrawal.destination);
 w.withdrawal.clear=77;w.withdrawal.travel=187;
 defeat(w,w.ships[0],null);changeBridge(w);checkVictory(w);
 assert.equal(w.officers.flag,2);assert.equal(w.withdrawal.flag,2);
 assert.equal(w.withdrawal.travel,0);assert.equal(w.withdrawal.clear,0);assert.ok(w.ships[1].path.length);
});
test('撤离令 · 仍处理真实任务，敌方先投降则结算胜利，护送舰遇难则撤离失败',()=>{
 for(const goal of ['guard','rout']){
  const w=createBattle(fixture(false,{goal}));
  recall(w);defeat(w,goal==='guard'?w.ships[0]:w.ships.at(-1));checkVictory(w);
  assert.equal(w.outcome.won,goal==='rout');
  assert.match(w.outcome.reason,goal==='guard'?/护送目标/:/敌舰全部/);
 }
});
test('生涯档 · 实战撤离的在途回旗、按键与中途接管可重放，撤离战报只结算一次',()=>{
 const c=approach({mission:0,azimuth:.88,h:-2,form:'screen',range:340}),s=c.battle.spec;
 const w=createBattle(s);
 recall(w);step(w,8);assert.ok(w.ships.some(u=>u.watch?.pending));
 order(w,[1],'helm',{value:1});step(w,16);order(w,[1],'helm',{value:0});step(w,7);
 assert.equal(w.withdrawal.auto,false);
 c.battle.record={at:w.tick,commands:structuredClone(w.commands),bridge:true,selection:[1],rate:.5};
 const saved=parseArchive(serialized(c));
 const {spec,record}=saved.battle,again=replay(spec,record.commands,record.at);
 assert.deepEqual(battleReport(again),battleReport(w));assert.deepEqual(again.withdrawal,w.withdrawal);
 for(const q of [w,again]){
  assert.equal(order(q,[],'retreat',{cancel:true}),'');recall(q);step(q,q.limit/STEP+1);
  assert.ok(q.outcome);
 }
 assert.deepEqual(w.outcome,again.outcome);assert.deepEqual(w.outcome,replay(s,w.commands,w.tick).outcome);
 assert.equal(settle(c,w.outcome),'');assert.equal(settle(saved,again.outcome),'');
 assert.equal(c.memories.length,1);assert.equal(c.battle,null);assert.equal(c.cruise.underway,true);
 const copy=structuredClone(c);assert.ok(settle(c,w.outcome));assert.deepEqual(c,copy);
 assert.equal(c.credits,saved.credits);assert.equal(c.day,saved.day);assert.deepEqual(c.fleet,saved.fleet);
});
