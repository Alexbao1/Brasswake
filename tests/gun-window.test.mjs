import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,order,SCENARIOS} from '../src/sim/battle.js';
import {practiceSpec} from '../src/game/battleRules.js';
import {bridgeSolution} from '../src/ui/bridge.js';
import {gunWindow} from '../src/sim/guns.js';
import {xy,D} from '../src/math.js';
import {TYPES} from '../src/game/hulls.js';

test('逐炮预瞄 · 两舷边界与移动目标的就绪门数等于 Q 实际排队数',t=>{
 const count={samples:0,ready:0,partial:0,noLine:0,denied:0};
 for(const type of TYPES)for(const side of [-1,1]){
  for(const speed of [0,14,-14])for(let bearing=45;bearing<=140;bearing++){
   const w=createBattle({friends:[type],enemies:['kite'],reefs:[]}),[u,v]=w.ships,seed=w.seed;
   Object.assign(v,xy(u,275,0,u.h+D*bearing*side),{vx:speed,vz:0});
   const forecast=gunWindow(w,u,v,side);
   const bank=bridgeSolution(w,u,v,v).banks.find(b=>b.side===side);
   const label=type+' / '+bearing*side+'° / '+speed;
   assert.equal(bank.count,forecast.ready,label);
   assert.equal(bank.total,forecast.total,label);
   assert.equal(bank.ready,!forecast.error,label);
   assert.equal(w.seed,seed,label);
   assert.equal(w.pending.length,0,label);
   const err=order(w,[u.id],'fire',{target:v.id});
   assert.equal(err,forecast.error,label);
   assert.equal(w.pending.length,bank.count,label);
   assert.ok(w.pending.every(g=>g.owner===u.id&&g.side===side),label);
   count.samples++;
   if(err){
    assert.equal(w.seed,seed,label);
    count.denied++;
    if(err.includes('预计落点'))count.noLine++;
   }else{
    count.ready++;
    if(bank.count<bank.total)count.partial++;
   }
  }
 }
 assert.ok(count.partial>0&&count.noLine>0&&count.ready>0);
 t.diagnostic(JSON.stringify(count));
});

test('桥楼 · 执政官普通舷炮装填时仍能另发一层，被诱饵吸引时取消金色提示',()=>{
 const w=createBattle(practiceSpec({...SCENARIOS[0],friends:['regent','winch'],enemies:['kite','freight'],bearing:'line',seed:2236252006}));
 const [u,,v]=w.ships;
 assert.equal(order(w,[u.id],'fire',{target:v.id}),'');
 assert.equal(w.pending.length,18);
 const before=structuredClone(w),d=bridgeSolution(w,u,v,v);
 assert.equal(d.advice.key,'G');
 assert.match(d.advice.text,/左舷装填中.+补射/);
 assert.deepEqual(w,before);
 w.zones.push({kind:'decoy',team:1,x:v.x,z:v.z,vx:0,vz:0,life:8,unfurled:true,count:1});
 const distracted=bridgeSolution(w,u,v,v);
 assert.match(distracted.advice.text,/诱饵/);
 assert.notEqual(distracted.advice.key,'G');
 w.zones.pop();
 assert.equal(order(w,[u.id],'skill',{target:v.id}),'');
 assert.equal(w.pending.length,27);
 assert.notEqual(bridgeSolution(w,u,v,v).advice.key,'G');
});
