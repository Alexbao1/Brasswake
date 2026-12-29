import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {SeaLife} from '../../src/view/seaLife.js';
import {SeaState} from '../../src/view/seaState.js';
import {islands} from '../../src/game/archipelago.js';
import {open} from '../../src/game/pilotage.js';
import {dist} from '../../src/math.js';
import {calfPose} from '../../src/view/ashCalf.js';
const scene=new T.Scene(),sea=new SeaState(),life=new SeaLife(scene);
scene.fog=new T.FogExp2(0x88aaee,.0008);
const lead={length:66,beam:13.9,h:Math.atan2(552,1186)},ships=new Map([[1,lead]]);
function frame(x,t,rate=1,day=1){
 lead.x=x;lead.z=x*552/1186;
 sea.update(t,.15,.84,x,lead.z,islands);
 life.update(sea,ships,{sailDay:day,sailTime:t,sailRate:rate});
 if(life.spray)assert.ok(life.spray.n<=256);
 return life.active?.poses[0];
}
test('114 degree passage with the original fish, gulls, dolphins and calf',()=>{
 const counts={};
 for(let x=160;x<=1186;x+=4){
  frame(x,x/(9.8*Math.cos(lead.h)));
  if(life.active?.mesh.name==='wild-dolphin')for(const p of life.active.poses.slice(0,3))assert.ok(open(p,9));
  for(const o of scene.children)if(o.visible)counts[o.name]=(counts[o.name]||0)+1;
 }
 console.log(counts);
 for(const k of ['湾鸥','wild-fish','wild-dolphin','白烬幼鲸'])assert.ok(counts[k]>0,k);
});
test('calf in the approach and while stopped at wheat, real wave heights',()=>{
 for(const x of [1060,1186]){
  const phases=new Set();let maxJet=0,maxImpact=0;
  for(let j=0;j<=272;j++){
   const t=j/20,p=frame(x,t,1,9);
   assert.ok(p&&life.active.mesh.name==='白烬幼鲸');
   assert.ok(open(p,18));
   assert.ok(dist(p,{x:1425,z:355})>145&&dist(p,{x:1475,z:665})>145);
   assert.ok(Math.abs(p.level-sea.height(p.x,p.z)-p.y)<1e-5);
   if(life.calfSight)phases.add(life.calfSight.phase);
   const bearing=Math.atan2(p.z-lead.z+8,p.x-lead.x+18)-lead.h;
   assert.ok(Math.abs(bearing)<.80,'within forward 16:9 field');
   if(p.phase==='breathe')maxJet=Math.max(maxJet,life.spray.n);
   if(p.phase==='splash')maxImpact=Math.max(maxImpact,life.spray.n);
   if(j===129){
    const {mesh}=life.active,m=new T.Matrix4();
    mesh.getMatrixAt(0,m);mesh.updateMatrixWorld();m.premultiply(mesh.matrixWorld);
    const cam=new T.PerspectiveCamera(61,16/9,.2,3000);
    cam.position.set(x-18,14,lead.z-8);cam.lookAt(p.x,p.level,p.z);cam.updateMatrixWorld();
    const {position,color}=mesh.geometry.attributes,body=new T.Box3(),sail=new T.Box3();
    let water=Infinity;
    for(let i=0;i<position.count;i++){
     const pt=new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(m);
     water=Math.min(water,pt.y-sea.height(pt.x,pt.z));
     pt.project(cam).multiply(new T.Vector3(640,360,1));body.expandByPoint(pt);
     if(color.getX(i)>.96&&color.getY(i)>.95)sail.expandByPoint(pt);
    }
    const size=b=>b.getSize(new T.Vector3()).toArray().slice(0,2).map(Math.round);
    console.log(x,Math.round(dist(lead,p)),size(body),size(sail),water.toFixed(2));
    assert.ok(water>0&&size(sail)[0]>10);
   }
  }
  console.log(phases,maxJet,maxImpact);
  assert.equal(phases.size,4);assert.ok(maxJet>60&&maxImpact>55);
 }
});
test('freeze, escort exclusion, dense fog, time compression, leave and return',()=>{
 const p=frame(1186,1),ref=life.active.mesh;
 const matrix=ref.instanceMatrix.array.slice(),spray=life.spray.xyz.array.slice();
 frame(1186,1);
 assert.deepEqual(ref.instanceMatrix.array,matrix);assert.deepEqual(life.spray.xyz.array,spray);
 ships.set(2,{x:p.x,z:p.z,length:60,beam:12});
 frame(1186,1);assert.ok(!ref.visible&&!life.calfSight&&!life.spray.cloud.visible);ships.delete(2);
 scene.fog.density=.04;frame(1186,1);assert.equal(life.calfSight,null);scene.fog.density=.0008;
 for(const rate of [2,4,8]){
  const glide=frame(1186,6.45,rate);
  assert.ok(glide.y>2.5&&life.calfSight.phase==='glide');
 }
 for(const [x,z,t,name] of [[520,255,76,'fish'],[1822,122,315,'dolphin'],[5062,-2087,856,'whale']]){
  lead.x=x;lead.z=z;
  sea.update(3.7,.15,.84,x,z,islands);
  life.update(sea,ships,{sailDay:1,sailTime:t});
  assert.equal(life.active.mesh.name,'wild-'+name);
  assert.ok(life.active.mesh.visible);
 }
 for(const x of [300,760,1186]){
  frame(x,6,32);assert.ok(scene.children.every(o=>!o.visible));
 }
 frame(1186,1);assert.equal(life.active.mesh,ref);
 life.update(sea,ships,null);assert.ok(!life.calfSight&&scene.children.every(o=>!o.visible));
});
