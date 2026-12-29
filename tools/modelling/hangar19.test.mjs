import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createBattle} from '../../src/sim/battle.js';
import {makeShip} from '../../src/view/ships.js';
import {FleetPicture} from '../../src/view/fleet.js';
import {deckFrame} from '../../src/view/flightFrames.js';
import {updateMachines} from '../../src/view/sculpt.js';
import {fitStrike} from '../../src/view/attackWing.js';
import {cradle,hiveDeck,leaving,landing,rendezvous,landingTime} from '../../src/game/flightDeck.js';

for(const lod of [0,2])test('hive pads and strike lane '+lod,()=>{
 const w=createBattle({rules:11,friends:['hive'],enemies:['regent'],reefs:[],wind:.18,strength:.91});
 const u=w.ships[0],s=u.s,model=makeShip(u,undefined,lod);
 const ship={v:u,s,model,length:s.length,beam:s.beam};
 const noop=()=>{},view={ships:new Map([[u.id,ship]]),scene:new T.Scene(),wind:.18,distance:150,quality:1,
  effects:{event:noop,spark:noop,mist:{put:noop},flare:{put:noop}}};
 const picture=new FleetPicture(view);picture.attach(w);
 const pads=model.userData.mechanics.filter(p=>p.action.type==='park').sort((a,b)=>a.action.i-b.action.i);
 assert.equal(pads.length,4);
 const rail={...s,frame:'osprey',deck:hiveDeck(s)-3.216+.23};
 function group(deck,n,strike){
  return Array.from({length:n},(_,i)=>{
   const attachment=cradle(deck,i);
   return {id:100+(strike?10:0)+i,i,kind:'flight',type:deck.frame,air:true,owner:u.id,team:0,
    strike,delay:0,attachment,l:attachment.l,flightPhase:'rail',tilt:attachment.tilt,x:0,y:0,z:0,h:0};
  });
 }
 const G=group(s,4,false),J=group(rail,3,true);
 function draw(flights,mask){
  w.flights=flights;
  deckFrame(ship,w,null,1,0,view,updateMachines);picture.update(1,0);
  assert.deepEqual(pads.map(p=>+p.mesh.visible).join(''),mask);
  assert.equal(picture.small.size,flights.filter(q=>q.delay<=0).length);
  for(const q of flights){
   if(q.delay>0)continue;
   const m=picture.small.get(q.id);
   if(q.strike)fitStrike(m,q); // frozen fleet predates the integration call
   const pos=q.attachment?new T.Vector3(...q.attachment.p).applyQuaternion(model.quaternion).add(model.position):new T.Vector3(q.x,q.y,q.z);
   assert.ok(pos.distanceTo(m.position)<1e-6);
  }
 }
 draw([],'1111');
 draw(J,'1111');
 const fixed=picture.small.get(J[1].id);
 const beam=()=>{fixed.geometry.computeBoundingBox();return fixed.geometry.boundingBox.getSize(new T.Vector3()).z};
 const narrow=beam();
 assert.ok(narrow<6);
 const bottom=new T.Box3().setFromObject(fixed,true).min.y;
 assert.ok(bottom>hiveDeck(s));
 // Bound the low part of the parked aircraft including skids. The large
 // rotor guard sits overhead, not in the wing's vertical interval.
 model.updateMatrixWorld(true);
 const roof=new T.Box3().setFromObject(fixed,true).max.y;
 let clearance=Infinity;
 for(const pad of pads)pad.mesh.traverse(o=>{
  const pos=o.geometry?.attributes.position;
  if(!pos)return;
  for(let i=0;i<pos.count;i++){
   const p=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
   if(p.y<=roof+.1)clearance=Math.min(clearance,Math.abs(p.z)-narrow/2);
  }
 });
 assert.ok(Number.isFinite(clearance)&&clearance>0);
 console.log('parked low vertex lateral margin',clearance);
 model.position.set(33,1.4,22);model.rotation.set(.11,.32,-.07);
 G[1].delay=1;
 draw([...J,...G],'0100');G[1].delay=0;
 for(const q of J)q.attachment=leaving(rail,q.i,.37);
 draw([...G,...J],'0000');
 for(const q of [...J,...G]){
  q.attachment=null;q.flightPhase='away';q.y=(q.strike?55:30)+q.i;q.x=21+q.i;
 }
 draw([...J,...G],'0000');
 assert.ok(beam()>J[1].l);
 console.log({narrow,open:beam(),clearance:bottom-hiveDeck(s)});
 draw(G,'0000');assert.equal(fixed.parent,null);
 for(const q of J){
  q.flightPhase='land';q.attachment=landing(rail,q.i,landingTime('osprey'),rendezvous(rail,q.i));
 }
 draw(J,'1111');
 draw([G[2]],'1101');
 draw([],'1111');
 for(const p of pads)assert.deepEqual(p.mesh.position.toArray(),cradle(s,p.action.i).p);
 picture.clear();
});
