import assert from 'node:assert/strict';
import {test} from 'node:test';
import {recordWake,paintWake} from '../src/view/wake.js';
import {TRAIL_SAMPLES,TRAIL_LIFE,WakeWater} from '../src/view/wakeWater.js';

function vessel(drive='sail'){
 return {length:64,beam:11.5,x:0,z:0,h:0,speed:0,trail:[],v:{},
  model:{visible:true,position:{y:0},userData:{drive,sailOnly:drive==='sail'}},
  runningRig:{pivot:0,transverse:0,starboard:0,port:0,shaft:0}};
}
function run(s,steps,dt,speed,shaft=0){
 const base=s.clock??0;
 s.speed=speed;s.runningRig.shaft=shaft;
 for(let i=1;i<=steps;i++){
  const ds=speed*dt;
  s.x+=ds*Math.cos(s.h);s.z+=ds*Math.sin(s.h);
  recordWake(s,s.clock=base+dt*i,Math.abs(ds),false);
 }
}
// Integrate each recorded stripe's width and pressure in model coordinates,
// before ocean noise, ambient lighting and the view projection are applied.
function inspect(s,time=s.clock??0){
 const state=[],strokes=[];
 const c={
  globalAlpha:1,lineWidth:1,lineCap:'round',
  save(){state.push([this.globalAlpha,this.lineWidth,this.lineCap])},
  restore(){[this.globalAlpha,this.lineWidth,this.lineCap]=state.pop()},
  translate(){},rotate(){},beginPath(){this.distance=0;this.lines=[]},
  moveTo(x,z){this.pos=[x,z]},
  lineTo(x,z){
   const [a,b]=this.pos;
   this.distance+=Math.hypot(x-a,z-b);this.pos=[x,z];this.lines.push([a,b,x,z]);
  },
  quadraticCurveTo(x,z,a,b){this.lineTo(a,b)},
  bezierCurveTo(x,z,a,b,u,v){this.lineTo(u,v)},
  stroke(){
   assert.ok(this.globalAlpha>0&&this.globalAlpha<=1);
   const mass=this.globalAlpha*this.lineWidth*this.distance;
   assert.ok(Number.isFinite(mass));
   strokes.push({lines:this.lines,cap:this.lineCap,mass,alpha:this.globalAlpha});
  }
 };
 paintWake(c,s,time,2);
 assert.equal(state.length,0);assert.equal(c.globalAlpha,1);assert.equal(c.lineCap,'round');
 const track=strokes.filter(q=>q.cap==='butt');
 const sum=rows=>rows.reduce((x,r)=>x+r.mass,0);
 return {strokes,track,center:sum(track.filter(q=>q.lines.length===1)),
  arms:sum(track.filter(q=>q.lines.length===2)),total:sum(strokes)};
}

test('同样排水速度下纯帆和滑行船都有双侧波，只有实际推进的机械船有强轴流',()=>{
 const sail=vessel(),coast=vessel('twin'),engine=vessel('twin');
 run(sail,640,1/32,11.4,11.4);run(coast,640,1/32,11.4);run(engine,640,1/32,11.4,11.4);
 const a=inspect(sail),b=inspect(coast),d=inspect(engine);
 assert.ok(a.arms>a.center*3&&a.center>0);
 assert.ok(d.center>a.center*4&&b.center<d.center*.21);
 assert.ok(sail.trail.every(p=>!p.push));assert.ok(engine.trail.every(p=>p.push));
 assert.ok(sail.trail.length>45&&sail.trail.length<=TRAIL_SAMPLES);
 for(const seg of a.track.filter(q=>q.lines.length===2)){
  const [lhs,rhs]=seg.lines;
  assert.ok(lhs[1]>0&&rhs[1]===-lhs[1]);
 }
});

