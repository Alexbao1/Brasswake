import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ITEMS} from '../../src/game/atlas.js';
import {cargoModel,cargoGeometry} from '../../src/view/cargoModels.js';
import {BattleVolumes} from '../../src/view/battleVolumes.js';
import {shotTrace,repairWork} from '../../src/view/battleTraces.js';
import {Effects} from '../../src/view/effects.js';

test('cargo lod and quay dimensions',()=>{
 let near=0,far=0;
 for(const key of ITEMS){
  const g=cargoGeometry(key),n=g.attributes.position.count/3,m=cargoModel(key).tint.length;
  for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
  const box=g.boundingBox,center=box.getCenter(new T.Vector3());
  assert.ok(Math.abs(box.min.y)+Math.abs(center.x)+Math.abs(center.z)<1e-5);
  assert.ok(Math.abs(Math.max(...box.getSize(new T.Vector3()).toArray())-1)<1e-5);
  assert.ok(n<m&&n<=1600,key);near+=m;far+=n;g.dispose();
 }
 console.log(ITEMS.length,'near',near,'port',far);
});

const q={team:1,kind:'hot',x:100,y:7,z:12,dx:1,dz:0,h:0,travel:80,range:180,speed:150,height:10,startY:6};
const record=()=>({items:[],put(...p){this.items.push(p)}});
test('broadside uses short tapered traces, at-anchor repairs stay separate from battle repairs',()=>{
 const view={camera:new T.PerspectiveCamera(),distance:298,battleFrame:{inSight:p=>p.x>=98}};
 const ship={model:new T.Group(),v:{repair:11},s:{deck:4.7},length:64,beam:11.5,h:0};
 for(const quality of [0,2]){
  const fx={mist:record(),flare:record()},lines=record();
  view.quality=quality;
  for(const team of [0,1])shotTrace({...q,kind:'solid',team,speed:154},view,lines,fx);
  assert.equal(lines.items.length,2);
  assert.ok(lines.items.every(([a,b])=>a[0]>b[0]&&b[0]>=98));
  assert.notDeepEqual(lines.items[0][2],lines.items[1][2]);
  assert.ok(fx.flare.items.length>0&&fx.flare.items.every(p=>p[3]>p[4]&&p[6]===4));
  fx.flare.items.length=0;
  repairWork(ship,37.65,fx,false,!quality);
  const welds=fx.flare.items.filter(p=>p[6]===2);
  assert.equal(welds.length,2);
  assert.ok(welds.every(p=>p[1]>ship.s.deck&&Math.abs(p[2])>ship.beam*.5));
  assert.equal(fx.flare.items.length,quality?10:6);
  ship.v.repair=0;
  fx.flare.items.length=0;
  repairWork(ship,37.65,fx,false,!quality);
  assert.ok(fx.flare.items.filter(p=>p[6]===2).every(p=>p[1]<ship.s.deck));
  ship.v.repair=11;
 }
});

test('shot tail and repair stay on visible side of fog',()=>{
 const fx={mist:record(),flare:record()},lines=record();
 const view={quality:2,distance:326,battleFrame:{inSight:p=>p.x>=90}};
 shotTrace(Object.freeze(q),view,lines,fx);
 const [a,b,c]=lines.items[0];
 assert.deepEqual(a,[100,7,12]);assert.ok(b[0]>=90&&b[0]<100);
 assert.ok(fx.flare.items.every(([x])=>x>=90));
 shotTrace({...q,team:0},view,lines,fx);
 assert.notDeepEqual(lines.items[1][2],c);
 const ship={model:new T.Group(),v:{},s:{deck:5},length:66,beam:12,h:.56};
 ship.model.visible=false;
 repairWork(ship,2,fx,true,false);assert.equal(fx.mist.items.length,0);
 ship.model.visible=true;repairWork(ship,2,fx,true,false);
 assert.equal(fx.mist.items.length,2);
 assert.ok(fx.mist.items.every(([x,,z])=>Math.hypot(x,z)<22));
});

test('volumes respect event visibility, pause, wind and quality',()=>{
 const scene=new T.Scene(),vol=new BattleVolumes(scene);
 const events=['gun','splash','hit'].map((kind,id)=>({id,kind,x:2,z:3,y:4,t:1,owner:1,target:1,dir:.33,amount:33,round:1}));
 const frame={shots:[q],w:{events},visibleEvent:()=>false,eventTime:e=>e.t};
 const view={quality:2,distance:251,noise:new T.Texture(),battleFrame:frame,ships:new Map([[1,{model:new T.Group(),s:{deck:5,bore:16},x:0,z:0,h:0,length:61,beam:12}]])};
 const sample=(wind=7)=>{
  vol.begin(view,1.08,wind,2);vol.finish();
  return vol.batches.map(b=>Array.from(b.mesh.instanceMatrix.array.slice(0,b.mesh.count*16)));
 };
 assert.deepEqual(sample().map(x=>x.length),[16,0,0]);
 frame.visibleEvent=()=>true;
 const visible=sample();assert.deepEqual(visible,sample());
 assert.ok(visible.every(arr=>arr.length&&arr.every(Number.isFinite)));
 assert.notDeepEqual(sample(-7)[1],visible[1]);
 view.quality=0;assert.ok(sample()[1].length<visible[1].length);
 for(const b of [vol.fire,vol.spray]){
  const shader={...T.ShaderLib.basic,uniforms:{}};
  b.mesh.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.billowGain.value,0);
  assert.match(shader.fragmentShader,/vapor/);
  view.quality=2;b.animate(view,1);
  assert.equal(shader.uniforms.billowGain.value,1);
  view.distance=760;b.animate(view,1);
  assert.ok(shader.uniforms.billowGain.value>0&&shader.uniforms.billowGain.value<1);
  view.quality=0;view.distance=251;
 }
 view.noise.dispose();
 assert.equal(scene.children.length,3);vol.dispose();assert.equal(scene.children.length,0);
});

test('muzzle blast is brief, smoke outlasts heat, low quality thins the secondary effects',()=>{
 const scene=new T.Scene();scene.fog=new T.FogExp2();
 const fx=new Effects(scene,null);
 fx.event({kind:'gun',dir:0,x:0,y:3,z:0});
 assert.ok(fx.queue.every(p=>p.vx>0&&p.life>fx.sparks[0].life));
 const count=fx.queue.length;
 fx.reset();fx.eventDetail=.55;
 fx.event({kind:'gun',dir:0,x:0,y:3,z:0});assert.ok(fx.queue.length<count);
 fx.reset();fx.event({kind:'hit',x:1,y:4,z:0});
 assert.ok(fx.queue.some(p=>p.life<1)&&fx.queue.some(p=>p.life>1));
});
