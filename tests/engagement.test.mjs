import test from 'node:test';
import assert from 'node:assert/strict';
import {SCENARIOS,createBattle,step,order,replay} from '../src/sim/battle.js';
import {navigation} from '../src/sim/helm.js';
import {exposure} from '../src/sim/engagement.js';
import {practiceSpec} from '../src/game/battleRules.js';
import {PI} from '../src/math.js';

const spec=(hull,enemy='lance',rules=3)=>practiceSpec({...SCENARIOS[0],rules,friends:[hull],enemies:[enemy]});
const run=(hull,enemy,rules)=>{
 const s=spec(hull,enemy,rules),w=createBattle(s);
 assert.equal(order(w,[1],'attack',{target:2}),'');
 return w;
};
test('装置交给玩家 · E 保留艏炮射击机会，G 后直到出膛不自动甩开炮线',()=>{
 for(const type of ['lance','manta','mortar']){
  const w=run(type),u=w.ships[0];
  step(w,35);
  assert.equal(u.score.casts,0);assert.equal(u.autoOrders,false);
  assert.equal(order(w,[1],'skill',{target:2}),'');
  step(w,6);assert.match(u.intent,/炮射/);
  step(w,80);assert.ok(u.score.shots>0);assert.ok(u.score.hits>0);
  const r=replay(spec(type),w.commands,w.tick);
  assert.deepEqual(r.ships,w.ships);assert.equal(r.seed,w.seed);
 }
});

test('撞击航线需要速度、来向和足够的船体 · 玩家随时可以改舵或接舷',()=>{
 for(const type of ['auger','bastion']){
  const w=run(type),[u,t]=w.ships;
  step(w,75);assert.match(u.intent,/撞击/);
  assert.ok(Math.abs(u.h)<.21);
  assert.equal(order(w,[1],'sail',{h:PI/2}),'');
  navigation(w,u);assert.equal(u.intent,'保持航向');
  order(w,[1],'attack',{target:2});u.hull=u.s.hp*.28;
  navigation(w,u);assert.doesNotMatch(u.intent,/撞击/);
  u.hull=u.s.hp;t.crew=.21;
  order(w,[1],'board',{target:2});navigation(w,u);assert.match(u.intent,/夺舰/);
 }
});
test('预计还击窗口独立于阵位名称 · 舷炮、正面铳、装填和遮挡分别计算',()=>{
 const w=createBattle(spec('kite')),[u,t]=w.ships;
 const risk=()=>exposure(w,u,t,0,8);
 assert.ok(risk()>.8);t.cool=31;assert.equal(risk(),0);
 t.h=PI/2;assert.ok(risk()>.8);
 t.star=t.port=30;assert.equal(risk(),0);
 t.star=t.port=0;w.reefs=[{x:0,z:0,r:31}];assert.equal(risk(),0);
});
