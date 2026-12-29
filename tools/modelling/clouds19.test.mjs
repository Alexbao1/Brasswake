import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {skyUniforms,moveSky,volume,scatter} from '../../src/view/skyVolume.js';
import {bankSky} from '../../src/view/weatherSky.js';
import {WeatherBank} from '../../src/view/weatherBank.js';
import {waterWeather,fronts,movingFront} from '../../src/game/weather.js';
import {skyPosition} from '../../src/game/reckoning.js';
import {skyDepth} from '../../src/game/cloudField.js';

const u=Object.fromEntries(Object.entries(skyUniforms()).map(([k,value])=>[k,{value}]));
u.night={value:0};
const bank=new WeatherBank(new T.Scene(),u),camera=new T.PerspectiveCamera();
const origin={x:1500,z:-1700},bearing=.713;
function at(range,time=25,delta=0,kind='wind'){
 const front={kind,x:origin.x+(range+1880)*Math.cos(bearing),z:origin.z+(range+1880)*Math.sin(bearing),r:1880};
 const {bank:b,zone}=waterWeather(origin,time,1,front,true);
 b.wind=-.23;
 const sky=skyPosition({day:1,time},origin,b);
 moveSky(u,sky,sky.air);
 bank.read(b,zone?(kind==='wind'?'squall':'mist'):'fair');
 bank.anchor.set(origin.x,origin.z);bank.advance(time,camera,1,true,delta);
 return sky;
}
test('shared low levels and bounded weather shader',()=>{
 assert.match(volume,/return airAt\(d.xz\*distance/);
 assert.equal(bankSky.match(/airAt\(source,/g).length,2);
 assert.ok(!bankSky.includes('linesOfRain'));
 assert.match(scatter,/inFront\*=mix\(1\.,transmission,nearCloud\)/);
 assert.ok(!volume.includes('weatherBolt'));
 assert.equal((volume+scatter).match(/for\(/g).length,1);
});
test('same solar sight through dry, approaching, inside and fog',()=>{
 const sight={bearing,altitude:.16},away={...sight,bearing:bearing+Math.PI};
 const rows=[5100,2300,200,0,-500].map(r=>{
  const sky=at(r),c=u.stormCentre.value;
  assert.deepEqual(c.toArray(),sky.air.front);
  assert.deepEqual(u.driftSky.value.toArray(),sky.air.flow);
  if(c.w)assert.ok(Math.abs(c.x*bank.arc.y-c.y*bank.arc.x)<1e-8);
  return [skyDepth(sky.air,sight),skyDepth(sky.air,away),bank.depth,bank.shape.y];
 });
 console.log('optical depth, reverse, cover, rain',rows);
 assert.ok(rows[1][0]>rows[0][0]+3);
 assert.equal(rows[1][1],rows[0][1]);
 assert.ok(rows[3][3]<1e-8&&rows[4][3]>.99);
 for(let i=1;i<rows.length;i++)assert.ok(rows[i][2]>=rows[i-1][2]);
 const edge=r=>skyDepth(at(r).air,sight);
 assert.ok(Math.abs(edge(2300)-edge(2300.01))<.01);
 at(-500,25,0,'fog');assert.equal(u.stormCentre.value.w,0);assert.equal(bank.rain.visible,false);
 assert.ok(Math.abs(u.starFrame.value.determinant()-1)<1e-6);
});
test('moving wind front remains anchored and orbit during pause does not restart lightning',()=>{
 const site=fronts.at(-1);
 const a=movingFront(site,1,100),d=movingFront(site,1,220);
 assert.notEqual(a.x,d.x);
 for(const [front,time] of [[a,100],[d,220]]){
  const {bank:b}=waterWeather(origin,time,1,front,true);
  const sky=skyPosition({time,day:1},origin,b);
  const [x,z]=sky.air.front;
  assert.ok(Math.hypot(x*1000+origin.x-front.x,z*1000+origin.z-front.z)<1e-6);
 }
 bank.clear();camera.position.set(1633,157,-1800);
 for(let i=0;i<=94;i++)at(-500,i*.05,.05);
 assert.ok(bank.rain.visible&&bank.strike===1&&bank.bolt.z>.6);
 const state=()=>[bank.arc,bank.origin,bank.bolt,bank.flow,bank.slide,u.stormCentre.value,u.driftSky.value].map(v=>v.toArray());
 const prior=state();camera.position.set(1502,9,-1710);camera.rotation.y=1.46;
 at(-500,94*.05,0);assert.deepEqual(state(),prior);
 bank.reducedMotion=true;
 for(let i=95;i<510;i++)at(-500,i*.05,.05);
 assert.equal(bank.strike,1);assert.equal(bank.bolt.z,0);
});
