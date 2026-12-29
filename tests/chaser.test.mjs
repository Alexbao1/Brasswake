import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,step} from '../src/sim/battle.js';
import {device,checkDevice} from '../src/sim/devices.js';
import {bowSeat,bowPose,bowTip} from '../src/game/bow.js';
import {dist,xy,coords,angle,D} from '../src/math.js';
function drill(type,n=1,bearing=0){
 const idle={x:0,z:0,h:0,guide:0,holdHeading:0,hold:true,path:[],speed:0,fireAtWill:false,auto:false,autoOrders:false};
 const targets=Array.from({length:n},(_,i)=>({...idle,h:Math.PI/2,x:(252+i*199)*Math.cos(bearing*D),z:(252+i*199)*Math.sin(bearing*D)}));
 const w=createBattle({ai:'cadet',friends:[type],enemies:targets.map(()=>'regent'),reefs:[],deployment:[{...idle},...targets]});
 return [w,...w.ships];
}
for(const type of ['manta','lance'])test(type+' · 炮座相对船体限位，发射点与三维炮口对齐',()=>{
 const [w,u,t]=drill(type,1,type==='manta'?16:9);
 const s=bowSeat(u.s,0);
 assert.equal(device(w,u,t),'');
 assert.equal(u.score.shots,0);
 step(w,Math.floor(s.delay*20));
 assert.equal(u.score.shots,0);
 step(w,1);
 assert.equal(u.score.shots,1);
 const g=u.chase.guns[0],shot=w.shots[0];
 const p=bowTip(s,g.yaw,g.pitch);
 const origin=xy(u,p[0],p[2]);
 assert.ok(dist(origin,{x:shot.startX,z:shot.startZ})<.0001);
 assert.equal(shot.startY,p[1]);
 assert.ok(Math.abs(angle(shot.h-u.h))<s.arc+.0001);
 assert.ok(bowPose(s,g.yaw,g.pitch,u.chase.age).kick>.73);
 step(w,48);assert.ok(t.hull<t.s.hp);
});
test('蝠鲼 · 先后扣动两根扳机，舰长急转会打飞第二发',()=>{
 const [w,u,t]=drill('manta',1);
 assert.equal(device(w,u,t),'');
 step(w,12);
 assert.equal(w.shots.length,1);u.h=Math.PI*.37;
 step(w,9);
 assert.equal(w.shots.length,2);
 assert.ok(Math.abs(w.shots[0].h)<.04);
 assert.ok(Math.abs(w.shots[1].h)>.49);
 step(w,51);assert.equal(u.score.hits,1);
});
test('贯星 · 一线穿透，礁石仍能截断后续弹道',()=>{
 for(const reef of [false,true]){
  const [w,u,t,m,a]=drill('lance',3);
  if(reef)w.reefs.push({x:524,z:0,r:39});
  assert.equal(device(w,u,t),'');
  step(w,87);
  assert.ok(t.hull<t.s.hp);assert.ok(m.hull<m.s.hp);
  assert.equal(a.hull===a.s.hp,reef);
 }
});
test('贯星 · 开火前目标突然横移无法重新校射',()=>{
 const [w,u,t]=drill('lance',1,13);
 assert.ok(checkDevice(w,u,t));t.z=0;
 assert.equal(device(w,u,t),'');t.z=133;
 step(w,93);assert.equal(u.score.hits,0);
});
