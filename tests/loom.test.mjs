import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,step} from '../src/sim/battle.js';
import {waterSpeed} from '../src/sim/world.js';
import {device,fields} from '../src/sim/devices.js';
import {LOOM,meshAt,fairlead} from '../src/game/loom.js';
import {coords,xy} from '../src/math.js';

function weave(heading=0){
 const idle={x:0,z:0,h:heading,auto:false,hold:true,guide:0,holdHeading:heading,path:[],speed:0,fireAtWill:false,autoOrders:false};
 const w=createBattle({friends:['weaver'],enemies:['tug','dredge'],reefs:[],deployment:[idle,{...idle,x:369,z:34},{...idle,x:573,z:-48}],wind:heading});
 const [u,t,d]=w.ships;
 assert.equal(device(w,u),'');
 return {w,u,t,d};
}
test('织女 · 网从实际滚筒下水，先收风，随放网复帆，离舰后不随转舵',()=>{
 const {w,u}=weave(1.631);
 const top=waterSpeed(w,u);
 assert.equal(w.zones.length,7);
 const origin={x:u.x,z:u.z,h:u.h};
 for(const z of w.zones){
  const c=coords(u,z);
  const [x,y,f]=fairlead(u.s,z.i);
  assert.ok(Math.hypot(c.f-x,c.r-f,z.y-y)<.0001);
  assert.ok(z.fuse>0);
 }
 step(w,22);
 assert.ok(waterSpeed(w,u)<top*.786);
 assert.ok(w.zones.every(z=>z.fuse<=0&&z.r<10));
 u.h+=.891;u.holdHeading=u.h;
 step(w,87);
 assert.equal(u.effect,0);
 assert.ok(Math.abs(waterSpeed(w,u,origin.h)-top)<.001);
 for(const z of w.zones){
  const c=coords(origin,z);
  assert.ok(Math.abs(c.r-LOOM.width*z.i)<.001);
 }
});
test('织女 · 礁岩只撕破撞礁网段，敌船缠网后可由疏浚船清除',()=>{
 const {u,t,d,w}=weave();
 const hit=meshAt(u.s,-3,4);
 w.reefs.push({x:hit[0],z:hit[2],r:12});
 for(let i=0;i<90;i++)fields(w,.05);
 assert.ok(!w.zones.some(z=>z.i===-3));
 assert.equal(w.zones.length,6);
 const z=w.zones.find(v=>v.i===2);
 t.x=z.x;t.z=z.z;d.x=z.x+107;d.z=z.z;
 fields(w,.05);
 assert.ok(t.snare>10);
 assert.ok(!w.zones.includes(z));
 assert.equal(device(w,d),'');
 assert.equal(t.snare,0);
});

import * as T from 'three';
import {makeShip} from '../src/view/ships.js';
import {vessel} from '../src/game/hulls.js';
import {updateMachines} from '../src/view/sculpt.js';
test('织女 · 四面帆沿桁折起，布边位移小于 5 cm，复帆后无残余变形',()=>{
 const v=vessel('weaver',1);
 v.x=0;
 const model=makeShip(v,new T.MeshBasicMaterial(),1);
 const silk=model.userData.mechanics.filter(m=>m.action.type==='shuttle');
 assert.equal(silk.length,4);
 for(const phase of [0,2,5]){
  v.effect=Math.max(0,LOOM.length-phase);
  updateMachines({model,v},phase,.1);
  for(const {mesh,rest,seam} of silk){
   const p=mesh.geometry.attributes.position.array;
   let max=0;
   for(let j=0;j<seam.length;j++){
    const offset=Math.abs(p[j*3+1]-rest[j*3+1]);
    max=Math.max(offset,max);
    if(Math.abs(seam[j]-rest[j*3+1])<.051)assert.ok(offset<.05);
   }
   if(phase===2)assert.ok(max>3.566);
   else assert.equal(max,0);
  }
 }
});