test('收帆后微速白沫衰减，停船后不会继续把航迹连至当前船位',()=>{
 const s=vessel(),slow=vessel();
 run(s,400,.05,11.4);run(slow,400,.05,2.15);
 const intensity=inspect(s).total;
 assert.ok(inspect(slow).total<intensity*.1);
 const last={...s.wake},count=s.trail.length;
 run(s,23,.05,0);
 assert.ok(s.wake.idle);assert.ok(s.trail.length<=count+1);
 const sealed=s.trail.at(-1);
 assert.equal(sealed.t,last.t);assert.equal(sealed.x,last.x);
 const paused=inspect(s);
 assert.ok(paused.total>intensity*.2&&paused.total<intensity*.7);
 assert.ok(paused.track.every(seg=>seg.lines.every(p=>Math.abs(p[2]-p[0])<5)));
 run(s,40,.05,0);
 assert.equal(s.trail.at(-1),sealed);
 assert.ok(inspect(s).total>0&&inspect(s).total<paused.total);
 run(s,157,.05,0);
 assert.equal(inspect(s).total,0);
 const f=new WakeWater(true);f.begin(s,336);f.add(s,s.clock);
 assert.ok(f.active&&f.bytes.some((b,i)=>i%4===2&&b>0));
 run(s,Math.ceil((TRAIL_LIFE-11+.1)/.05),.05,0);
 assert.equal(inspect(s).total,0);assert.equal(s.trail.length,0);
 f.begin(s,336);f.add(s,s.clock);assert.ok(!f.active);
});

test('原地差速只在两侧扰动水面，单桨和纯帆无原地搅水',()=>{
 for(const drive of ['twin','paddle','vector','screw','sail']){
  const s=vessel(drive);
  Object.assign(s.runningRig,{pivot:1,starboard:-5,port:5});run(s,30,1/30,0);
  const {track,strokes}=inspect(s);
  assert.equal(track.length,0);
  const can=['twin','paddle','vector'].includes(drive);
  assert.equal(strokes.length,can?4:0);
  for(const q of strokes)for(const [a,b,x,z] of q.lines)assert.ok(Math.hypot(x-a,z-b)<1.3*s.beam);
  s.v.moored=true;assert.equal(inspect(s).total,0);
 }
});

test('加速跳时、退回旧时刻、潜水、退入港湾、失去视野都立即断开尾流',()=>{
 for(const reason of ['jump','rewind','dive','quay','hidden','moored','gap']){
  const s=vessel();run(s,60,.1,11);
  assert.ok(s.trail.length>1);
  if(reason==='jump')s.x+=130000;
  if(reason==='dive')s.model.position.y=-20;
  if(reason==='hidden')s.model.visible=false;
  if(reason==='moored')s.v.moored=true;
  recordWake(s,reason==='rewind'?0:reason==='gap'?22:6.1,reason==='jump'?130000:0,reason==='quay');
  assert.equal(s.trail.length,0,reason);assert.equal(inspect(s).total,0,reason);
 }
});

test('倒车从新船位出发，旧波不会跟着转舵，采样帧率不会使泡沫累积增白',()=>{
 const s=vessel('twin');run(s,200,.05,9,9);
 const point={...s.trail.at(-1)};
 s.h=.33;run(s,3,.05,9,9);assert.deepEqual(s.trail.at(-1),point);
 run(s,1,.05,-3,-4);assert.equal(s.wake.dir,-1);
 const first=s.trail.findIndex(p=>p.dir===-1);
 assert.ok(first>0&&s.trail[first].first);assert.ok(s.trail.slice(0,first).every(p=>p.dir===1));
 assert.deepEqual(s.trail.find(p=>p.t===point.t),point);
 run(s,80,.05,-3,-4);
 assert.ok(s.trail.slice(first).every(p=>p.dx<0&&p.dir===-1));assert.ok(inspect(s).arms>0);
 const masses=[12,24,60,120].map(rate=>{
  const q=vessel();run(q,rate*15,1/rate,10);return inspect(q).total;
 });
 assert.ok(Math.max(...masses)/Math.min(...masses)<1.06);
});
