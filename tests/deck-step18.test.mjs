import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {DeckSteps,deckHeight} from '../src/ui/deckSteps.js';
import {canWalk,beginWalk,returnToShip,walkKeys,walkAction,walkDrag,stepWalk,onFootView,showDeck} from '../src/ui/walkDeck.js';
import {HelmCamera} from '../src/view/helmCamera.js';

const zone=(x0,x1,y0,y1=y0,z0=0,z1=2,axis='x')=>({x0,x1,z0,z1,y0,y1,axis});
function seat(){
 const eye=[-7,8.13,1],start=[2,6.63,1];
 return {eye,forward:[1,0,0],walk:{start,yaw:Math.PI,eyeHeight:1.63,radius:1.28,
  zones:[zone(-2,2,5),zone(-5,-2,6.5,5),zone(-9,-5,6.5)],route:[start,[-2,6.63,1],[-5,8.13,1],eye],
  wheel:new Group()}};
}
const close=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b);
function mock(){
 const model=new Group(),lead={h:0,x:33,z:12,gear:2,wheel:.54};
 model.position.set(33,1.03,12);model.userData.helmSeat=seat();
 const friends=[{model,v:lead,h:0,beam:10,length:52,s:{deck:5}}];
 return {c:{},n:{gear:2,hold:1.4,viewMode:'chart'},mode:'chart',convoy:{chartScale:12},
  a:{audio:{play(){}},options:{}},keys:new Set(['KeyD']),lead,friends,rate:8,view:{center:new Vector3(),
    canvas:{style:{}},camera:new PerspectiveCamera(),distance:140,yaw:3,pitch:.99},
  resetInput(){this.keys.clear();this.drag=null},releaseMark(){},changeView(m){this.mode=this.n.viewMode=m},
  leaveWatch(){return {mode:this.mode,distance:140}},takeWatch(s){this.view.distance=s.distance;this.manualZoom=true}};
}
const press=(v,code,shiftKey=false,repeat=false)=>walkKeys(v,{code,shiftKey,repeat,preventDefault(){}});
test('same local stair is traversable both ways, no diagonal boost, no jumping a railing',()=>{
 for(const hz of [8,30,60,120]){
  const q=new DeckSteps(seat());
  close(q.bearing,0);assert.ok(q.metres>9);
  for(let i=0;i<hz*4;i++)q.move(1,0,1/hz);
  close(q.p[0],2-8.88);close(q.p[1],8.13);
  assert.ok(q.near);
  for(let i=0;i<hz*4;i++)q.move(-1,0,1/hz);
  close(q.p[0],2);close(q.p[1],6.63);
  close(q.move(1,1,.1),.222);
  for(let i=0;i<hz*2;i++)q.move(1,1,1/hz,true);
  assert.ok(q.p[2]>=0&&q.p[2]<.065&&q.p[0]<-3);
 }
 const b=seat();b.walk.zones.push(zone(2.15,7,5),zone(-2,2,5.28,5.28,2,5));
 const q=new DeckSteps(b);
 for(let i=0;i<15;i++)q.move(-1,-1,.6,true);
 close(q.p[0],2);assert.ok(q.p[2]<=2);
});
test('height and a connecting floor, not proximity through a closed partition, allow steering',()=>{
 const b=seat();
 b.eye=[2.89,6.63,1];b.walk.zones.push(zone(2.3,3.1,5));
 assert.equal(new DeckSteps(b).near,false);
 assert.equal(deckHeight(b.walk,-3,1,8),null);
 close(deckHeight(b.walk,-3,1,7.09),7.13);
 const z={zones:[zone(0,1,2,3,1,5,'z')],eyeHeight:1.63};
 close(deckHeight(z,.4,2,3.89),3.88);
});
test('walk, look, pause and take the wheel without issuing telegraph or firing commands',()=>{
 const v=mock(),state=structuredClone(v.n),root={dataset:{}};
 assert.ok(press(v,'KeyV',true));assert.ok(v.foot);assert.equal(v.keys.size,0);
 assert.equal(v.rate,1);assert.equal(v.convoy.chartScale,1);
 assert.ok(press(v,'KeyF'));assert.ok(v.foot);
 assert.ok(walkAction(v,'salvo'));assert.ok(press(v,'KeyV',false,true));
 showDeck(v,root,(_,s)=>assert.ok(s.allowed&&s.walking&&!s.near));
 assert.equal(root.dataset.walk,'yes');
 v.drag={id:1,x:2,y:2,yaw:Math.PI,pitch:0};
 walkDrag(v,{pointerId:2,clientX:8,clientY:100});close(v.foot.yaw,Math.PI);
 walkDrag(v,{pointerId:1,clientX:2,clientY:100});close(v.foot.pitch,.4116);
 press(v,'Space');press(v,'KeyW');stepWalk(v,.125);
 assert.deepEqual(v.foot.p,v.foot.walk.start);
 press(v,'Space');assert.equal(v.keys.size,0);press(v,'KeyW');
 for(let i=0;i<40;i++)stepWalk(v,.1);
 assert.ok(v.foot.near);assert.deepEqual(v.n,state);
 press(v,'KeyF');assert.equal(v.mode,'pilot');assert.equal(v.keys.size,0);
 showDeck(v,root,(_,s)=>assert.ok(s.aboard&&!s.walking));
 assert.equal(root.dataset.walk,undefined);
 assert.equal(v.manualZoom,undefined);
 assert.equal(v.n.gear,2);assert.equal(v.n.hold,1.4);
 press(v,'KeyV',true);assert.ok(v.foot.near);press(v,'Escape');
 assert.equal(v.mode,'pilot');assert.ok(!v.foot);
});
test('no phantom gangway on older ships, in danger or with a tool open',()=>{
 const v=mock(),hp=v.friends[0].model.userData;
 hp.helmSeat={eye:hp.helmSeat.eye};assert.ok(!canWalk(v));assert.ok(!press(v,'KeyV',true));
 delete hp.helmSeat;assert.ok(!canWalk(v));hp.helmSeat=seat();
 for(const [o,k] of [[v,'panel'],[v,'scope'],[v,'drill'],[v,'instrument'],[v,'waterWatch'],
  [v.n,'report'],[v.convoy,'threat'],[v.c,'battle'],[v.convoy,'handover']]){
  o[k]=true;assert.equal(beginWalk(v),false,k);delete o[k];
 }
 v.n.approach={stage:'helm'};assert.equal(canWalk(v),false);delete v.n.approach;
 for(const k of ['forced','threat','handover']){
  assert.ok(beginWalk(v));onFootView(v);v.convoy[k]=k==='forced'?0:true;
  stepWalk(v,.025);assert.ok(!v.foot);assert.equal(v.view.distance,140);delete v.convoy[k];
 }
 assert.ok(beginWalk(v));hp.helmSeat=seat();stepWalk(v,.1);assert.ok(!v.foot);
});
test('deck eye follows the animated model and wheel, without cutting away the surrounding cabin',()=>{
 const v=mock(),s=v.friends[0],m=s.model,h=new HelmCamera(),view=v.view;
 h.mount(s);h.update(view,0);
 beginWalk(v);onFootView(v);h.update(view,100);
 function at(p){
  const q=new Vector3().fromArray(p).applyQuaternion(m.quaternion).add(m.position);
  close(view.camera.position.distanceTo(q),0);
  assert.equal(h.sight.value.x,0);
 }
 at(v.foot.walk.start);assert.equal(h.moving,false);
 close(v.foot.walk.wheel.rotation.x,.54*1.42);
 m.rotation.set(.05,.8,.045,'YXZ');m.position.set(50,2,14);
 h.update(view,140);at(v.foot.eye);
 press(v,'KeyW');for(let i=0;i<37;i++)stepWalk(v,.1);
 onFootView(v);h.update(view,5000);at(v.foot.eye);
 const {seat}=v.foot;
 assert.ok(returnToShip(v,true));view.eye={mode:'pilot',ship:s};
 h.update(view,5001);assert.ok(h.moving);
 h.update(view,5100);assert.equal(h.sight.value.x,0);
 h.update(view,5230);at(seat.eye);assert.equal(h.moving,false);
});
