import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {TYPES,HULLS,vessel} from '../src/game/hulls.js';
import {makeShip} from '../src/view/ships.js';
import {updateMachines} from '../src/view/sculpt.js';
import {Exhaust} from '../src/view/exhaust.js';
import {Pilothouse} from '../src/view/pilothouse.js';
import {underway} from '../src/view/underway.js';
import {steerShip} from '../src/game/shiphandling.js';

const near=(a,b,eps=1e-4)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`);
const ship=(type,lod=2,overrides={},mat=null)=>{
 const v=Object.assign(vessel(type,1),{x:0,z:0,h:0,speed:0,rudder:0,canvas:0,telegraph:0},overrides);
 const s=HULLS[type],model=makeShip(v,mat,lod);
 return {model,v,s,lod,speed:v.speed,h:v.h,length:s.length,beam:s.beam};
};
const part=(item,name)=>item.model.userData.mechanics.find(a=>a.action.type===name);
const rigParts=(item,name)=>item.model.userData.mechanics.filter(a=>a.action.type===name);
const clean=item=>item.model.traverse(o=>o.geometry?.dispose());

test('驾驶台随船摇摆，实物罗经按船首转动，切换视角和离场会正确隐藏与清理',()=>{
 const view={scene:new T.Scene(),camera:new T.PerspectiveCamera(),sunDir:new T.Vector3(1,1,0)};
 const oldLayers=view.camera.layers.mask;
 const house=new Pilothouse(view);
 const eye={mode:'pilot',ship:{h:0,model:new T.Group()},look:0,tilt:0};
 view.camera.position.set(131000,18,-104987);
 eye.ship.model.rotation.set(.043,0,-.021);
 house.update({...eye,mode:'bow'},2);
 assert.equal(view.scene.children.length,0);
 house.update(eye,3);
 const {root,top,card}=house;
 assert.ok(root.visible&&top.visible);
 assert.equal(root.children.length,3);
 assert.ok(view.camera.position.equals(root.position));
 assert.ok(eye.ship.model.quaternion.equals(root.quaternion));
 const mirror=new T.PerspectiveCamera();
 let reclaimed=0;
 for(const m of root.children){
  assert.ok(!m.castShadow&&m.layers.test(view.camera.layers)&&!m.layers.test(mirror.layers));
  assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
  m.geometry.addEventListener('dispose',()=>reclaimed++);
 }
 house.material.addEventListener('dispose',()=>reclaimed++);
 // Sailing east places north to port. Turning one's head never turns the card.
 const north=()=>new T.Vector3(0,1,0).applyQuaternion(card.quaternion);
 near(north().z,-1);
 house.update({...eye,look:1.2,tilt:.42,observing:true},4);
 assert.ok(root.visible&&!top.visible&&root.position.distanceTo(view.camera.position)>.05);
 near(north().z,-1);
 eye.ship.h=-Math.PI/2;
 house.update(eye,5);
 near(north().x,.8);near(north().y,.6);
 assert.ok(top.visible);
 for(const mode of [null,{...eye,mode:'bow'}]){
  house.update(mode,6);assert.equal(root.visible,false);
 }
 view.harbor=true;house.update(eye,7);assert.equal(root.visible,false);
 view.harbor=false;view.picture={w:{}};house.update(eye,8);assert.equal(root.visible,true);
 house.update(null,9);assert.equal(root.visible,false);
 house.dispose();house.dispose();
 assert.equal(reclaimed,4);assert.equal(view.camera.layers.mask,oldLayers);
 assert.equal(view.scene.children.length,0);
});

test('航海眼位与运动状态覆盖全部舰型，未在战斗中也不依赖 deployment 或 effect',()=>{
 for(const type of TYPES){
  const item=ship(type),{model,length:L,beam:B}=item;
  const {pilotEye,bowEye}=model.userData;
  assert.ok(pilotEye[0]<bowEye[0]&&bowEye[0]<.52*L,type);
  for(const p of [pilotEye,bowEye]){
   assert.ok(p.every(Number.isFinite),type);
   assert.ok(p[1]>item.s.deck&&Math.abs(p[2])<=.49*B,type);
  }
  for(const i of [0,1]){
   Object.assign(item.v,{wheel:i?-.43:.19,speed:i*6,canvas:i,shaft:i*7.7});
   updateMachines(item,i,3,1.8,8);model.updateMatrixWorld(true);
   model.traverse(o=>{
    assert.ok(o.matrixWorld.elements.every(Number.isFinite),type+' '+o.name);
    if(o.geometry)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite),type+' geometry');
   });
  }
  clean(item);
 }
});

test('斜帆与羽帆收至曲桁，帆脚随缆移动，反向受风会转桁，复帆不积累变形',()=>{
 for(const type of ['kite','clipper','heron']){
  const item=ship(type,1),{v,model}=item;
  const parts=rigParts(item,'canvas');
  assert.ok(parts.length);
  const initial=parts.map(p=>p.mesh.geometry.attributes.position.array.slice());
  const main=model.userData.main.geometry.attributes.position;
  const mainVersion=main.version;
  updateMachines(item,0,0,Math.PI/2,9);
  for(const p of parts){
   const a=p.mesh.geometry.attributes.position;
   assert.equal(p.action.reef.length,a.array.length);
   assert.ok(a.array.every((n,i)=>n===p.action.reef[i]));
   assert.ok(p.mesh.position.y<p.p[1]);
  }
  Object.assign(v,{canvas:1,speed:8,shaft:9});
  updateMachines(item,1,.26,Math.PI/2,9);
  assert.ok(item.runningRig.canvas>.1&&item.runningRig.canvas<.2);
  const midway=parts[0].mesh.geometry.attributes.position.array;
  assert.ok(midway.some((n,i)=>Math.abs(n-initial[0][i])>.46));
  updateMachines(item,4,3,Math.PI/2,9);
  const yaw=parts[0].mesh.rotation.y;
  updateMachines(item,9,5,-Math.PI/2,9);
  assert.ok(Math.abs(yaw-parts[0].mesh.rotation.y)>.17);
  for(const [i,p] of parts.entries()){
   const xyz=p.mesh.geometry.attributes.position.array;
   assert.ok(xyz.every((n,j)=>n===initial[i][j]));
   for(const line of p.action.ties||[]){
    const points=model.userData.runningLines.geometry.attributes.position.array;
    const end=new T.Vector3(...line.local).applyMatrix4(p.mesh.matrix);
    for(const f of [0,1]){
     const at=line.weights.findIndex(n=>Math.abs(n-f)<.004);
     assert.ok(at>=0,type);
     for(let j=0;j<3;j++){
      near(points[line.start+at*3+j]-line.rest[at*3+j],
       (end.getComponent(j)-line.origin[j])*line.weights[at]);
     }
    }
   }
  }
  assert.equal(main.version,mainVersion);
  clean(item);
 }
});

test('真实航行推力带起旗舰主帆，GPU 折帆与 CPU 参考姿态一致，无重复上传桅索船身',()=>{
 const mat=new T.MeshStandardMaterial(),item=ship('kite',0,{shaft:0,wheel:0,sway:0},mat);
 const {v,s,model}=item;
 const sail=part(item,'canvas').mesh,bar=part(item,'skeg').mesh;
 const position=sail.geometry.attributes.position,reef=sail.geometry.morphAttributes.position[0];
 const version=position.version,staticVersion=model.userData.main.geometry.attributes.position.version;
 let index=0;
 for(let i=1;i<reef.count;i++)if(Math.abs(reef.getY(index)-position.getY(index))<Math.abs(reef.getY(i)-position.getY(i)))index=i;
 assert.ok(Math.abs(reef.getY(index)-position.getY(index))>6);
 const spot=new T.Vector3();
 for(let i=0;i<270;i++){
  const anchor=i<32,moving=i>=32&&i<141,helm=i>=63&&i<=95?1:0;
  v.anchor=anchor;v.anchorDepth=Math.max(0,1-i/32);
  steerShip(v,s,{speed:moving?s.speed*.88:0,helm,anchor},.1,{x:0,z:0});
  item.speed=v.speed;updateMachines(item,i/10,.1,.6,9);
  const gather=sail.morphTargetInfluences[0];
  near(gather,1-item.runningRig.canvas);
  sail.getVertexPosition(index,spot);
  near(spot.y,position.getY(index)+(reef.getY(index)-position.getY(index))*gather);
  if(i===0){near(gather,1);near(v.speed,0)}
  if(i===85){near(gather,0);assert.ok(v.speed>3&&bar.rotation.y>.41)}
  if(i===145)assert.ok(v.shaft<v.speed&&v.speed>1);
 }
 assert.equal(position.version,version);
 assert.equal(model.userData.main.geometry.attributes.position.version,staticVersion);
 near(v.canvas,0);near(v.speed,0);near(bar.rotation.y,0);
 clean(item);mat.dispose();
});

test('铰接翼帆与织网帆分别响应帆面，图鉴预览默认张帆',()=>{
 const tests=[['swift','canvas'],['regent','canvas'],['vigil','fold'],['crown','corona'],['weaver','clothYard']];
 for(const [type,action] of tests){
  const item=ship(type),p=part(item,action);
  updateMachines(item,0,0,.9,8);const rest=p.mesh.quaternion.clone();
  item.v.canvas=1;updateMachines(item,3,3,.9,8);
  assert.ok(rest.angleTo(p.mesh.quaternion)>.12,type);
  item.v=vessel(type,1);item.runningRig=null;
  updateMachines(item,0,.01);
  assert.equal(item.runningRig.canvas,1,type);
  item.v.moored=true;updateMachines(item,3,3);
  assert.equal(item.runningRig.canvas,0,type);
  clean(item);
 }
});

test('实际轴速可先于船速倒转，舵角、主锚、锚链和甲板绞盘按物理位置运动',()=>{
 const item=ship('swift',0,{speed:7,wheel:.81,rudder:.01,shaft:8});
 const wheel=part(item,'differential').mesh,stock=part(item,'skeg').mesh;
 const anchor=part(item,'bower'),drum=part(item,'windlass');
 updateMachines(item,1,.13);
 const first=wheel.rotation.z;
 assert.ok(first<0&&stock.rotation.y>.4);
 item.v.shaft=-4;updateMachines(item,2,.13);
 assert.ok(wheel.rotation.z>first&&item.v.speed>0);
 item.v.speed=-3;updateMachines(item,3,.13);
 assert.ok(stock.rotation.y<-.4);
 const before=anchor.mesh.position.y;
 let count=0;
 for(const depth of [.12,.32,.62,1]){
  Object.assign(item.v,{anchorDepth:depth,speed:0,wheel:0,shaft:0});
  updateMachines(item,4,.08);
  assert.ok(anchor.mesh.position.y<before);
  const g=anchor.mesh.geometry;
  assert.ok(g.drawRange.count>count&&g.drawRange.count<=g.attributes.position.count);
  count=g.drawRange.count;
  near(drum.mesh.rotation.y,Math.PI*2*2.78*depth);
 }
 assert.ok(anchor.mesh.position.y<0);
 item.v.anchorDepth=0;updateMachines(item,7,3.2);
 near(anchor.mesh.position.y,before);near(stock.rotation.y,0);
 assert.equal(anchor.mesh.geometry.drawRange.count,anchor.action.base);
 clean(item);
});

test('旗向使用视风，旋转整个世界不改变船身局部姿态',()=>{
 const item=ship('kite',2,{h:.75,speed:6,canvas:1});
 // Only the flag vertices are needed, the browser atlas stays out of this test.
 const mesh=new T.Mesh(new T.BufferGeometry());
 mesh.userData={n:9,m:2};
 mesh.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(90),3));
 item.flags=[mesh];
 underway(item,.1,2,1.87,10);
 const before=mesh.geometry.attributes.position.array.slice();
 item.v.h+=.83;item.runningRig=null;
 underway(item,.1,2,1.87+.83,10);
 const after=mesh.geometry.attributes.position.array;
 assert.ok(after.every((n,i)=>Math.abs(n-before[i])<1e-5));
 assert.ok(after[after.length-1]>0);
 mesh.geometry.dispose();mesh.material.dispose();clean(item);
});

test('舰炮批次保留单炮瞄准和后坐，装配与清场时释放实例缓冲',()=>{
 const mat=new T.MeshStandardMaterial();
 const item=ship('kite',1,{canvas:1},mat);
 const {model,v}=item,{batteries}=model.userData;
 v.galleries={port:[],star:[]};
 v.galleries.port[2]={due:1.06,yaw:.31};
 assert.equal(batteries.length,2);
 assert.equal(batteries.reduce((s,b)=>s+b.mesh.count,0),14);
 updateMachines(item,1.16,.11,.7,8);
 model.updateMatrixWorld(true);
 const matrix=new T.Matrix4();
 let count=0,released=0;
 for(const b of batteries){
  for(const [i,pivot] of b.pivots.entries()){
   b.mesh.getMatrixAt(i,matrix);
   assert.ok(matrix.elements.every((n,j)=>Math.abs(n-pivot.matrix.elements[j])<1e-5));
   if(pivot.rotation.y!==0)count++;
  }
  b.mesh.addEventListener('dispose',()=>released++);
 }
 assert.equal(count,1);
 clean(item);mat.dispose();assert.equal(released,2);
});

test('烟气脱离烟囱后保留原世界坐标，顺风急停不折向船首，远海加速与瞬移无长烟线',()=>{
 const smoke=new Exhaust(),model=new T.Group(),x0=134000;
 model.userData.smokestacks=[[0,10,0]];
 const item={model,v:{id:3},h:0,speed:11,length:64,runningRig:{load:1}};
 let clouds=[];
 const mist={put(x,y,z,w,h,a,k,tint,power){clouds.push({x,y,z,power})}};
 model.position.x=x0;
 for(let i=0;i<120;i++){
  model.position.x+=item.speed/40;clouds=[];
  smoke.update(item,.025,16,0,mist);
  assert.ok(clouds.every(p=>p.x<=model.position.x+.00001&&p.y>=10&&p.power>=0));
 }
 const first=clouds.slice(-8);
 item.speed=0;item.runningRig.load=0;clouds=[];
 smoke.update(item,0,16,0,mist);
 assert.deepEqual(clouds.slice(-8),first);
 const last=clouds.at(-1),before=clouds.length;
 item.h=Math.PI/2;clouds=[];
 smoke.update(item,0,-17,7,mist);
 assert.equal(before,clouds.length);assert.deepEqual(clouds.at(-1),last);
 item.speed=9;item.h=.01;
 for(let j=0;j<61;j++){
  model.position.x+=j?9*256/60:12345;
  clouds=[];smoke.update(item,1/60,8,19,mist);
  assert.ok(clouds.length>0&&clouds.length<=18);
  assert.ok(clouds.every(p=>Math.hypot(model.position.x-p.x,p.z)<23));
 }
 model.visible=false;clouds=[];smoke.update(item,.1,8,19,mist);
 assert.equal(clouds.length,0);assert.ok(!smoke.history.has(item));
});
