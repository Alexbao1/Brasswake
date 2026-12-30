import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {HULLS,TYPES,PAINTS,stats,vessel,gunLayout} from '../src/game/hulls.js';
import {positionOf,viewBank} from '../src/game/battery.js';
import {WHALE,sheave} from '../src/game/whaler.js';
import {founderPreview} from '../src/game/founder.js';
import {advanceDrive} from '../src/sim/navalMotion.js';
import {createBattle,step} from '../src/sim/battle.js';
import {makeShip} from '../src/view/ships.js';
import {updateMachines} from '../src/view/sculpt.js';
import {Exhaust} from '../src/view/exhaust.js';

const starts=['kite','freight','winch','swift'];
const item=(v,lod=1,mat)=>({v,model:makeShip(v,mat,lod),s:v.s||HULLS[v.type],lod,speed:v.speed||0});
const close=({model})=>model.traverse(o=>{o.geometry?.dispose();o.dispose?.()});
const permits=(a,key)=>a.model.userData.mechanics.filter(m=>m.action.type===key);
const pure=(type,gear=0)=>({...vessel(type,1),fit:[0,gear,0,0],drivetrain:'sail'});
const readStacks=a=>a.model.userData.smokestacks.length;

test('四种纯帆按实舰身份装配，港内收帆、双舷展帆、机械改装及复原保持原船',()=>{
 const mat=new T.MeshStandardMaterial();
 for(const type of starts)for(const lod of [0,1,2])for(const gear of [0,3]){
  const v=pure(type,gear),a=item(v,lod,mat),data=a.model.userData;
  assert.equal(data.drive,'sail');assert.ok(data.sailOnly&&data.flags.length&&data.guns.length);
  assert.equal(readStacks(a),0);assert.equal(data.wheels.length,0);
  for(const key of ['differential','propeller','piston'])assert.equal(permits(a,key).length,0);
  const panels=permits(a,'canvas');
  assert.equal(panels.length,type==='freight'?4:2);
  if(!lod)for(const key of ['bower','windlass','skeg'])assert.equal(permits(a,key).length,1);
  if(type==='winch')assert.equal(permits(a,'bolt').length,1);
  if(type==='freight')assert.equal(permits(a,'hoist').length,0);
  updateMachines(a,0,1);
  assert.equal(a.runningRig.canvas,1);assert.equal(a.runningRig.shaft,0);
  Object.assign(v,{x:0,z:0,h:0,moored:true,anchor:true,anchorDepth:1,canvas:0});
  updateMachines(a,1,1);
  assert.ok(panels.every(q=>q.mesh.morphTargetInfluences?.[0]===1));
  Object.assign(v,{moored:false,anchor:false,anchorDepth:0,trim:-.8,speed:7,shaft:7,pivot:1,canvas:.65});
  updateMachines(a,2,.06,1.4,9);
  const bearings=panels.map(m=>m.mesh.rotation.y);
  v.trim=.8;updateMachines(a,3,.06,-1.4,9);
  panels.forEach(({mesh,action:p},i)=>{
   if(p.style==='jib'){
    assert.equal(mesh.rotation.y,0);assert.equal(bearings[i],0);
    assert.equal(p.ties.length,2);
    assert.ok(p.ties.every(q=>q.travel[2]<-a.s.beam*.56));
   }else assert.ok(Math.abs(mesh.rotation.y-bearings[i])>.2);
  });
  assert.ok(panels.every(m=>Math.abs(m.mesh.morphTargetInfluences[0]-.35)<.001));
  assert.equal(a.runningRig.pivot,0);assert.equal(a.runningRig.shaft,0);
  const exhaust=new Exhaust();
  exhaust.update(a,.02,2,8,{put(){assert.fail('纯帆出现烟气')}});
  assert.ok(data.runningLines.geometry.attributes.position.array.every(Number.isFinite));
  close(a);
 }
 for(const type of starts)for(const gear of [1,2]){
  const v=pure(type,gear),ship=item(v,0);
  assert.equal(ship.model.userData.sailOnly,false);
  assert.ok(readStacks(ship)>0);
  assert.equal(permits(ship,type==='swift'?'differential':'propeller').length,
   type==='swift'||type==='kite'||gear===2?2:1);
  close(ship);
 }
 mat.dispose();
});

test('纵帆换舷先松后鼓，迎风抖帆，帆角仍然连接绳索',()=>{
 const mat=new T.MeshStandardMaterial();
 for(const type of ['kite','swift','winch']){
  const v=Object.assign(pure(type),{x:1,z:1,h:0,canvas:1,trim:1});
  const a=item(v,1,mat),cloth=permits(a,'canvas');
  for(const side of [1,0,-1]){
   v.trim=side;updateMachines(a,2,.1,side?side*Math.PI/2:Math.PI,10);
   assert.equal(a.runningRig.luff,side?0:1);
   for(const {action:p,mesh} of cloth){
    const [packed,lee]=mesh.morphTargetInfluences;
    assert.equal(packed,0);
    assert.equal(lee,.5-.5*p.tack*side);
    assert.equal(p.back.length,p.reef.length);
    assert.ok(p.back.every(Number.isFinite));
    for(const {local} of p.ties)assert.ok(local.every(Number.isFinite));
   }
  }
  v.moored=true;updateMachines(a,2.1,.1,-Math.PI/2,10);
  for(const {mesh} of cloth)assert.deepEqual(mesh.morphTargetInfluences,[1,0]);
  close(a);
 }
 mat.dispose();
});

