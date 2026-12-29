import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Matrix4,Vector3} from 'three';
import {DeckWork} from '../src/view/launchWork.js';
import {cargoRaft} from '../src/view/archipelago.js';
import {planLaunch,launchPose} from '../src/view/haulPath.js';
import {stats,vessel} from '../src/game/hulls.js';
import {shores} from '../src/game/archipelago.js';
import {alongside,caches} from '../src/game/pilotage.js';
import {dist} from '../src/math.js';

function fixture(type,port=7,escort=true){
 const u=stats({...vessel(type,17),mount:type==='swift'?1:0}),cache=caches[port];
 const items=[{x:cache.x-46,z:cache.z-47,h:0,id:17}];
 const ships=new Map([[17,{}]]),info=[u];
 if(escort){
  items.unshift({id:37,h:0,x:cache.x-31,z:cache.z+63});
  ships.set(37,{});info.unshift(stats(vessel('kite',37)));
 }
 const view={islands:new Group(),ships};
 const deck=new DeckWork(view),raft=cargoRaft(null,cache);
 view.islands.add(raft);
 const n={anchor:'down',lines:false,collected:[],fleet:items,
  job:{kind:'lift',worker:escort?1:0,id:port,total:17,elapsed:0}};
 return {n,deck,view,info,cache,source:raft.getObjectByName('Sling load')};
}
function checkFinite(deck){
 const {root,rig}=deck;
 root.updateMatrixWorld(true);
 const m=new Matrix4();
 root.traverseVisible(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),o.name));
 if(!rig)return;
 assert.ok(rig.index<=rig.mesh.instanceMatrix.count,'line pool exhausted');
 for(let j=0;j<rig.index;j++){
  rig.mesh.getMatrixAt(j,m);assert.ok(m.elements.every(Number.isFinite),'cable matrix '+j);
 }
}
for(const [type,mode] of [['kite','pull'],['swift','kedge'],['winch','whaler'],['diver','claw'],['dock','claw']]){
 test('recovery animation follows the selected escort and its actual fitting · '+type,()=>{
  const {deck,n,view,info,source}=fixture(type);
  for(let i=0;i<=100;i++){
   n.job.elapsed=n.job.total*i/100;
   const before=structuredClone(n);
   deck.update(n,info,n.job.elapsed);
   assert.deepEqual(n,before);
   assert.equal(deck.mode,mode);
   checkFinite(deck);
   if(i===50){
    assert.equal(source.visible,false);
    assert.ok(deck.parts.load.visible);
    assert.equal(view.ships.get(37).deckTether,undefined);
    if(mode==='whaler'){
     const q=view.ships.get(17).deckTether;
     for(const key of ['yaw','lift','x','y','z','distance','h','dy'])assert.ok(Number.isFinite(q[key]),key);
     assert.equal(q.phase,'bound');
    }
   }
  }
  n.job=null;deck.update(n,info,20);
  assert.ok(source.visible,'restore the stock on abort or partial pickup');
  assert.ok(!view.ships.get(17).deckTether);
  assert.ok(!deck.parts.load.visible);
  n.anchor='up';deck.update(n,info,21);
  assert.ok(!deck.root.visible);
  let count=0;deck.rig.mesh.addEventListener('dispose',()=>count++);
  deck.dispose();deck.dispose();
  assert.equal(count,1);
  assert.equal(deck.root.parent,null);
  assert.equal(view.islands.children.length,1);
 });
}
test('a resumed job reconstructs the tender and cargo at the same elapsed fraction',()=>{
 const a=fixture('freight'),b=fixture('freight');
 for(let i=0;i<=70;i++){
  a.n.job.elapsed=i*.17;
  a.deck.update(a.n,a.info,i*.17);
 }
 b.deck.update(structuredClone(a.n),b.info,a.n.job.elapsed);
 for(const key of ['load','skiff']){
  const m=a.deck.parts[key],n=b.deck.parts[key];
  assert.ok(m.position.distanceTo(n.position)<1e-8);
  assert.equal(m.visible,n.visible);
 }
 a.deck.dispose();b.deck.dispose();
 assert.ok(b.source.visible&&a.source.visible);
});
test('a whaler behind its firing stop uses its side lift without turning through the cabin',()=>{
 const {n,deck,info,view}=fixture('winch',0,false);
 n.fleet[0].h=Math.PI;n.job.elapsed=6.1;
 deck.update(n,info,6.1);
 assert.equal(deck.mode,'claw');assert.ok(!view.ships.get(17).deckTether);
 checkFinite(deck);deck.dispose();
});
test('the launch circles the raft and returns rather than crossing its deck',()=>{
 const {n,deck,info,cache}=fixture('freight');
 const plan=planLaunch(n,info,1,cache),initial=launchPose(plan,0);
 let last=initial,nearest=Infinity;
 for(let i=0;i<=240;i++){
  const p=launchPose(plan,i/240);
  nearest=Math.min(nearest,dist(cache,p));
  assert.ok(dist(p,last)<1.51,'continuous movement');
  assert.ok(dist(p,cache)>16.2,'raft clearance');
  last=p;
 }
 assert.ok(nearest<22);
 assert.ok(dist(initial,last)<8);
 assert.ok(Math.abs(last.h-initial.h-Math.PI)<1e-6);
 deck.dispose();
});
test('fore, aft and spring lines survive tying and weighing on both sides of every port',()=>{
 for(const land of shores)for(const reverse of [false,true]){
  const {n,info,deck,view}=fixture('kite',land.port,false);
  const lead=n.fleet[0];Object.assign(lead,alongside(land.port,info[0]));
  if(reverse)lead.h+=Math.PI;
  n.job={kind:'lines',id:land.port,total:4.5,elapsed:0};
  for(let i=0;i<=15;i++){
   n.job.elapsed=i*.3;deck.update(n,info,.3*i);checkFinite(deck);
  }
  n.job=null;n.lines=true;deck.update(n,info,5);
  const full=deck.rig.index;
  assert.ok(full>=59); // chain and four taut runs
  view.quayShip={moored:true};deck.update(n,info,5);
  assert.equal(deck.rig.index,full-40,'only one set of lines when switching camera');
  view.quayShip=null;n.anchor='weigh';
  for(let i=0;i<=10;i++){
   n.chain=4.6*(1-i/10);deck.update(n,info,5+i*.46);checkFinite(deck);
  }
  assert.equal(deck.rig.index,0);
  n.lines=false;n.anchor='drop';n.chain=1.8;
  deck.update(n,info,16);checkFinite(deck);
  assert.ok(deck.parts.anchor.visible);
  assert.ok(deck.parts.anchor.getWorldPosition(new Vector3()).y>0);
  deck.dispose();
 }
});
