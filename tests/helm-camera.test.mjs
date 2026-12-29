import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {HULLS,vessel} from '../src/game/hulls.js';
import {makeShip} from '../src/view/ships.js';
import {updateMachines} from '../src/view/sculpt.js';
import {HelmCamera} from '../src/view/helmCamera.js';
import {Pilothouse} from '../src/view/pilothouse.js';

function fixture(type='kite',h=0){
 const v=Object.assign(vessel(type,1),{x:131000,z:-67000,h,canvas:1,speed:8,drivetrain:'sail'});
 v.fit[1]=0;
 const s=HULLS[type],mat=new T.MeshBasicMaterial({side:T.DoubleSide});
 const model=makeShip(v,mat,1),ship={s,model,v,lod:1,h,speed:8,length:s.length,beam:s.beam};
 model.position.set(v.x,0,v.z);model.rotation.set(.012,-h,.016,'YXZ');
 updateMachines(ship,10,10,h+1.26,7);model.updateMatrixWorld(true);
 const helm=new HelmCamera();helm.mount(ship,mat);
 const camera=new T.PerspectiveCamera(38,16/9,.13,15000),view={camera,center:new T.Vector3()};
 const mode=name=>{
  if(name){
   Object.assign(view,{eye:{ship,mode:name,look:0,tilt:name==='pilot'?-.093:-.141},yaw:h+Math.PI,pitch:.06,distance:16});
   view.center.set(v.x,s.deck+5,v.z);
  }else{
   Object.assign(view,{eye:null,yaw:Math.PI/2,pitch:1.058,distance:647});
   view.center.set(v.x+20*Math.cos(h),4,v.z+20*Math.sin(h)+7);
  }
 };
 mode();helm.update(view,0);
 return {ship,helm,camera,view,mode};
}

test('四种初始帆船全帆时，俯视 → 驾驶台 → 船首 → 俯视的路径不穿船，实时时钟可独自完成转场',()=>{
 for(const type of ['swift','kite','winch','freight']){
  const {ship,helm,camera,view,mode}=fixture(type);
  const origin=camera.position.clone(),ray=new T.Raycaster(),dir=new T.Vector3();
  let now=50;
  for(const name of ['pilot','bow',null]){
   const duration=name==='bow'?680:820,from=camera.position.clone();
   mode(name);helm.update(view,now);
   assert.ok(helm.moving);assert.ok(from.distanceTo(camera.position)<1e-6);
   for(let j=1;j<=24;j++){
    helm.update(view,now+duration*j/24);
    ray.set(from,dir.subVectors(camera.position,from).normalize());ray.far=from.distanceTo(camera.position);
    assert.equal(ray.intersectObject(ship.model,true).length,0,type+' '+name+' '+j);
    assert.ok(Number.isFinite(helm.phase)&&helm.phase>=0&&helm.phase<=1);
    from.copy(camera.position);
   }
   assert.ok(!helm.moving);assert.equal(helm.phase,name?1:0);
   if(name){
    const data=ship.model.userData;
    const point=name==='pilot'?data.helmSeat?.eye??data.pilotEye:data.bowEye;
    assert.ok(ship.model.localToWorld(new T.Vector3(...point)).distanceTo(camera.position)<1e-6);
    assert.equal(camera.fov,name==='pilot'?61:67);
    assert.equal(camera.near,name==='pilot'&&data.helmSeat?.walk?.075:.13);
   }
   now+=duration+25;
  }
  assert.ok(origin.distanceTo(camera.position)<1e-6);assert.equal(camera.fov,38);
 }
});

test('反向航行入驾驶台仍看得见船艏，连切不断帧，重新进入直接复原已存眼位',()=>{
 const {ship,helm,camera,view,mode}=fixture('kite',Math.PI/2);
 mode('pilot');
 const tip=ship.model.localToWorld(new T.Vector3(ship.length*.475,ship.s.deck+2,0));
 for(let j=0;j<=20;j++){
  helm.update(view,820*j/20);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  const q=tip.clone().project(camera);
  assert.ok(Math.abs(q.x)<1&&Math.abs(q.y)<1&&q.z<1);
 }
 let now=860;
 for(const name of ['bow',null,'pilot','bow',null]){
  const from=camera.position.clone(),look=camera.quaternion.clone(),phase=helm.phase;
  mode(name);helm.update(view,now);
  assert.ok(camera.position.distanceTo(from)<1e-6);assert.ok(camera.quaternion.angleTo(look)<1e-6);
  assert.equal(helm.phase,phase);now+=130;helm.update(view,now);
 }
 helm.reset();assert.ok(!helm.moving&&!helm.ship);
 mode('bow');helm.mount(ship,null);helm.update(view,now);
 assert.ok(!helm.moving);assert.equal(helm.phase,1);
 assert.ok(ship.model.localToWorld(new T.Vector3(...ship.model.userData.bowEye)).distanceTo(camera.position)<1e-6);
});

