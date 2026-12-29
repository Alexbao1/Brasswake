import test from 'node:test';
import assert from 'node:assert/strict';
import * as current from '../src/view/wake.js';
import {bowLoad,washSpan} from '../src/view/wakeFoam.js';
import {fieldSpan,closePixels,TRAIL_LIFE} from '../src/view/wakeWater.js';
import {fieldOf,read} from '../qa/b15/trail18-facts.mjs';
import {SeaState} from '../src/view/seaState.js';
import {advance,boat,draw,ink,sample} from '../qa/b15/water17/probe.mjs';

const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' / '+b);
const {recordWake}=current;
const stern=p=>[p.x-27.648*Math.cos(p.h),p.z-27.648*Math.sin(p.h)];
const blue=lines=>lines.filter(q=>q.ink==='#00f'&&!q.local);

test('低镜位 · 近景回望能容纳整段满帆尾迹，原泊位与远景覆盖不变',()=>{
 const span=washSpan(16,false);
 assert.ok(.43*fieldSpan(span)>64*.432+13.5*TRAIL_LIFE);
 assert.ok(.47*span>64*.432+13.5*9.5);
 assert.ok(11.5*closePixels/span>26);
 assert.equal(washSpan(16,true),170);
 near(washSpan(400,false),400*2.94);
 assert.equal(washSpan(3000,false),4200);
});

test('鸢尾 · 两档都能保持中心扰动连续，表层白水散开后还有水下气泡',()=>{
 for(const fine of [true,false]){
  const {s}=sample(),lines=draw(s,fine),[x,z]=stern(s),f=fieldOf(s,fine);
  assert.ok(lines.length<=(fine?116:62));
  assert.ok(lines.some(a=>a.ink==='#f00'&&!a.local));
  for(let d=2;d<80;d++)assert.ok(read(f,x-d,z)>.36,'gap '+d);
  assert.ok(read(f,x-50,z+6)>.25&&read(f,x-50,z-6)>.25);
  assert.ok(read(f,x-112,z)>0&&read(f,x-112,z)<read(f,x-28,z));
  assert.ok(read(f,x-177,z)>.32&&read(f,x-177,z,0)<.14);
  assert.equal(ink(lines,x-177,z),0); // no long, solid canvas stripe
  assert.equal(read(f,x-177,z-51),0);
  assert.equal(draw(sample('rest').s,fine).length,0);
  assert.ok(read(f,x-120,z+14)>read(f,x-6,z+14));
  if(fine)assert.ok(blue(lines).length>14);
 }
});

test('转舵与变速 · 旧白水留在实际转弯位置，艉后无弦切、回折或断口',()=>{
 for(const name of ['arc','pace'])for(const hz of [8,30,60]){
  const {s,history}=sample(name,hz),lines=draw(s),centre=blue(lines),f=fieldOf(s);
  assert.ok(centre.length>=14);
  for(let j=1;j<=6*hz;j++){
   const [x,z]=stern(history.at(-j));
   assert.ok(read(f,x,z)>.32,name+' @ '+hz+' Hz, '+j);
  }
  if(name==='arc'){
   const [x,z]=stern(s);
   assert.equal(ink(lines,x,z-130),0);
   assert.equal(read(f,x,z-130),0);
  }
  for(let i=1;i<centre.length;i++){
   const [x,z,a,b]=centre[i].lines[0],[p,q,r,t]=centre[i-1].lines[0];
   near(a,p);near(b,q);
   const cosine=((a-x)*(r-p)+(b-z)*(t-q))/Math.hypot(a-x,b-z)/Math.hypot(r-p,t-q);
   assert.ok(cosine>.9,'fold '+cosine);
  }
 }
});

test('加速过帧 · 航向跨正负 π 后仍沿弧线补样，方向向量不缩短',()=>{
 const s=boat(),rate=.16,r=13.5/rate;
 s.h=Math.PI-.16;s.speed=13.5;
 const point=h=>({x:r*Math.sin(h),z:-r*Math.cos(h),h});
 Object.assign(s,point(s.h));recordWake(s,0,0,false);
 Object.assign(s,point(-Math.PI+.16));recordWake(s,2,2*r*Math.sin(.16),false);
 assert.ok(s.trail.length>=6);
 for(const p of s.trail){
  near(Math.hypot(p.dx,p.dz),1);near(Math.hypot(p.x,p.z),r,.01);
 }
});

test('流场和暂停 · 只随流平移，停船后不再发泡，回拨与瞬移不补线',()=>{
 const {s}=sample('arc'),old=s.trail.at(-5),x=old.x,z=old.z;
 s.v.water={x:.7,z:-.3};
 const before=draw(s);
 for(let i=0;i<8;i++)recordWake(s,s.t,0,false);
 assert.deepEqual(draw(s),before);
 for(let i=0;i<10;i++)advance(s,.1,0);
 near(old.x,x+.7);near(old.z,z-.3);
 const residue=draw(s);assert.ok(residue.length&&residue.every(q=>!q.local));
 recordWake(s,s.t-.2,0,false);assert.equal(s.trail.length,0);
 for(let i=0;i<35;i++)advance(s,.05,12);
 assert.ok(s.trail.length>1);s.x+=10000;recordWake(s,s.t+.05,10000,false);
 assert.equal(s.trail.length,0);assert.equal(s.wake,null);
});

test('迎浪 · 推水随相同波面和船首升沉改变，静止无航迹，暂停不重抽',()=>{
 const {s}=sample(),sea=new SeaState(),empty=[];
 sea.windLoad=1;
 const loads=[];
 for(let i=0;i<150;i++){
  sea.update(i*.1,Math.PI,1.84,s.x,s.z,empty);
  s.ride=sea.hull(s.ride,s,s.length,s.beam,true);
  loads.push(bowLoad(s,sea));
 }
 assert.ok(Math.min(...loads)<-.4&&Math.max(...loads)>.4);
 assert.deepEqual(draw(s,true,current,sea),draw(s,true,current,sea));
 const energy=y=>draw(s,true,current,{height:()=>y}).filter(q=>q.local)
  .reduce((sum,q)=>sum+q.alpha*q.width,0);
 assert.ok(energy(20)>energy(-20)*1.2);
});
