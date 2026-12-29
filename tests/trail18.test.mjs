import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector4} from 'three';
import {advance,boat,draw,recorder} from '../qa/b15/water17/probe.mjs';
import {fieldOf,lift,read,stern,straight} from '../qa/b15/trail18-facts.mjs';
import {Ocean} from '../qa/b15/trail18/ocean-fixture.mjs';
import {recordWake} from '../src/view/wake.js';
import {TRAIL_LIFE,TRAIL_SAMPLES,WakeWater,closePixels,fieldSize} from '../src/view/wakeWater.js';
import {VoyageWater} from '../src/view/voyageWater.js';
import {moveWaterFrame} from '../src/view/seaFrame.js';

const near=(a,b,err=1e-7)=>assert.ok(Math.abs(a-b)<=err,a+' ≠ '+b);
const forward=(s,t,pace=0,turn=0)=>{for(let i=0;i<t*30;i++)advance(s,1/30,pace,turn)};
const sum=f=>f.bytes.reduce((a,b)=>a+b,0);

test('同一鸢尾 · 对水航速决定滞留距离，两档都能从密泡过渡到只有微弱水纹',()=>{
 for(const fine of [true,false]){
  let earlier=0;
  for(const v of [0,3,6,10,13.5]){
   const s=straight(v),field=fieldOf(s,fine),x=stern(s);
   let length=0;
   for(let d=1;d<660;d++)if(read(field,x-d,0)>.08)length=d;
   if(v===0){assert.equal(field.active,false);assert.equal(length,0);continue}
   assert.ok(length>earlier);
   earlier=length;
   if(v!==13.5)continue;
   assert.ok(length>350&&length<550);
   assert.ok(read(field,x-40,0,0)>.07&&read(field,x-300,0,0)<.01);
   assert.ok(read(field,x-350,0)>.12&&read(field,x-540,0)<.04);
   assert.equal(read(field,x-619,0),0);
   assert.equal(read(field,x-310,120),0);
   for(const focus of [16,305,780,1500]){
    const at=fieldOf(s,fine,focus);
    assert.ok(read(at,x-330,0)>.1&&read(at,x-73,0)>.36);
   }
  }
 }
});

test('艉后水面 · 两舷有正负起伏，宽度随船迹展宽，远处不画平带',()=>{
 const s=straight(),x=stern(s);
 for(const fine of [true,false]){
  const f=fieldOf(s,fine);
  for(const side of [-1,1]){
   let min=0,max=0;
   for(let d=0;d<155;d+=2)for(let u=7;u<78;u+=1.5){
    const y=lift(f,x-d,u*side);
    min=Math.min(min,y);max=Math.max(max,y);
   }
   assert.ok(min<-.028&&max>.2&&max<.49,[min,max].join(' / '));
   // The rolling core meanders. Measure each half-width at the same
   // .08 threshold as the profiles, not equal intensity on both sides.
   const reach=d=>{
    let w=0;
    for(let i=0;i<=48;i+=.25)if(read(f,x-d,i*side)>.08)w=i;
    return w;
   };
   assert.ok(reach(185)>14&&reach(5)<11);
  }
  assert.ok(draw(s,fine).every(row=>row.local||row.lines.every(l=>Math.min(l[0],l[2])>x-158)));
 }
});

test('停船只封住原航段，漂移由水流决定，三秒和十秒后仍有余波，最终归零',()=>{
 const s=straight(),x=stern(s),z=s.z,old=s.trail.at(-12),where={...old};
 s.v.water={x:.45,z:-.18};
 const before=sum(fieldOf(s));
 forward(s,3);
 assert.ok(s.wake.idle&&s.trail.at(-1).t===s.wake.t);
 const seal=s.trail.at(-1),after=sum(fieldOf(s));
 assert.ok(after>0&&after<before);
 assert.ok(draw(s).every(row=>!row.local));
 forward(s,7);
 assert.equal(s.trail.at(-1),seal);
 near(old.x,where.x+4.5);near(old.z,where.z-1.8);
 const f=fieldOf(s);
 assert.ok(read(f,x-54+4.5,z-1.8)>.3&&sum(f)<after);
 forward(s,12);
 assert.equal(draw(s).length,0);assert.ok(fieldOf(s).active);
 forward(s,TRAIL_LIFE-21);
 assert.equal(s.wake,null);assert.equal(s.trail.length,0);assert.equal(fieldOf(s).active,false);
});

