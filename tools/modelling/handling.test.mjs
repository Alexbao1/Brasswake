import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stats,vessel,HULLS} from '../../src/game/hulls.js';
import {clothState,finSpread} from '../../src/game/handling.js';
import {makeShip} from '../../src/view/ships.js';
import {updateMachines} from '../../src/view/sculpt.js';
import {setCanvas} from '../../src/view/underway.js';
import {MeshStandardMaterial} from 'three';

function build(type,opts,lod){
 const v=Object.assign(vessel(type,1),opts);
 const model=makeShip(v,undefined,lod);
 return {model,v,s:HULLS[type],lod,speed:v.speed};
}
const close=item=>item.model.traverse(o=>o.geometry?.dispose());
const parts=(item,type)=>item.model.userData.mechanics.filter(p=>p.action.type===type);
const pose=p=>[...p.mesh.position.toArray(),...p.mesh.quaternion.toArray(),...p.mesh.scale.toArray(),...(p.mesh.morphTargetInfluences||[])];

for(const lod of [0,1,2])for(const type of ['kite','swift'])test(type+' voyage and battle canvas actions at LOD '+lod,()=>{
 const v=Object.assign(vessel(type,1),{drivetrain:'sail',x:0,z:0,h:0,speed:1,canvas:1,trim:0,wheel:1,rig:1});
 const material=new MeshStandardMaterial();
 const item={v,lod,model:makeShip(v,material,lod),s:HULLS[type]};
 const side=parts(item,'sideCanvas')[0]?.mesh;
 const panels=parts(item,'canvas'),jib=panels.find(p=>p.action.style==='jib');
 const original=()=>panels.filter(p=>p!==jib).map(pose);
 const wind=side?Math.PI/2:Math.PI;
 const tick=(dt=.6,h=wind)=>updateMachines(item,4,dt,h,9);
 assert.equal(!!side,type==='kite');
 assert.equal(!!jib,type==='swift');
 tick();
 const rest=original(),neutral=jib&&pose(jib);
 if(side){
  assert.equal(side.visible,false);
  assert.ok(side.geometry.attributes.position.count/3<=160);
 }
 item.sailAction={key:type,remaining:8};
 tick(.1);
 const half=side?side.scale.z:jib.mesh.morphTargetInfluences[1];
 assert.ok(half>0&&half<.5);
 tick(0);
 assert.equal(side?side.scale.z:jib.mesh.morphTargetInfluences[1],half);
 tick();
 const active=side?side.scale.z:pose(jib);
 if(side)assert.equal(active,1);
 else assert.notDeepEqual(active,neutral);
 assert.deepEqual(original(),rest);
 if(jib){
  v.wheel=0;tick(.3,wind-.01);
  assert.equal(jib.mesh.morphTargetInfluences[1],0);
  v.wheel=1;tick();
 }
 item.sailAction=null;
 tick();
 if(side)assert.equal(side.visible,false);
 else assert.deepEqual(pose(jib),neutral);
 v.device=type;v.effect=7;
 tick();
 assert.deepEqual(original(),rest);
 assert.deepEqual(side?side.scale.z:pose(jib),active);
 v.wheel=-1;
 tick(1,side?-wind:wind);
 if(side)assert.equal(side.scale.z,-1);
 else assert.equal(jib.mesh.morphTargetInfluences[1],1);
 assert.ok(item.model.userData.runningLines.geometry.attributes.position.array.every(Number.isFinite));
 v.canvas=0;
 tick();
 if(side)assert.equal(side.visible,false);
 else assert.deepEqual(jib.mesh.morphTargetInfluences,[1,0]);
 close(item);material.dispose();
});

