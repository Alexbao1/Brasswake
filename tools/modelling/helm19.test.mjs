import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {founderPreview} from '../../src/game/founder.js';
import {HULLS} from '../../src/game/hulls.js';
import {makeShip} from '../../src/view/ships.js';
import {HelmCamera} from '../../src/view/helmCamera.js';
import {Pilothouse} from '../../src/view/pilothouse.js';

for(const lod of [0,1,2])test('freight handoff '+lod,()=>{
 const v=founderPreview(42,{lead:'freight',tune:0,parts:[],flag:2}).flagship;
 const model=makeShip(v,new T.MeshBasicMaterial({side:T.DoubleSide}),lod),s=HULLS.freight;
 const ship={model,v,s,h:0,length:s.length,beam:s.beam};
 const {eye,walk,shell}=model.userData.helmSeat,[x,y,z]=eye;
 assert.equal(walk.tools.length,8);
 const view={center:new T.Vector3(),camera:new T.PerspectiveCamera(),distance:90,yaw:0,pitch:.2};
 const cam=new HelmCamera(),house=new Pilothouse(view);
 cam.mount(ship);
 assert.equal(model.getObjectsByProperty('name','舵轮').length,1);
 const seat=new T.Vector3(...eye);
 if(!lod){
  const aim=walk.needle.position.clone().sub(seat);
  const ray=new T.Raycaster(seat,aim.clone().normalize(),0,aim.length()-.03);
  assert.equal(ray.intersectObject(shell,true).length,0,'needle visible over wheel');
 }
 let t=0;
 for(const dz of [-.72,1.05]){
  const foot=[x+.7,y,z+dz];
  for(const mode of ['foot','pilot','foot']){
   view.eye={ship,mode,localEye:foot};
   for(let i=0;i<=16;i++){
    ship.h=t*.0006;v.wheel=Math.sin(t*.01);
    model.position.set(t*.01,.5*Math.sin(t*.01),t*.005);
    model.rotation.set(.08*Math.sin(t*.01),-ship.h,.05*Math.cos(t*.01),'YXZ');
    cam.update(view,t);house.update(view.eye,t*.001);
    assert.ok(!house.root);
    assert.equal(walk.wheel.rotation.x,v.wheel*1.42);
    if(walk.needle)assert.equal(walk.needle.rotation.y,ship.h+Math.PI/2);
    const p=model.worldToLocal(view.camera.position.clone());
    assert.ok(Math.abs(p.y-y)<1e-6);
    assert.ok(p.x<x+.42||Math.abs(p.z-z)>.68,'clear wheel');
    assert.equal(cam.sight.value.x,0);
    if(i===16)assert.ok(p.distanceTo(mode==='pilot'?seat:new T.Vector3(...foot))<1e-6);
    t+=15;
   }
  }
 }
});
