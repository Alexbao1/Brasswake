import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {HULLS} from '../../src/game/hulls.js';
import {Forge} from '../../src/view/forge.js';
import {placeInspection} from '../../src/view/inspection.js';
import {starterPreview,stopStarterPreview} from '../../src/view/starterPreview.js';

const boat={id:9,type:'kite',fit:[0,0,0,0],drivetrain:'sail'};
function sample(v){
 const s=HULLS[v.type],model=new T.Group(),b=new Forge('fixture');
 b.box(0,0,0,s.length*.8,3,s.beam,0x875322);
 model.userData.main=b.mesh(new T.MeshBasicMaterial());
 model.add(model.userData.main);
 model.position.y=.38;model.rotation.z=.05;
 return {model,v,length:s.length,beam:s.beam,s};
}
const pose=view=>[view.distance,view.pitch,view.yaw,...view.center.toArray()];
for(const page of ['dock','showroom'])test(page+' preserves both orbits and the live waterline',()=>{
 const item=sample(boat),view={center:new T.Vector3()};
 const a={page,view,W:1440,H:900,c:{ships:[boat]},tab:{dock:'overview'}};
 const anchor={a,item,pitch:.39,yaw:1.22,zoom:.64,pan:.037};
 let cached;
 for(const yaw of [1.22,-1.83]){
  anchor.yaw=yaw;placeInspection(anchor,0,true);
  const before=pose(view);
  a.inspectSection=page;placeInspection(anchor,.05);
  assert.deepEqual(pose(view),before);
  const {cut,exterior}=item.section;
  assert.ok(cut.visible&&!exterior.visible);
  assert.equal(cut,cached??=cut);
  assert.equal(cut.scale.z,Math.sign(yaw));
  assert.equal(cut.position.y,0);
  const ghost=cut.children[0];
  ghost.geometry.computeBoundingBox();
  const {min,max}=ghost.geometry.boundingBox;
  assert.ok(min.y< -1&&max.y<=1e-6&&max.x-min.x>item.length*.7);
  assert.equal(ghost.material.depthWrite,false);
  assert.equal(item.model.position.y,.38);assert.equal(item.model.rotation.z,.05);
  a.inspectSection='';placeInspection(anchor,.05);
  assert.deepEqual(pose(view),before);
  assert.ok(!cut.visible&&exterior.visible);
 }
});
test('starter host replacement after drag and wheel preserves orbit, water and motion',()=>{
 const noop=()=>{},canvas=Object.assign(new EventTarget(),{style:{cssText:''},clientWidth:900,parentNode:{insertBefore:noop}});
 const host=section=>({clientWidth:900,clientHeight:460,dataset:{section},appendChild(el){el.parentNode=this}});
 let sea=0,spawn=0;
 const view={canvas,width:900,height:460,center:new T.Vector3(),material:{},ships:new Map(),
  picture:{clear:noop},effects:{reset:noop},ocean:{bank:{clear:noop},surface:{reset:noop},update(){sea++},reflect:noop},
  resize:noop,setWeather:noop,renderer:{render:noop},setCamera:noop,clearAll(){this.ships.clear()},
  updateModels(t){this.ships.get(9).model.position.y=Math.sin(t)},
  setShip(v){spawn++;const item=sample(v);this.ships.set(9,item);return item}};
 let box=host('off');
 const frame=(t,dt)=>starterPreview(view,box,boat,t,dt);
 frame(0,0);const initial=pose(view);
 const emit=(type,data)=>canvas.dispatchEvent(Object.assign(new Event(type),data));
 emit('pointerdown',{pointerId:1,button:0,clientX:0,clientY:0});
 emit('pointermove',{pointerId:1,clientX:82,clientY:56});
 emit('pointercancel',{pointerId:1});
 emit('wheel',{deltaY:-238});frame(.1,.1);
 const before=pose(view);assert.notEqual(before[2],initial[2]);assert.notEqual(before[0],initial[0]);
 for(const mode of ['on','off','on']){
  box=host(mode);frame(.1,0);
  assert.equal(view.ships.get(9).section.cut.visible,mode==='on');
  assert.deepEqual(pose(view),before);
 }
 frame(.2,.1);
 assert.equal(view.ships.get(9).model.position.y,Math.sin(.2));
 assert.equal(sea,6);assert.equal(spawn,1);stopStarterPreview(view);
});
