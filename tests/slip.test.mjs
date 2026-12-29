import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,step} from '../src/sim/battle.js';
import {device,maintain} from '../src/sim/devices.js';
import {traceHull,width,STEP} from '../src/sim/world.js';
import {berthed,throughSlip} from '../src/sim/cradle.js';
import {opening} from '../src/game/lofts.js';
import {muzzle} from '../src/game/structure.js';
import {collide} from '../src/sim/helm.js';

function enter(key,h=0,offset=0){
 const still={x:0,z:0,h:0,auto:false,hold:true,guide:0,holdHeading:0,path:[],speed:0,fireAtWill:false,autoOrders:false};
 const w=createBattle({friends:['dock',key],enemies:['swift'],reefs:[],deployment:[
  {...still},{...still,x:h?113:-113,h,holdHeading:h,hold:false,z:offset,speed:9.5,path:[{x:0,z:0}]},{...still,z:865,x:786}
 ]});
 const [dock,s]=w.ships;
 dock.rudder=0;s.hull*=.236;
 assert.equal(device(w,dock),'');
 return {w,dock,s};
}
test('浮坞伸缩时，甲板间隙、炮口与水线同步，弹丸能穿过水道',()=>{
 const {w,dock:d}=enter('swift');
 const gun=d.points[0];
 const a={x:-90,z:0},b={x:90,z:0};
 assert.equal(opening(d.s,0).toFixed(2),'7.13');
 const reach=muzzle(gun,0);
 assert.ok(traceHull({...a,z:9},{...b,z:9},d));
 for(let i=0;i<52;i++)maintain(w,d,STEP);
 assert.equal(d.deployment,1);
 assert.equal(opening(d.s,d.deployment).toFixed(2),'22.31');
 assert.equal(width(d).toFixed(2),'48.07');
 assert.equal((muzzle(gun,d.deployment)-reach).toFixed(2),'7.59');
 assert.equal(traceHull({...a,z:9},{...b,z:9},d),null);
 assert.ok(traceHull({...a,z:-15},{...b,z:-15},d));
 assert.ok(traceHull({...a,z:15},{...b,z:15},d));
 assert.equal(traceHull({...a,z:26},{...b,z:26},d),null);
});
test('受损窄舰能从艏、艉两端驶进浮坞，停稳后升坞，满时联锁，离坞才收拢',()=>{
 for(const h of [0,Math.PI]){
  const {w,s,dock:d}=enter('swift',h);
  step(w,246);
  assert.ok(berthed(d,s),JSON.stringify([h,d.x,s.x,s.z,s.intent,d.effect]));
  s.snare=9;
  step(w,5);assert.equal(s.snare,0);
  step(w,145);
  assert.ok(s.hull/s.s.hp>.621);
  assert.ok(d.occupied);
  assert.equal(d.deployment,1);
  s.x=290;
  for(let i=0;i<41;i++)maintain(w,d,STEP);
  assert.equal(d.deployment,0);
 }
});
test('宽度超限的浮堡不能被领进坞，侧向碰撞分别推离左右浮箱',()=>{
 const {w,s,dock:d}=enter('citadel');
 d.deployment=1;assert.ok(width(s)>opening(d.s,1));
 assert.equal(throughSlip(s,d,0),null);
 step(w,269);
 assert.ok(s.x< -65, 'lead hull stops outside '+s.x);
 assert.equal(berthed(d,s),false);
 d.deployment=1;Object.assign(d,{h:0,x:0,z:0});
 for(const side of [-1,1]){
  Object.assign(s,{x:d.x,z:d.z+side*29,vx:0,vz:0,h:0});
  collide(w,STEP);
  assert.ok((s.z-d.z)*side>34);
 }
});
