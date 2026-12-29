import test from 'node:test';
import assert from 'node:assert/strict';
import {D,xy} from '../src/math.js';
import {createBattle,order,step,replay} from '../src/sim/battle.js';
import {zone} from '../src/sim/world.js';
import {salvo,gunWindow,layeredPlan,targetFor} from '../src/sim/guns.js';
import {checkDevice,device} from '../src/sim/devices.js';
import {summarizeDebrief} from '../src/sim/debrief.js';
import {bridgeSolution} from '../src/ui/bridge.js';

const idle={x:0,z:0,h:0,speed:0,vx:0,vz:0,guide:0,hold:true,holdHeading:0,path:[],auto:false,autoOrders:false,fireAtWill:false};
const seed=2236252006;
function fixture(opponents,rules=4){
 const spec={seed,rules,ai:'cadet',reefs:[],wind:0,friends:['regent'],enemies:opponents.map(()=>'swift'),
  deployment:[idle,...opponents.map(p=>({...idle,...p}))]};
 const w=createBattle(spec);
 return {w,spec,u:w.ships[0],t:w.ships[1]};
}
const broad={z:250};
// Reachable by the three most forward mounts (5,11,17), all excluded
// from the extra layer. Derive expectations via a real full salvo.
const edge={...xy(idle,320,0,66*D),vx:16,speed:16};
const indices=w=>w.pending.filter(q=>q.owner===1).map(q=>q.index);
function refuse(w,u){
 const copy=structuredClone(w);
 const reason=checkDevice(w,u);
 assert.ok(reason);assert.equal(reason,layeredPlan(w,u).error);
 assert.equal(bridgeSolution(w,u,null,w.ships[1]).mount.ready,false);
 assert.equal(device(w,u),reason);
 assert.deepEqual(w,copy,'validation and rejection must be read-only');
}
test('分层齐射 · 有普通炮能预瞄，只有奇数炮位时 G 不动弹药、随机进度和复盘',()=>{
 const {w,u,t}=fixture([edge]);
 const regular=structuredClone(w);
 assert.ok(salvo(regular,regular.ships[0],1,regular.ships[1]));
 const positions=indices(regular);
 assert.ok(positions.length&&positions.every(n=>n%2===1));
 assert.equal(gunWindow(w,u,t,1).ready,positions.length);
 u.hot=3;
 refuse(w,u);
 const before=structuredClone(w);
 assert.equal(salvo(w,u,1,t,true),false);assert.deepEqual(w,before);
 assert.equal(summarizeDebrief(w).starboard.shots,0);
 assert.equal(w.debriefTrace,undefined);
});

test('分层齐射 · 优先更快就绪的一舷，无可用偶数炮就换舷，仍能跨装填',()=>{
 for(const [target,port,star,choice] of [[broad,5,3,1],[broad,2,3,-1],[broad,4,4,1],[edge,6,2,-1]]){
  const {w,u,t}=fixture([target,{z:-248}]);
  Object.assign(u,{port,star});
  assert.equal(gunWindow(w,u,t,1).ready,0);
  const copy=structuredClone(w);
  const plan=layeredPlan(w,u);
  assert.equal(plan.side,choice);assert.equal(plan.target.id,choice<0?3:2);
  assert.equal(checkDevice(w,u),'');assert.deepEqual(w,copy);
  assert.equal(order(w,[1],'skill',{target:2}),'');
  assert.ok(indices(w).length);
  assert.ok(w.pending.every(q=>q.side===choice&&q.index%2===0));
  assert.equal(u.port,port);assert.equal(u.star,star);
  assert.equal(u.cool,u.s.trait.cool);assert.equal(u.score.casts,1);
  const charged=structuredClone(w);
  assert.ok(device(w,u));assert.deepEqual(w,charged);
 }
});

