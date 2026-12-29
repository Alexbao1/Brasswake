import test from 'node:test';
import assert from 'node:assert/strict';
import {SCENARIOS,createBattle,step,order,replay} from '../src/sim/battle.js';
import {practiceSpec,BATTLE_RULES} from '../src/game/battleRules.js';
import {STEP,defeat,clearOfWater} from '../src/sim/world.js';
import {collide} from '../src/sim/helm.js';
import {lossOf} from '../src/view/battleWrecks.js';

// Captured on the pre-change fixed-step kernel. Include RNG, event and
// entity counters so equal end coordinates alone cannot hide a replay drift.
const tracks=[
 [209.407012,160.381431,0,357.176101,290,356.725767,460],
 [204.832974,160.382229,0,357.106701,290,356.710925,460],
 [204.836102,160.382228,0,357.106744,290,356.710933,460]
];
test('规则 1 至 9 · 改动前固定首炮的轨迹、射击结果及随机进度',()=>{
 for(let rules=1;rules<=9;rules++){
  const spec=practiceSpec({...SCENARIOS[0],friends:['kite','swift'],enemies:['kite','freight'],
   bearing:'line',seed:23001,rules});
  const w=createBattle(spec);
  assert.equal(order(w,[1],'fire'),'');step(w,350);
  const u=w.ships[0],path=[u.x,u.z,u.h,...w.ships.map(b=>b.hull)];
  assert.deepEqual([w.tick,w.seed,w.event,w.entity],[350,1659290983,65,31]);
  assert.deepEqual(path.map(n=>+n.toFixed(6)),tracks[rules<6?0:rules===6?1:2]);
  assert.deepEqual(replay(spec,w.commands,350),w);
 }
});

const start={z:0,x:0,h:0,speed:11,shaft:11,guide:0,hold:false,path:[],auto:false,autoOrders:false,fireAtWill:false};
const approach=rules=>({rules,seed:756,ai:'cadet',friends:['kite','swift'],enemies:['freight'],reefs:[],
 deployment:[start,{...start,x:57,h:Math.PI},{...start,x:670,z:950}]});
