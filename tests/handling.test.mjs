import test from 'node:test';
import assert from 'node:assert/strict';
import {angle,D} from '../src/math.js';
import {sheetPower,clothState,propWash,finSpread} from '../src/game/handling.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {changeRate,rateLimit} from '../src/game/reckoning.js';
import {sailRun,glide,kick,manoeuvre} from '../tools/handling-study.mjs';

test('后帆 · 四个来风角各有合适的帆位，同船常位始终可用，两舷对称',()=>{
 for(const type of ['swift','kite','freight','winch']){
  for(const [wind,k] of [[57,-1],[90,0],[132,1],[170,2]]){
   const speed=[-1,0,1,2].map(mark=>sailRun(type,wind,mark).endSpeed);
   assert.equal(speed.indexOf(Math.max(...speed)),k+1,type+' '+wind+' '+speed);
   assert.equal(sailRun(type,-wind,k).endSpeed,speed[k+1]);
   assert.equal(sailRun(type,wind,0,true).endSpeed,speed[1]);
   assert.ok(speed[k+1]/speed[1]<1.065);
   assert.equal(clothState({canvas:1,h:0,sheet:k},Math.PI+wind*D),'drawing');
  }
  for(const k of [-1,0,1,2])assert.equal(sailRun(type,21,k).endSpeed,0);
 }
});

test('帆态跟随绳索实际位置，顶风和收帆不误报，跨过边界没有推力突跳',()=>{
 const u={h:.04,canvas:1,sheet:0,sheetSet:1};
 const wind=angle(u.h+Math.PI+132*D);
 assert.equal(clothState(u,wind),'tight');
 assert.equal(clothState({...u,sheet:1},wind),'drawing');
 assert.equal(clothState({...u,sheet:2},wind),'loose');
 assert.equal(clothState({...u,canvas:0},wind),'idle');
 assert.equal(clothState(u,Math.PI),'irons');
 for(let k=-1;k<=2;k+=.125){
  let last;
  for(let d=0;d<=1800;d++){
   const a=d*.1*D,f=sheetPower(k,Math.sin(a),a);
   assert.ok(f>.84&&f<=1.062001);
   if(last)assert.ok(Math.abs(last-f)<.001);
   if(k===0)assert.equal(f,1);
   last=f;
  }
 }
});

test('单桨 · 短进车让舵吃到桨流，船仍会向前，反车和零速不获得额外转向',()=>{
 for(const type of ['freight','winch','bastion']){
  // Sample propeller wash during and just after the pulse, then compare
  // runout with the longer engine order after both shafts have stopped.
  const classic=kick(type,1.8,true,3.6),early=kick(type,1.8,false,3.6);
  const short=kick(type),long=kick(type,3);
  assert.ok(early.yaw>classic.yaw*1.7&&early.metres>2&&early.peak>.55);
  assert.ok(short.yaw>early.yaw&&short.metres>early.metres);
  assert.ok(long.metres>1.6*short.metres&&long.yaw>short.yaw);
  assert.equal(manoeuvre(type,()=>({helm:1})).yaw,0);
 }
 for(const shaft of [0,3,-3])for(const speed of [0,-.2,-3])
  assert.equal(propWash({speed,shaft},{drive:'screw',speed:12}),0);
});

test('鳍尾 · 收力后直滑、延后展鳍与立即展鳍各有空间和转角代价，停稳不能空转',()=>{
 for(const type of ['dawn','diver','ray','choir','leviathan']){
  const straight=glide(type,Infinity),late=glide(type,2),now=glide(type),old=glide(type,0,true);
  assert.ok(now.yaw>late.yaw&&late.yaw>straight.yaw&&now.yaw>old.yaw*1.27,type);
  assert.ok(now.metres<late.metres&&late.metres<straight.metres,type);
  assert.ok(now.peak>.88&&straight.peak===0&&now.movingUntil<straight.movingUntil);
  assert.equal(manoeuvre(type,()=>({helm:1})).yaw,0);
 }
 const s={drive:'living',speed:12};
 assert.equal(finSpread({speed:0,wheel:1,shaft:0},s),0);
 assert.equal(finSpread({speed:7,wheel:1,shaft:9},s),0);
});

test('分车和横移 · 分车须付出转速和余速，侧推可以保留原艏向',()=>{
 for(const type of ['swift','kite']){
  const run=dir=>manoeuvre(type,()=>({port:dir?1:-1,starboard:dir?-1:1}),{seconds:8});
  const a=run(true),b=run(false);assert.ok(a.yaw>10&&a.metres>0&&a.yaw===-b.yaw);
  assert.equal(manoeuvre(type,()=>({gear:1}),{seconds:8}).yaw,0);
 }
 const move=manoeuvre('gyro',()=>({side:1}),{seconds:6});
 assert.equal(move.yaw,0);assert.equal(move.x,0);assert.ok(move.z>12);
});

test('值航 · T 加速、Shift+T 减速，表盘中键切回上次选择，险情不能排队恢复，实际海速仍受近岸限制',()=>{
 const v=new Convoy(newCampaign({founder:{}})),{n}=v;
 const view={convoy:v,rate:1,paused:true};
 assert.equal(changeRate(view,true),false);
 Object.assign(n,{anchor:'up',time:20,lines:false});
 assert.ok(changeRate(view,true));assert.equal(view.rate,16);assert.equal(view.paused,false);
 assert.ok(changeRate(view,true));assert.equal(view.rate,1);
 for(const r of [2,4,8,16,32]){assert.ok(changeRate(view));assert.equal(view.rate,r)}
 assert.equal(changeRate(view),false);assert.equal(view.rate,32);
 for(const r of [16,8,4,2,1]){assert.ok(changeRate(view,-1));assert.equal(view.rate,r)}
 assert.equal(changeRate(view,-1),false);assert.equal(view.rate,1);
 for(let i=0;i<5;i++)assert.ok(changeRate(view));
 assert.ok(changeRate(view,true));assert.equal(view.rate,1);
 for(const which of ['report','signal','job','sight']){
  const old=n[which];n[which]=1;
  assert.equal(changeRate(view,true),false);assert.equal(view.rate,1);n[which]=old;
 }
 for(const which of ['threat','slow','handover','forced']){
  const old=v[which];v[which]=which==='forced'?0:true;
  assert.equal(changeRate(view,true),false);assert.equal(view.rate,1);v[which]=old;
 }
 assert.equal(view.lastRate,32);
 assert.ok(changeRate(view,true));assert.equal(view.rate,32);
 assert.ok(rateLimit(v)<32);assert.ok(v.advance(.025,view.rate)<.8);
 assert.ok(changeRate(view,true));assert.equal(view.rate,1);
});