test('分层齐射 · 诱饵优先于集火，空炮层不吞诱饵，也允许选择同舷其他可用目标',()=>{
 const {w,u,t}=fixture([broad]);
 const decoy=zone(w,'decoy',{x:0,z:164},8,26,t,{count:2});
 u.focus=t.id;u.star=9;
 const copy=structuredClone(w);
 assert.equal(layeredPlan(w,u).target,decoy);assert.deepEqual(w,copy);
 assert.equal(device(w,u,t),'');
 assert.equal(decoy.count,1);assert.ok(decoy.life>0);
 assert.equal(u.star,9);assert.ok(indices(w).length);
 const other=fixture([edge]);
 const lure=zone(other.w,'decoy',edge,8,26,other.t,{vx:16,vz:0,count:2});
 assert.equal(targetFor(other.w,other.u,1),lure);
 refuse(other.w,other.u);assert.equal(lure.count,2);
 const alternate=fixture([edge,broad]);
 alternate.u.focus=2;
 assert.equal(targetFor(alternate.w,alternate.u,1),alternate.t);
 assert.equal(layeredPlan(alternate.w,alternate.u).target.id,3);
 assert.equal(device(alternate.w,alternate.u),'');assert.ok(indices(alternate.w).length);
});

test('分层齐射 · 友舰、岛礁、烟幕、致盲、射程和朝向限制均生效',()=>{
 for(const obstacle of ['friend','rock','smoke','blind','range','angle']){
  const {w,u,t}=fixture([broad,{x:520,z:340}]);
  if(obstacle==='friend')Object.assign(w.ships[2],{team:0,x:0,z:120});
  if(obstacle==='rock')w.reefs.push({x:0,z:145,r:38});
  if(obstacle==='smoke')zone(w,'smoke',{x:0,z:145},38,20,t);
  if(obstacle==='blind')u.blind=1;
  if(obstacle==='range')t.z=820;
  if(obstacle==='angle')Object.assign(t,{x:280,z:0});
  refuse(w,u);
 }
});

test('分层齐射 · 炮廊受损仍用原炮位奇偶，不按可用列表重新编号',()=>{
 const {w,u,t}=fixture([broad]);
 u.parts[1]=u.parts[3]=.25;
 const regular=structuredClone(w);
 assert.ok(salvo(regular,regular.ships[0],1,regular.ships[1]));
 const all=indices(regular);
 assert.ok(all.length<u.points.length);
 assert.equal(device(w,u,t),'');
 assert.deepEqual(indices(w),all.filter(n=>n%2===0));
 assert.notDeepEqual(indices(w),all.filter((_,i)=>i%2===0));
});

test('分层齐射 · 同一刻 Q 再 G，复盘恰好两轮且恢复后相同',()=>{
 const {w,spec,u}=fixture([broad]);
 assert.equal(order(w,[1],'fire',{target:2}),'');
 const n=indices(w).length,reload=u.star;
 assert.equal(order(w,[1],'skill',{target:2}),'');
 const total=indices(w).length;
 assert.ok(total>n);assert.equal(u.star,reload);
 const before=summarizeDebrief(w);
 assert.equal(before.starboard.salvos,0);assert.equal(before.starboard.shots,0);
 step(w,35);
 const after=summarizeDebrief(w);
 assert.equal(after.starboard.shots,total);assert.equal(after.starboard.salvos,2);
 assert.equal(after.dual.count,0);assert.equal(u.score.shots,total);
 assert.deepEqual(replay(spec,w.commands,w.tick),w);
});

test('分层齐射 · 规则 1 至 3 保留旧空炮层的冷却、随机进度和命令重演',()=>{
 for(const rules of [1,2,3,4]){
  const {w,spec,u,t}=fixture([edge],rules);
  const direct=structuredClone(w),start=w.seed;
  assert.equal(salvo(direct,direct.ships[0],1,direct.ships[1],true),false);
  const ok=order(w,[1],'skill',{target:t.id})==='';
  assert.equal(ok,rules<4);
  assert.equal(u.score.casts,Number(rules<4));assert.equal(u.cool,rules<4?u.s.trait.cool:0);
  assert.equal(w.seed,direct.seed);assert.equal(w.seed===start,rules>=4);
  assert.equal(indices(w).length,0);step(w,48);
  assert.deepEqual(replay(spec,w.commands,w.tick),w);
 }
});
