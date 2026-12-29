import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createBattle,step} from '../src/sim/battle.js';
import {device,checkDevice} from '../src/sim/devices.js';
import {fireCheck,salvo} from '../src/sim/guns.js';
import {canFold,foldingBlocks} from '../src/game/biometry.js';

function pool(type,d=243){
 const idle={x:0,z:0,h:0,guide:0,holdHeading:0,hold:true,path:[],speed:0,fireAtWill:false,auto:false,autoOrders:false};
 const w=createBattle({ai:'cadet',friends:[type],enemies:['regent'],reefs:[],deployment:[idle,{...idle,z:d}]});
 const [u,t]=w.ships;
 return {w,u,t};
}
test('飞鳐 · 起翼立即封炮，退翼未完之前不可以开火，滑翔中的装填保留',()=>{
 const {w,u,t}=pool('ray');
 assert.equal(fireCheck(w,u,t),'');
 assert.equal(device(w,u,t),'');
 assert.equal(foldingBlocks(u),true);assert.equal(canFold(u),false);
 // The first few frames are the latch. A double click cannot waste the cast.
 assert.notEqual(device(w,u),'');step(w,8);assert.equal(canFold(u),true);
 assert.match(fireCheck(w,u,t),/水翼/);
 assert.equal(salvo(w,u,1,t),false);
 u.star=2.4;step(w,70);
 assert.ok(u.speed>0&&u.speed<u.s.speed);
 step(w,22);
 assert.ok(u.speed>u.s.speed);
 assert.equal(u.star,0);
 assert.equal(u.deployment,1);
 assert.equal(salvo(w,u,1,t),false);
 const left=u.cool;
 assert.equal(checkDevice(w,u),'');
 assert.equal(device(w,u),'');
 assert.equal(u.cool,left);assert.equal(canFold(u),false);
 assert.equal(u.score.casts,1);
 step(w,26);assert.match(fireCheck(w,u,t),/折叠/);
 step(w,5);assert.equal(fireCheck(w,u,t),'');
 assert.equal(salvo(w,u,1,t),true);
 assert.ok(w.pending.length>=4);
});


test('鲸歌 · 波前推进前可抢射，推进后每舰仅中一次，声源不随船更新',()=>{
 const {w,u,t}=pool('choir',153);
 assert.equal(device(w,u,t),'');
 u.x=-270;
 step(w,29);
 assert.equal(t.blind,0);
 assert.equal(t.star,0);
 step(w,10);
 assert.ok(t.blind>1.88&&t.star>4);
 assert.equal(w.events.filter(e=>e.kind==='ring').length,1);
 step(w,28);
 assert.equal(w.events.filter(e=>e.kind==='ring').length,1);
});
test('鲸歌 · 礁岩能挡住共振，烟幕不行，范围外也不受波及',()=>{
 for(const [mode,affected] of [['rock',false],['smoke',true],['far',false]]){
  const {w,u,t}=pool('choir',mode==='far'?217:167);
  if(mode==='rock')w.reefs.push({x:0,z:72,r:22});
  if(mode==='smoke')w.zones.push({x:0,z:72,r:53,kind:'smoke',life:12,total:12,owner:u.id});
  assert.equal(device(w,u),'');
  step(w,54);
  assert.equal(t.blind>0,affected,mode);
 }
});


import {diver,locked} from '../src/sim/world.js';
import {projectile,advanceShots} from '../src/sim/guns.js';
import {shellDown} from '../src/game/biometry.js';
test('潜钟 · 开阀后仍有下潜过程，未沉至安全深度前暴露在水面',()=>{
 const {w,u,t}=pool('diver',202);
 assert.equal(device(w,u),'');
 assert.equal(locked(u),true);assert.equal(diver(u),false);
 step(w,15);assert.equal(diver(u),false);
 step(w,8);assert.equal(diver(u),true);
 assert.equal(fireCheck(w,t,u),'目标丢失');
 step(w,230);
 assert.equal(diver(u),false);assert.equal(locked(u),true);
 step(w,32);assert.equal(locked(u),false);
});
test('潜钟 · 到时在龙骨下排水侧移，不把头顶的船顶飞',()=>{
 const {w,u,t}=pool('diver',198);
 device(w,u);step(w,182);
 Object.assign(t,{x:0,z:.04,h:Math.PI/2});
 step(w,68);
 assert.equal(diver(u),true);assert.ok(u.obstructed);
 step(w,274);
 assert.equal(diver(u),false);assert.ok(Math.hypot(u.x-t.x,u.z-t.z)>40);
 assert.ok(t.hull===t.s.hp&&u.hull===u.s.hp);
});
test('旋壳 · 甲合拢后真实反射斜入射弹，改变归属并能命中新目标',()=>{
 const {w,u,t}=pool('nautilus');
 device(w,u);assert.ok(!shellDown(u));step(w,32);
 assert.ok(shellDown(u));assert.equal(locked(u),true);
 const p=projectile(w,t,{x:-48,z:-40},4,Math.atan2(3,4),143,132,'solid',27);
 for(let i=0;i<12&&!p.bounced;i++)advanceShots(w,.05);
 assert.ok(p.bounced);assert.equal(p.owner,u.id);
 assert.ok(Math.abs(p.dx-.8)<1e-5&&Math.abs(p.dz+.6)<1e-5);
 assert.equal(u.hull,u.s.hp);
 t.x=p.x+47;t.z=p.z-35;t.h=Math.PI/2;
 for(let i=0;i<10;i++)advanceShots(w,.05);
 assert.ok(t.hull<t.s.hp);assert.equal(w.shots.length,0);
});
test('旋壳 · 没有闭拢或正对装甲的炮弹直接命中，航向决定偏转',()=>{
 for(const closed of [true,false]){
  const {w,u,t}=pool('nautilus',172);
  if(closed){device(w,u);step(w,32)}
  const p=projectile(w,t,{x:closed?0:-48,z:-40},4,closed?Math.PI/2:Math.atan2(3,4),97,121,'solid',27);
  for(let i=0;i<12;i++)advanceShots(w,.05);
  assert.ok(!p.bounced&&u.hull<u.s.hp);assert.equal(w.shots.length,0);
 }
});


test('招潮 · 左右桨次序确实逆转，横移保持艏向和原有舷炮射界',()=>{
 for(const f of [-1,1]){
  const {w,u,t}=pool('crab',176*f);
  assert.equal(device(w,u,t),'');
  step(w,11);const before=u.vz;
  step(w,4);assert.notEqual(u.vz,before);
  step(w,89);assert.ok(u.z*f<-54);
  assert.ok(Math.abs(u.h)<.01);
  assert.equal(fireCheck(w,u,t),'');
 }
});
