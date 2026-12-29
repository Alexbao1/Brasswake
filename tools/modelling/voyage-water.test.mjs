import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {PerspectiveCamera,Vector3} from 'three';
import {VoyageWater,waterOffsets} from '../../src/view/voyageWater.js';
import {SeaState} from '../../src/view/seaState.js';
import {recordWake} from '../../src/view/wake.js';
import {TRAIL_LIFE,TRAIL_SAMPLES} from '../../src/view/wakeWater.js';
import {drawSpeedLines} from '../../src/view/speedLines.js';

test('voyage water advances by actual elapsed game seconds at 1–32x, shares phases and holds on pause',async()=>{
 const hooks=registerHooks({load(url,ctx,next){return /\.png$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,ctx)}});
 const {Ocean}=await import('../../src/view/ocean.js').finally(()=>hooks.deregister());
 const s=new SeaState(),o=Object.assign(Object.create(Ocean.prototype),{
  travel:new VoyageWater(),surface:s,mesh:{geometry:{userData:{fine:true},index:{count:3},setDrawRange(){}}},
  target:{width:640},bank:{depth:0,shape:{x:0}},
  contact:{locate(){},advance(){}},life:{update(){}},watch:{},paintWash(...a){this.washTime=a.at(-1)},
  u:Object.fromEntries(Object.entries({swell:1,time:0,energy:0,rough:0,bedMap:{},onChart:0,inHarbor:0,
   currents:new Float32Array(12),fastSea:0,center:new Vector3(),patchOrigin:new Vector3(),washSize:0}).map(([k,value])=>[k,{value}]))
 });
 const n={time:2**27,fleet:[{speed:13}]},p=new Vector3(155122,0,-69999),land=[];
 const frame=(t,dt)=>{
  o.syncVoyage(n,t,dt);
  o.prepare(t,p,.7,land,false);
  o.update(t,p,{position:new Vector3()},new Map(),land,false);
  assert.equal(o.washTime,o.waterTime(t));
  assert.equal(s.motion,o.waterTime(t));
 };
 let t=3.5;
 frame(t,0);
 for(const rate of [1,2,4,8,16,32]){
  const last=o.waterTime(t);
  for(let i=0;i<32;i++){n.time+=rate/32;frame(t+=1/32,1/32)}
  assert.equal(o.waterTime(t)-last,rate);
  assert.equal(o.waterDelta(.01),rate/32);
  const ref=new SeaState();ref.update(last+rate,.7,1,p.x,p.z,land);
  assert.deepEqual(s.phase,ref.phase);
  assert.deepEqual(s.groups.phase,ref.groups.phase);
  assert.equal(s.amp[0],ref.amp[0]);
  if(rate===32)assert.ok(s.amp[5]<ref.amp[5]*.4);
  const height=s.height(p.x,p.z),scroll=o.u.currents.value.slice();
  frame(t,0);
  assert.equal(o.waterDelta(1),0);assert.equal(s.height(p.x,p.z),height);assert.deepEqual(o.u.currents.value,scroll);
 }
 const last=s.motion;
 n.time+=7000;frame(t+=.05,.05);assert.equal(last,s.motion);
 o.syncVoyage(null,7,.04);assert.equal(o.waterTime(7),7);assert.equal(o.waterDelta(.04),.04);
});

test('near-water UV precision survives a long journey and a camera rebase',()=>{
 const x=183321,z=-96,time=2**26;
 const sample=(x,t)=>waterOffsets(new Float32Array(12),x,z,t);
 const a=sample(x,time),b=sample(x,time+.033),c=sample(x+1,time);
 for(let i=0;i<a.length;i++)assert.ok(Math.abs(a[i])<=1&&a[i]!==b[i]);
 assert.ok(Math.abs((c[0]-a[0]-.0059)%1)<1e-6);
});

test('32x wake remains attached at 30 Hz and does not bridge a teleport',()=>{
 const s={x:0,z:0,length:47,beam:10,h:0,speed:17,model:{visible:true,position:{y:0},userData:{drive:'sail'}},trail:[],v:{water:{x:1,z:0}}};
 const step=32/30;
 for(let i=0;i<60;i++){
  s.x=i*18*step;recordWake(s,i*step,18*step,false);
 }
 const recorded=s.trail.at(-1).t-s.trail[0].t;
 assert.ok(recorded>=TRAIL_LIFE-step&&recorded<=TRAIL_LIFE);
 assert.ok(s.trail.length>=Math.floor(TRAIL_LIFE/step)&&s.trail.length<=TRAIL_SAMPLES);
 for(let i=1;i<s.trail.length;i++)assert.ok(Math.abs(s.trail[i].x-s.trail[i-1].x)<8);
 s.x+=500;recordWake(s,60*step,500,false);assert.equal(s.trail.length,0);
});

test('speed streaks reverse with motion, stay near edges and never start from orbit or during menus',()=>{
 const camera=new PerspectiveCamera(50,16/9,.1,1500),lines=[];
 const view={camera,quality:2,ocean:{travel:{owner:{},delta:1/60,blur:0,distance:42}}};
 const ctx={save(){},restore(){},beginPath(){},stroke(){},moveTo(x,y){this.a=[x,y]},lineTo(x,y){lines.push([...this.a,x,y])}};
 const lead={speed:15,vx:15,vz:0};
 const draw=(enabled=true)=>drawSpeedLines(ctx,view,lead,1280,720,enabled);
 assert.equal(draw(false),0);assert.equal(draw(),18);
 assert.ok(lines.every(([x,y,x2])=>x2<x&&(Math.abs(x-640)>355||Math.abs(y-360)>198)));
 lines.length=0;lead.vx=-15;draw();assert.ok(lines.every(([x,,x2])=>x2>x));
 view.ocean.travel.delta=0;assert.equal(draw(),0);
 view.ocean.travel.delta=.05;lead.speed=0;camera.rotation.y=1.4;camera.updateMatrixWorld();assert.equal(draw(),0);
 lead.speed=6;assert.equal(draw(),0);
});