test('倒车和再起步 · 新旧艉点各自留在水中，不能从船尾穿到船头',()=>{
 const s=straight(12),end=s.x;
 forward(s,2,-6);
 const first=s.trail.find(p=>p.dir===-1);
 assert.ok(first?.first&&s.wake.dir===-1);
 assert.ok(s.trail.some(q=>q.dir===1));
 const f=fieldOf(s);
 assert.ok(read(f,end-90,0)>.34&&read(f,end+23,0)>.12);
 assert.equal(read(f,end,0),0);
 for(const q of draw(s))if(!q.local)for(const [a,,b] of q.lines)assert.ok(Math.abs(a-b)<6);
 forward(s,2);s.h=Math.PI/2;forward(s,2,6);
 assert.ok(s.trail.filter(q=>q.first).length>=2);
 assert.ok(read(fieldOf(s),end-90,0)>.25);
});

test('连续转向后直行 · 二十秒前的折弯仍在，弯内和现艏线后方保持空水',()=>{
 const s=straight(13.5,undefined,57),sites=[];
 for(let j=0;j<23*30;j++){
  advance(s,1/30,13.5,j<300?Math.PI/20:0);
  if(j%60===0)sites.push([s.x-27.648*Math.cos(s.h),s.z-27.648*Math.sin(s.h)]);
 }
 for(const fine of [true,false]){
  const f=fieldOf(s,fine);
  for(const [x,z] of sites)assert.ok(read(f,x,z)>.15);
  assert.equal(read(f,s.x,s.z-350),0);
  assert.equal(read(f,s.x-120,s.z-140),0);
 }
});

test('容量与稳定性 · 不同帧率和 32 倍跨帧均限长，不因前端新增一个点而移动整条旧痕',()=>{
 for(const hz of [8,24,30,60,120]){
  const s=straight(13.5,undefined,85,hz),f=fieldOf(s);
  assert.ok(s.trail.length<=TRAIL_SAMPLES&&s.t-s.trail[0].t<=TRAIL_LIFE);
  assert.ok(read(f,stern(s)-437,0)>.058);
 }
 const fast=boat();
 for(let i=0;i<15;i++)advance(fast,8,13.5);
 assert.ok(fast.trail.length<=TRAIL_SAMPLES);
 const f=fieldOf(fast);
 for(let i=2;i<194;i++)assert.ok(read(f,stern(fast)-i,0)>.34);
 for(const fine of [true,false]){
  const s=straight(),origin={...s},field=new WakeWater(fine),x=stern(s);
  const last=[];
  for(let i=0;i<32;i++){
   field.begin(origin,336);field.add(s,s.t);
   let j=0;
   for(let d=110;d<330;d+=4.5)for(let b=-20;b<60;b+=4.5)for(let k=0;k<4;k++){
    const v=read(field,x-d,b,k);
    if(i)near(v,last[j],.055);
    last[j++]=v;
   }
   advance(s,1/30,13.5);
  }
 }
});

test('驱动分工 · 帆、空转和双桨余速有船波，带负荷的轴流更强，明轮在侧',()=>{
 const make=(drive,load)=>{
  const s=boat();s.model.userData.drive=drive;
  Object.assign(s.runningRig,{load,port:load*8,starboard:load*12});
  forward(s,15,11.4);
  return s;
 };
 const sail=make('sail',1),coast=make('twin',0),power=make('twin',1),wheel=make('paddle',1);
 const core=s=>draw(s).reduce((acc,q)=>acc+(!q.local&&q.ink==='#00f'?q.alpha*q.width:0),0);
 assert.equal(core(sail),core(coast));assert.ok(core(power)>core(sail)*4&&core(power)>core(wheel)*3);
 assert.ok(sail.trail.every(p=>!p.push)&&power.trail.every(p=>p.push&&p.bias>0));
 assert.equal(draw(wheel).filter(q=>q.local&&q.ink==='#dc00ff').length,2);
 assert.ok(read(fieldOf(sail),stern(sail)-18,0)>.38);
});