test('让视仅绑定旗舰，观测与 H 互不覆盖，独立收起恢复且不推进全局近裁面',()=>{
 const {ship,helm,camera,view,mode}=fixture();
 const shared=new T.MeshStandardMaterial(),escort=new T.Mesh(new T.BoxGeometry(),shared);
 ship.model=new T.Group();
 const flagship=new T.Mesh(new T.BoxGeometry(),shared);
 const silk=new T.ShaderMaterial();
 ship.model.add(flagship,new T.Mesh(new T.PlaneGeometry(),silk));
 helm.mount(ship,shared);mode('pilot');
 assert.equal(escort.material,shared);assert.notEqual(flagship.material,shared);
 const shader={...T.ShaderLib.standard,uniforms:{}};
 flagship.material.onBeforeCompile(shader);
 assert.equal(shader.uniforms.helmWindow,helm.sight);assert.equal(shader.uniforms.helmPeek,helm.peek);
 assert.match(shader.fragmentShader,/vec3 helmRay=-vViewPosition/);
 // H follows the actual mark, 0.032 rad below the screen centre. A stay
 // eight degrees off the mark must remain untouched by the sighting hole.
 assert.match(shader.fragmentShader,/smoothstep\(\.02879,\.04362,length\(sight.xy\+vec2\(0\.,\.032\)\)/);
 assert.doesNotMatch(shader.fragmentShader,/helmWindow\.z/);
 assert.doesNotMatch(T.ShaderLib.standard.fragmentShader,/helmWindow/);
 const flag={vertexShader:silk.vertexShader,fragmentShader:silk.fragmentShader,uniforms:{}};
 silk.onBeforeCompile(flag);assert.match(flag.vertexShader,/helmVector=\(modelViewMatrix/);
 assert.match(flag.fragmentShader,/helmRay=helmVector/);
 view.eye.instrument=true;view.eye.tilt=.029;
 for(let i=0;i<8;i++){
  view.eye.look=Math.PI*i*.25;
  helm.update(view,i*20);
  assert.equal(helm.sight.value.z,1);assert.equal(camera.near,.13);
  assert.equal(helm.peek.value,0);assert.ok(ship.model.visible&&escort.visible);
 }
 view.eye.instrument=false;view.eye.inspect=true;
 helm.update(view,240);assert.ok(helm.open>0&&helm.open<1);assert.equal(helm.peek.value,1);
 view.eye.inspect=false;
 helm.update(view,390);assert.equal(helm.open,0);assert.ok(helm.peek.value>0);
 helm.update(view,450);assert.equal(helm.peek.value,0);
});

test('启用底部操船台时只保留舱框，四种挂件都避开正前方，测天不挡上空',()=>{
 const view={camera:new T.PerspectiveCamera(),scene:new T.Scene(),sunDir:new T.Vector3(1,1,0),helmConsole:true};
 const cabin=new Pilothouse(view),sizes=new Set(),ray=new T.Raycaster();ray.layers.enableAll();
 for(const type of ['swift','kite','winch','freight']){
  const eye={mode:'pilot',ship:{h:0,model:new T.Group(),v:{drivetrain:'sail',paint:0,type}}};
  cabin.update(eye);view.scene.updateMatrixWorld(true);
  assert.ok(!cabin.card);assert.equal(cabin.root.children.length,2);
  sizes.add(cabin.top.geometry.attributes.position.count);
  for(const angle of [-26,0,26])for(const up of [-8,0,15]){
   ray.set(view.camera.position,new T.Vector3(1,Math.tan(up*Math.PI/180),Math.tan(angle*Math.PI/180)).normalize());
   assert.equal(ray.intersectObjects(cabin.root.children).length,0);
  }
  cabin.update({...eye,instrument:true});assert.ok(!cabin.top.visible);
  cabin.update(eye,0,.45,.6);assert.ok(cabin.top.visible);
  assert.ok(Math.abs(cabin.material.uniforms.show.value.y-.18)<1e-6);
 }
 assert.equal(sizes.size,4);
 view.helmConsole=false;
 cabin.update({mode:'pilot',ship:{h:0,model:new T.Group()}});
 assert.ok(cabin.card);cabin.dispose();
});

test('六分仪从近侧舷外绕向目标，抬头看天体不换位置，收镜复位',()=>{
 const ray=new T.Raycaster(),dir=new T.Vector3();
 for(const type of ['swift','kite','winch','freight']){
  const {ship,helm,camera,view,mode}=fixture(type);
  let now=50;
  for(const station of ['pilot','bow']){
   mode(station);helm.update(view,now);helm.update(view,now+=850);
   const seat=camera.position.clone();
   for(let j=0;j<8;j++){
    Object.assign(view.eye,{look:j*Math.PI/4,tilt:.029,instrument:true});
    helm.update(view,now);
    assert.ok(helm.moving&&camera.position.distanceTo(seat)<1e-6);
    const from=seat.clone();
    for(let k=1;k<=14;k++){
     helm.update(view,now+k*740/14);
     ray.set(from,dir.subVectors(camera.position,from).normalize());ray.far=from.distanceTo(camera.position);
     assert.equal(ray.intersectObject(ship.model,true).length,0,type+' '+station+' '+j+' '+k);
     from.copy(camera.position);
    }
    assert.ok(!helm.moving);assert.equal(helm.sight.value.x,0);
    for(const yaw of [-36,0,36])for(const elevation of [-4,0,12,45,80]){
     const a=view.eye.look+yaw*Math.PI/180;
     ray.set(from,dir.set(Math.cos(a),Math.tan(elevation*Math.PI/180),Math.sin(a)).normalize());
     ray.far=ship.length*2;
     assert.equal(ray.intersectObject(ship.model,true).length,0,type+' '+station+' '+j+' '+yaw+' '+elevation);
    }
    view.eye.tilt=1.08;helm.update(view,now+800);
    assert.ok(!helm.moving&&camera.position.distanceTo(from)<1e-6);
    Object.assign(view.eye,{look:0,tilt:-.093,instrument:false});
    helm.update(view,now+860);assert.ok(camera.position.distanceTo(from)<1e-6);
    helm.update(view,now+=1650);assert.ok(camera.position.distanceTo(seat)<1e-6);
   }
  }
 }
});
