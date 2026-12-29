import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshBasicMaterial} from 'three';
import {makeShip} from '../src/view/ships.js';
import {beginning,reload} from '../qa/Windows-1.9/inlet/voyages.mjs';
import {beginWalk,stepWalk,walkKeys} from '../src/ui/walkDeck.js';
import {Voyage} from '../src/ui/voyage.js';
import {realCabin,resumeFitting} from '../src/ui/fitting.js';
import {deckHeight} from '../src/ui/deckSteps.js';
import {baySites} from '../src/game/world/baySites.js';
import {scanCoves} from '../src/game/coveEvents.js';
import {drive,holdCourse,toggleAnchor} from '../src/game/voyage.js';

function setup(){
 const convoy=beginning(),{c,n,lead}=convoy;
 c.firstRun.lesson='skip';
 const model=makeShip(c.ships[0],new MeshBasicMaterial(),0);
 const v=Object.assign(Object.create(Voyage.prototype),{friends:[{model}],lead,n,c,convoy,keys:new Set(),
  mode:'pilot',gaze:0,tilt:-.09,look:0,rate:1,view:{canvas:{style:{}}},paperDraft:null,
  a:{options:{},persist(){},say(msg){v.message=msg},audio:{play(){}}},renderPanel(){},changeView(m){this.mode=m},
  releaseMark(){},leaveWatch(){return null},resetInput(){this.keys.clear()},onGlassClose(){}});
 assert.ok(realCabin(v)&&beginWalk(v));return v;
}
const press=(v,code)=>v.keydown({code,preventDefault(){}});
function face(v,key){
 const w=v.foot,[x,y,z]=w.walk.tools.find(t=>t.key===key).point;
 for(const zone of w.walk.zones)for(let i=0;i<64;i++){
  const X=x+(1+(i>>4)*.34)*Math.cos(i*Math.PI/8),Z=z+(1+(i>>4)*.34)*Math.sin(i*Math.PI/8);
  if(X<zone.x0||X>zone.x1||Z<zone.z0||Z>zone.z1)continue;
  const Y=deckHeight(w.walk,X,Z,w.walk.eyeHeight+zone.y0);
  if(Y==null)continue;
  w.eye=[X,Y,Z];w.p=w.eye.slice();w.height=Y;w.bear();
  w.turn(Math.atan2(z-Z,x-X),Math.atan2(y-Y,Math.hypot(x-X,z-Z)));stepWalk(v,.02);
  if(v.deckFocus===key)return;
 }
 assert.fail('找不到可用视角 '+key);
}
test('驮鲸真船、断钟夜新档，八件实体 F 经过 Voyage 主分发，收起后仍站在原地',t=>{
 const original=globalThis.document;
 globalThis.document={getElementById:()=>null};
 t.after(()=>{globalThis.document=original});
 const v=setup(),{n,c}=v;
 const actions={chart:'map',log:'map',hold:'fleet',book:'book',glass:'instrument',spy:'scope'};
 for(const [key,page] of Object.entries(actions)){
  const old=v.foot;
  face(v,key);press(v,'KeyF');
  assert.equal(v.awayStep,old,key);assert.ok(!v.foot);
  if(page==='instrument'||page==='scope')assert.ok(v[page],key);
  else {assert.equal(v.panel,page);if(key==='chart'||key==='log')assert.equal(v.letter,key==='log')}
  v.action('ahead');assert.equal(n.gear,0);assert.match(v.message,/离舵中 · 无法转向/);
  v.action(key==='glass'?'foldGlass':key==='spy'?'spy':'close');resumeFitting(v);assert.equal(v.foot,old);
 }
 face(v,'lamp');press(v,'KeyF');assert.equal(reload(c).cruise.cabinLit,false);
 v.action('fit-lamp');assert.equal(n.cabinLit,true);
 const p=baySites.find(s=>s.key==='belfry');
 face(v,'bell');press(v,'KeyF');assert.ok(!c.tide.solved.includes('belfry'));
 Object.assign(v.lead,{x:p.x+130,z:p.z});scanCoves(v);press(v,'KeyF');
 assert.match(v.message,/回音/);assert.deepEqual(c.tide.solved,['belfry']);
});
test('带帆离舵时船继续走，翻图不能暗调保向，瞭望报警时收镜并接舵',t=>{
 const original=globalThis.document;globalThis.document={getElementById:()=>null};t.after(()=>{globalThis.document=original});
 const v=setup(),{n,convoy}=v;
 toggleAnchor(n);convoy.step(5);drive(n,1);holdCourse(n,v.lead.h+.03);convoy.step(8);
 assert.ok(v.foot&&v.lead.speed>0);
 face(v,'spy');press(v,'KeyF');
 const before=n.hold;press(v,'Period');press(v,'KeyA');assert.equal(n.hold,before);
 assert.ok(!v.keys.has('KeyA'));assert.ok(v.scope);
 resumeFitting(v,true);assert.ok(!v.scope&&!v.instrument&&!v.foot&&!v.awayStep);
});
