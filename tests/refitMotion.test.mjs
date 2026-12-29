import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {vessel,stats} from '../src/game/hulls.js';
import {makeShip} from '../src/view/ships.js';
import {updateMachines} from '../src/view/sculpt.js';
import {mortarBarrel,mortarTip,mortarTilt,STOW,mineRoll,chainway,overboard,wetDelay,CHIMES} from '../src/game/ordnance.js';

const fixture=type=>{
 const v=vessel(type,7),s=stats(v),model=makeShip(v,null,1);
 const item={model,v:{...v,s,x:0,z:0,h:0,cool:3,castAge:0,effect:1},speed:0,s};
 const pose=age=>{
  item.v.castAge=age;updateMachines(item,age,0);model.updateMatrixWorld(true);
 };
 const joints=id=>model.userData.mechanics.filter(m=>m.action.type===id);
 return {s,item,pose,joints};
};
test('盐刺 · 三路变轨逐帧对齐母船，直到离架，收回后锁在巡航位置',()=>{
 const {s,pose,joints}=fixture('layer'),rails=joints('burrRack');
 assert.equal(rails.length,3);
 for(const {action:{side:f},mesh} of rails){
  const origin=new T.Vector3(...chainway(s,f,0));
  for(let i=0;i<=33;i++){
   const age=wetDelay(f)+CHIMES.aboard*(i/33);pose(age);
   const point=mesh.localToWorld(new T.Vector3(...mineRoll(s,f,i/33)).sub(origin));
   const sim=overboard(s,f,age);
   assert.ok(new T.Vector3(...sim.p).distanceTo(point)<.0001);
  }
  pose(4);
  assert.ok(origin.distanceTo(mesh.position)<.00001);
  assert.ok(mesh.rotation.y===0&&mesh.rotation.z===0);
 }
});
test('臼炮 · 变仰角与横移时炮口仍从同一根升降座出膛，后坐不移动底座',()=>{
 const {s,pose,joints,item}=fixture('mortar');
 const [{mesh}]=joints('mortarSlide');
 for(const yaw of [-1.32,-.516,0,.329,1.324])for(const pitch of [STOW,mortarTilt(61),mortarTilt(390),mortarTilt(726)]){
  item.v.siege={pitch,yaw,kick:0};pose(0);
  const point=mesh.localToWorld(new T.Vector3(mortarBarrel(s),0,0));
  assert.ok(new T.Vector3(...mortarTip(s,yaw,pitch)).distanceTo(point)<.0001);
  item.v.siege.kick=1;pose(.001);
  assert.ok(Math.abs(mesh.position.x+s.length*.027)<.0001);
 }
});
