import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {BattleFrames} from '../../src/view/battleFrames.js';
import {FleetPicture} from '../../src/view/fleet.js';
import {createBattle,tick} from '../../src/sim/battle.js';
import {device} from '../../src/sim/devices.js';
import {projectile,area} from '../../src/sim/guns.js';
import {signal,STEP} from '../../src/sim/world.js';
function setup(){
 const still={x:0,z:0,h:0,auto:false,hold:true,guide:0,holdHeading:0,path:[],speed:0,fireAtWill:false,autoOrders:false};
 const w=createBattle({rules:11,friends:['hive','tug'],enemies:['regent'],reefs:[],wind:.18,strength:.91,
  deployment:[still,{...still,x:450,z:-220},{...still,x:570}]});
 const [u,ally,enemy]=w.ships,noop=()=>{};
 const ship={v:u,s:u.s,model:new T.Group(),x:u.x,z:u.z,h:u.h,length:u.s.length,beam:u.s.beam};
 const view={scene:new T.Scene(),ships:new Map([[u.id,ship]]),material:new T.MeshBasicMaterial(),
  camera:new T.PerspectiveCamera(),distance:150,quality:1,eye:{ship,mode:'pilot'},
  effects:{event:noop,spark:noop,mist:{put:noop},flare:{put:noop}}};
 const frame=view.battleFrame=new BattleFrames(w,view),impact=frame.bridgeImpact;
 const draw=()=>{impact.apply(frame);frame.volumes.begin(view,frame.time,0,0);frame.volumes.finish()};
 return {w,u,enemy,ally,frame,view,draw,impact};
}
test('real round reaches the flagship only at the sampled contact time',()=>{
 const {w,u,enemy,frame,view,draw,impact}=setup();
 projectile(w,enemy,{x:u.x,z:u.z+31},3,-Math.PI/2,60,160,'round',110);
 frame.sample(0);draw();
 assert.equal(frame.volumes.rounds.mesh.count,1);
 const seat=view.eye;view.eye=null;draw();assert.equal(frame.volumes.rounds.mesh.count,0);
 assert.equal(frame.volumes.shells.mesh.count,1);view.eye=seat;
 for(let i=0;i<8;i++){
  frame.beforeTick();tick(w);frame.sample(0);draw();
  if(w.events.some(e=>e.kind==='hit'))break;
 }
 const hit=w.events.find(e=>e.kind==='hit');
 assert.equal(hit?.target,u.id);assert.ok(hit.amount>0);
 assert.ok(!impact.light?.visible);
 assert.ok(hit.entry>0&&hit.entry<=1);
 frame.sample(hit.entry*STEP-.00001);draw();assert.ok(!impact.light?.visible);
 frame.sample(hit.entry*STEP);draw();
 const camera=view.camera,rotation=camera.quaternion.clone();
 assert.ok(impact.light.visible&&rotation.angleTo(new T.Quaternion())>.001);
 const gain=impact.light.material.uniforms.gain.value;
 frame.sample(hit.entry*STEP);draw();assert.ok(camera.quaternion.equals(rotation));
 assert.equal(impact.light.material.uniforms.gain.value,gain);
 frame.reduced=true;draw();assert.ok(camera.quaternion.equals(new T.Quaternion()));
 assert.ok(impact.light.material.uniforms.gain.value<gain*.3);
 frame.reduced=false;frame.shake=false;draw();assert.ok(camera.quaternion.equals(new T.Quaternion()));
 view.eye=null;draw();assert.ok(!impact.light.visible);
 console.log('hit',hit.amount,'entry',hit.entry,'degrees',rotation.angleTo(new T.Quaternion())*180/Math.PI);
 frame.dispose();assert.equal(view.scene.children.length,0);
});
test('no flash on miss, damage elsewhere or an unlocated launcher; real blast damage works',()=>{
 const {w,u,enemy,ally,frame,impact,draw}=setup();
 for(const [kind,target,amount] of [['gun',0,0],['splash',u.id,0],['hit',ally.id,14],['hit',u.id,0],['detonate',0,0]])
  signal(w,kind,u,{target,amount});
 frame.sample(0);draw();assert.ok(!impact.light);
 area(w,enemy,u,24,65,'rocket');
 frame.sample(0);draw();assert.ok(impact.light.visible);
 for(let i=0;i<11;i++){frame.beforeTick();tick(w);frame.sample(STEP)}
 draw();assert.ok(!impact.light.visible);frame.dispose();
});
test('four real hive sorties alongside three strike display records',()=>{
 const {w,u,enemy,view,frame}=setup();
 enemy.mark=100;
 assert.equal(device(w,u,enemy),'');
 for(let i=0;i<77;i++)tick(w);
 assert.equal(w.flights.length,4);
 const attacks=w.flights.slice(0,3).map((q,i)=>({...q,id:++w.entity,type:'osprey',strike:true,delay:0,x:14+i*17,z:3,y:33,attachment:null,flightPhase:'away'}));
 w.flights.push(...attacks);
 const hidden={...attacks[0],id:++w.entity,x:27000,z:27000,team:1,owner:enemy.id};
 w.flights.push(hidden);
 const pic=new FleetPicture(view);pic.attach(w);
 const draw=()=>{frame.sample(0);pic.update(frame.time,frame.dt)};
 draw();assert.equal(pic.small.size,7);assert.ok(!pic.small.has(hidden.id));
 const fixed=pic.small.get(attacks[0].id),rotor=pic.small.get(w.flights[0].id);
 const geom=fixed.geometry;geom.computeBoundingBox();
 assert.ok(geom.boundingBox.getSize(new T.Vector3()).z>attacks[0].l);
 assert.notEqual(fixed.children[0].rotation.x,0);assert.notEqual(rotor.children[0].rotation.y,0);
 const first=fixed.children[0].rotation.x;draw();assert.equal(fixed.children[0].rotation.x,first);
 attacks[0].strike=false;draw();assert.equal(fixed.parent,null);
 w.flights.length=0;draw();assert.equal(pic.small.size,0);frame.dispose();pic.clear();
});
