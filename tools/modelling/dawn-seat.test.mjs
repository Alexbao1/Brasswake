import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {vessel} from '../../src/game/hulls.js';
import {makeShip} from '../../src/view/ships.js';

test('Dawn watch has an unobstructed forward and beam view across detail levels',()=>{
 const material=new T.MeshStandardMaterial({side:T.DoubleSide});
 let station;
 for(const lod of [0,1,2]){
  const v=vessel('dawn',1);
  if(lod===1)v.fit=[0,1,0,1];
  const model=makeShip(v,material,lod);
  const {eye,forward,up,shell}=model.userData.helmSeat;
  assert.deepEqual(eye,station??=eye);
  assert.deepEqual(forward,[1,0,0]);
  assert.deepEqual(up,[0,1,0]);
  assert.equal(shell.parent,model);
  assert.equal(shell.material,model.userData.main.material);
  assert.ok(shell.geometry.attributes.position.count/3<2100);
  assert.ok(shell.geometry.attributes.position.array.every(Number.isFinite));
  model.updateMatrixWorld(true);
  const ray=new T.Raycaster(new T.Vector3(...eye));
  const hit=(yaw,pitch,root=model)=>{
   const a=yaw*Math.PI/180;
   ray.ray.direction.set(Math.cos(a),Math.tan(pitch*Math.PI/180),Math.sin(a)).normalize();
   return ray.intersectObject(root,true)[0];
  };
  // Include the underlying saddle and broadcast stays, not just the window mesh.
  for(const pitch of [-18,0,15])for(const yaw of [-100,-90,-75,-55,-40,-20,0,20,40,55,75,90,100]){
   assert.ok(!hit(yaw,pitch),'blocked at '+[lod,yaw,pitch]);
  }
  for(const side of [-1,1]){
   const blocked=[];
   for(let i=0;i<=105;i++)if(hit(side*i,0,shell))blocked.push(i);
   assert.ok(blocked.includes(62)&&blocked.every(i=>i>=60&&i<=65));
  }
  assert.equal(hit(0,45)?.object,shell);
  assert.equal(hit(0,-45)?.object,shell);
  for(const aspect of [16/10,16/9]){
   const camera=new T.PerspectiveCamera(61,aspect,.13,100);
   camera.position.fromArray(eye);
   camera.lookAt(eye[0]+1,eye[1]-Math.tan(.093),eye[2]);
   camera.updateMatrixWorld();
   const covered=(x,row)=>{
    ray.setFromCamera({x,y:1-2*row},camera);
    return ray.intersectObject(shell,false).length>0;
   };
   for(const sign of [-1,1]){
    // Sample on either side of the shared centre triangle edge.
    assert.ok(covered(sign*.001,.13)&&!covered(sign*.001,.18),'forward brow');
    const edge=sign*.95/aspect*1.6;
    assert.ok(covered(edge,.19),'corner brace');
    for(const row of [.26,.42,.60])assert.ok(!covered(edge,row));
   }
  }
  shell.visible=false;
  assert.ok(model.userData.main.visible);
  model.traverse(o=>o.geometry?.dispose());
 }
 assert.equal(makeShip(vessel('leviathan',1),material,2).userData.helmSeat,undefined);
 material.dispose();
});
