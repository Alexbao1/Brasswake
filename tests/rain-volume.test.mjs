import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Scene} from 'three';
import {WeatherBank} from '../src/view/weatherBank.js';
import {mod} from '../src/math.js';

function fixture(){
 const scene=new Scene(),eye=new PerspectiveCamera(),u={night:{value:0}};
 const bank=new WeatherBank(scene,u),{rain}=bank;
 eye.position.set(138104,12.5,-82716);
 const front={kind:'wind',range:-516,bearing:.71,spread:1,strength:1,wind:-.27,time:0};
 function frame(t,water,quality=2,show=true){
  bank.read({...front,time:water},front.kind==='wind'?'squall':'mist');
  bank.advance(t,eye,quality,show);
 }
 return {eye,bank,rain,front,frame,uniforms:rain.material.uniforms};
}

test('阵雨 · 三层雨丝的远近、粗细和落速都有分布，画质控制总数',()=>{
 const {frame,rain}=fixture();
 for(const [quality,count] of [[0,2900],[1,4100],[2,5400],[3,5400]]){
  frame(7,255,quality);
  const {geometry}=rain,{seed,drop}=geometry.attributes;
  assert.ok(rain.visible&&!rain.frustumCulled&&!rain.material.depthWrite);
  assert.equal(geometry.instanceCount,count);
  const groups=[0,0,0],speeds=new Set();
  let fine=0,heavy=0;
  for(let i=0;i<count;i++){
   const band=seed.getW(i)<.3?0:seed.getW(i)<.71?1:2;
   groups[band]++;
   const thick=.09+.91*drop.getX(i)**2;
   const height=.81*[24,56,112][band];
   const cycles=Math.round((7.2+12.3*thick+1.7*drop.getZ(i))*256/height);
   const speed=cycles*height/256;
   speeds.add(cycles);
   if(speed<10)fine++;
   if(speed>17)heavy++;
  }
  assert.ok(Math.min(...groups)>count*.235);
  assert.ok(fine>.18*count&&heavy>.13*count&&speeds.size>150);
 }
});

test('阵雨 · 暂停时风与雨保持原位，相机平移补偿世界坐标，高倍航行不快放落雨',()=>{
 const {bank,eye,frame,uniforms}=fixture(),delta=(x,y)=>mod(x-y+168,336)-168;
 frame(1,255.98);
 const start=uniforms.drift.value.clone();
 frame(1.016,255.98);
 assert.ok(uniforms.drift.value.equals(start));
 const fall=uniforms.fall.value.clone(),strength=uniforms.pulse.value;
 eye.position.x+=108;eye.position.z-=42;
 frame(1.032,255.98);
 const after=uniforms.drift.value.clone();
 assert.ok(Math.abs(delta(after.x,start.x)+108)<1e-6);
 assert.ok(Math.abs(delta(after.z,start.z)-42)<1e-6);
 assert.equal(after.y,start.y);
 assert.ok(uniforms.fall.value.equals(fall));
 assert.equal(strength,uniforms.pulse.value);
 frame(1.068,267.2);
 const now=uniforms.drift.value;
 assert.ok(Math.abs(now.y-.016)<1e-6&&bank.flow.w===now.y);
 assert.ok(Math.abs(delta(now.x,after.x))<.65&&Math.abs(delta(now.z,after.z))<.65);
});

test('阵雨 · 阵风改变密度与角度，远景衰减，晴空、雾和港内不生成雨线',()=>{
 const {frame,rain,eye,front,uniforms,bank}=fixture();
 const turns=[],pulse=[];
 for(let i=0;i<480;i++){
  frame(3+i*.05,2+i*.05);
  const w=uniforms.fall.value;
  turns.push(Math.atan2(w.z,w.x));pulse.push(uniforms.pulse.value);
 }
 assert.ok(Math.max(...turns)-Math.min(...turns)>.27);
 assert.ok(Math.max(...pulse)-Math.min(...pulse)>.24);
 const deck=uniforms.rainAmount.value;
 for(const y of [59,214,649]){
  eye.position.y=y;frame(27,25.95);
  assert.ok(rain.visible&&uniforms.rainAmount.value<deck&&uniforms.rainAmount.value>0);
 }
 eye.position.y=1200;frame(27,25.95);
 assert.ok(!rain.visible);
 eye.position.y=12;frame(27,25.95,1,false);
 assert.ok(!rain.visible);
 front.kind='fog';frame(27,25.95);
 assert.ok(!rain.visible);
 front.kind='wind';front.range=110;frame(27,25.95);
 assert.ok(!rain.visible);
 front.range=-500;frame(27,25.95);
 assert.ok(rain.visible);
 bank.read(null,'fair');
 assert.ok(!rain.visible&&!bank.arc.w);
});
