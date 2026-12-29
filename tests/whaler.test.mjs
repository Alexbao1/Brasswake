import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {order,createBattle,step,replay} from '../src/sim/battle.js';
import {contact} from '../src/game/whaler.js';
import {dist,PI} from '../src/math.js';
import {makeShip} from '../src/view/ships.js';
import {updateMachines} from '../src/view/sculpt.js';

const idle={x:0,z:0,h:0,auto:false,autoOrders:false,guide:0,path:[],hold:true,holdHeading:0,fireAtWill:false,speed:0};
const broadside={...idle,x:263,h:PI/2,holdHeading:PI/2};
const spec=()=>({friends:['winch'],enemies:['crown'],ai:'cadet',reefs:[],wind:0,deployment:[idle,broadside]});
test('鲸钩 · 双向升降、前后舱力矩相反，绞盘可中途松缆，按初始指令从头重播',()=>{
 for(const right of [true,false]){
  const config=spec(),w=createBattle(config),[u,t]=w.ships;
  assert.equal(order(w,[1],'skill',{target:2,right}),'');
  const start=dist(u,t);step(w,11);
  const [q]=w.cables;assert.equal(q.phase,'aim');assert.ok(q.lift>.47);
  assert.equal(Math.sign(q.yaw),right?-1:1);
  step(w,8);assert.equal(q.phase,'cast');assert.ok(!t.beamLock);
  step(w,32);assert.equal(q.phase,'bound');
  assert.equal(q.part,right?0:4);assert.equal(q.target,t.id);
  step(w,37);assert.ok(dist(u,t)<start-14);
  assert.ok((t.h-PI/2)*(right?-1:1)>.041);
  assert.equal(order(w,[1],'skill'),'' );assert.equal(u.effect,0);assert.equal(w.cables.length,0);
  assert.ok(u.cool>10);assert.ok(order(w,[1],'skill').length>0);
  step(w,119);assert.deepEqual(replay(config,w.commands,w.tick),w);
 }
});
test('鲸钩 · 预瞄之后直飞。目标改向会落空，切入的敌舰先中叉，友舰和礁石触发保险',()=>{
 for(const avoid of ['evasion','ally','enemy','rock']){
  const c=spec();
  if(avoid==='ally'){c.friends.push('swift');c.deployment.splice(1,0,{...idle,x:139,z:146})}
  if(avoid==='enemy'){c.enemies.push('kite');c.deployment.push({...idle,x:139,z:146})}
  const w=createBattle(c),u=w.ships[0],t=w.ships[avoid==='ally'?2:1];
  order(w,[u.id],'skill',{target:t.id});step(w,23);
  const q=w.cables[0],h=q.h;
  if(avoid==='evasion')t.z=-78;
  else if(avoid==='rock')w.reefs.push({x:132,z:9,r:28});
  else w.ships[avoid==='ally'?1:2].z=Math.tan(h)*(139-17.6);
  step(w,52);assert.equal(t.beamLock,0);
  if(avoid==='enemy'){
   assert.equal(q.target,3);assert.equal(q.phase,'bound');assert.ok(w.ships[2].beamLock>0);
  }else{
   assert.equal(q.h,h);assert.equal(u.effect,0);assert.equal(w.cables.length,0);
  }
 }
});
test('鲸钩 · 升架时的出索孔、飞行和咬舱后的叉尖均对应世界坐标，快照续航一致',()=>{
 const w=createBattle(spec()),u=w.ships[0],model=makeShip(u,null,1);
 const item={model,v:u,s:u.s,speed:0};
 const bolt=model.userData.mechanics.find(m=>m.action.type==='bolt');
 const aim=model.userData.mechanics.find(m=>m.action.type==='aim');
 order(w,[1],'skill');step(w,7);
 for(let i=0;i<104;i++){
  const q=w.cables[0];item.tether=q;
  model.position.set(u.x,0,u.z);model.rotation.y=-u.h;
  updateMachines(item,w.time,.05);model.updateMatrixWorld(true);
  const shoe=aim.mesh.localToWorld(new T.Vector3(...aim.action.fairlead));
  const p=contact(u,q);
  assert.ok(shoe.distanceTo(new T.Vector3(p.x,p.y,p.z))<.0001);
  const tip=bolt.mesh.localToWorld(new T.Vector3(...bolt.action.tip));
  const end=q.phase==='aim'?contact(u,q,1.36):q;
  assert.ok(tip.distanceTo(new T.Vector3(end.x,end.y,end.z))<.0001);
  step(w);
 }
 const snapshot=JSON.parse(JSON.stringify(w));step(w,75);step(snapshot,75);
 assert.deepEqual(w.cables,snapshot.cables);
});
