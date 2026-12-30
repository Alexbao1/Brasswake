import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Raycaster,Vector3} from 'three';
import {craftMaterial,VELLUM,CLOTH} from '../../src/view/forge.js';
import {makeShip} from '../../src/view/ships.js';
import {founderPreview} from '../../src/game/founder.js';
import {vessel,stats} from '../../src/game/hulls.js';
import {DeckWork} from '../../src/view/launchWork.js';
import {cargoRaft} from '../../src/view/archipelago.js';
import {caches} from '../../src/game/pilotage.js';

const sail=founderPreview(42,{lead:'freight',tune:0,parts:[],flag:2}).flagship;
const powered=vessel('freight',17);
const mat=craftMaterial(null,null);
function inspect(v,lod){
 const model=makeShip(v,mat,lod);
 const {main,mechanics,helmSeat}=model.userData;
 if(v.type==='freight'){
  model.updateMatrixWorld(true);
  for(const x of [1.25,16.5]){
   const ray=new Raycaster(new Vector3(x,14,0),new Vector3(0,-1,0));
   assert.ok(ray.intersectObject(main,false).some(hit=>hit.point.y>6&&[CLOTH,VELLUM].includes(main.geometry.attributes.kind.getX(hit.face.a))));
  }
 }
 let draws=0,tris=0;
 model.traverse(m=>{
  if(!m.isMesh)return;
  draws+=Math.max(1,m.geometry.groups.length);
  tris+=(m.geometry.index??m.geometry.attributes.position).count/3*(m.isInstancedMesh?m.count:1);
  m.geometry.dispose();
 });
 const count=type=>mechanics.filter(m=>m.action.type===type).length;
 return {draws,tris,hoist:count('hoist'),canvas:count('canvas'),release:count('release'),
  tools:helmSeat?.walk?.tools.length,cloth:main.geometry.attributes.kind.array.filter(x=>x===VELLUM).length};
}
for(const lod of [0,1,2])test('stowed freight, sail and motor, level '+lod,()=>{
 for(const v of [sail,powered]){
  const plain=inspect({...v,cargo:0,speed:0,anchor:true},lod);
  console.log(v.drivetrain??'powered',lod,plain.draws,plain.tris);
  assert.deepEqual(inspect({...v,cargo:stats(v).cargo,speed:7,anchor:false},lod),plain);
  for(const p of [plain,inspect({...v,fit:[0,3,2,1]},lod)]){
   assert.equal(p.hoist,0);
   assert.equal(p.release,2);
   assert.equal(p.canvas,v===sail?4:0);
   if(v===sail)assert.equal(p.tools,8);
  }
 }
 assert.equal(inspect(vessel('dock',9),lod).hoist,12);
});
test('one working load, launch and crane, pause, abort and finish',()=>{
 for(const heavy of [false,true]){
  const islands=new Group(),cache=caches[7],raft=cargoRaft(null,cache);
  islands.add(raft);
  const source=raft.getObjectByName('Sling load'),deck=new DeckWork({islands,ships:new Map()});
  const info=[stats(heavy?vessel('diver',17):sail)];
  const n={fleet:[{id:17,x:cache.x-46,z:cache.z-47,h:0}],collected:[],anchor:'down'};
  for(const end of [.55,1]){
   n.job={kind:'lift',worker:0,id:7,total:20,elapsed:0,label:heavy?'吊臂起货':'人力划艇'};
   deck.update(n,info,0);
   assert.equal(deck.mode,heavy?'claw':'pull');
   assert.ok(source.visible&&!deck.parts.load.visible);
   n.job.elapsed=11;
   deck.update(n,info,11);
   assert.ok(!source.visible&&deck.parts.load.visible);
   assert.ok(deck.parts[heavy?'derrick':'skiff'].visible);
   const at=deck.parts.load.position.clone(),before=structuredClone(n);
   deck.update(n,info,11);
   assert.deepEqual(deck.parts.load.position,at);
   assert.deepEqual(n,before);
   if(end===1){
    n.job.elapsed=20;deck.update(n,info,20);
    assert.ok(!deck.parts.load.visible);
   }
   n.job=null;deck.update(n,info,21);
   assert.ok(source.visible&&!deck.parts.load.visible);
   assert.ok(!deck.parts[heavy?'derrick':'skiff'].visible);
  }
  n.anchor='up';deck.update(n,info,22);assert.ok(!deck.root.visible);
  deck.dispose();assert.equal(deck.root.parent,null);
 }
});
