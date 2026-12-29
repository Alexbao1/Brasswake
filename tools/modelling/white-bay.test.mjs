import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Forge,ROCK,LEAF,STONE,ROOF,WOOD} from '../../src/view/forge.js';
import {shoreMaterial} from '../../src/view/shoreMaterial.js';
import {shores,groundSample} from '../../src/game/archipelago.js';
import {terrainStages} from '../../src/view/headlands.js';
import {townStages,dockStages} from '../../src/view/towns.js';
import {staticMesh} from '../../src/view/whiteBay/staticMesh.js';
import {createBayTown} from '../../src/view/whiteBay/index.js';

test('masonry packing preserves Forge faces, caps, radii and interpolated normals',()=>{
 const b=new Forge(123);
 b.box(0,17,4,3,4,6,0xab9271,STONE);
 b.tube([1,3,4],[6,7,3],1.4,0x543210,WOOD,12,.73);
 b.tube([4,1,8],[0,4,9],1.1,0xcddabc,ROOF,18,.82,false);
 const result=staticMesh(b,null);
 let step;do{step=result.next()}while(!step.done);
 const g=step.value.geometry,ref=b.geometry();
 for(const key of ['position','color','kind'])assert.deepEqual(g.attributes[key].array,ref.attributes[key].array);
 assert.ok(g.attributes.normal.array.every((x,i)=>Math.abs(x-ref.attributes.normal.array[i])<1e-6));
 assert.ok(g.boundingSphere.radius>=ref.boundingSphere.radius);
});
function fixture(){
 const material=shoreMaterial(null,null,new T.Vector4());
 const group=name=>Object.assign(new T.Group(),{name});
 const root=group('Harbour 0'),town=group('Town'),pier=group('Inner basin');
 root.add(town,pier);
 const originals=[terrainStages,townStages,dockStages].map((stage,i)=>{
  const b=new Forge(['terrain0','district0','quay0'][i],1);
  for(const _ of stage(b,shores[0])){}
  const mesh=b.mesh(material,true);(i===2?pier:town).add(mesh);
  return mesh;
 });
 let target=null;
 const renderer={capabilities:{maxTextureSize:4096},shadowMap:{enabled:true},autoClear:true,
  getRenderTarget:()=>target,setRenderTarget:t=>target=t,clear(){},calls:0,
  render(scene,eye){
   assert.equal(scene.children.length,3);assert.ok(eye.isOrthographicCamera);
   assert.equal(this.autoClear,false);assert.equal(this.shadowMap.enabled,false);
   this.atlas=target;this.calls++;
  }};
 const view={renderer,shoreLighting:{material},quality:2,sunDir:new T.Vector3(0,.42,0),sun:{intensity:4}};
 return {root,town,pier,originals,view,renderer,material};
}
test('Harbour 0 · real terrain, courtyard and dock · staged replacement, lighting and release',t=>{
 // No GPU or raster canvas in the Node runner. Count actual mask strokes and capture calls.
 let strokes=0;
 const ctx=new Proxy({stroke(){strokes++}},{get:(o,k)=>o[k]??(()=>{})});
 const old=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
 const {root,town,pier,originals,view,renderer,material}=fixture();
 const initial=originals.map(o=>o.geometry.index);
 function restored(){
  assert.equal(town.children.length,2);assert.equal(pier.children.length,1);
  originals.forEach((o,i)=>{
   assert.equal(o.geometry.index,initial[i]);assert.equal(o.material,material);
   assert.ok(o.visible&&!o.geometry.attributes.bayMargin);
  });
 }
 let start=0;
 for(const quality of [2,3]){
  const bay=createBayTown(view,root);
  for(view.quality of [0,1]){bay.update(1);assert.ok(!bay.ready);restored()}
  view.quality=quality;
  let frames=0,peak=0,peakStep=0;
  const begin=performance.now();
  while(!bay.ready){
   assert.ok(++frames<1000);
   const now=performance.now();bay.update(1);const elapsed=performance.now()-now;
   if(elapsed>peak){peak=elapsed;peakStep=frames}
   if(!bay.ready)restored();
   assert.equal(renderer.getRenderTarget(),null);assert.ok(renderer.autoClear&&renderer.shadowMap.enabled);
  }
  assert.equal(renderer.calls-start,16);start=renderer.calls;
  assert.equal(renderer.atlas.width,quality===2?2560:3328);
  const extra=town.getObjectByName('White Bay');
  const [terrain,street,trim,trunks,stone,forest]=extra.children;
  const dock=pier.children.at(-1);
  assert.equal(extra.children.length,6);
  const counts=extra.children.map(m=>(m.geometry.index??m.geometry.attributes.position).count/3);
  console.log({quality,frames,ms:Math.round(performance.now()-begin),peak:Math.round(peak),peakStep,counts,strokes});
  for(const m of [street,dock,trim]){
   assert.equal(m.material,trim.material);assert.ok(m.geometry.attributes.bayMargin.array.some(d=>d!==256));
   assert.equal(m.children[0].material.colorWrite,false);
  }
  const z=shores[0].r-113,y=groundSample(shores[0],0,z).height+3;
  trim.updateMatrixWorld(true);
  const ray=new T.Raycaster(new T.Vector3(.28,y+12.22,z+27),new T.Vector3(0,0,-1));
  assert.ok(ray.intersectObject(trim,false).some(h=>h.distance<7),'raised porch emblem');
  assert.ok(!originals.some(o=>o.visible));assert.ok(strokes>10000);
  for(const id of [STONE,ROOF,WOOD])assert.ok(trim.geometry.attributes.kind.array.includes(id));
  assert.ok(terrain.geometry.index.array.every(i=>terrain.geometry.attributes.kind.getX(i)===ROCK));
  assert.ok(street.geometry.index.array.every(i=>street.geometry.attributes.kind.getX(i)!==LEAF));
  assert.ok(counts.every(n=>n>0)&&forest.material.map.isCanvasTexture);
  assert.ok(trunks.castShadow&&stone.castShadow);
  const shader={...T.ShaderLib.standard,uniforms:{}};
  trim.material.onBeforeCompile(shader);
  for(const code of ['bayMargin','baySoftShadow','marble','cityProj[15]','float curve','bayStrength*bayDay','blurred/13.']){
   assert.ok((shader.vertexShader+shader.fragmentShader).includes(code),code);
  }
  assert.equal(shader.uniforms.cityProj.value.length,16);assert.equal(shader.uniforms.bayDay.value,1);
  const leaves={...T.ShaderLib.standard,uniforms:{}};
  forest.material.onBeforeCompile(leaves);
  assert.equal(leaves.uniforms.bayDay,shader.uniforms.bayDay);
  assert.equal(new Set(shader.uniforms.cityProj.value.map(p=>p.elements.join())).size,16);
  assert.ok(shader.fragmentShader.includes('coastSun=mix(coastSun,blurred/13.'));
  const owned=[renderer.atlas,forest.material.map,forest.material,trim.material,trim.children[0].material,...extra.children.map(m=>m.geometry),dock.geometry];
  const disposed=[];for(const x of owned)x.addEventListener('dispose',()=>disposed.push(x));
  view.sunDir.y=-.3;bay.update(.4);
  assert.equal(shader.uniforms.bayDay.value,0);assert.equal(shader.uniforms.bayStrength.value,.4);
  bay.update(0);assert.ok(originals.every(o=>o.visible)&&!extra.visible&&!dock.visible);
  view.sunDir.y=.42;bay.update(1);assert.equal(renderer.calls,start);
  bay.dispose();bay.dispose();bay.update(1);restored();
  assert.equal(new Set(disposed).size,owned.length);assert.equal(disposed.length,owned.length);
 }
 const partial=createBayTown(view,root);
 for(let i=0;i<1000&&renderer.calls===start;i++)partial.update(1);
 let released=false;renderer.atlas.addEventListener('dispose',()=>released=true);
 partial.dispose();assert.ok(released);restored();
 const fail=createBayTown(view,root);
 renderer.render=()=>{throw Error('capture fault')};
 assert.throws(()=>{for(let i=0;i<1000;i++)fail.update(1)},/capture fault/);
 assert.equal(renderer.getRenderTarget(),null);
 assert.ok(renderer.autoClear&&renderer.shadowMap.enabled);
 restored();
});
