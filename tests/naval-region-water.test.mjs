import test from 'node:test';
import assert from 'node:assert/strict';
import {berths,islands,shores} from '../src/game/archipelago.js';
import {coasts} from '../src/game/world/coasts.js';
import {BED_SPAN,Seabed,SeaState} from '../src/view/seaState.js';
import {sampleWater,waterAtlas} from '../src/view/regionWater.js';

const look=(x,z)=>[0,1,2,3].flatMap(k=>Array.from(sampleWater(x,z,new Float64Array(3),k)));
const delta=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));

test('各港有独立水色、岸滩和波谱，码头与泊位保持一致',()=>{
 const atlas=waterAtlas();
 assert.equal(waterAtlas(),atlas);
 assert.equal(atlas.data.length,12*atlas.width*atlas.height);
 const deep=new Set(),shore=new Set(),waves=new Set();
 for(const b of berths){
  const {quay}=shores[b.id],a=look(b.x,b.z);
  assert.ok(delta(a,look(quay.x,quay.z))<1,b.name);
  assert.ok(a.every(Number.isFinite));
  deep.add([a[0],a[3],a[6]].map(Math.round).join());
  shore.add([a[1],a[4],a[7],a[2],a[5],a[8]].map(Math.round).join());
  waves.add(a.slice(9,11).map(Math.round).join());
 }
 assert.equal(deep.size,berths.length);
 assert.equal(shore.size,berths.length);
 assert.equal(waves.size,berths.length);
});

test('同一帧不同海区独立取样，跨过网格连续，原路折返没有滞后',()=>{
 const {left,top,step,width,height}=waterAtlas();
 let transitions=0;
 for(let j=4;j<height-4;j+=3)for(let i=4;i<width-4;i++){
  const x=left+i*step,z=top+(j+.27)*step;
  const a=look(x,z),b=look(x+step,z);
  if(delta(a,b)<1)continue;
  transitions++;
  assert.ok(delta(look(x-1,z),look(x+1,z))<.22);
  assert.ok(delta(look(x,z-1),look(x,z+1))<.22);
  assert.ok(delta(a.map((v,k)=>(v+b[k])*.5),look(x+step*.5,z))<1e-8);
  assert.deepEqual(look(x,z),a);
 }
 assert.ok(transitions>0);
});

test('多边形长边生成岸沫与浅滩，海床换块不会点亮远岸',()=>{
 const m=new Seabed(),step=BED_SPAN/4;
 for(const coast of coasts){
  const i=coast.points.length>>1,a=coast.points[i-1],b=coast.points[i];
  const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
  m.update(islands,x,z);
  assert.ok(m.at(x,z)>.97&&m.at(x,z,1)>.62,coast.name);
  const revision=m.revision;
  m.update(islands,x,z);
  assert.equal(m.revision,revision);
  const seam=(Math.floor((x-1060)/step)+.5)*step;
  m.update(islands,seam-.01,z);
  const before=m.at(x,z);
  m.update(islands,seam+.01,z);
  assert.ok(Math.abs(before-m.at(x,z))<.0002,coast.name);
  m.update([],x,z);
  assert.equal(m.at(x,z),0);
 }
});

test('船身和波面按自身位置读波高，暴雨仍有地域差异，切回局部场景无残留',()=>{
 const s=new SeaState(),p=berths[2],q=berths[7];
 const t=87,x=p.x,z=p.z+3200;
 s.update(t,-.6,.84,x,z,islands);
 const local=Array.from(s.waveBands(x,z));
 assert.ok(local[0]<1&&local[1]<1);
 assert.ok(s.waveBands(q.x,q.z)[0]>1);
 const height=s.height(x,z);
 assert.ok(Math.abs(s.ride({},x,z,0,.25,.25).y-height)<.02);
 s.update(t,-.6,.84,x+47,z+13,islands);
 assert.ok(Math.abs(s.height(x,z)-height)<.00001);
 s.windLoad=1;
 s.update(t,-.6,1.84,x,z,islands);
 const storm=s.waveBands(x,z);
 assert.ok(storm[0]>local[0]&&storm[0]<1);
 assert.ok(s.waveBands(q.x,q.z)[0]>1);
 s.reset();
 s.update(t,-.6,1.84,x,z,[]);
 assert.deepEqual(Array.from(s.waveBands(x,z)),[1,1]);
 assert.equal(s.rough,0);
});

test('连续航行增量更新与完整重算海床逐字节一致',()=>{
 const m=new Seabed(),full=new Seabed(),step=BED_SPAN/4;
 for(const p of [berths[0],coasts[0].points[1]]){
  let {x,z}=p;
  m.update(islands,x,z);
  for(const [dx,dz] of [[1,0],[-1,0],[0,-1],[0,2],[1,1],[-1,-2],[5,0]]){
   x+=dx*step;z+=dz*step;
   m.update(islands,x,z);
   full.clear();full.update(islands,x,z);
   assert.equal(Buffer.compare(m.bytes,full.bytes),0);
  }
 }
});
