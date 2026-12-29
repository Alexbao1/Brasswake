import test from 'node:test';
import assert from 'node:assert/strict';
import {TYPES,vessel} from '../src/game/hulls.js';
import {typeName} from '../src/game/shipNames.js';
import {yardTrial} from '../src/game/yardTrial.js';
import {createBattle,step} from '../src/sim/battle.js';

test('试航 · 自有船保留名字和涂装，陪练重名时让出，实船不受损',()=>{
 for(const name of ['夜渡','伴潮','剪浪','满仓','南灯','追风','追风·2']){
  for(const id of [1,2,3,4,13]){
   const own={...vessel('swift',id,name,2),health:.54,division:2,faction:'blackflag'};
   const before=structuredClone(own);
   const spec=yardTrial(own,'squall');
   const battle=createBattle(spec);
   assert.equal(battle.name,'试航 · '+name);
   assert.equal(battle.weather,'squall');
   assert.equal(battle.ships[0].name,name);
   assert.equal(battle.ships[0].faction,own.faction);
   assert.equal(battle.ships[0].paint,own.paint);
   assert.equal(battle.ships[0].hull,battle.ships[0].s.hp);
   assert.equal(new Set(battle.ships.map(s=>s.name)).size,4);
   assert.equal(new Set(battle.ships.map(s=>s.serial)).size,4);
   step(battle,2);
   assert.deepEqual(own,before);
  }
 }
});

test('舰谱 · 48 种船不改试航旗舰、来敌方位或配装，陪练放在右舷并靠舵跟队',()=>{
 for(const type of TYPES){
  const v=vessel(type,0);
  const spec=yardTrial(v,'',true),w=createBattle(spec);
  const old=createBattle({id:'trial',setup:'cross',friends:[v,'swift'],enemies:['swift','freight']});
  const [lead,escort]=w.ships;
  assert.equal(w.name,'试航 · '+typeName(type));
  assert.equal(w.weather,'fair');
  assert.equal(lead.name,v.name);
  assert.equal(escort.name,'伴潮');
  assert.equal(escort.guide,lead.id);
  assert.equal(escort.x,lead.x);
  assert.ok(escort.z-lead.z>90);
  assert.equal(new Set(w.ships.map(s=>s.name)).size,4);
  for(const [i,u] of w.ships.entries()){
   const baseline=old.ships[i];
   assert.deepEqual(u.s,baseline.s);
   assert.deepEqual([u.h,u.speed,u.team],[baseline.h,baseline.speed,baseline.team]);
   if(i!==1)assert.deepEqual([u.x,u.z],[baseline.x,baseline.z]);
  }
  step(w,60);
  assert.ok(w.ships.every(s=>Number.isFinite(s.x+s.z+s.h)));
  assert.ok(escort.z>lead.z&&escort.guide===lead.id);
 }
});
