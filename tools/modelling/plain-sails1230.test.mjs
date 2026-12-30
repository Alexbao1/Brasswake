import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {craftMaterial,CLOTH,Forge} from '../../src/view/forge.js';
import {HEMP,JIB,OAK} from '../../src/view/canvasWear.js';
import {makeShip} from '../../src/view/ships.js';
import {setCanvas} from '../../src/view/underway.js';
import {founderPreview} from '../../src/game/founder.js';
import {updateWetDeck,wetUniform} from '../../src/view/wetDeck.js';

const types=['kite','freight','winch','swift'];
const founder=lead=>founderPreview(42,{lead,tune:0,parts:[],flag:2}).flagship;
const mat=craftMaterial(null,null);
function probe(v,lod){
 const model=makeShip(v,mat,lod),d=model.userData;
 const tally=new Uint32Array(64);
 let caseCloth=0;
 const bench=d.helmSeat?.walk?.tools?.find(t=>t.key==='glass')?.bench;
 model.traverse(m=>{
  if(!m.isMesh)return;
  assert.equal(m.geometry.attributes.kind.count,m.geometry.attributes.position.count);
  for(const k of m.geometry.attributes.kind.array){
   if(m===bench&&k===CLOTH)caseCloth++;
   else tally[k]++;
  }
 });
 if(bench)assert.equal(caseCloth,[1152,240,144][lod]);
 assert.equal(d.working,!v.skin);
 const sails=d.mechanics.filter(p=>p.action.type==='canvas');
 const poses=[];
 for(const p of sails){
  const {kind,uv}=p.mesh.geometry.attributes;
  let low=1,high=0;
  for(let i=0;i<kind.count;i++)if([HEMP,JIB].includes(kind.getX(i))){
   low=Math.min(low,uv.getY(i));high=Math.max(high,uv.getY(i));
  }
  // A motor refit may still have moving vanes, without a flax panel.
  if(low<=high||d.sailOnly)assert.deepEqual([low,high],[0,1]);
 }
 for(const [canvas,billow] of [[1,1],[1,-1],[0,1]]){
  for(const p of sails)setCanvas({model,v},p,{canvas,billow,pressure:1,trim:billow*.7,luff:0},1,0);
  model.updateMatrixWorld(true);
  const box=new T.Box3();
  for(const {mesh} of sails)box.expandByObject(mesh,true);
  poses.push([...box.min,...box.max].map(x=>+x.toFixed(4)));
 }
 const result=[d.main.geometry.attributes.position.count/3,tally[HEMP],tally[JIB],tally[OAK],tally[CLOTH],sails.length,poses];
 model.traverse(m=>m.geometry?.dispose());
 return result;
}

// Reference main hull budgets before removal of four overlay strakes.
const before={kite:[60296,16501,4028],freight:[57180,17547,6876],winch:[92565,31100,8940],swift:[45368,12393,3392]};
// Rebuild only the removed cabin sextant's triangle budget with the
// original hull subdivision rules. No other hull delta is allowed.
function removedInstrument(lod){
 const b=new Forge('old flat sextant',lod,true),n=lod===0?12:6;
 for(let i=0;i<5;i++)b.box(0,0,0,.08,.16,.04,0);
 for(let i=0;i<n+4;i++)b.tube([0,0,0],[0,1,0],.026,0,1,n);
 return b.k.length/3;
}
for(const type of types)test(type+' · working sails, refits and timber',()=>{
 const v=founder(type);
 for(const lod of [0,1,2]){
  const [tris,main,jib,oak,cloth,n,poses]=probe(v,lod);
  assert.equal(tris+(type==='freight'?removedInstrument(lod):0),before[type][lod]-[528,48,0][lod]);
  assert.equal(n,type==='freight'?4:2);
  assert.equal(main,[7176,2730,720][lod]*n/2);
  assert.equal(jib,main);
  assert.ok(oak>0);
  if(type==='freight')assert.equal(cloth,[10074,6486,2502][lod]);
  assert.ok(poses.flat().every(Number.isFinite));
  assert.notDeepEqual(poses[0],poses[1]);
  assert.notDeepEqual(poses[0],poses[2]);
 }
 for(const drive of [1,2,3]){
  const q=structuredClone(v);q.fit[1]=drive;
  const [,main,jib,oak]=probe(q,1);
  assert.ok(oak>0);
  if(drive===3)assert.ok(main&&jib);
 }
 const skin=probe({...v,skin:1},2);
 // A collector's sailing rig keeps the same panel layout. The cloth
 // shader is selected separately by the working finish.
 assert.deepEqual(skin.slice(1,3),type==='freight'?[1440,1440]:[720,720]);
});

test('working shader has intact fabric and plank seams, rain and separate collector finish',t=>{
 const canvas=globalThis.OffscreenCanvas,path=globalThis.Path2D;
 t.after(()=>{globalThis.OffscreenCanvas=canvas;globalThis.Path2D=path});
 globalThis.Path2D=class {};
 globalThis.OffscreenCanvas=class {getContext(){return new Proxy({},{get:()=>()=>{}})}};
 const v=founder('freight');
 for(const skin of [0,1]){
  const model=makeShip({...v,skin},mat,0);
  const s={...T.ShaderLib.standard,uniforms:{}};
  model.userData.main.material.onBeforeCompile(s);
  assert.doesNotMatch(s.fragmentShader,/darn\(|mended|float salt=/);
  if(!skin){
   assert.match(s.fragmentShader,/k==31\.\|\|k==33\./);
   assert.match(s.fragmentShader,/albedo\*bleach.*flax.*seam/);
   assert.match(s.fragmentShader,/max\(caulk.x,caulk.y\)/);
  }else assert.doesNotMatch(s.fragmentShader,/float bleach=/);
  assert.equal(s.uniforms.wetDeck,wetUniform(mat));
  assert.ok(updateWetDeck(mat,1,8,8)>.8);
  assert.equal(updateWetDeck(mat,0,350,342),0);
  model.traverse(m=>m.geometry?.dispose());
 }
 mat.dispose();
});
