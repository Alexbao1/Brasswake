import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DoubleSide,MeshStandardMaterial} from 'three';
import {startCareer} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {makeShip} from '../src/view/ships.js';
import {updateCabinLight,clearCabinLight} from '../src/view/cabinLight.js';
import {beginWalk,stepWalk,walkKeys,walkAction} from '../src/ui/walkDeck.js';
import {sailingView,realCabin,resumeFitting,useFitting} from '../src/ui/fitting.js';
import {openGlass,closeGlass,glassAim} from '../src/ui/skyGlass.js';
import {lever} from '../src/ui/meridianWatch/controls.js';
import {mountPage} from '../src/ui/meridianWatch/pages.js';
import {receiptCard} from '../src/ui/paperPosition.js';
import {expose,enterCross,lastPlate,lensOK} from '../src/game/emberLens.js';
import {sheetOrigin} from '../src/game/paperLog.js';
import {ringPrints,observePole,takeRing,turnHair} from '../src/game/polarSight.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {beginning,raised} from '../qa/Windows-1.9/inlet/voyages.mjs';
import {meet} from '../qa/Windows-1.9/inlet/back.mjs';
import {battlePaper} from '../src/game/battleNavigation.js';

function walkTo(v,x,z){
 const w=v.foot,dx=x-w.p[0],dz=z-w.p[2];
 w.turn(Math.atan2(dz,dx),-.15);
 v.keys.add('KeyW');
 for(let s=Math.hypot(dx,dz)/2.22;s>0;s-=.1)stepWalk(v,Math.min(.1,s));
 v.keys.clear();
 assert.ok(Math.hypot(w.p[0]-x,w.p[2]-z)<.005,'walkable without teleport '+[x,z,w.p]);
}
const deckRoute=[[-7,4.6],[11.85,4.46],[17.4,4.12],[21,3.74],[24.45,3.2],[25.82,2.34]];
const press=(v,code)=>walkKeys(v,{code,preventDefault(){}});
for(const lead of ['freight','kite','swift','winch'])test(lead+' · walk from actual spawn to a solid stand, F or R, no extra wheel or cabin',t=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'document');
 globalThis.document={getElementById:()=>null};
 t.after(()=>previous?Object.defineProperty(globalThis,'document',previous):delete globalThis.document);
 const c=startCareer({seed:32,lead,founder:{},pack:null,bonus:true,emberKit:true}),convoy=new Convoy(c);
 const model=makeShip(c.ships[0],new MeshStandardMaterial({side:DoubleSide}),0);
 const view={canvas:{style:{}},cameraMoving:false};
 const v={friends:[{model}],view,c,n:convoy.n,lead:convoy.lead,convoy,keys:new Set(),mode:'chart',rate:1,look:.3,tilt:0,
  a:{c,meridian:{},options:{reduced:true},audio:{play(){}},say(){}},
  changeView(m){this.mode=m},releaseMark(){},resetInput(){this.keys.clear()},
  useFitting(k){useFitting(this,k)},action(k){assert.equal(k,'sight');openGlass(this)}};
 assert.ok(v.n.ember);
 c.firstRun.lesson='skip';
 assert.equal(realCabin(v),lead==='freight');
 assert.equal(sailingView(v,'bow'),lead==='freight'?'pilot':'bow');
 assert.ok(beginWalk(v));
 const w=v.foot,tool=w.walk.tools.find(p=>p.key==='glass');
 assert.equal(w.walk.tools.length,lead==='freight'?8:1);
 const start=w.eye.slice();
 if(lead==='freight'){
  walkAction(v,'fit-glass');
  assert.ok(!v.instrument,'cannot use faraway interaction');
  for(const [x,z] of deckRoute)walkTo(v,x,z);
 }
 for(let j=0;j<6;j++)stepWalk(v,.1);
 const [x,y,z]=tool.point.map((p,i)=>p-w.eye[i]);
 w.turn(Math.atan2(z,x),Math.atan2(y,Math.hypot(x,z)));
 stepWalk(v,.03);
 assert.equal(v.deckFocus,'glass');
 updateCabinLight(view,v.friends[0],false,v.deckFocus,1,false);
 assert.ok(tool.head.getObjectByName('器物棱光')?.visible);
 clearCabinLight(view);
 assert.ok(!model.getObjectByName('器物棱光'));
 const at=w.eye.slice();
 for(const key of ['KeyF','KeyR']){
  press(v,key);
  assert.equal(v.awayStep,w);assert.ok(!v.foot);
  const q=v.instrument;
  assert.equal(q.tool,tool);
  glassAim(v,.1);glassAim(v,.1);
  assert.equal(q.ready,true);
  assert.equal(view.sextant,q);
  assert.equal(tool.bench.visible,false);
  lever(v,'seat');glassAim(v,.1);
  assert.ok(q.bench&&tool.bench.visible);
  lever(v,'film');glassAim(v,.1);
  assert.equal(q.film,1);
  lever(v,'film');glassAim(v,.1);
  closeGlass(v);resumeFitting(v);
  assert.equal(v.foot,w);assert.deepEqual(w.eye,at);
  assert.equal(v.n.ember.left,3);assert.equal(v.mode,'chart');
  assert.ok(tool.bench.visible&&!view.sextant);
 }
 if(lead==='freight')for(const [x,z] of [...deckRoute.slice(0,-1).reverse(),[start[0],start[2]]])walkTo(v,x,z);
});
test('old dual angles and a polar reading remain separate in the same real archive and detailed chart',()=>{
 const {c,n}=beginning();
 const legacy={at:0,t:0,pair:[{body:'sun',name:'太阳',alt:26},{body:'moon',name:'月亮',alt:31}]};
 assert.ok(expose(n.ember,legacy));n.time=6;
 assert.ok(expose(n.ember,takeRing(n,observePole(n,'',null),34.95)));
 let old=receiptCard(n);
 assert.match(old,/nav:cross/);assert.match(old,/nav:atlas/);
 assert.match(old,/环向 <span>—/);
 assert.ok(turnHair(n.ember,ringPrints(n)[0],145.5));
 const restored=parseArchive(serialized(c)).cruise;
 assert.ok(lensOK(restored.ember));
 assert.deepEqual(lastPlate(restored),legacy);
 assert.equal(ringPrints(restored)[0].thread,145.5);
 old=receiptCard(restored);
 assert.match(old,/145°30′00″/);assert.doesNotMatch(old,/undefined|NaN/);
 const p={x:1333,z:777};
 assert.ok(enterCross(restored,p,lastPlate(restored)));
 assert.deepEqual(sheetOrigin(restored),p);
 assert.equal(restored.ember.left,1);
});
test('actual patrol carries a paper copy, independent trial ink, and only a deliberate exposure',()=>{
 const v=raised(32);
 v.c.firstRun.lesson='done';
 const w=meet(v,true);assert.ok(w);
 const {n,sky}=battlePaper(v.c,w),e=v.c.cruise.ember;
 const before=structuredClone([v.c.cruise.fleet,w]);
 const plate=takeRing(n,observePole(n,sky.front,sky.bank),38);
 assert.ok(expose(e,plate,true));
 const desk={a:{c:v.c,meridian:{chart(el,s,a){desk.paper={s,a}}}},n,c:v.c,tactical:true,openMeridian(){}};
 const host={classList:{add(){},remove(){}},replaceChildren(){}};
 const leave=mountPage(desk,host,'atlas',()=>{});
 assert.equal(desk.paper.s.readOnly,true);
 for(const k of ['mark','steer','glass'])assert.equal(desk.paper.a[k],undefined);
 assert.ok(!e.pencil);
 leave();
 assert.deepEqual([v.c.cruise.fleet,w],before);
 const c=parseArchive(serialized(v.c));
 assert.equal(c.cruise.ember.left,2);
 assert.equal(ringPrints(c.cruise)[0].combat,true);
 assert.equal(c.cruise.ember.pencil,undefined);
});
