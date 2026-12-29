import test from 'node:test';
import assert from 'node:assert/strict';
import {SeaState,Seabed,deckRise} from '../src/view/seaState.js';
import {Euler,Vector3} from 'three';

test('海床沿真实岸线衰减，不会叠亮码头或随视点跳动',()=>{
 const m=new Seabed(),land=[{x:390,z:0,r:90},{x:800,z:0,r:14,jetty:true}];
 assert.ok(m.update(land,383,0));
 const at=m.at(500,0);
 assert.ok(at>.8&&at>m.at(600,0)&&m.at(600,0)>m.at(700,0));
 assert.equal(m.at(800,0),0);
 assert.equal(m.update(land,380,15),false);
 m.update(land,385,0);
 assert.equal(m.at(500,0),at);
 m.update(land,140000,0);
 assert.equal(m.at(140000,0),0);
});

test('波面与船身共用波峰，换风不跳位，暂停时不漂，系缆点随甲板转动',()=>{
 const sea=new SeaState(),x=145125,z=-86110,ship=Object.freeze({x,z,h:.94,speed:7});
 sea.update(7,1,.84,x,z);
 const start=sea.height(x,z),ride=sea.hull({},ship,47,11);
 assert.ok(Math.abs(sea.ride({},x,z,0,.4,.25).y-start)<.025);
 sea.update(7,2,.84,x,z);
 assert.deepEqual(sea.hull({},ship,47,11),ride);
 sea.update(7.01,2,.84,x,z);
 assert.ok(Math.abs(sea.height(x,z)-start)<.05);
 const deck=new Vector3(20,4.6,-3).applyEuler(new Euler(ride.roll,-ship.h,ride.pitch,'YXZ'));
 assert.ok(Math.abs(deckRise(ride,20,-3,4.6)-(deck.y+ride.y-4.6))<1e-9);
});

test('同一轮涌浪中大船更稳，风暴强于晴天，浅滩和泊位减弱，不把潜艇拉回水面',()=>{
 const land=[{x:-150,z:0,r:100}];
 const run=(l,b,swell,shore=false,port=false)=>{
  const state=new SeaState(),boat={x:0,z:0,h:0,moored:port},q={};
  const sea=shore?land:[];
  let sum=0,roll=0;
  for(let j=0;j<600;j++){
   state.update(j*.1,-.8,swell,0,0,sea,port);
   state.hull(q,boat,l,b);
   sum+=q.y*q.y;roll+=q.roll*q.roll;
   assert.ok(Math.abs(q.pitch)<.102&&Math.abs(q.roll)<.166);
  }
  const sub=state.hull({},{...boat,device:'diver',deployment:1},l,b);
  assert.ok(!sub.y&&!sub.pitch&&!sub.roll);
  return [sum,roll];
 };
 const sea=run(47,11,.84),gale=run(47,11,1.84),large=run(122,25,.84);
 const bank=run(47,11,.84,true),port=run(47,11,.84,true,true);
 for(let i=0;i<2;i++){
  assert.ok(gale[i]>sea[i]&&sea[i]>large[i]);
  assert.ok(sea[i]>bank[i]&&bank[i]>port[i]);
 }
});
