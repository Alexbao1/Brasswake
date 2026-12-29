import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {loadBollard} from '../../src/view/modelling/bollard.js';

const out=new URL('../../qa/modelling/',import.meta.url);
const asset=new T.Group(),tau=Math.PI*2;
asset.name='Quay_bitt_m';
function batch(name,metalness,roughness){
 const pieces=[];
 function part(g,hex){
  const p=g.attributes.position,c=new T.Color(hex),colors=[];
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   const wear=.94+.06*Math.sin(11*x+8*z+4*y)+.045*Math.cos(32*y-19*z);
   colors.push(...c.toArray().map(v=>v*wear*(y<.13?.64:1)));
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.normalizeNormals();
  pieces.push(g.index?g:mergeVertices(g));
 }
 function finish(){
  const mesh=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({vertexColors:true,metalness,roughness}));
  mesh.name=name;asset.add(mesh);
 }
 return {part,finish};
}
const iron=batch('Petrol_enamel',.34,.46),gold=batch('Worn_bronze',.76,.32),rope=batch('Hemp',0,.89);
const lathe=(profile,n=32)=>new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),n);
iron.part(new RoundedBoxGeometry(2.058,.155,1.3314,1,.045).translate(0,.0775,0),0x344651);
iron.part(lathe([[.55,.15],[.55,.18],[.53,.21],[.46,.225],[.425,.26],[.39,.5],[.38,.82],[.4,.89],[.51,.93],[.52,.97]]),0x214556);
gold.part(lathe([[.35,.91],[.56,.91],[.6,.93],[.609,.96],[.609,.983],[.59,.99],[.59,1.09],[.609,1.1],[.609,1.13],[.57,1.16],[.48,1.17],[0,1.17]]),0xd99d50);
iron.part(new T.CylinderGeometry(.151,.151,1.68,20).rotateZ(Math.PI/2).translate(0,.755,0),0x244352);
for(const s of [-1,1]){
 gold.part(new T.CylinderGeometry(.158,.158,.055,20).rotateZ(Math.PI/2).translate(.811*s,.755,0),0xb67b34);
 for(const t of [-1,1]){
  const x=.794*s,z=.44*t;
  iron.part(new T.CylinderGeometry(.123,.124,.033,12).translate(x,.167,z),0x162831);
  gold.part(new T.CylinderGeometry(.078,.094,.075,6).translate(x,.216,z),0xc29051);
 }
}
// Three twisted strands per turn, phase locked at the seam.
for(let j=0;j<2;j++)for(let i=0;i<3;i++){
 const path=Array.from({length:144},(_,k)=>{
  const a=tau*k/144,b=20*a+i*tau/3,r=.46+.024*Math.cos(b);
  return new T.Vector3(r*Math.sin(a),.302+.108*j+.024*Math.sin(b),r*Math.cos(a));
 });
 rope.part(new T.TubeGeometry(new T.CatmullRomCurve3(path,true),144,.029,5,true),[0xd7ad71,0xe9cd95,0xb88a50][i]);
}
for(const b of [iron,gold,rope])b.finish();
// Node has Blob but lacks the browser FileReader used by the binary exporter.
globalThis.FileReader ??= class {
 async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
};
const glb=await new GLTFExporter().parseAsync(asset,{binary:true});
const file=new URL('bollard.glb',out);
await writeFile(file,new Uint8Array(glb));
const data=await readFile(file);
assert.equal(data.toString('ascii',0,4),'glTF');
assert.equal(data.readUInt32LE(8),data.length);
const json=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
assert.ok(json.buffers.every(b=>!b.uri)&&!json.images);
const restored=await loadBollard(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
const bounds=new T.Box3().setFromObject(restored),size=bounds.getSize(new T.Vector3()).toArray();
assert.ok(Math.abs(bounds.min.y)<1e-5&&size.every((v,i)=>Math.abs(v-[2.058,1.17,1.3314][i])<.001));
let triangles=0,meshes=0;
restored.traverse(o=>{
 if(!o.isMesh)return;
 meshes++;
 const g=o.geometry;
 assert.ok(o.material.isMeshStandardMaterial&&o.material.vertexColors&&o.castShadow&&o.receiveShadow);
 for(const key of ['position','normal','color','uv'])assert.ok(g.attributes[key].array.every(Number.isFinite));
 assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
 triangles+=g.index.count/3;
});
assert.equal(meshes,3);assert.ok(triangles<15000);
const result={three:T.REVISION,bytes:data.length,size,meshes,triangles};
console.log(result);
await writeFile(new URL('roundtrip.json',out),JSON.stringify(result,null,2)+'\n');

