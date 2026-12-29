import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Matrix4,Vector3} from 'three';
import {globalPoint,shores,QUAY_EDGE} from '../src/game/archipelago.js';
import {keepOff} from '../src/game/shiphandling.js';
import {HULLS} from '../src/game/hulls.js';
import {quayShift,workerPose} from '../src/view/stevedores.js';
import {harborLife} from '../src/view/harborLife.js';
import {cleats} from '../src/view/harbourWorks.js';
import {warnQuay,drawQuayAlarm,stepBack} from '../src/view/quayAlarm.js';

function voyage(land,reduced=false){
 const islands=new Group(),root=new Group(),basin=new Group(),calls=[];
 root.name='Harbour '+land.port;basin.name='Inner basin';
 islands.add(root);root.add(basin);
 const ctx={save(){},restore(){},beginPath(){},stroke(){},fill(){},moveTo(){},lineTo(){},arc(){},roundRect(){},
  measureText(s){return {width:18*s.length}},fillText(...args){calls.push(args)}};
 const a={options:{reduced},W:1536,H:876};
 const nav={a,clock:7,view:{islands},ctx,project(){return {x:666,y:396,visible:true}}};
 const at=x=>globalPoint(land,x,land.r+QUAY_EDGE);
 return {islands,nav,basin,calls,at};
}

test('实际码头低画质保留接缆工，最近工人后退抬手，远处工人不停工，三秒后复位',()=>{
 const land=shores[2],{nav,basin,at}=voyage(land);
 harborLife(basin,land,null);
 const hips=basin.getObjectByName('Hips'),gloves=basin.getObjectByName('Line gloves');
 const m=new Matrix4(),point=(mesh,i)=>{mesh.getMatrixAt(i,m);return new Vector3(0,.944,0).applyMatrix4(m)};
 const animate=()=>basin.userData.animate(nav.clock,true,null,0,true);
 const post=cleats.indexOf(30);animate();
 const home=point(hips,post),far=point(hips,0);
 assert.ok(warnQuay(nav,land.port,at(30.3),4.5));
 nav.clock+=.52;animate();
 assert.ok(home.z-point(hips,post).z>1.24);
 assert.ok(point(hips,0).distanceTo(far)<.001);
 const hand=new Vector3(.164,-.603,0);gloves.getMatrixAt(post*2,m);
 assert.ok(hand.applyMatrix4(m).y>home.y+.79);
 assert.ok(Math.abs(basin.userData.alarm.speaker.x-home.x)<1e-5);
 nav.clock+=3.2;animate();assert.ok(point(hips,post).distanceTo(home)<.001);
 assert.equal(basin.userData.alarm,undefined);
});

test('八港每个桩位都按港向避让，岸工不踏出栈桥，减弱动态缩短移动',()=>{
 for(const land of shores){
  const gang=quayShift(land),{nav,basin,at}=voyage(land);
  for(const post of cleats){
   nav.clock+=5;
   assert.ok(warnQuay(nav,land.port,at(post),4));
   const q=basin.userData.alarm;
   assert.ok(Math.abs(q.x-post)<1e-8);
   for(const a of gang){
    const pose=workerPose(a,nav.clock+.6),safe={...pose},old={...pose};
    const f=stepBack(a,pose,q,nav.clock+.6);
    stepBack(a,safe,{...q,reduced:true},nav.clock+.6);
    if(a.post===post)assert.ok(f>.9&&old.z>safe.z&&safe.z>pose.z+.6);
    if(f)assert.ok(pose.z>35&&pose.z<41);
    else assert.deepEqual(pose,old);
   }
  }
 }
});

test('轻碰限频，重撞可升级喊话，镜外保留岸工身份，拍照与过期不出气泡',()=>{
 const {nav,at,calls}=voyage(shores[0]);
 assert.ok(!warnQuay(nav,9,at(3),1));
 assert.ok(warnQuay(nav,0,at(3),.4));
 nav.clock+=.2;
 assert.ok(!warnQuay(nav,0,at(4),.6));drawQuayAlarm(nav);
 assert.deepEqual(calls.map(c=>c[0]),['码头工','慢点儿！当心缆桩！']);
 assert.ok(warnQuay(nav,0,at(4),3));assert.ok(!warnQuay(nav,0,at(4),3));
 nav.project=()=>({x:-200,y:1100,visible:false});nav.clock+=.3;drawQuayAlarm(nav);
 assert.match(calls.at(-1)[0],/躲开/);assert.ok(calls.at(-1)[1]>500&&calls.at(-1)[2]<500);
 nav.photo=true;drawQuayAlarm(nav);nav.photo=false;
 nav.clock+=4;drawQuayAlarm(nav);assert.equal(calls.length,4);
});

test('实船斜碰沿用碰撞事件和龙骨长，示警到最靠岸的船艏或船艉',()=>{
 for(const sign of [-1,1]){
  const land=shores[1],{nav,basin}=voyage(land),s=HULLS.kite,angle=sign*Math.PI/6;
  const half=(s.length-s.beam)/2;
  const p={...globalPoint(land,0,land.r+QUAY_EDGE+s.beam/2+half*.5-.12),
   h:land.yaw+angle,vx:3*Math.sin(land.yaw),vz:-3*Math.cos(land.yaw),speed:3};
  nav.n={fleet:[p],time:21,impacts:0};
  nav.convoy={info:[s],n:nav.n,vessels:[{health:1}],bumps:{}};
  keepOff(nav.convoy,0);
  assert.equal(nav.n.lastImpact.kind,'触碰码头');
  assert.ok(warnQuay(nav,land.port,p,nav.n.lastImpact.force));
  assert.ok(Math.abs(basin.userData.alarm.x+sign*Math.cos(angle)*half)<.05);
 }
});
