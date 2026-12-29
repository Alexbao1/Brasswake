import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createBattle,step,replay,order} from '../src/sim/battle.js';
import {device,checkDevice} from '../src/sim/devices.js';
import {bargeTime,pipes,mortarTip,overboard} from '../src/game/ordnance.js';
import {dist,xy,coords,angle,D} from '../src/math.js';

function drill(type,range=304,bearing=0,rules){
 const idle={x:0,z:0,h:0,guide:0,holdHeading:0,hold:true,path:[],speed:0,fireAtWill:false,auto:false,autoOrders:false};
 const spec={ai:'cadet',friends:[type,'kite'],enemies:['regent'],reefs:[],deployment:[
  {...idle},{...idle,...(type==='raft'?{x:223,z:45}:{x:-548,z:-207})},{...idle,x:range*Math.cos(bearing*D),z:range*Math.sin(bearing*D)}
 ]};
 if(rules!=null)spec.rules=rules;
 const w=createBattle(spec);
 const [u,v,t]=w.ships;
 return {spec,w,u,v,t};
}
const close=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,[a,b].join(' differs from '));
test('管风琴 · 两座风箱交替，从十二个实际管口起射，起射后不追踪',()=>{
 const {w,u,t}=drill('organ',534,65);
 assert.equal(device(w,u,t),'');
 assert.equal(w.pending.length,12);
 const targets=w.pending.map(g=>g.target);
 step(w,3);
 assert.equal(u.score.shots,1);assert.equal(w.shots.length,1);
 t.x+=191;
 step(w,28);
 assert.equal(w.pending.length,0);assert.equal(w.shots.length,12);
 for(const shot of w.shots){
  const [x,y,z]=pipes(u.s,shot.slot).mouth;
  const local=coords(u,{x:shot.startX,z:shot.startZ});
  close(local.f,x);close(shot.startY,y);close(local.r,z);
  close(shot.startX+shot.dx*shot.range,targets[shot.slot].x);
  close(shot.startZ+shot.dz*shot.range,targets[shot.slot].z);
 }
 const times=w.events.filter(e=>e.kind==='rocket').map(e=>e.t);
 assert.equal(times.length,12);
 for(let i=1;i<times.length;i++)assert.ok(times[i]>times[i-1]);
 step(w,102);close(t.hull,t.s.hp);
});
test('量天 · 炮架挡位、转炮时间和超越岛礁的抛物线',()=>{
 for(const rules of [5,6])for(const f of [-1,1]){
  const {w,u,t}=drill('mortar',635,f*82,rules);
  assert.match(checkDevice(w,u,t),/79/);
  Object.assign(t,xy(u,635,0,f*62*D));
  w.reefs.push({...xy(u,297,0,f*62*D),r:127});
  const spotter=w.ships[1];
  Object.assign(spotter,xy(u,-133,0,f*62*D));
  assert.equal(checkDevice(w,u,t),'需要先发现敌舰');
  assert.match(order(w,[u.id],'skill'),/米内无目标/);
  assert.equal(w.pending.length,0);assert.equal(u.cool,0);
  // A spotter, not the shell trajectory, supplies the target.
  Object.assign(spotter,xy(t,161,0,f*62*D+Math.PI/2));
  assert.equal(device(w,u,t),'');
  step(w,9);assert.equal(w.shots.length,0);
  assert.ok(Math.abs(u.siege.yaw)<.71&&Math.abs(u.siege.yaw)>.27);
  if(rules===5)step(w,10);
  else{
   while(!w.shots.length&&w.tick<44){
    const last=u.siege.yaw;
    step(w,1);
    assert.ok(Math.abs(u.siege.yaw-last)<=42*D*.05+1e-8);
    if(w.tick<=19)assert.equal(w.shots.length,0);
   }
   assert.ok(w.time>=62/42+.15-.05);
  }
  const q=w.shots[0],{yaw,pitch}=u.siege;
  assert.ok(q?.kind==='mortar');
  const [x,y,z]=mortarTip(u.s,yaw,pitch);
  const pl=coords(u,{x:q.startX,z:q.startZ});close(pl.f,x);close(pl.r,z);close(y,q.startY);
  close(angle(q.h-u.h),yaw);
  assert.ok(u.siege.kick>.91);step(w,125);
  assert.ok(t.hull<t.s.hp-100);
 }
});
test('盐刺 · 离轨前连动，入水后依靠惯性离舰，触礁清除，保险解除后能破坏轮机',()=>{
 const {w,u,t}=drill('layer',700);
 assert.equal(device(w,u),'');
 step(w,14);assert.equal(w.zones.length,3);
 for(const z of w.zones){
  const c=coords(u,z),p=overboard(u.s,z.line,w.time);
  close(c.f,p.p[0]);close(z.y,p.p[1]);close(c.r,p.p[2]);assert.ok(z.fuse>0);
 }
 step(w,25);
 const z=w.zones[0];
 u.h=.51;u.holdHeading=.51;
 w.reefs.push({x:-43,z:-34,r:4});
 step(w,59);
 const fields=w.zones.filter(v=>v.kind==='mine');assert.equal(fields.length,2);
 assert.ok(fields.every(v=>v.fuse<=0&&v.wet));
 const goal=fields.find(v=>v.line===1);
 close(goal.z,61);
 Object.assign(t,{x:goal.x,z:goal.z});
 step(w,1);assert.ok(t.snare>6);
 assert.ok(t.parts[2]<.52);assert.ok(!w.zones.includes(goal));
});
test('烛龙 · 途中熄火可以避免友军误伤，并保留冷却与精确的战斗回放',()=>{
 for(const safe of [true,false]){
  const {w,spec,u,t,v}=drill('raft',263);
  assert.equal(order(w,[u.id],'skill',{target:t.id}),'');
  step(w,4);
  assert.ok(w.flights.every(q=>q.attachment&&q.phase==='davit'));
  assert.equal(bargeTime(w,u),0);
  step(w,81);
  assert.ok(bargeTime(w,u)>5);
  assert.equal(w.flights.length,2);
  if(safe){
   assert.equal(order(w,[u.id],'skill',{target:t.id}),'');
   assert.equal(w.flights.length,0);assert.ok(u.cool>33);
  }
  step(w,204);
  assert.equal(t.hull<t.s.hp,!safe);assert.equal(v.hull<v.s.hp,!safe);
  const again=replay(spec,w.commands,w.tick);
  assert.deepEqual(again.ships,w.ships);
 }
});
