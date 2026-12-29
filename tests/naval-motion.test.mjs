import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,order,step,replay} from '../src/sim/battle.js';
import {STEP,waterSpeed} from '../src/sim/world.js';
import {currentGear,driveBattle} from '../src/sim/navalHelm.js';
import {advanceDrive,gearFraction,gearFor,maxYaw,steerage} from '../src/sim/navalMotion.js';
import {D,angle} from '../src/math.js';
import {verifyLegacy} from '../tools/naval-legacy.mjs';

const idle={x:0,z:0,h:0,speed:0,hold:true,holdHeading:0,guide:0,auto:false,autoOrders:false,fireAtWill:false,path:[]};
const drill=(type='kite',extra={})=>({seed:14705,rules:6,ai:'cadet',friends:[type],enemies:['freight'],reefs:[],wind:0,
 deployment:[idle,{...idle,x:890,z:-850}],...extra});
const near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);

test('旧战斗 3 / 4 / 5 在 84 个原始快照的航迹、随机序列、战果与命令重放一致',()=>{
 assert.deepEqual(verifyLegacy(),{cases:14,snapshots:84,versions:[3,4,5]});
});
test('车钟只有五挡，错误指令不夺舵、不写日志、不走随机数',()=>{
 for(const [i,f] of [-.3,0,.35,.68,1].entries()){
  assert.equal(gearFraction(i-1),f);assert.equal(gearFor(f),i-1);
 }
 const w=createBattle(drill());
 for(const [key,value] of [['gear',1.5],['gear',-2],['gear',4],['helm',.5],['helm',2],['helm',NaN],['gear','2']]){
  const before=structuredClone(w);
  assert.ok(order(w,[1],key,{value}));assert.deepEqual(w,before);
 }
 for(const rules of [3,4,5])for(const key of ['gear','helm']){
  const old=createBattle(drill('kite',{rules})),before=structuredClone(old);
  assert.ok(order(old,[1],key,{value:1}));assert.deepEqual(old,before);
 }
});
test('双向压舵无航速不能旋转，停船不凭舵令加车，低速与倒车舵效减弱',()=>{
 for(const type of ['swift','kite','regent','dock','gyro','crab'])for(const side of [-1,1]){
  const w=createBattle(drill(type)),u=w.ships[0];
  assert.equal(order(w,[1],'helm',{value:side}),'');step(w,150);
  near(u.wheel,side);near(u.h,0);near(u.rudder,0);near(u.speed,0);near(u.x,0);near(u.z,0);
  assert.equal(currentGear(w,u),0);
  if(['swift','gyro'].includes(type))assert.match(order(w,[1],'skill'),/5\.9 节/);
  const flow=f=>steerage({speed:u.s.speed*f},u.s);
  assert.equal(flow(0),0);assert.ok(flow(.05)<flow(.3)&&flow(.3)<flow(.68));assert.ok(flow(-.3)<flow(.3));
  order(w,[1],'gear',{value:2});
  step(w,72);assert.ok(u.h*side>0);
  const before=u.h;
  order(w,[1],'helm',{value:0});step(w);
  assert.ok(side*u.wheel>0&&side*u.wheel<1);assert.ok(side*(u.h-before)>0);
  step(w,58);near(u.wheel,0);near(u.rudder,0);
 }
});
test('轮机惯性 · 满速停车有航程，换向经过零并受质量、推力和倒车上限约束',()=>{
 let prior=0;
 for(const type of ['swift','kite','regent']){
  const w=createBattle(drill(type)),s=w.ships[0].s;
  for(const gear of [0,-1]){
   const u={h:0,speed:s.speed};
   let zero=0,reverse=0,distance=0;
   for(let i=1;i<440;i++){
    const old=u.speed;
    advanceDrive(u,s,{speed:s.speed*gearFraction(gear)},STEP);
    assert.ok(Math.abs(u.speed-old)<s.speed*.016);
    assert.ok(u.speed<=old+1e-8&&u.speed>=-.3*s.speed-1e-8);
    if(!zero&&u.speed===0)zero=i;
    if(!reverse&&u.speed<0)reverse=i;
    if(u.speed>0)distance+=u.speed*STEP;
   }
   assert.ok(zero*STEP>4&&distance>18);near(u.speed,s.speed*gearFraction(gear));
   if(gear<0)assert.ok(reverse>zero);
   else{assert.equal(reverse,0);assert.ok(zero>prior);prior=zero}
  }
 }
});
test('舵机与自动驾驶使用同一力学，左右镜像、角速度上限和掉速逐步验证',()=>{
 const w=createBattle(drill()),s=w.ships[0].s;
 const manual=structuredClone(w.ships[0]),pilot=structuredClone(w.ships[0]),port={h:0,speed:s.speed};
 for(const u of [manual,pilot])Object.assign(u,{speed:s.speed,hold:false});
 manual.helm=1;
 for(let i=0;i<146;i++){
  const h=manual.h,goal={speed:s.speed,h:pilot.h+Math.PI/2};
  driveBattle(w,manual,goal,STEP);driveBattle(w,pilot,goal,STEP);
  advanceDrive(port,s,{speed:s.speed,helm:-1},STEP);
  for(const k of ['shaft','rudder','wheel','speed','h'])near(manual[k],pilot[k]);
  near(manual.h,-port.h);near(manual.speed,port.speed);
  assert.ok(Math.abs(angle(manual.h-h))<=maxYaw(s)*STEP+.00001);
 }
 assert.ok(manual.speed<s.speed*.96);assert.ok(manual.h>15*D);
});
test('短按舵、持续压舵、急退与航点接管均可按同刻命令重放',()=>{
 const s=drill(),w=createBattle(s),u=w.ships[0];
 order(w,[1],'gear',{value:3});step(w,180);
 assert.ok(u.speed>waterSpeed(w,u)*.5);
 order(w,[1],'helm',{value:1,pulse:true});step(w,13);assert.equal(u.helm,1);
 step(w);assert.equal(u.helm,0);step(w,18);assert.ok(u.h>0);
 order(w,[1],'helm',{value:-1});step(w,61);
 assert.equal(u.wheel,-1);
 order(w,[1],'gear',{value:-1});assert.ok(u.speed>0);assert.equal(currentGear(w,u),-1);
 step(w,146);assert.ok(u.speed<0);
 assert.equal(order(w,[1],'course',{p:{x:440,z:120}}),'');assert.equal(u.helm,null);
 assert.equal(u.throttle,1);assert.equal(u.path.length,1);
 step(w,100);assert.deepEqual(replay(s,structuredClone(w.commands),w.tick),w);
 order(w,[1],'helm',{value:1});assert.equal(u.path.length,0);
 assert.deepEqual(replay(s,JSON.parse(JSON.stringify(w.commands)),w.tick),w);
});