test('纯帆签名主旗沿用船契和船漆，逆潮副轮与冷凝器换成手动转鼓及集露架',()=>{
 const {flagship,tender}=founderPreview(123,{lead:'kite',paint:3,flag:2});
 const patrol=founderPreview(123,{lead:'swift',paint:2,flag:1}).flagship;
 for(const v of [flagship,patrol,tender]){
  v.relics=['wheel','still'];
  const ship=item(v,0),d=ship.model.userData;
  const flag=d.flags.find(f=>Number.isInteger(f.cut));
  assert.equal(flag.cut,v.keel.flag);assert.equal(flag.c,PAINTS[v.paint].flag);
  assert.equal(d.wheels.length,0);assert.equal(d.smokestacks.length,0);
  assert.deepEqual(d.relics,v.relics);assert.ok(d.relicSeats.wheel.size&&d.relicSeats.still.size);
  close(ship);
 }
});

test('同型纯帆与旧式机动舰同时交战，战斗驱动、船模和武装保持一致',()=>{
 const flags=starts.slice(0,3).map(lead=>founderPreview(321,{lead}).flagship);
 const {tender}=founderPreview(321);
 const patrol=founderPreview(321,{lead:'swift'}).flagship;
 [...flags,patrol,tender].forEach((v,i)=>{v.id=i+1});
 const w=createBattle({friends:[...flags,patrol,tender],enemies:starts,weather:'fair'});
 for(let i=0;i<80;i++)step(w);
 for(const v of w.ships){
  const a=item(v,1);updateMachines(a,w.time,.1,w.wind,8);
  assert.equal(v.s.drive,a.model.userData.drive);assert.equal(v.s.drive==='sail',!v.team);
  if(!v.team){
   assert.equal(v.drivetrain,'sail');assert.equal(readStacks(a),0);assert.ok(v.canvas>0);
   assert.equal(a.runningRig.canvas,v.canvas*v.rig);assert.equal(a.runningRig.trim,v.trim);
  }else assert.ok(readStacks(a)>0);
  close(a);
 }
 assert.equal(w.ships[4].mount,1);
});

test('单桨和纯帆停船不空转，独立明轮、双桨按实际差速反向转动',()=>{
 for(const type of ['swift','kite','freight','winch','tug','skiff','dock','crab','gyro','ray']){
  const v=Object.assign(vessel(type,1),{x:0,z:0,h:0,speed:0,shaft:0,wheel:0});
  const s=stats(v),a=item(v,0),parts=permits(a,s.drive==='paddle'?'differential':'propeller');
  for(let i=0;i<90;i++){
   advanceDrive(v,s,{speed:0,helm:1,wind:1},1/30);
   updateMachines(a,i/30,1/30,1,7);
  }
  const allowed=['paddle','twin','vector'].includes(s.drive);
  assert.equal(a.runningRig.pivot>.3,allowed,type);
  if(allowed){
   assert.ok(a.runningRig.port>0&&a.runningRig.starboard<0);
   if(s.drive!=='vector'){
    assert.equal(parts.length,2);
    const travel=parts.map(({mesh,action:p})=>s.drive==='paddle'?mesh.rotation.z:mesh.rotation.x*p.side);
    assert.ok(travel[0]*travel[1]<0);
   }
  }else{
   assert.equal(v.h,0);assert.equal(a.runningRig.port,0);assert.equal(a.runningRig.starboard,0);
   assert.ok(parts.every(m=>m.mesh.rotation.x===0));
  }
  close(a);
 }
 for(const type of TYPES){
  const v=vessel(type,1),a=item(v,2);
  assert.equal(stats(v).drive,a.model.userData.drive);
  assert.equal(a.model.userData.sailOnly,false);close(a);
 }
});

// Low-angle fire from the actual muzzle table includes both handed limits.
// A moving forward sheet must not cross a battery or the whaler's shaft.
test('四种帆装不遮挡两舷炮口与鲸钩的前向扇区',()=>{
 const material=new T.MeshBasicMaterial({side:T.DoubleSide});
 let count=0;
 for(const type of starts)for(const rig of [0,3]){
  const v=Object.assign(pure(type,rig),{x:0,z:0,h:0,canvas:1,speed:6,trim:1,rig:1});
  const a=item(v,0,material),s=stats(v),model=a.model;
  function clearPath(point,dir,targets){
   const ray=new T.Raycaster(new T.Vector3(...point),new T.Vector3(...dir).normalize(),.095,s.length*.43);
   const result=ray.intersectObjects(targets).filter(q=>{
    for(let o=q.object;o;o=o.parent)if(!o.visible)return false;
    return true;
   });
   assert.equal(result.length,0,[type,rig,v.trim,point,dir].join(' '));
   count++;
  }
  for(const trim of [-1,0,1]){
   v.canvas=trim?1:.42;v.trim=trim;
   for(const f of [-1,1])for(const r of [-1,0,1]){
    const bank=viewBank(s,f),g=gunLayout(bank),angle=bank.arc*r*Math.PI/180;
    v.galleries={[f===1?'star':'port']:g.map(()=>({yaw:-f*angle,due:0}))};
    updateMachines(a,3,0,.4,7);model.updateMatrixWorld(true);
    for(const gun of g)clearPath(positionOf(gun,f,0,-f*angle),[Math.sin(angle),0,Math.cos(angle)*f],model.children);
   }
   if(type==='winch'){
    const sails=permits(a,'canvas').map(o=>o.mesh);
    sails.push(model.userData.runningLines);
    for(let i=-12;i<=12;i++){
     const h=i*WHALE.swing/12;
     clearPath(sheave(s,h,1,1),[Math.cos(h),WHALE.slope,Math.sin(h)],sails);
    }
   }
  }
  close(a);
 }
 assert.equal(count,648+150);material.dispose();
});
