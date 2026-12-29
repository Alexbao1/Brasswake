import assert from 'node:assert/strict';
import {test} from 'node:test';
import {order,step,replay,createBattle} from '../src/sim/battle.js';
import {zone} from '../src/sim/world.js';
import {towerPoint} from '../src/game/foundation.js';
import {dist} from '../src/math.js';

const parked={x:0,z:0,auto:false,autoOrders:false,h:0,hold:true,fireAtWill:false,guide:0,path:[],speed:0,holdHeading:0};
const quiet=(type,b=331)=>({friends:[type],enemies:['crown','heron'],ai:'cadet',wind:0,reefs:[],
 deployment:[parked,{...parked,z:b},{...parked,z:-b}]});
test('浮堡 · 先沉桩，再独立转炮。烟幕遮断一侧，另一侧按各自的耳轴位置齐射',()=>{
 const spec=quiet('citadel'),w=createBattle(spec),[u]=w.ships;
 zone(w,'smoke',{x:0,z:-116},51,8,w.ships[2]);
 assert.equal(order(w,[1],'skill'),'');
 step(w,42);
 assert.ok(!u.seated&&!w.shots.length);
 for(let n=0;n<39&&!w.shots.length;n++)step(w);
 assert.ok(u.seated);assert.equal(w.shots.length,2);
 for(const q of w.shots){
  const a=u.redoubts[q.rampart],p=towerPoint(u,a.pivot,u.h+a.heading);
  assert.equal(a.pivot.side,1);assert.equal(a.target,2);
  assert.ok(dist(q,p)<11);assert.equal(q.startY,p.y);
 }
 step(w,161);
 assert.ok(u.redoubts.filter(a=>a.target).length>2);
 step(w,305);assert.equal(u.seated,false);assert.equal(u.redoubts,null);
});
test('浮堡 · 驶离时收桩，回放按原钟点通过每一座炮塔，未开火的普通舷炮仍就绪',()=>{
 const spec=quiet('citadel'),w=createBattle(spec),[u]=w.ships;
 order(w,[1],'skill');order(w,[1],'sail');
 step(w,202);assert.equal(u.port,0);assert.equal(u.star,0);assert.ok(u.seated);
 step(w,345);assert.ok(u.speed>1);assert.deepEqual(replay(spec,w.commands,w.tick),w);
});
test('千钟 · 沿途三次出声，声波没有穿礁或回头。后抵达者能听见第二声，先离开者听不到第三声',()=>{
 const w=createBattle({friends:['abbey','swift','kite','winch'],enemies:['swift'],ai:'cadet',
  reefs:[{x:5,z:88,r:36,id:1}],deployment:[parked,{...parked,z:168},{...parked,z:-174},{...parked,z:-443},{...parked,x:777,z:381}]});
 const [u,a,b,c]=w.ships;
 for(const v of [a,b,c])Object.assign(v,{fire:22,spirit:.45,crew:.441});
 assert.equal(order(w,[1],'skill'),'');
 step(w,28);assert.ok(b.fire>0&&u.mark>0);
 step(w,34);
 assert.ok(a.fire>0&&c.fire>0);assert.equal(b.fire,0);
 c.z=-93;
 step(w,24);
 assert.ok(c.fire>0&&c.crew>.61&&a.crew<.53);
 assert.ok(b.crew>.611);
 b.z=-421;
 const spirit=c.spirit;
 step(w,83);assert.ok(b.spirit<.53&&c.spirit>spirit+.11&&a.spirit<.53);
 assert.deepEqual(w.events.filter(e=>e.label&&e.target).map(e=>[e.target,e.label]),[[3,'启泵灭火'],[4,'召回伤员'],[3,'召回伤员'],[4,'集合甲板']]);
 assert.equal(u.peal,3);assert.equal(w.events.filter(e=>e.kind==='bell').length,3);
});

import {targetFor,salvo} from '../src/sim/guns.js';
import {coords} from '../src/math.js';
import {davit} from '../src/game/wellDeck.js';

test('水银 · 三艇从选中的舷侧分别落水，展帆才有诱导作用，手令可以识破，一艘只能吸引一轮炮',()=>{
 for(const side of [1,-1]){
  const spec=quiet('mirror',314),w=createBattle(spec);
  const u=w.ships[0],d=w.ships[side>0?1:2];
  assert.equal(order(w,[1],'skill',{right:side>0}),'');
  step(w,32);
  assert.equal(w.zones.length,3);
  assert.ok(w.zones.every(q=>q.z*side>0&&!q.unfurled));
  assert.equal(targetFor(w,d,-side),u);
  step(w,16);assert.deepEqual(w.zones.map(q=>q.unfurled),[true,true,false]);
  const q=targetFor(w,d,-side);
  assert.equal(q.kind,'decoy');assert.equal(targetFor(w,d,-side,true),u);
  salvo(w,d,-side,q);
  assert.equal(q.life,0);assert.notEqual(targetFor(w,d,-side),q);
  zone(w,'smoke',{x:0,z:side*167},76,8,u);
  assert.equal(targetFor(w,d,-side),null);
 }
});
const cruise=type=>({friends:[type,'kite'],enemies:['crown'],reefs:[],ai:'cadet',wind:0,
 deployment:[{...parked},{...parked,z:115,hull:209.1},{...parked,x:313,z:-123}]});
test('百舸 · 移动的舷架与滑艇共用下水曲线，双艇抵达两翼各射一雷，依次接缆回滑道',()=>{
 const spec=cruise('skiff'),w=createBattle(spec),[u,d,t]=w.ships;
 assert.equal(order(w,[1],'skill',{target:3}),'');
 order(w,[1],'sail');
 const from=new Set(),received=new Set(),seen=new Set();
 for(let i=1;i<=730;i++){
  step(w);
  for(const q of w.flights){
   if(q.phase==='lower'){
    const {p}=davit(u.s,q.i,i/20,u.deployment),a=coords(u,q);
    assert.ok(Math.abs(a.r-p[2])<1.21&&Math.abs(a.f-p[0])<1.21);
   }
   if(q.phase==='lift')received.add(q.i);
  }
  for(const q of w.shots){
   if(q.kind==='torpedo'&&!seen.has(q.id)){seen.add(q.id);from.add(Math.sign(q.z-t.z))}
  }
 }
 assert.equal(u.score.shots,2);assert.equal(from.size,2);assert.equal(received.size,2);
 assert.equal(w.flights.length,0);assert.equal(u.deployment,0);assert.ok(u.x>200);
 assert.deepEqual(replay(spec,w.commands,w.tick),w);
});
test('迁城 · 选择伤船所在舷放下抢修艇，抵达前不能修复，回收完成后才从海面消失',()=>{
 const spec=cruise('ark'),w=createBattle(spec),[u,d]=w.ships;
 assert.equal(order(w,[1],'skill'), '');
 order(w,[1],'sail');step(w,24);
 assert.equal(w.flights[0].side,1);assert.equal(w.flights[0].phase,'lower');assert.equal(d.hull,209.1);
 step(w,118);assert.ok(d.hull>331);assert.ok(w.flights[0].home);
 let seen=false;
 for(let i=0;i<310;i++){step(w);if(w.flights[0]?.phase==='lift')seen=true}
 assert.ok(seen);assert.equal(w.flights.length,0);assert.ok(u.x>145);
 assert.deepEqual(replay(spec,w.commands,w.tick),w);
});
