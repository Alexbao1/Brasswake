import test from 'node:test';
import assert from 'node:assert/strict';
import {startCareer,validateState} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {waterOrbit,clearCrest} from '../src/ui/seaCamera.js';
import {paceWatch,takeHelm} from '../src/ui/cruisePace.js';
import {seaPitch} from '../src/ui/freeLook.js';

test('贴水外景 · 远近两端均能越过地平线，回升后恢复原机位，眼点不没入近浪',()=>{
 for(const L of [32,62,90,138])for(const d of [117,249,540,1260,2490]){
  const high=waterOrbit(d,0,L),low=waterOrbit(d,-.72,L);
  assert.equal(high.distance,d);assert.equal(high.pitch,seaPitch(d));
  assert.ok(low.distance<=d&&low.distance<=218&&low.pitch<0);
  let prev=d;
  const v={center:{x:334,z:-442},yaw:1.32,ocean:{surface:{t:13,height:()=>5.8}}};
  for(let i=0;i<=100;i++){
   const orbit=waterOrbit(d,-.72*i/100,L);
   assert.ok(orbit.distance<=prev+.0001);prev=orbit.distance;
   Object.assign(v,orbit);clearCrest(v,orbit.t,.05);
   const y=v.center.y+v.distance*Math.sin(v.pitch);
   assert.ok(y>=7.64);
  }
  Object.assign(v,high);clearCrest(v,0,.05);assert.equal(v.center.y,4);
 }
});
function fixture(){
 const c=startCareer({lead:'kite',seed:32}),convoy=new Convoy(c),{n,lead}=convoy;
 Object.assign(lead,{x:-57000,z:-77555,h:0,speed:9,rudder:0});
 Object.assign(n,{anchor:'up',hold:0,gear:2});convoy.weather='';
 return {convoy,n,lead,a:{options:{}},rate:1};
}
const coast=(v,secs)=>{for(let f=0;f<20*secs;f++)paceWatch(v,.05);return v.rate};
test('直航 · 只按真实闲置秒数递增，动舵、作业、失去航向和关闭选项均回常速',()=>{
 const v=fixture();
 assert.equal(coast(v,19),1);assert.equal(coast(v,2),2);
 assert.equal(coast(v,6),4);assert.equal(coast(v,6),8);
 assert.equal(paceWatch(v,.12,1),1);
 assert.equal(coast(v,2),1);
 for(const [obj,k,val] of [[v.n,'hold',null],[v.n,'job',{}],[v.n,'report',{}],[v,'instrument',{}],[v.convoy,'threat',true],[v.a.options,'autoCruise',false]]){
  const before=obj[k];assert.equal(coast(v,34),8);
  v.scope={};assert.equal(coast(v,1),8);v.scope=null;v.paused=true;assert.equal(coast(v,1),8);v.paused=false;
  obj[k]=val;
  assert.equal(coast(v,12),1);obj[k]=before;assert.equal(coast(v,1),1);
 }
 v.n.hold=null;v.n.path=[{x:-56976,z:-77555}];assert.equal(coast(v,12),1);
 v.n.path[0].x=-53000;assert.equal(coast(v,13),1);assert.equal(coast(v,22),8);takeHelm(v);assert.equal(v.rate,1);
});
test('领航只在安全的港口中间转向点保留低倍，手舵、末段、接管、敌情、风浪优先',()=>{
 const v=fixture(), {n,lead:l,convoy:q}=v;
 n.hold=null;n.going='p0';n.path=[{x:l.x+68,z:l.z},{x:l.x+800,z:l.z}];l.rudder=.07;
 assert.equal(coast(v,42),1); // Never arm just for a short turn
 const arm=()=>{l.rudder=0;n.path=[{x:l.x+2300,z:l.z}];assert.equal(coast(v,35),8);
  n.path.unshift({x:l.x+68,z:l.z});l.rudder=.07};
 arm();
 assert.equal(coast(v,12),2);assert.equal(q.straightRun,0);
 for(const [o,k,value] of [[q,'bank',{}],[q,'contact',{}],[q,'weather','wind'],[n,'approach',{stage:'helm'}],[n,'going','e0'],[n,'path',[n.path[0]]]]){
  const before=o[k];o[k]=value;assert.equal(coast(v,4),1);o[k]=before;arm();
 }
 assert.equal(coast(v,12),2);assert.equal(paceWatch(v,.1,1),1);
});
test('禁止新档伪造海上邀请，保留旧版已发出邀请',()=>{
 const c=startCareer({lead:'swift',seed:32});new Convoy(c);
 c.firstRun.crew='hail';assert.throws(()=>validateState(c));
 c.firstRun.v=1;validateState(c);
});
