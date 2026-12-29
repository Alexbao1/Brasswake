import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {makeShip} from '../src/view/ships.js';
import {vessel,HULLS} from '../src/game/hulls.js';
import {updateMachines} from '../src/view/sculpt.js';

const paint=new T.MeshBasicMaterial({side:T.DoubleSide});
function rig(type,fit){
 const v=vessel(type,1);v.fit=fit.map(x=>+x);v.x=0;
 const model=makeShip(v,paint,1);
 const get=type=>model.userData.mechanics.find(x=>x.action.type===type);
 const state=(d,t=3)=>{
  v.effect=d>0?3:0;v.deployment=d;
  for(const z of model.userData.mechanics)z.k=d;
  updateMachines({v,model,speed:0},t,0);model.updateMatrixWorld(true);
 };
 return {get,state,v,model,all:model.userData.mechanics};
}
test('潜钟 · 最小压强舱内，珠座、仪器和舵房仍保持在穹顶下',()=>{
 for(const fit of ['2111','1223','3321']){
  const {get,state,model}=rig('diver',[...fit]);
  const dome=get('pressureBell'),deck=get('trimTank');
  const {R,H,W}=dome.action,v=new T.Vector3();
  for(const d of [0,.45,.76,.91,1]){
   state(d,2.149);
   const upper=dome.mesh.matrixWorld.clone().invert();
   let max=0,peak=null;
   // All vertex positions should fit inside a simple conservative ellipsoid.
   // The actual bell is slightly wider in its shoulders.
   deck.mesh.traverse(c=>{
    if(!c.geometry)return;
    const p=c.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
     v.fromBufferAttribute(p,i).applyMatrix4(c.matrixWorld).applyMatrix4(upper);
     if(v.y<=0)continue;
     const ratio=v.y/H;
     const use=Math.hypot((v.x-ratio*HULLS.diver.beam*.133)/R,v.z/W,ratio);
     if(use>max){max=use;peak=v.toArray()}
    }
   });
   assert.ok(max<1,fit+' at '+d+' expanded '+max+' on '+peak);
  }
  model.traverse(obj=>obj.geometry?.dispose());
 }
});


for(const type of ['nautilus','diver'])test(type+' · 收炮后，每根炮管前都隔着实体装甲',()=>{
 for(let i=0;i<4;i++){
  const {get,state,model,all}=rig(type,[i,1,2,3]);
  const seals=all.filter(o=>['lid','cork'].includes(o.action.type)).map(o=>o.mesh);
  for(const f of [-1,1]){
   const bar=all.find(o=>o.action.type==='broadside'&&o.action.side===f).mesh;
   for(const d of [0,1]){
    state(d);
    for(const g of model.userData.guns){
     const point=new T.Vector3(g.x,g.y,g.lateral*f+bar.position.z);
     const inside=new T.Raycaster(point,new T.Vector3(0,0,f),.01,10).intersectObjects(seals);
     assert.equal(inside.length>0,d===1,'battery '+i+' side '+f+' state '+d+' at '+point.toArray());
    }
   }
  }
  model.traverse(obj=>obj.geometry?.dispose());
 }
});


import {cradle,apiary,rendezvous,leaving,landing,launchingTime,landingTime} from '../src/game/flightDeck.js';
test('蜂房 · 四架旋翼的护环在启闭、离舰与着舰过程中都不碰舱盖',()=>{
 const s=HULLS.hive;
 for(const fit of ['1231','3313']){
  const {model,state,all}=rig('hive',[...fit]);
  const gates=all.filter(o=>o.action.type==='hiveWing').map(o=>o.mesh);
  assert.equal(gates.length,2);
  const point=new T.Vector3(),ray=new T.Raycaster(),normal=new T.Vector3(),rot=new T.Euler();
  const check=(i,stage,slot)=>{
   const {l}=cradle(s,i);
   rot.set(slot.bank||0,-(slot.yaw||0),slot.tilt,'YXZ');
   point.set(.063*l,apiary.axle*l,0).applyEuler(rot).add(new T.Vector3(...slot.p));
   ray.far=l*.456;
   for(let j=0;j<12;j++){
    const theta=j*Math.PI/6;
    normal.set(Math.cos(theta),0,Math.sin(theta)).applyEuler(rot);
    ray.set(point,normal);
    const hit=ray.intersectObjects(gates);
    if(hit.length)assert.fail(fit+' slot '+i+' '+stage+' struck cover at radius '+hit[0].distance.toFixed(3)+' and '+hit[0].point.toArray());
   }
  };
  for(let j=0;j<=8;j++){
   state(j/8);
   for(let i=0;i<4;i++)check(i,'rest '+j,cradle(s,i));
  }
  for(let i=0;i<4;i++)for(let j=1;j<=12;j++){
   check(i,'launch '+j,leaving(s,i,launchingTime(s.key)*j/12));
   check(i,'return '+j,landing(s,i,landingTime(s.key)*j/12,rendezvous(s,i)));
  }
  model.traverse(o=>o.geometry?.dispose());
 }
});
