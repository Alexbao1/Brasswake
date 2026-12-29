import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,step} from '../src/sim/battle.js';
import {device,checkDevice} from '../src/sim/devices.js';
import {zone} from '../src/sim/world.js';
import {eyeOfDay,SUN,sunMount} from '../src/game/sun.js';
import {xy,D,dist,direction,angle} from '../src/math.js';
function drill(){
 const idle={x:0,z:0,h:0,speed:0,guide:0,path:[],hold:true,auto:false,autoOrders:false,fireAtWill:false};
 const w=createBattle({ai:'cadet',weather:'fair',friends:['prism','kite'],enemies:['regent','crown'],reefs:[],deployment:[
  idle,{...idle,x:221,z:-161},{...idle,x:412},{...idle,x:239,z:142}
 ]});
 return [w,...w.ships];
}
test('日珥 · 聚光前可转出扇区，离轴再回正需要时间',()=>{
 const [w,u,v,t,a]=drill();
 u.h=142*D;assert.ok(checkDevice(w,u,t));
 u.h=114*D;assert.equal(device(w,u,t),'');step(w,21);assert.equal(t.hull,t.s.hp);
 step(w,21);assert.ok(t.hull<t.s.hp);
 const [x,y,z]=eyeOfDay(u.s,u.solar.yaw,u.solar.pitch);
 const p=xy(u,x,z);
 assert.ok(Math.abs(angle(direction(p,t)-u.h-u.solar.yaw))<.0001);
 assert.ok(Math.abs((t.s.deck*.927-y)/dist(p,t)-Math.tan(u.solar.pitch))<.0001);
 u.h=156*D;step(w,1);assert.equal(u.solar.strike,null);
});
test('日珥 · 友舰插入主动挡光，敌舰截住接替起火，移开后继续照原目标',()=>{
 const [w,u,v,t,a]=drill();
 assert.equal(device(w,u,t),'');
 step(w,21);assert.equal(u.solar.obstacle,'hull');
 v.z=0;step(w,12);assert.equal(u.solar.obstacle,'ally');assert.equal(v.hull,v.s.hp);
 assert.ok(t.fire===0);
 v.z=-151;a.z=0;step(w,14);assert.ok(a.fire>0);
 a.z=137;step(w,12);assert.ok(t.fire>0);
});
test('日珥 · 光束被近烟、礁岩截断时，焦点退到遮蔽处，不再点燃船只',()=>{
 for(const smoke of [true,false]){
  const [w,u,v,t]=drill();
  device(w,u,t);step(w,10);
  if(smoke)zone(w,'smoke',{x:201,z:0},42,12,v);
  else w.reefs.push({x:201,z:0,r:42});
  step(w,31);assert.equal(u.solar.obstacle,smoke?'smoke':'reef');
  assert.ok(Math.abs(u.solar.strike.x-159)<8);
  assert.equal(t.hull,t.s.hp);assert.equal(t.fire,0);
 }
});