function touch(w,closing=22,lateral=0){
 const [u,v]=w.ships;
 Object.assign(u,{x:0,z:0,h:0,vx:closing/2,vz:lateral,speed:closing/2});
 Object.assign(v,{x:(u.s.length+v.s.length)*.45,z:0,h:Math.PI,vx:-closing/2,vz:-lateral,speed:closing/2});
 collide(w,STEP);return [u,v];
}
test('规则 1 至 13 · 早期友舰相撞仍分离，规则 9 起迎头碰撞同时伤及两船，不授予击杀',()=>{
 assert.equal(BATTLE_RULES,13);
 for(let rules=1;rules<=BATTLE_RULES;rules++){
  const w=createBattle(approach(rules)),[u,v]=touch(w);
  assert.ok(u.x<0&&v.x>(u.s.length+v.s.length)*.45);
  assert.deepEqual([u.speed,v.speed].map(v=>+v.toFixed(3)),[7.821,7.821]);
  if(rules<9){
   assert.deepEqual([u.hull,v.hull,w.event],[510,290,0]);continue;
  }
  const expected=rules===9?[428.141,208.141]:[303.208,83.208];
  assert.deepEqual([u.hull,v.hull].map(v=>+v.toFixed(3)),expected);
  assert.ok(v.hull/v.s.hp<u.hull/u.s.hp);
  assert.ok(u.parts[4]<1&&v.parts[4]<1);
  assert.ok(w.events[0].friendly&&w.events[0].closing===22);
  assert.match(w.journal.at(-1).message,/友舰相撞/);
  const pre=[u.hull,v.hull,w.event];touch(w);
  assert.deepEqual([u.hull,v.hull,w.event],pre);
  // Rule 9 locks only the contact pair. From 10 the helm also gets
  // a warning timer. Repeated damage is still locked per pair.
  assert.equal(w.hullImpacts['1:2'],3.2);
  assert.deepEqual([u.ramWait,v.ramWait],rules===9?[0,0]:[3.2,3.2]);
  w.time+=3.4;v.hull=2;touch(w);
  assert.ok(v.disabled);assert.equal(v.defeat,'disabled');
  assert.equal(u.score.kills+u.score.damage+v.score.kills+v.score.damage,0);
 }
});
test('实船逐步接触 · 同步输入、碰撞一次、回放同帧一致',()=>{
 const spec=approach(9),w=createBattle(spec);
 assert.equal(order(w,[1,2],'gear',{value:3}),'');
 step(w,3);assert.equal(w.event,0);
 step(w);assert.equal(w.events[0].kind,'crash');assert.equal(w.events[0].t,.2);
 assert.ok(w.ships[0].slideX<0&&w.ships[1].slideX>0);
 step(w,38);
 const log=JSON.parse(JSON.stringify(w.commands));
 assert.deepEqual(replay(JSON.parse(JSON.stringify(spec)),log,w.tick),w);
 assert.equal(w.events.filter(e=>e.kind==='crash').length,1);
 const before=replay({...spec,rules:8},log,w.tick);
 assert.equal(before.ships[1].hull,290);
 assert.ok(w.ships[1].hull<230);
});
test('贴舷、切向掠过、相互远离和分层潜航都不会按总航速误伤',()=>{
 for(const normal of [-20,0,2.5,4.4]){
  const w=createBattle(approach(9)),[u,v]=touch(w,normal,17);
  assert.deepEqual([u.hull,v.hull,w.event],[510,290,0]);
 }
 const w=createBattle({...approach(9),friends:['kite','diver']});
 w.ships[1].deployment=1;
 const [a,b]=touch(w);assert.equal(w.event,0);assert.equal(a.x,0);assert.equal(b.hull,b.s.hp);
});
test('船身转动与倒车 · 外扫的艏部能撞到僚舰，反向离开无损，艉部受撞同样减速',()=>{
 for(const rudder of [.36,-.36]){
  const w=createBattle(approach(9)),[u,v]=w.ships;
  Object.assign(u,{speed:0,vx:0,vz:0,rudder});
  Object.assign(v,{x:u.s.length*.36,z:u.s.beam*.48+v.s.length*.473-.08,h:Math.PI*.5,speed:0,vx:0,vz:0});
  collide(w,STEP);
  assert.equal(w.events.length,rudder>0?1:0);
  if(rudder>0)assert.ok(Math.abs(w.events[0].closing-u.s.length*.36*rudder)<1e-8);
 }
 const w=createBattle(approach(9)),[u,v]=w.ships;
 Object.assign(u,{vx:-8,speed:-8});Object.assign(v,{x:-(u.s.length+v.s.length)*.47,h:0,speed:0});
 collide(w,STEP);assert.ok(u.parts[0]<1&&v.parts[4]<1);assert.ok(u.speed<0&&u.speed>-8);
});
test('友舰、残骸和临时退场 · 仅实体仍在水面时生效，俘获不计重复伤害',()=>{
 for(const reason of ['prize','disabled','escaped']){
  const w=createBattle(approach(9)),[a,b]=w.ships;defeat(w,b,null,reason);
  const hp=b.hull;touch(w);
  assert.equal(a.hull<a.s.hp,reason!=='escaped');
  assert.equal(b.hull,hp);
  const mine=a.hull;w.time=15.1;
  assert.ok(clearOfWater(w,b));touch(w);assert.equal(a.hull,mine);
  assert.equal(a.score.kills,0);
 }
});
test('触礁 · 倒车伤艉，侧移伤舯，擦过岩壁不会误伤艏部',()=>{
 for(const [d,z,vx,vz,part] of [[-1,0,-8,0,0],[0,1,0,10,2],[1,0,0,13,-1]]){
  const w=createBattle(approach(9)),[u,v]=w.ships;
  v.x=230;Object.assign(u,{speed:vx,vx,vz});
  w.reefs=[{r:20,x:d*(u.s.length*.473+19.92),z:z*(u.s.beam*.48+19.92)}];
  collide(w,STEP);assert.equal(u.parts.findIndex(p=>p<1),part);
  assert.equal(w.events.length,part===-1?0:1);
  if(part!==-1){assert.ok(w.events[0].reef);assert.equal(w.events[0].hitA+u.hull,u.s.hp)}
 }
});
test('舱段与救助能力区分漂浮、侧翻、折断、被俘与已撤出',()=>{
 const w=createBattle(approach(9)),[u,v,t]=w.ships;
 assert.equal(lossOf(w,u),'');
 u.hull=0;u.fire=2.3;defeat(w,u,t);
 assert.equal(u.casualty.fire,2.3);assert.equal(u.fire,0);
 assert.equal(lossOf(w,u),'adrift');
 u.parts=[1,.6,.32,.08,1];assert.equal(lossOf(w,u),'capsize');
 u.parts[2]=0;assert.equal(lossOf(w,u),'broken');
 v.device='dawn';assert.equal(lossOf(w,u),'adrift');
 u.defeat='prize';assert.equal(lossOf(w,u),'prize');
 u.defeat='escaped';assert.equal(lossOf(w,u),'');
});
