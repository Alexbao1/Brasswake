import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,step,order,replay} from '../src/sim/battle.js';
import {salvo} from '../src/sim/guns.js';
import {zone} from '../src/sim/world.js';
import {releaseTime,loadedSide} from '../src/game/dispatch.js';

const idle={x:0,z:0,h:0,auto:false,autoOrders:false,guide:0,path:[],hold:true,holdHeading:0,fireAtWill:false,speed:0};
const spec=()=>({friends:['forge','kite','swift','crown','bastion'],enemies:['crown','swift'],ai:'cadet',reefs:[],
 deployment:[idle,{...idle,z:105},{...idle,z:-156},{...idle,x:143,z:-136},{...idle,x:-174,z:111},{...idle,z:312},{...idle,z:-317}]});
test('火种 · 凝固后分批送出三匣。受领舷决定哪一轮开火带火，另一舷开火不消耗热弹',()=>{
 const c=spec(),w=createBattle(c),[u,v,b,d,e,plus,minus]=w.ships;
 assert.equal(order(w,[1],'skill'),'');
 step(w,51);
 assert.ok(w.ships.every(u=>!u.hot));
 step(w,24);
 assert.ok(u.hot>0&&!v.hot);
 assert.equal(w.zones.filter(z=>z.kind==='packet').length,1);
 step(w,61);assert.ok(v.hot>0&&b.hot>0&&d.hot>0);assert.ok(!e.hot);
 assert.ok(loadedSide(v,-1)&&!loadedSide(v,1)&&loadedSide(b,1));
 assert.deepEqual(replay(c,w.commands,w.tick),w);
 salvo(w,v,1,plus);
 assert.ok(v.hot>0);assert.ok(w.pending.some(p=>p.owner===v.id&&!p.lit));
 minus.z=-148;
 salvo(w,v,-1,minus);
 assert.equal(v.hot,0);assert.ok(w.pending.some(p=>p.owner===v.id&&p.lit));
});
test('火种 · 岛后不收弹。弹道固定，途经的友舰可以接走，敌舰或岛礁会导致损失',()=>{
 for(const kind of ['foe','friendly','miss','reef']){
  const w=createBattle(spec()),[u,v,b,d,e,t]=w.ships;
  b.z=-445;d.x=445;e.x=-456;
  if(kind==='reef')w.reefs.push({x:0,z:61,r:12});
  order(w,[1],'skill');step(w,73);
  if(kind==='friendly'){e.z=67;e.x=0}
  if(kind==='foe')t.z=69;
  if(kind==='miss')v.x=145;
  step(w,69);
  assert.equal(v.hot,0,kind);assert.equal(t.hot,0);
  assert.equal(!!e.hot,kind==='friendly');
 }
});
test('金衡 · 劝降要等悬赏书抵达。发出后再放的烟幕和驶入信道的护卫仍可拦截',()=>{
 for(const block of ['smoke','escort','pass']){
  const c={friends:['mint'],enemies:['crown','kite'],ai:'cadet',reefs:[],
   deployment:[idle,{...idle,z:254,hull:204,spirit:.24,crew:.391},{...idle,x:-346}]};
  const w=createBattle(c),[u,t,h]=w.ships;
  assert.equal(order(w,[1],'skill',{target:2}),'');
  step(w,42);assert.ok(!t.disabled&&t.surrender===0);
  assert.ok(w.zones.find(z=>z.letter&&z.recipient===2));
  if(block==='smoke')zone(w,'smoke',{x:5,z:138},42,8,h);
  if(block==='escort'){h.z=124;h.x=14}
  step(w,52);
  if(block==='pass'){
   assert.equal(t.defeat,'prize');assert.deepEqual(replay(c,w.commands,w.tick),w);
  }else{
   assert.ok(!t.disabled&&!t.surrender&&!h.surrender);
   assert.match(w.journal.at(-1).message,/未送达/);
  }
 }
});

import * as T from 'three';
import {makeShip} from '../src/view/ships.js';
import {updateMachines} from '../src/view/sculpt.js';
import {DRAGON,pace,jetOrder} from '../src/game/burner.js';
import {stats,vessel} from '../src/game/hulls.js';
import {firePlan} from '../src/game/burner.js';
import {dist} from '../src/math.js';

const dragon=(weather='fair',wind=0)=>({friends:['furnace'],enemies:['crown'],ai:'cadet',reefs:[],wind,weather,
 deployment:[idle,{...idle,x:651}]});
test('熔炉 · 空水道可封航，横扫和纵铺的落点不同，风会推移火线，阵雨缩短燃烧时间',()=>{
 for(const barrier of [true,false])for(const weather of ['squall','fair']){
  const c=dragon(weather,Math.PI/2),w=createBattle(c);
  assert.equal(order(w,[1],'skill',{right:barrier}),'');
  step(w,17);
  assert.equal(w.zones.length,3);assert.ok(w.zones.every(z=>z.kind==='pitch'));
  step(w,103);
  assert.equal(w.zones.length,12);assert.ok(w.zones.every(z=>z.kind==='oil'));
  const range=k=>Math.max(...w.zones.map(z=>z[k]))-Math.min(...w.zones.map(z=>z[k]));
  assert.ok(barrier?range('x')<18&&range('z')>241:range('x')>131&&range('z')<99);
  assert.ok(w.zones.every(z=>weather==='fair'?z.total===(barrier?21:16):z.total===(barrier?21:16)*.544));
  const z=w.zones[0],a=z.z;
  step(w,20);assert.ok(z.z>a+1.82);
  assert.deepEqual(replay(c,w.commands,w.tick),w);
 }
});
test('熔炉 · 转舵会改写后续喷射方向，先喷出的火油不会跟转，礁石遮断远侧',()=>{
 const w=createBattle(dragon()),[u]=w.ships;
 order(w,[1],'skill');step(w,19);const first=w.zones[1].h;
 u.h=u.holdHeading=.379;step(w,14);
 assert.ok(w.zones[4].h-first>.31);assert.equal(w.zones[1].h,first);
 const a=dragon();a.reefs=[{x:112,z:0,r:33}];
 const r=createBattle(a);order(r,[1],'skill');step(r,108);
 assert.ok(r.zones.length<=3&&r.zones.every(z=>z.x<115));
});
test('熔炉 · 左中右三支喷管从铰轴到出口与弹道表共用角度，覆盖舰艏两侧和两种扫法',()=>{
 const v=vessel('furnace',1),s=stats(v),body=makeShip(v,new T.MeshBasicMaterial(),1);
 const nozzles=body.userData.mechanics.filter(m=>m.action.type==='oilTap');
 assert.equal(nozzles.length,3);
 const unit={v:{...v,s,x:0,z:0,h:0,effect:2},s,model:body,speed:0,clock:0};
 for(const barrier of [true,false])for(const side of [-1,1])for(let i=0;i<4;i++){
  const plan=firePlan(unit.v,{x:202,z:111*side,h:0,speed:0},barrier);
  unit.v.valve=plan;unit.v.castAge=pace(i);updateMachines(unit,4,0);body.updateMatrixWorld(true);
  for(const [j,q] of nozzles.entries()){
   const jet=jetOrder(s,plan,i,j);
   const muzzle=q.mesh.localToWorld(new T.Vector3((j===1?.208:.186)*s.length,0,0));
   assert.ok(new T.Vector3(...jet.p).distanceTo(muzzle)<.001);
  }
 }
});
