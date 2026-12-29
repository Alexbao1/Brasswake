import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MeshBasicMaterial,PerspectiveCamera,Vector3} from 'three';
import {makeShip} from '../src/view/ships.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {beginWalk,walkKeys,stepWalk,onFootView} from '../src/ui/walkDeck.js';
import {HelmCamera} from '../src/view/helmCamera.js';
import {angle} from '../src/math.js';

const key=(v,code,shiftKey=false)=>walkKeys(v,{code,shiftKey,preventDefault(){}});
for(const type of ['kite','swift','freight','winch'])test(type+' · 实际航海档、舵位和通道，8–144 Hz 正常步速与快走接舵',()=>{
 const c=newCampaign({seed:42,lead:type,founder:{}});
 const convoy=new Convoy(c),{lead,n}=convoy,before=structuredClone(n);
 const m=makeShip(c.ships[0],new MeshBasicMaterial(),0),{helmSeat:s}=m.userData;
 const ship={model:m,h:lead.h,v:lead,s:convoy.info[0],beam:convoy.info[0].beam,length:convoy.info[0].length};
 const spy=new HelmCamera();spy.mount(ship);
 const view={center:new Vector3(),camera:new PerspectiveCamera(),canvas:{style:{}}};
 const v={friends:[ship],n,lead,c,convoy,view,keys:new Set(),mode:'chart',rate:8,
  a:{options:{reduced:false},audio:{play(){}}},changeView(m){this.mode=m},releaseMark(){},resetInput(){this.keys.clear()}};
 for(const hz of [8,15,30,60,144])for(const fast of [true,false]){
  v.mode='chart';assert.ok(beginWalk(v));
  assert.deepEqual(v.foot.p,s.walk.start);
  key(v,'KeyW');if(fast)key(v,'ShiftLeft');
  for(let i=0;i<hz*11&&!v.foot.near;i++){
   if(i%Math.max(1,Math.round(hz/10))===0)v.foot.turn(v.foot.course,-.15);
   stepWalk(v,1/hz);onFootView(v);
   m.rotation.set(.09*Math.sin(i*.05),-ship.h,.05*Math.cos(i*.07),'YXZ');m.position.set(lead.x,i*.001,lead.z);
   spy.update(view,i*1000/hz);
   assert.ok(m.localToWorld(new Vector3(...v.foot.eye)).distanceTo(view.camera.position)<1e-4);
   assert.equal(spy.sight.value.x,0);
  }
  assert.ok(v.foot.near,type+' '+hz+' '+fast+' '+v.foot.p);
  assert.ok(Math.abs(v.foot.p[1]-s.eye[1])<.08);
  key(v,'KeyF');assert.equal(v.mode,'pilot');assert.ok(!v.foot);
  assert.equal(v.keys.size,0);assert.equal(v.rate,1);
 }
 assert.deepEqual(n,before);
 for(let i=0;i<32;i++){
  ship.h=i*Math.PI/16;m.rotation.set(0,-ship.h,0,'YXZ');
  view.eye={mode:'pilot',ship};spy.update(view,15000+i*950);
  const needle=new Vector3(1,0,0).applyQuaternion(s.walk.needle.quaternion).applyQuaternion(m.quaternion);
  assert.ok(Math.abs(angle(Math.atan2(needle.z,needle.x)+Math.PI/2))<1e-6);
 }
});
