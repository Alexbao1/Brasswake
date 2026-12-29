import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,order,step,replay} from '../src/sim/battle.js';
import {checkDevice} from '../src/sim/devices.js';
import {SPIN,canBrake,wound,turned} from '../src/game/flywheel.js';
import {width} from '../src/sim/world.js';
import {angle} from '../src/math.js';
const spec={ai:'cadet',weather:'fair',friends:['gyro'],enemies:['swift'],wind:0,reefs:[],deployment:[
 {x:0,z:0,h:0,hold:false,holdHeading:0,speed:12,auto:false,autoOrders:false,fireAtWill:false,guide:0},
 {x:37,z:708,h:0,speed:0,hold:true,auto:false,autoOrders:false,fireAtWill:false}
]};
const use=(w,right=true)=>order(w,[1],'skill',{right});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' != '+b);
test('陀螺 · 左右飞轮反转，船过九十度仍沿旧航向滑行，撞击宽度计入护圈',()=>{
 for(const right of [true,false]){
  const w=createBattle(spec),u=w.ships[0];
  near(width(u),u.s.length*SPIN.radius*SPIN.flange*2);
  assert.equal(use(w,right),'');
  assert.ok(use(w,right));
  step(w,34);near(u.h,(right?1:-1)*turned(1.7));
  assert.ok(u.vx>7&&Math.abs(u.vz)<6);
  assert.ok(canBrake(u));assert.equal(wound(u),0);
  step(w,34);near(Math.abs(u.h),Math.PI);
  assert.ok(!canBrake(u));step(w,92);
  assert.ok(u.vx<0&&wound(u)>.08);
 }
});
test('陀螺 · 抱闸锁定任意方向，反向下令及中途制动能重演',()=>{
 const w=createBattle(spec),u=w.ships[0];
 use(w,false);step(w,6);assert.equal(canBrake(u),false);step(w,16);
 const h=u.h,cool=u.cool;
 assert.equal(use(w),'');assert.equal(u.cool,cool);assert.equal(u.score.casts,1);
 step(w,43);near(angle(u.h-h),0);
 const again=replay(spec,w.commands,w.tick);
 assert.deepEqual(again.ships,w.ships);
});
test('陀螺 · 冷却结束后停船不能上弦，重新直航可以蓄满',()=>{
 const w=createBattle(spec),u=w.ships[0];
 use(w);order(w,[1],'hold');step(w,755);
 assert.equal(u.cool,0);assert.ok(wound(u)<.2);
 assert.match(checkDevice(w,u),/直航/);
 order(w,[1],'sail');step(w,533);assert.equal(wound(u),1);
 assert.equal(use(w),'');
});
test('陀螺 · 回旋使旧航令失效，途中重设的航点仍在',()=>{
 const w=createBattle(spec),u=w.ships[0];
 assert.ok(u.path.length);
 use(w);step(w,18);assert.equal(u.path.length,0);
 order(w,[1],'course',{p:{x:35,z:314}});
 step(w,4);assert.equal(use(w),'');
 step(w,16);assert.equal(u.path.length,1);near(u.path[0].z,314);
});
