import {test} from 'node:test';
import assert from 'node:assert/strict';
import {beginning,reload} from '../qa/Windows-1.9/inlet/voyages.mjs';
import {startCareer,engagePatrol} from '../src/game/campaign.js';
import {createBattle} from '../src/sim/battle.js';
import {Convoy,berths,targetOf,patrolPose,sailTo} from '../src/game/voyage.js';
import {tracksFor,patrolFrame} from '../src/game/patrolRoutes.js';
import {clear,open,raidersFor,patrolAt} from '../src/game/pilotage.js';
import {dist} from '../src/math.js';
import {baySites} from '../src/game/world/baySites.js';
import {bayFootprints} from '../src/game/world/bayBodies.js';
import {launchFleet} from '../src/game/seaLog.js';
import {bayReward} from '../src/game/bayPatrol.js';
import legacy from '../src/story/lowtide.json' with {type:'json'};

test('旧档原六队，首航替换网场哨，返港恢复旧防区，两个守卫区独立',()=>{
 const c=startCareer({seed:32,lead:'freight',pack:legacy});launchFleet(c);
 assert.equal(raidersFor(c.cruise).length,6);
 assert.equal(tracksFor(c.cruise).length,6);
 const {n}=beginning();
 assert.equal(raidersFor(n)[0].name,'拆灯快艇');assert.equal(raidersFor(n).length,8);
 n.passage.bay=false;
 assert.equal(raidersFor(n)[0],raidersFor(c.cruise)[0]);assert.equal(tracksFor(n).length,8);
 assert.equal(tracksFor(n)[7].slots.length,2);
});
for(const [id,types,limit,faction] of [[6,['winch','swift'],760,'blackflag'],[7,['choir','swift'],900,'survey']]){
 test('沿本区巡线、目击不会强战、两船过渡、重读与高度区分 '+id,()=>{
  const {c,n,lead}=beginning(),r=raidersFor(n)[id],track=tracksFor(n)[id];
  assert.ok(bayReward(id).reward>1000);assert.ok(track.leash<=27);
  const mid=patrolFrame(track,track.period*.5);
  assert.ok(dist(mid,patrolFrame(track,0))>800);
  for(let j=0;j<480;j++){
   const p={...r,...patrolFrame(track,track.period*j/480)};
   assert.ok(dist(r,p)<=limit);
   for(let i=0;i<2;i++){
    const s=patrolPose(p,i);assert.ok(open(s,32));assert.ok(s.speed>0);
   }
  }
  let p=patrolAt(n,r,true);
  Object.assign(lead,{x:p.x-610,z:p.z});const u=new Convoy(c);u.step(.5);
  assert.equal(n.pursuit[id],undefined);assert.equal(n.report?.id,id);assert.ok(u.forced==null);
  assert.equal(reload(c).cruise.report.id,id);
  n.report=null;p=targetOf(c,'e'+id);
  Object.assign(lead,{x:p.x+215,z:p.z});assert.equal(engagePatrol(c,id),'');
  const a=reload(c),s=a.battle.spec;
  assert.deepEqual(s.enemies,types);assert.equal(s.enemyFaction,faction);assert.equal(s.name,p.name);
  assert.deepEqual(s.enemySails,id===6?[0,1]:[1]);
  assert.ok(!s.bayRun&&!s.approach.lesson);
  const w=createBattle(s);assert.ok(w.marine);assert.equal(w.ships.length,3);
  assert.ok(dist(w.ships[1],w.ships[2])>90);
 });
}
test('白鲸出港与七港返湾能规划，第一段原有黄灯障碍守距，普通航路不穿过地标',()=>{
 const {n}=beginning();
 const shapes=baySites.flatMap(p=>bayFootprints(p));
 assert.ok(shapes.length>=12);
 let count=0;
 for(const port of berths.slice(1))for(const [from,to] of [[berths[0],port],[port,berths[0]]])for(const hand of [false,true]){
  const watch=structuredClone(n);Object.assign(watch.fleet[0],{x:from.x,z:from.z});
  watch.home=from.id;assert.ok(sailTo(watch,to,hand));
  let a=watch.fleet[0];
  for(const b of watch.path){
   const dx=b.x-a.x,dz=b.z-a.z;
   for(const p of shapes){
    const f=Math.min(1,Math.max(0,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
    const gap=Math.hypot(a.x+f*dx-p.x,a.z+f*dz-p.z);
    assert.ok(gap>p.r+32,from.id+'→'+to.id+' '+gap);
   }
   if(b.gate==='safe')assert.ok(clear(a,b,145));
   a=b;
  }
  count++;
 }
 assert.equal(count,28);
});