for(const type of ['swift','winch','freight','kite'])test(type+' after sheet, full / tight / loose',()=>{
 const item=build(type,{drivetrain:'sail',x:0,z:0,h:0,speed:4,canvas:1,trim:.78,rig:1},1);
 const panels=parts(item,'canvas');
 const aft=panels.filter(p=>p.action.style!=='jib'&&p.p[0]<0);
 const fore=panels.filter(p=>!aft.includes(p));
 assert.ok(aft.length&&fore.length);
 const wind=Math.PI/2,results={};
 let reference;
 for(const sheet of [0,-1,2]){
  const v=item.v;v.sheet=sheet;v.sheetSet=sheet===2?-1:2;
  const state=clothState(v,wind);
  const values=[];
  for(let i=0;i<64;i++){
   updateMachines(item,i/32,i===0?2:1/32,wind,9);
   assert.equal(item.runningRig.cloth,state);
   const p=aft[0];
   values.push(p.action.crossyard?p.mesh.scale.x:p.mesh.scale.z);
  }
  results[state]={range:Math.max(...values)-Math.min(...values),mean:values.reduce((a,b)=>a+b)/values.length};
  const now=fore.map(pose);
  if(reference)assert.deepEqual(now,reference);
  reference=now;
  assert.equal(v.sheet,sheet);
  assert.ok(item.model.userData.runningLines.geometry.attributes.position.array.every(Number.isFinite));
 }
 assert.ok(results.drawing.mean>results.tight.mean&&results.drawing.mean>results.loose.mean);
 assert.ok(results.loose.range>results.drawing.range*2);
 assert.ok(results.tight.range<results.drawing.range*.2);
 item.v.sheet=0;
 updateMachines(item,1.99,.016,wind,9);
 assert.ok(item.runningRig.loose>0&&item.runningRig.drawing>0);
 assert.equal(item.runningRig.cloth,'drawing');
 function unchanged(t){
  const d={...item.runningRig};
  delete d.loose;delete d.tight;delete d.drawing;
  for(const part of panels){
   const actual=pose(part);
   setCanvas(item,part,d,t,part.k);
   assert.deepEqual(pose(part),actual);
  }
 }
 updateMachines(item,2,.016,Math.PI,9);
 assert.equal(item.runningRig.cloth,'irons');
 assert.equal(item.runningRig.loose,undefined);
 assert.equal(item.runningRig.luff,1);
 unchanged(2);
 delete item.v.x;delete item.v.canvas;
 updateMachines(item,3,.016,wind,9);
 assert.ok(item.runningRig.preview&&item.runningRig.cloth==='idle');
 unchanged(3);
 close(item);
});

for(const [type,kind] of Object.entries({diver:'steeringFin',dawn:'flap',leviathan:'flap',choir:'finStroke',ray:'hydrofoil'})){
 test(type+' coasting turn opens paired fins at the existing sockets',()=>{
  const item=build(type,{x:0,z:0,h:0,wheel:1,shaft:0,speed:5,deployment:0},0);
  const v=item.v,s=stats(v),fins=parts(item,kind);
  assert.ok(fins.length>=2);
  const tick=()=>updateMachines(item,1,.016,1,8);
  tick();
  assert.equal(item.runningRig.spread,1);
  const open=fins.map(pose);
  v.wheel=0;tick();
  assert.equal(item.runningRig.spread,0);
  fins.forEach((p,i)=>{
   assert.notDeepEqual(pose(p),open[i]);
   assert.deepEqual(pose(p).slice(0,3),open[i].slice(0,3));
  });
  v.wheel=-.64;v.shaft=s.speed*.12;tick();
  assert.equal(item.runningRig.spread,finSpread(v,s));
  v.shaft=s.speed;tick();assert.equal(item.runningRig.spread,0);
  v.shaft=0;v.speed=0;tick();assert.equal(item.runningRig.spread,0);
  v.speed=5;v.moored=true;tick();assert.equal(item.runningRig.spread,0);
  if(type==='ray'){
   v.moored=false;v.deployment=1;tick();const flight=fins.map(pose);
   v.wheel=0;tick();assert.deepEqual(fins.map(pose),flight);
  }
  close(item);
 });
}
