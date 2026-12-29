import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {BayMarks,bayFootprints} from '../../src/view/bayMarks.js';
import {SeaState} from '../../src/view/seaState.js';
const kinds='white yellow vane belfry station veil dome arch wreck salt nets blow'.split(' ');
const sample=kind=>({kind,key:kind,h:Math.atan2(-206,246),x:1432,z:346});
const create=quality=>{
 const surface=new SeaState();surface.update(3,.71,.88,1432,346,[]);
 const scene=new T.Scene();scene.fog=new T.FogExp2(0xc5c5c5,.001);
 return {scene,material:new T.MeshBasicMaterial(),quality,ocean:{surface}};
};
const frame=(marks,time,d=80)=>marks.update({time,fleet:[{x:1432-d,z:346}]},99,.017);
function capture(root){
 root.updateMatrixWorld(true);
 return root.children.map(m=>[m.visible,...m.matrixWorld.elements]);
}
test('12 sites on two settings: footprint, pause, reuse, eviction and disposal',()=>{
 for(const quality of [0,2]){
  const shapes=new Set();
  for(const kind of kinds){
   const site=sample(kind),view=create(quality),{scene,material}=view;
   const marks=new BayMarks(view,[site]),bounds=bayFootprints(site);
   let released=0,owned=0,shared=false;
   material.addEventListener('dispose',()=>shared=true);
   frame(marks,1,2200);assert.equal(scene.children.length,0);
   frame(marks,1);
   const root=scene.children[0],saved=capture(root);
   assert.ok(root.visible);
   frame(marks,1);assert.deepEqual(capture(root),saved);
   let tris=0,extra=-Infinity;
   const v=new T.Vector3();
   for(const child of root.children){
    const p=child.geometry.attributes.position;
    tris+=p.count/3;
    for(let i=0;i<p.count;i++){
     v.fromBufferAttribute(p,i).applyMatrix4(child.matrixWorld);
     assert.ok(Number.isFinite(v.y));
     extra=Math.max(extra,Math.min(...bounds.map(q=>Math.hypot(v.x-q.x,v.z-q.z)-q.r)));
    }
   }
   const box=new T.Box3().setFromObject(root);
   shapes.add(box.getSize(v).toArray().map(x=>x.toFixed(2)).join('/'));
   console.log(kind,quality,tris,extra.toFixed(2));
   assert.ok(extra<.001&&tris<4000);
   if(kind==='blow'){
    const points=root.children.at(-1).geometry.attributes.position.array,a=points.slice();
    frame(marks,2);assert.notDeepEqual(points,a);frame(marks,1);assert.deepEqual(points,a);
   }
   if(kind==='vane'){
    frame(marks,2);assert.notDeepEqual(capture(root),saved);
   }
   frame(marks,1,520);const far=scene.children[0];
   assert.equal(root===far,quality===0);
   frame(marks,1);assert.equal(scene.children[0],root);
   for(const group of new Set([root,far]))for(const child of group.children){
    owned++;child.geometry.addEventListener('dispose',()=>released++);
   }
   frame(marks,1,2000);assert.ok(!root.visible);
   frame(marks,1);marks.update(null);assert.ok(!root.visible);
   marks.dispose();marks.dispose();assert.equal(released,owned);assert.ok(!shared);assert.equal(scene.children.length,0);
  }
  assert.equal(shapes.size,12);
 }
});
test('white range line from cargo, wave-driven lamps and fixed ruins',()=>{
 const a=sample('white'),white=bayFootprints(a);
 assert.equal(white.length,3);
 for(const [i,q] of white.entries()){
  assert.ok(Math.abs(Math.hypot(q.x-a.x,q.z-a.z)-[0,65,135][i])<1e-6);
  assert.ok(Math.abs((q.x-1186)*206+(q.z-552)*246)<1e-6);
 }
 const yellow={...sample('yellow'),x:1500,z:690,h:Math.PI/2};
 assert.equal(bayFootprints(yellow).length,1);
 const view=create(2),marks=new BayMarks(view,[a,yellow]);
 frame(marks,1);
 for(const [i,p] of [a,yellow].entries()){
  const root=view.scene.children[i];
  assert.equal(root.children.at(-1).position.y,view.ocean.surface.height(p.x,p.z));
 }
 const fixed=view.scene.children[0].children[0];
 assert.equal(fixed.position.y,0);
 view.scene.fog.density=.03;frame(marks,1,280);
 assert.ok(view.scene.children.every(x=>!x.visible));
 marks.dispose();
});
