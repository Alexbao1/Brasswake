import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group,Vector3,PerspectiveCamera} from 'three';
import {prepareAsset,installViewProbe,replaceBollard,addBollard} from './study.js';
import {shores} from '../../src/game/archipelago.js';

const bytes=readFileSync(new URL('../../qa/modelling/bollard.glb',import.meta.url));
globalThis.window={};
const game={view:null,c:{}};
installViewProbe(game);
assert.equal(window.assetLens('near').ready,false);
const land=shores[0],helmCamera={},eye={mode:'bow'};
const info={autoReset:true,render:{},reset(){this.render={calls:0,triangles:0}}};
const camera=new PerspectiveCamera(38,1.6,.12,15000);
function render(t,dt){
 assert.equal(t,12);assert.equal(dt,0);assert.equal(this.helmCamera,null);assert.equal(this.eye,null);
 assert.equal(info.autoReset,false);
 const {yaw:a,pitch:p,distance:d,center}=this;
 camera.position.set(Math.cos(a)*Math.cos(p),Math.sin(p),Math.sin(a)*Math.cos(p)).multiplyScalar(d).add(center);
 camera.lookAt(center);camera.updateMatrixWorld(true);
 info.render.calls+=4;info.render.triangles+=123;
}
for(const mode of ['A','C']){
 globalThis.fetch=async path=>{
  assert.equal(mode,'C');assert.equal(path,'assets/bollard.glb');
  return new Response(bytes);
 };
 assert.ok(await prepareAsset(mode));
 const islands=new Group(),root=new Group(),port=new Group();
 root.position.set(land.x,0,land.z);root.rotation.y=-land.yaw;
 islands.add(root);root.add(port);port.visible=false;
 const v=game.view={camera,islands,helmCamera,eye,center:new Vector3(1,2,3),
  yaw:1,pitch:2,distance:100,renderer:{info},render};
 assert.equal(replaceBollard(1,0),false);assert.equal(replaceBollard(0,-15),false);
 assert.equal(replaceBollard(0,0),mode==='C');
 addBollard(port,land);addBollard(port,land);
 assert.equal(port.children.length,mode==='C'?1:0);
 for(const lens of ['near','far','glance']){
  window.assetLens(lens);
  port.visible=false;v.render();assert.equal(window.assetReadout().stable,0);
  port.visible=true;for(let i=0;i<8;i++)v.render();
  const r=JSON.parse(JSON.stringify(window.assetReadout()));
  assert.ok(r.ready&&r.calls===4&&r.tris===123&&r.replaced===(mode==='C'));
  assert.equal(v.helmCamera,helmCamera);assert.equal(v.eye,eye);assert.equal(info.autoReset,true);
  assert.deepEqual(v.center.toArray(),[1,2,3]);assert.equal(v.distance,100);
  const target=new Vector3(...r.target);
  assert.ok(Math.abs(target.distanceTo(camera.position)-(lens==='far'?12:3))<1e-8);
  if(mode==='C'){
   islands.updateMatrixWorld(true);
   const anchor=port.children[0].getWorldPosition(new Vector3());
   assert.ok(anchor.y===3.13&&anchor.clone().setY(target.y).distanceTo(target)<1e-8);
   let extent=0;
   port.traverse(o=>{
    if(!o.isMesh)return;
    const p=o.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
     const q=new Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).project(camera);
     assert.ok(q.z>-1&&q.z<1);
     extent=Math.max(extent,Math.abs(q.x),Math.abs(q.y));
    }
   });
   console.log(lens,extent);
   assert.ok(extent<.99);
  }
 }
 window.assetLens('reset');assert.equal(v.render,render);
}
globalThis.fetch=async()=>new Response(null,{status:404});
assert.equal(await prepareAsset('C'),false);
assert.equal(replaceBollard(0,0),false);
assert.match(window.assetReadout().error,/404/);