test('回拨、跳时、入港、抛离视野、潜水及系泊 · 无航迹残影、无坐标泄露',()=>{
 for(const why of ['rewind','gap','lost','dive','moor','harbor','jump']){
  const s=straight(12,undefined,4);
  const f=fieldOf(s);
  assert.ok(f.active);
  if(why==='lost')s.model.visible=false;
  if(why==='dive')s.model.position.y=-16;
  if(why==='moor')s.v.moored=true;
  recordWake(s,s.t+(why==='rewind'?-2:why==='gap'?10:.05),why==='jump'?2000:0,why==='harbor');
  assert.equal(s.wake,null,why);assert.equal(s.trail.length,0,why);
  f.begin(s,336);f.add(s,s.t);assert.ok(!f.active&&f.bytes.every(c=>!c));
 }
});

test('航海/交战时钟、暂停与坐标重设 · 不积累重复笔触，不凭画面时间长出新尾迹',()=>{
 const s=straight(),o=Object.create(Ocean.prototype),n={time:137,fleet:[s]};
 o.travel=new VoyageWater();o.syncVoyage(n,80,.1);near(o.waterTime(80),80);
 o.syncVoyage(n,81,.1);near(o.waterTime(81),80);
 const f=fieldOf(s),old=s.trail.length;
 for(let j=0;j<3;j++)recordWake(s,o.waterTime(81),0,false);
 assert.equal(s.trail.length,old);assert.deepEqual(fieldOf(s).bytes,f.bytes);
 n.time+=3.2;o.syncVoyage(n,81.1,.1);near(o.waterTime(81.1),83.2);
 o.syncVoyage(null,2,.1);near(o.waterTime(2.15),2.15);
 const q=read(f,stern(s)-152,0);
 moveWaterFrame({center:{x:0,z:0},ocean:{surface:{shiftFrame(){}}}},[s],-6435,2011);
 near(read(fieldOf(s),stern(s)-152,s.z),q,.06);
});

test('海面入口 · 一张共用水场，重叠不溢出，交战暂停复用，换档和隐蔽正确失效',()=>{
 const o=Object.create(Ocean.prototype),s=straight(),origin={x:s.x,z:0};
 const ctx=Object.assign(recorder(),{canvas:{width:closePixels},setTransform(){},fillRect(){},scale(){},
  createRadialGradient(){return {addColorStop(){}}}});
 Object.assign(o,{ctx,u:{wakeSheet:{value:null},wakeFrame:{value:new Vector4()}},
  life:{paint(){}},wash:{},target:{width:720}});
 const ships=new Map([[1,s]]);
 const same=()=>o.sameWash(s.t,origin,336,ships,[]);
 const paint=()=>o.paintWash(ships.values(),[],336,origin,s.t);
 assert.equal(same(),false);paint();
 assert.equal(same(),true);
 const first=o.u.wakeSheet.value;
 assert.equal(o.passage.size,fieldSize(true));assert.equal(first.image.data,o.passage.bytes);
 for(let i=2;i<=22;i++)ships.set(i,s);
 assert.equal(same(),false);paint();
 assert.equal(o.u.wakeSheet.value,first);
 assert.ok(read(o.passage,stern(s)-55,0)>.99);
 let disposed=false;first.addEventListener('dispose',()=>{disposed=true});
 o.target.width=240;
 assert.equal(same(),false);paint();
 assert.equal(o.passage.size,fieldSize(false));assert.ok(disposed&&o.u.wakeFrame.value.w===1);
 s.model.visible=false;
 assert.equal(same(),false);paint();
 assert.equal(o.u.wakeFrame.value.w,0);
});
