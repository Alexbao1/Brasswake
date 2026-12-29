import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Triangle,Vector3,MeshBasicMaterial} from 'three';
import {islands,shores,globalPoint,groundSample} from '../src/game/archipelago.js';
import {open} from '../src/game/pilotage.js';
import {Forge,CORD} from '../src/view/forge.js';
import {apron,pierDeck} from '../src/view/harbourWorks.js';
import {regionalCraft} from '../src/view/porcelain.js';

function release(mesh){
 mesh.traverse(o=>o.geometry?.dispose());
 mesh.material.dispose();
}
test('外桩 · 八港地域船与旗尖留在既有码头碰撞圈内，船帮让开木桩',()=>{
 for(const land of shores){
  const boat=regionalCraft(new MeshBasicMaterial(),land);
  const mooring=globalPoint(land,-96,land.r+9);
  const pier=islands.find(q=>q.jetty&&q.x===mooring.x&&q.z===mooring.z);
  assert.ok(pier);
  boat.updateMatrixWorld(true);
  const v=new Vector3();
  boat.traverse(m=>{
   const {position:P,kind:K}=m.geometry.attributes;
   for(let i=0;i<P.count;i++){
    v.fromBufferAttribute(P,i).applyMatrix4(m.matrixWorld);
    const q=globalPoint(land,v.x,v.z);
    assert.ok(Math.hypot(q.x-pier.x,q.z-pier.z)<pier.r-.08);
    if(v.y<4.2&&K.getX(i)!==CORD)assert.ok(v.x<-101.12);
    if(v.y<1)assert.ok(groundSample(land,v.x,v.z).height<v.y-1);
   }
  });
  release(boat);
 }
 assert.ok(open({x:54669,z:-35351},60));
 assert.ok(open({x:-271,z:-94},60));
});

test('赤炉窄驳 · 一整周期内麦袋、吊绳与外桩、甲板、吊架分离，吊绳两端接合',()=>{
 const land=shores[1],boat=regionalCraft(new MeshBasicMaterial(),land);
 const cargo=boat.getObjectByName('Grain sling'),fall=boat.getObjectByName('Hoist fall');
 boat.updateMatrixWorld(true);
 const b=new Forge('jetty clearance',1);apron(b,land.r,land.port);
 const pier=b.geometry(),inv=boat.matrix.clone().invert();
 const triangles=[];
 const sweep=new Box3(new Vector3(-4,1.6,-.94),new Vector3(-2.38,8.29,6.47));
 for(const g of [pier,boat.geometry]){
  const p=g.attributes.position;
  for(let i=0;i<p.count;i+=3){
   const face=new Triangle(...[0,1,2].map(k=>{
    const v=new Vector3().fromBufferAttribute(p,i+k);
    return g===pier?v.applyMatrix4(inv):v;
   }));
   if(face.intersectsBox(sweep))triangles.push(face);
  }
 }
 const sacks=new Box3(),loop=new Box3();
 const p=cargo.geometry.attributes.position;
 for(let i=0;i<p.count;i++){
  const v=new Vector3().fromBufferAttribute(p,i);
  (v.y<1?sacks:loop).expandByPoint(v);
 }
 // The converging ropes continue down to both bag sleeves.
 loop.expandByPoint(new Vector3(-.4,.58,-.8)).expandByPoint(new Vector3(.4,.58,.8));
 let overHold=false,overDeck=false;
 for(let i=0;i<=240;i++){
  boat.userData.watch(i*Math.PI*2/(240*.45));
  const {x,y,z}=cargo.position;
  assert.ok(Math.abs(fall.position.y-fall.scale.y-y-2.05)<1e-6);
  assert.ok(fall.position.x===x&&fall.position.z===z);
  const line=new Box3(new Vector3(x-.052,y+2,z-.052),new Vector3(x+.052,8.29,z+.052));
  for(const box of [sacks.clone().translate(cargo.position),loop.clone().translate(cargo.position),line])
   assert.ok(!triangles.some(face=>face.intersectsBox(box)),'frame '+i);
  overHold||=z<.02&&y<1.75;
  overDeck||=z>5.5&&y<pierDeck+.1;
 }
 assert.ok(overHold&&overDeck);
 pier.dispose();release(boat);
});
