import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createBattle,order,step,replay} from '../src/sim/battle.js';
import {spotted,defeat,zone} from '../src/sim/world.js';
import {aerostat,skyReach,skyProgress,LIFT,skyTime} from '../src/game/observer.js';
import {makeShip} from '../src/view/ships.js';
import {updateMachines} from '../src/view/sculpt.js';
const idle={x:0,z:0,h:0,path:[],hold:true,holdHeading:0,speed:0,auto:false,autoOrders:false,fireAtWill:false,guide:0};
const cfg={ai:'cadet',weather:'mist',friends:['lantern','swift'],enemies:['manta','lance'],wind:0,strength:0,reefs:[],deployment:[idle,{...idle,x:-283},{...idle,x:495},{...idle,x:710}]};
function run(){
 const w=createBattle(cfg);
 assert.equal(order(w,[1],'skill'),'');
 return w;
}
test('浮灯 · 舱门先开，灯升上高空后才能穿烟观察，收缆后失去视野',()=>{
 const w=run(),[u,,t,q]=w.ships;
 zone(w,'smoke',{x:385,z:0},188,57,u);
 assert.equal(spotted(w,t),false);
 step(w,39);assert.equal(t.mark,0);assert.equal(skyReach(u),0);
 step(w,35);assert.equal(skyReach(u),650);assert.ok(spotted(w,t));assert.equal(q.mark,0);
 step(w,420);assert.ok(spotted(w,t));
 step(w,90);assert.equal(spotted(w,t),false);assert.equal(u.effect,0);
});
test('浮灯 · 升空时失去动力会终止观测，重播的视野与标记一致',()=>{
 const w=run();
 step(w,149);const restored=replay(cfg,w.commands,w.tick);
 assert.equal(skyProgress(w.ships[0]),skyProgress(restored.ships[0]));
 assert.equal(w.ships[2].mark,restored.ships[2].mark);
 defeat(w,w.ships[0]);step(w,31);
 assert.equal(skyReach(w.ships[0]),0);assert.equal(w.ships[2].mark,0);
});
test('浮灯 · 系缆接在变形后的气囊上，舱闭则收回所有缆绳，吊舱始终保持刚性',()=>{
 const w=run(),v=w.ships[0],model=makeShip(v,new T.MeshBasicMaterial(),1);
 const parts=model.userData.mechanics.filter(m=>m.action.type==='aerostat');
 const ropes=parts.filter(m=>m.action.role==='rope'),get=role=>parts.find(m=>m.action.role===role).mesh;
 assert.ok(ropes.length>=4);
 const item={model,v};
 for(const t of [0,.53,.92,1.48,2.7,3.35,19,26.2,27.7,skyTime]){
  v.castAge=t;v.effect=skyTime-t;
  const pose=aerostat(v.s,skyProgress(v));
  updateMachines(item,t,.05);model.updateMatrixWorld(true);
  assert.ok(Math.abs(pose.reach-skyReach(v))<1e-6);
  assert.deepEqual(get('basket').scale.toArray(),[1,1,1]);
  assert.ok(Math.abs(get('valve').position.y-get('basket').position.y-2*get('cell').scale.y*LIFT.h*v.s.length)<1e-5);
  for(const {mesh,action} of ropes){
   assert.equal(mesh.visible,pose.gate>.87);
   if(mesh.visible){
    const anchor=new T.Vector3(...action.end).applyMatrix4(get('cell').matrixWorld);
    assert.ok(anchor.distanceTo(mesh.localToWorld(new T.Vector3(0,1,0)))<.0001);
   }
  }
 }
});
