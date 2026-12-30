import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {registerHooks} from 'node:module';
import {founderPreview} from '../../src/game/founder.js';
const hook=registerHooks({load(url,ctx,next){
 const res=next(url,ctx);
 // No rasterisation in Node. Stub only the decorative atlas texture.
 if(url.endsWith('/view/inlay.js'))return {...res,source:res.source.toString().replace('let relief;', 'let relief=new T.Texture();')};
 if(process.env.BW_CARD!=='LANTERN'||!url.endsWith('/view/lineRig.js'))return res;
 const src=res.source.toString();
 if(src.includes('k.freightRoof'))return res;
 return {...res,source:src.replace(/const roof=k.C.working\?(doghouse\(k,-\.359.*?);/,'const roof=k.freightRoof??(k.C.working?$1);')
  .replace(/(spareStores\(k,-\.211.*?;\s*spareStores\(k,-\.211.*?;)/,'if(!k.freightRoof){$1}')};
}});
const {makeShip}=await import('../../src/view/ships.js');
hook.deregister();

import {updateCabinLight,clearCabinLight} from '../../src/view/cabinLight.js';
import {HelmCamera} from '../../src/view/helmCamera.js';
const {craftMaterial}=await import('../../src/view/forge.js');
const vessel=founderPreview(42,{lead:'freight',tune:0,parts:[],flag:2}).flagship;
function sample(level){
 const material=craftMaterial(null,null);
 const model=makeShip(vessel,material,level);
 const ship={v:vessel,model,length:66,beam:13.9};
 new HelmCamera().mount(ship,material);
 return ship;
}
for(const lod of [0,1,2])test('light, focus, freeze and disposal '+lod,()=>{
 const view={ocean:{bank:{}}},ship=sample(lod),{model}=ship;
 const {shell,walk}=model.userData.helmSeat,original=shell.material;
 const route=JSON.stringify([walk.zones,walk.route,walk.tools]);
 const draw=(lit,key,t=4,night=false)=>updateCabinLight(view,ship,lit,key,t,night);
 draw(false,'');
 const shader={...T.ShaderLib.standard,uniforms:{}};
 shell.material.onBeforeCompile(shader);
 assert.ok(shader.uniforms.helmWindow&&shader.uniforms.wetDeck);
 assert.match(shader.fragmentShader,/lightMask\*2\.13\*step/);
 assert.equal(shader.vertexShader.match(/attribute float kind;/g).length,1);
 assert.match(shader.fragmentShader,/dot\(normal,toLantern.xyz\)/);
 assert.equal(shader.uniforms.cabinLight.value,0);
 const lamp=shader.uniforms.cabinPoint.value;
 const pos=shell.geometry.attributes.position;
 let core=0;
 for(let i=0;i<pos.count;i++)if(shell.geometry.attributes.kind.getX(i)===4&&new T.Vector3().fromBufferAttribute(pos,i).distanceTo(lamp)<.25)core++;
 assert.ok(core);
 const geometries=new Map();
 let disposed=0;
 for(const tool of walk.tools){
  draw(true,tool.key);
  const line=model.getObjectByName('器物棱光');
  assert.ok(line?.visible&&line.material.depthTest&&!line.material.depthWrite,tool.key);
  const ray=new T.Raycaster(new T.Vector3(...tool.point),new T.Vector3(0,1,0));
  assert.equal(ray.intersectObject(line).length,0);
  const g=line.geometry;assert.ok(g.attributes.position.count>0,tool.key);
  assert.ok(![...geometries.values()].includes(g));
  g.addEventListener('dispose',()=>disposed++);geometries.set(tool.key,g);
 }
 console.log(lod,core,[...geometries].map(([key,g])=>[key,g.attributes.position.count/2]));
 assert.equal(geometries.size,8);
 const light=shader.uniforms.cabinLight,day=light.value;
 draw(true,'spy',4,true);const night=light.value;
 assert.ok(night>day&&day>0);
 draw(true,'spy',4,true);assert.equal(light.value,night);
 assert.equal(model.getObjectByName('器物棱光').geometry,geometries.get('spy'));
 view.ocean.bank.reducedMotion=true;
 draw(true,'',4,true);const steady=light.value;draw(true,'',7,true);assert.equal(light.value,steady);
 draw(false,'unknown');assert.equal(light.value,0);
 assert.equal(model.getObjectByName('器物棱光').visible,false);
 assert.equal(JSON.stringify([walk.zones,walk.route,walk.tools]),route);
 shell.material.addEventListener('dispose',()=>disposed++);
 model.getObjectByName('器物棱光').material.addEventListener('dispose',()=>disposed++);
 updateCabinLight(view,{model:new T.Group()},true,'lamp',4,true);
 assert.equal(shell.material,original);assert.equal(disposed,10);
 assert.ok(!model.getObjectByName('器物棱光'));
 draw(true,'book');clearCabinLight(view);clearCabinLight(view);
 assert.equal(shell.material,original);
});

test('four starters · the focus line follows the turning metal lip without a phantom lamp',()=>{
 const view={};
 for(const lead of ['freight','kite','winch','swift'])for(const lod of [0,1,2]){
  const v=founderPreview(42,{lead}).flagship,model=makeShip(v,craftMaterial(null,null),lod);
  const {walk,shell}=model.userData.helmSeat,source=shell.material;
  const tool=walk.tools.find(o=>o.key==='glass');
  const draw=key=>updateCabinLight(view,{model},true,key,4,true);
  draw('glass');
  const line=model.getObjectByName('器物棱光');
  assert.equal(line.parent,tool.head);assert.ok(line.visible);
  const a=line.geometry.attributes.position;
  assert.equal(a.count,[96,32,10][lod],lead+' LOD'+lod);
  for(let i=0;i<a.count;i++){
   const lip=tool.head.userData.lip,mesh=tool.head.geometry.attributes.position;
   const start=lip.start+Math.floor(i/2)*6*lip.sides;
   let nearest=Infinity;
   for(let j=start+4*(i%2);j<start+6*lip.sides;j+=6)nearest=Math.min(nearest,mesh.getX(j));
   assert.equal(a.getX(i),nearest);
   assert.ok(nearest<-.011);
   assert.ok(Math.abs(Math.hypot(a.getY(i),a.getZ(i))-.243)<(lod===2?.025:.0001));
  }
  tool.head.rotation.y=.7;model.updateMatrixWorld(true);
  assert.ok(line.matrixWorld.equals(tool.head.matrixWorld));
  draw('book');
  if(lead==='freight')assert.equal(line.parent,model);
  else {assert.equal(shell.material,source);assert.ok(!line.visible)}
  draw('glass');assert.equal(line.parent,tool.head);
  let disposed=0;
  line.geometry.addEventListener('dispose',()=>disposed++);
  clearCabinLight(view);clearCabinLight(view);
  assert.equal(shell.material,source);assert.equal(disposed,1);
  assert.equal(line.parent,null);
  model.traverse(o=>o.geometry?.dispose());
 }
});
