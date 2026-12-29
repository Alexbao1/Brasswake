import test from 'node:test';
import assert from 'node:assert/strict';
import {TAU} from '../src/math.js';
import {islands} from '../src/game/archipelago.js';
import {SeaState} from '../src/view/seaState.js';
import {WaveGroups} from '../src/view/waveGroups.js';

test('波列 · 六段涌浪的局部方向、能量坡度和遇浪频率与相位差分相符',()=>{
 const groups=new WaveGroups(),x=36.58,z=-53.71,time=235.47;
 const state={origin:[139520.75,-83957.5],direction:2.13,t:time};
 function sample(x,z,t){
  state.t=t;groups.update(state,true,false,0,0);
  groups.sample(x,z,true);
  return Object.fromEntries(['kx','kz','ax','az','frequency','gain','shift'].map(k=>[k,groups[k].slice()]));
 }
 const center=sample(x,z,time),eps=.003;
 for(const [dx,dz,dt,key,term] of [[1,0,0,'kx','shift'],[0,1,0,'kz','shift'],
  [1,0,0,'ax','gain'],[0,1,0,'az','gain'],[0,0,-1,'frequency','shift']]){
  const plus=sample(x+dx*eps,z+dz*eps,time+dt*eps);
  const minus=sample(x-dx*eps,z-dz*eps,time-dt*eps);
  for(let b=0;b<6;b++){
   const slope=(plus[term][b]-minus[term][b])/(2*eps);
   assert.ok(Math.abs(slope-center[key][b])<5e-5);
  }
 }
});

test('波列 · 平移到远海及换向时无跳变，冻结的波浪能原样重建',()=>{
 const s=new SeaState(),x=137162,z=-79211,t=236705.12;
 s.update(t,.24,.91,x,z);
 const level=s.height(x,z);
 s.update(t,.24,.91,x+21,z+15);
 assert.ok(Math.abs(level-s.height(x,z))<1e-5);
 s.update(t,2,.91,x,z);
 assert.ok(Math.abs(level-s.height(x,z))<1e-5);
 s.update(t+.016,2,.91,x,z);
 assert.ok(Math.abs(level-s.height(x,z))<.055);
 s.reset();s.update(t,.24,.91,x,z);
 assert.equal(level,s.height(x,z));
});

test('波列 · 交叉浪组在固定风向下错开，涌浪能量没有被简单放大',()=>{
 const s=new SeaState(),bins=[151,94,59,32,17,10.9].map(L=>({w:Math.sqrt(9.81*TAU/L),x:0,y:0}));
 const n=4800;
 let energy=0;
 for(let i=0;i<n;i++){
  const t=i*.125;
  s.update(t,-.66,.84,-57000,-77555,islands);
  const h=s.height(-57000,-77555);
  energy+=h*h;
  for(const b of bins){
   b.x+=h*Math.cos(b.w*t);b.y+=h*Math.sin(b.w*t);
  }
 }
 const direct=bins.reduce((sum,b)=>sum+2*(b.x*b.x+b.y*b.y)/n/energy,0);
 assert.ok(direct>.38&&direct<.74);
 const rms=Math.sqrt(energy/n);
 assert.ok(rms>.35&&rms<.55);
});
