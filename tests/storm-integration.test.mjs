import assert from 'node:assert/strict';
import test from 'node:test';
import {beginning,raised,reload} from '../qa/Windows-1.9/inlet/voyages.mjs';
import {group} from '../src/game/company.js';
import {drive,holdCourse,toggleAnchor,islands} from '../src/game/voyage.js';
import {fronts,movingFront,weatherField,seaWind} from '../src/game/weather.js';
import {HULLS} from '../src/game/hulls.js';
import {craftMaterial,noiseTexture} from '../src/view/forge.js';
import {makeShip} from '../src/view/ships.js';
import {SeaState} from '../src/view/seaState.js';
import {updateDeckWash,updateWetDeck,wetUniform} from '../src/view/wetDeck.js';

test('驮鲸 · 取回白布箱前后，读档沿用已装的帆具和货舱，不重生悬箱',()=>{
 const material=craftMaterial(null,null);
 for(const got of [false,true]){
  const {c}=got?raised(32):beginning(32);
  const loaded=reload(c),v=group(loaded)[0];
  assert.equal(!!loaded.tide.lifted,got);
  assert.equal(v.type,'freight');
  const boat=makeShip(v,material,0),{mechanics,helmSeat}=boat.userData;
  assert.equal(mechanics.filter(q=>q.action.type==='hoist').length,0);
  assert.equal(mechanics.filter(q=>q.action.type==='canvas').length,4);
  assert.equal(helmSeat.walk.tools.length,8);
  boat.traverse(o=>o.geometry?.dispose());
 }
 material.dispose();
});

test('驮鲸 · 从起锚进暴雨到出雨停表，水量随帧推进，航次与储存资料保持独立',()=>{
 const convoy=beginning(32),{c,n,lead}=convoy;
 const q=movingFront(fronts[11],c.day,780);
 c.firstRun.lesson='skip';n.guide=false;n.time=746;
 Object.assign(lead,{x:q.x+28,z:q.z-140,h:1.63});
 holdCourse(n,lead.h);assert.ok(!toggleAnchor(n));convoy.step(4);
 assert.ok(!drive(n,2));convoy.step(30);
 assert.ok(lead.speed>3&&n.anchor==='up');
 const v=group(c)[0],s=HULLS[v.type],material=craftMaterial(null,null),model=makeShip(v,material,0);
 const ship={model,v,s,length:s.length,beam:s.beam};
 const surface=new SeaState(),bank={reducedMotion:false};
 const view={ships:new Map([[lead.id,ship]]),hoistVoyage:n,material,noise:noiseTexture(),quality:2,ocean:{bank,surface}};
 const render=(time,dt,wet)=>{
  const {x,z,h,speed}=lead;
  Object.assign(ship,{x,z,h,speed});
  surface.windLoad=wet;
  surface.update(time,seaWind(c.day,time,wet),.84+wet,x,z,islands,false);
  const pose=surface.hull({},lead,s.length,s.beam,true);
  model.position.set(x,pose.y,z);
  model.rotation.set(pose.roll,-h,pose.pitch,'YXZ');
  updateWetDeck(material,wet,time,dt);
  updateDeckWash(view,dt);
  return model.getObjectByName('Scupper wash');
 };
 let mesh,seen=0;
 for(let i=0;i<144;i++){
  convoy.step(1/24);
  const field=weatherField(c);
  assert.equal(field.zone?.kind,'wind');
  const previous=JSON.stringify(n);
  mesh=render(n.time,1/24,field.bank.strength);
  if(mesh?.visible)seen++;
  assert.equal(JSON.stringify(n),previous);
 }
 assert.ok(seen>24);
 const copy=mesh.geometry.attributes.position.array.slice(),wet=wetUniform(material).value.x;
 assert.ok(wet>.5);
 assert.equal(render(n.time,0,1),mesh);
 assert.deepEqual(mesh.geometry.attributes.position.array,copy);
 view.quality=0;assert.equal(render(n.time,0,1).visible,false);
 view.quality=2;bank.reducedMotion=true;assert.equal(render(n.time,0,1).visible,false);
 bank.reducedMotion=false;
 // End the rain with the same reservoir. Calm water can still splash, so
 // inspect dampness separately from the wave-driven outflow.
 for(let i=1;i<=60;i++)render(n.time+i,1,0);
 assert.ok(wetUniform(material).value.x>0&&wetUniform(material).value.x<wet*.3);
 view.hoistVoyage=null;updateDeckWash(view,0);
 assert.equal(mesh.visible,false);
 assert.equal(reload(c).cruise.time,n.time);
 model.traverse(o=>o.geometry?.dispose());
 mesh.material.dispose();material.dispose();view.noise.dispose();
});
