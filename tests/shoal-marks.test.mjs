import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,MeshBasicMaterial,Vector3} from 'three';
import {shoalHeads,headDepth,reefSight,sounding} from '../src/game/world/shoalField.js';
import {cruiseIslands} from '../src/view/archipelago.js';
import {reefMark,streamShoals} from '../src/view/shoalMarks.js';

const tip=shoalHeads.find(b=>b.source.port===0);
const along=(d,b=tip)=>({x:b.x+d*b.nx,z:b.z+d*b.nz});

test('三档画质首帧都有岬标，碎浪不等待港镇细节，雾里不超视距',()=>{
 for(const quality of [0,1,2]){
  const mat=new MeshBasicMaterial(),root=cruiseIslands(mat);
  const stream=(d,time,weather)=>root.userData.stream(along(d),40,1.6,time,{pitch:.15,quality,weather});
  assert.equal(root.getObjectByName('Reef wash'),undefined);
  stream(920,0,'');
  const mark=root.getObjectByName('Reef wash');
  assert.ok(mark?.visible);
  assert.equal(mark.material,mat);
  assert.equal(mark.position.x,tip.x);assert.equal(mark.position.z,tip.z);
  let released=0;
  mark.geometry.addEventListener('dispose',()=>released++);
  stream(510,1,'mist');assert.equal(mark.visible,false);
  stream(495,2,'squall');assert.equal(mark.visible,true);
  stream(1200,3,'');assert.equal(mark.visible,false);assert.equal(released,0);
  stream(1450,4,'');assert.equal(released,1);
  assert.equal(root.getObjectByName('Reef wash'),undefined);
  root.traverse(q=>q.geometry?.dispose());mat.dispose();
 }
});

test('孤立礁和有标礁三处石顶的高度与世界坐标吻合，只有浪脊更新',()=>{
 const mat=new MeshBasicMaterial();
 const bare=shoalHeads.find(b=>b.source.port==null&&!b.source.beacon);
 for(const head of [tip,bare]){
  const mark=reefMark(mat,head),pos=mark.geometry.attributes.position;
  assert.ok(pos.count/3<=(head===tip?1150:450));
  const before=pos.array.slice();
  let samples=0;
  const surface={height(x,z){
   assert.ok(Math.hypot(x-head.x,z-head.z)<23);
   samples++;return 1.25;
  }};
  mark.userData.wash(19,surface);mark.userData.wash(19,surface);
  assert.equal(samples,27);
  assert.equal(pos.updateRanges.length,1);
  const [{start,count}]=pos.updateRanges;
  assert.equal(count,2268);
  assert.deepEqual(before.subarray(0,start),pos.array.subarray(0,start));
  const tips=[];
  for(let i=0;i<pos.count;i++){
   const p=new Vector3().fromBufferAttribute(pos,i);
   if(i*3>=start){
    assert.ok(p.y>=1&&p.y<2.7);
    assert.equal(p.x,before[i*3]);assert.equal(p.z,before[i*3+2]);
   }else if(Math.abs(p.y+headDepth)<.0001)tips.push(mark.localToWorld(p));
  }
  for(const tooth of head.teeth){
   const q=tips.find(p=>Math.hypot(tooth.x-p.x,tooth.z-p.z)<.0001);
   assert.ok(q);assert.ok(Math.abs(q.y+sounding(q).depth)<.0001);
  }
  mark.geometry.dispose();
 }
 mat.dispose();
});

test('浓雾起步不预建全海域，换礁时释放上一处几何，材质由航行场景统一释放',()=>{
 const root=new Group(),mat=new MeshBasicMaterial(),stream=streamShoals(root,mat);
 let matDisposals=0,released=0;mat.addEventListener('dispose',()=>matDisposals++);
 stream(along(reefSight('fog')+1),0,{weather:'fog'});assert.equal(root.children.length,0);
 for(const [i,h] of shoalHeads.entries()){
  stream(along(488,h),i+1,{weather:'wind'});
  assert.equal(released,i);assert.equal(root.children.length,1);
  const mark=root.children[0];
  assert.equal(mark.position.x,h.x);
  mark.geometry.addEventListener('dispose',()=>released++);
 }
 stream(along(1700),100,{});
 assert.equal(released,shoalHeads.length);assert.equal(matDisposals,0);
 mat.dispose();
});

