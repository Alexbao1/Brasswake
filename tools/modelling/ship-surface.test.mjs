import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as T from 'three';
import {vessel} from '../../src/game/hulls.js';
import {founderPreview} from '../../src/game/founder.js';
import {surfaceOf} from '../../src/view/shipSurface.js';

// Only stand in for the painted atlas pixels. Exercise the actual Three shader assembly.
const hook=registerHooks({load(url,ctx,next){
 const r=next(url,ctx);
 if(!url.endsWith('/view/inlay.js'))return r;
 return {...r,source:r.source.toString().replace('let relief;', 'let relief=new T.Texture();')};
}});
const {audit,inspectSurface}=await import('./surface-audit.mjs');
const {craftMaterial}=await import('../../src/view/forge.js');
const {makeShip}=await import('../../src/view/ships.js');
const {trainGun}=await import('../../src/view/carriage.js');
hook.deregister();

test('real ship shader and weathering order, including working launch',()=>{
 const mat=craftMaterial(null,null);
 for(const v of [vessel('hive',1),founderPreview(42,{lead:'freight',tune:0,parts:[],flag:2}).flagship]){
  const model=makeShip(v,mat,0);
  const s={...T.ShaderLib.standard,uniforms:{}};
  model.userData.main.material.onBeforeCompile(s);
  assert.match(s.vertexShader,/vResponse=shipResponse/);
  const f=s.fragmentShader;
  let prev=-1;
  for(const token of ['float surfaceID','rough=clamp(vResponse','float microHeight','float erosion','float roughnessFactor=rough','vec3 gradHull','float filmCover','float polish=vResponse']){
   const pos=f.indexOf(token);assert.ok(pos>prev,token);prev=pos;
  }
  assert.match(f,/vec2 lane=vLocal\.xz/);
  assert.match(f,/grit\.a-\.5\)\*gritFade/);
  assert.match(f,/float microHeight=gritHeight\+/);
  assert.ok(f.indexOf('wearTrack=smoothstep')<f.indexOf('rough=clamp(vResponse.x-.147*wearTrack'));
  assert.ok(surfaceOf(43).roughness>surfaceOf(18).roughness);
  if(v.keel){assert.match(f,/float strake/);assert.ok(inspectSurface(model).kinds[32])}
  const a=s.uniforms.shipResponse.value;
  for(let i=0;i<a.length/4;i++){
   const p=surfaceOf(i);
   assert.ok(Object.isFrozen(p));
   assert.deepEqual(a.slice(i*4,i*4+4),Float32Array.of(p.roughness,p.metalness,p.relief,p.coat));
  }
 }
 assert.equal(surfaceOf(3),surfaceOf(31));assert.equal(surfaceOf(36),surfaceOf(32));
 assert.equal(surfaceOf(999),null);
 mat.dispose();
});

test('twin galleries retain steel, bronze, bore, motion and materials across paint',()=>{
 const mat=craftMaterial(null,null);
 for(const lod of [0,1,2]){
  const v={...vessel('kite',1),x:0,starFit:1};
  const m=makeShip(v,mat,lod),d=m.userData;
  const dyed=makeShip({...v,paint:(v.paint+1)%5},mat,lod);
  const k=inspectSurface(m).kinds;
  for(const n of [1,34,35,36,37])assert.ok(k[n],n);
  assert.deepEqual(inspectSurface(dyed).kinds,k);
  assert.notDeepEqual(d.main.geometry.attributes.color.array,dyed.userData.main.geometry.attributes.color.array);
  if(lod===1)assert.ok(d.batteries.length);
  if(lod===0){
   const part=d.mechanics.find(p=>p.action.type==='trunnion'&&!p.action.index);
   const item={v:{drill:true}};
   trainGun(item,part,true,0);
   trainGun(item,part,true,.97);
   assert.ok(part.discharge&&part.mesh.rotation.y!==0);
  }
 }
 mat.dispose();
});

test('48 hulls, all levels, including non-interchangeable special surfaces',()=>{
 const rows=audit();
 assert.equal(new Set(rows.map(r=>r.type)).size,48);
 const special={dawn:[14,15,38],leviathan:[14,15,38],choir:[14,15],ray:[14,15],hive:[43,44],osprey:[43],forge:[38,39,30],furnace:[39,40,30],prism:[41,27],lantern:[42],roost:[42],mirror:[29],garden:[26]};
 for(const r of rows){
  assert.equal(r.untyped+r.mixed,0);
  assert.ok(!r.labels.unknown);
  assert.equal(Object.values(r.labels).reduce((a,b)=>a+b,0),r.tris);
  if(r.type==='hive')assert.ok(!r.kinds[14]&&!r.kinds[15]);
  for(const id of special[r.type]??[])assert.ok(r.kinds[id],r.type+'/'+r.lod+' '+id);
 }
 // The two idle davits and their cargo no longer contribute four draw groups.
 for(const [lod,count,tris] of [[0,1338,12876329],[1,623,4611823],[2,591,1279989]]){
  const group=rows.filter(r=>r.lod===lod);
  assert.equal(group.length,48);
  assert.equal(group.reduce((n,r)=>n+r.draws,0),count);
  assert.ok(group.reduce((n,r)=>n+r.tris,0)<=tris*(lod?1:1.01));
 }
});
