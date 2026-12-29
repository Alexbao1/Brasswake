import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Mesh,MeshStandardMaterial} from 'three';
import {WebGLRenderLists} from 'three/src/renderers/webgl/WebGLRenderLists.js';
import {vessel} from '../../src/game/hulls.js';
import {flagGeometry,makeShip,updateFlag} from '../../src/view/ships.js';
import {releasePortrait} from '../../src/view/portraits.js';
import {thinFilm} from '../../src/view/forge.js';
import {likeness} from '../../src/ui/portraits.js';

test('flag topology is bounded and disposal leaves other positions independent',()=>{
 let bytes=0;
 for(const lod of [0,1,2]){
  const {geom,n,m}=flagGeometry(lod),second=flagGeometry(lod).geom;
  const flag={p:[0,1,0],len:6,wide:1,fork:true};
  const other=new Mesh(second);
  other.userData={n,m};
  assert.equal(geom.index.count,n*m*6);
  for(const [a,b] of [[geom.index,second.index],[geom.attributes.uv,second.attributes.uv]]){
   assert.notEqual(a,b);
   assert.equal(a.array,b.array);
   bytes+=a.array.byteLength;
  }
  assert.notEqual(geom.attributes.position.array,second.attributes.position.array);
  updateFlag(flag,other,3,-1,.5);
  assert.ok(geom.attributes.position.array.every(x=>x===0));
  geom.dispose();
  updateFlag(flag,other,4,1,.5);
  assert.ok(second.attributes.position.array.some(x=>x!==0));
  second.dispose();other.material.dispose();
 }
 assert.equal(bytes,4848);
});

test('release the last portrait without destroying shared skins or retaining draw objects',()=>{
 const scene=new Scene(),renderer={renderLists:new WebGLRenderLists()};
 const list=renderer.renderLists.get(scene,0),base=new MeshStandardMaterial();
 const film=thinFilm(base);
 let sharedDisposals=0;
 for(const mat of [base,film])mat.addEventListener('dispose',()=>sharedDisposals++);
 for(const v of [{...vessel('swift',1),drivetrain:'sail'},{...vessel('ray',2),faction:'league'}]){
  const model=makeShip(v,base,2);
  scene.add(model);list.init();
  const expected=new Set(),disposed=new Set(),buffers=new Set();
  function watch(resource){
   if(expected.has(resource))return;
   expected.add(resource);resource.addEventListener('dispose',()=>disposed.add(resource));
  }
  model.traverse(o=>{
   if(!o.geometry)return;
   watch(o.geometry);
   for(const a of Object.values(o.geometry.attributes))buffers.add(a.array.buffer);
   if(o.material!==base&&!o.material.userData.sharedSkin)watch(o.material);
   list.push(o,o.geometry,o.material,0,0,null);
  });
  list.finish();
  const records=[...list.opaque,...list.transparent,...list.transmissive];
  assert.ok(records.length>0);
  // The old cleanup removed the model and disposed resources, but neither
  // action mutates active records in the persistent renderer's draw list.
  scene.remove(model);
  assert.ok(records.every(r=>r.object&&r.geometry&&r.material));
  scene.add(model);
  releasePortrait(renderer,scene,model,base);
  assert.equal(model.parent,null);
  assert.equal(disposed.size,expected.size);
  assert.equal(sharedDisposals,0);
  assert.ok(records.every(r=>!r.object&&!r.geometry&&!r.material));
  assert.equal(list.opaque.length+list.transparent.length+list.transmissive.length,0);
  console.log(v.type,records.length,'records -> 0, attribute bytes',Array.from(buffers).reduce((n,b)=>n+b.byteLength,0));
 }
 base.dispose();assert.equal(sharedDisposals,2);
});

test('pending standard and featured cards share one key but retain upgrades and provenance',()=>{
 const v={...vessel('swift',1),drivetrain:'sail',faction:'court'};
 const key=(q,featured)=>likeness(q,featured).match(/data-print="([^"]+)"/)?.[1];
 assert.ok(key(v));
 assert.equal(key(v),key(v,true));
 assert.notEqual(key(v),key({...v,faction:'league'}));
 assert.notEqual(key(v),key({...v,fit:[1,0,0,0]}));
 assert.notEqual(key(v),key({...v,relics:['echo']}));
});
