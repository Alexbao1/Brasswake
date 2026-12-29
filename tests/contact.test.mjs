import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newCampaign,engagePatrol,settle} from '../src/game/campaign.js';
import {addShip,group,deposit,free,qty} from '../src/game/company.js';
import {HULLS} from '../src/game/hulls.js';
import {typeName} from '../src/game/shipNames.js';
import {Convoy,takeCache,startSalvage,raiders,targetOf,patrolPoint,patrolPose,islands,formations,radius,sailTo} from '../src/game/voyage.js';
import {acknowledge} from '../src/game/lookout.js';
import {PATROL_ROUTES} from '../src/game/patrolRoutes.js';
import {readContact} from '../src/game/sightings.js';
import {advanceDay} from '../src/game/calendar.js';
import {workDeck} from '../src/game/roadstead.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {createBattle,order,replay,step} from '../src/sim/battle.js';
import {estimateContact} from '../src/ui/approach.js';
import {fireCheck} from '../src/sim/guns.js';
import {spotted} from '../src/sim/world.js';
import {bridgeSolution} from '../src/ui/bridge.js';
import {angle,dist,direction,xy,TAU} from '../src/math.js';

for(const version of [1,2,3])test('旧海战遵循第 '+version+' 版规则 · 两场改版前保存的航线、舰体损伤和终局',()=>{
 const samples=JSON.parse(readFileSync(new URL('fixtures/sea-v'+version+'.json',import.meta.url)));
 for(const row of samples){
  const c=newCampaign();
  c.battle={spec:row.spec,context:{kind:'patrol'}};
  const spec=parseArchive(serialized(c)).battle.spec;
  assert.equal(spec.rules,version);
  for(const [tick,xyz] of row.trace){
   const w=replay(spec,row.commands,tick);
   assert.deepEqual(w.ships.slice(0,3).map(s=>[s.x,s.z,s.h,s.hull].map(n=>+n.toFixed(4))),xyz);
  }
  const w=replay(spec,row.commands,row.tick);
  assert.equal(w.tick,row.tick);assert.equal(w.outcome.won,row.won);assert.equal(w.outcome.reason,row.reason);
  assert.deepEqual(w.outcome.log.map(s=>[s.serial,s.status,+s.end.toFixed(4)]),row.ships);
 }
});

test('巡弋舰群全部上图，整圈不触岸，舰数、排水范围和间隔可核查',()=>{
 for(const patrol of raiders)for(let k=0;k<96;k++){
  const p=patrolPoint(patrol,k*TAU/96/.133);
  const slots=p.types.map((type,i)=>({...patrolPose(p,i),r:HULLS[type].length*.5}));
  assert.equal(dist(slots[0],p),0);
  for(const [i,u] of slots.entries()){
   assert(islands.every(b=>dist(b,u)>b.r+u.r));
   assert(slots.slice(i+1).every(v=>dist(u,v)>u.r+v.r));
  }
 }
});

test('海图各队形、六支巡逻队、八个方向和两种人数都保留舵向、分队、配装和安全距离',()=>{
 for(const count of [3,12])for(const form of Object.keys(formations))for(const p of raiders)for(let i=0;i<8;i++){
  const c=newCampaign();
  while(c.fleet.length<count)addShip(c,'regent','编队检验',{division:1+c.fleet.length%4});
  const v=new Convoy(c),enemy=targetOf(c,p.key),h=i*TAU/8;
  v.n.form=form;v.n.guide=false;
  Object.assign(v.lead,xy(enemy,158,0,h),{h:h+.32,speed:21});
  const before=structuredClone(c),intel=estimateContact(c,p.id);
  assert.deepEqual(c,before);
  assert.equal(engagePatrol(c,p.id),'');
  const spec=c.battle.spec,w=createBattle(spec),lead=w.ships[0],foe=w.ships[count];
  assert.equal(!!intel,spotted(w,foe));
  if(intel){
   assert.equal(intel.metres,Math.round(dist(lead,foe)));
   for(const [attacker,target,readout] of [[lead,foe,intel.own],[foe,lead,intel.enemy]]){
    assert.equal(readout.name,typeName(attacker.s));
    assert.equal(readout.guns.some(a=>/^[左右]舷炮$/.test(a)),!fireCheck(w,attacker,target));
   }
  }
  assert.equal(w.contact,'approach');
  assert.equal(w.ships.length,count+p.types.length);
  assert(Math.abs(angle(lead.h-v.lead.h))<1e-8);
  assert(Math.abs(angle(foe.h-enemy.h))<1e-8);
  assert(Math.abs(angle(direction(lead,foe)-direction(v.lead,enemy)))<1e-8);
  assert(Math.abs(dist(lead,foe)-158)<1e-6);
  assert.equal(v.n.wind,v.wind);assert.equal(w.wind,v.wind);
  assert.equal(w.ships.filter(u=>!u.team&&!u.guide).length,new Set(group(c).map(s=>s.division)).size);
  for(const [k,u] of w.ships.entries()){
   if(k<count){
    assert.equal(u.division,group(c)[k].division);
    assert.deepEqual(u.fit,group(c)[k].fit);
    assert.equal(spec.form,form);
    assert.equal(u.form,['screen','custom'].includes(form)?'wedge':form);
   }
   if(u.guide)assert.equal(w.ships[u.guide-1].division,u.division);
   assert(w.reefs.every(r=>dist(r,u)>r.r+u.s.length*.5));
   assert(w.ships.slice(k+1).every(v=>dist(u,v)>(u.s.length+v.s.length)*.5));
   assert(Math.max(Math.abs(u.x),Math.abs(u.z))+u.s.length<w.bound);
  }
 }
});

test('首战教学可跳过，撤离不会再赠送射位，当前战报只可结算一次',()=>{
 function approach(v,returning=false){
  const {c,lead,n}=v,target=targetOf(c,'e0'),start=n.time;
  assert(dist(lead,target)>radius(target));
  assert(sailTo(n,target));
  let sighted=false;
  // After withdrawing we may only glimpse the stern of an outbound ship.
  // A missed intercept ends at the last fix. Wait for the next circuit
  // and explicitly reissue the order only when a lookout sees her again.
  const until=start+600+(returning?PATROL_ROUTES[0].period:0);
  while(n.time<until&&v.forced==null&&dist(lead,targetOf(c,'e0'))>radius(target)){
   v.step(.8);
   if(n.report){
    assert.equal(n.report.id,0);
    if(sighted&&returning){
     const ship=targetOf(c,'e0');
     assert.ok(readContact(c,ship).tier>0);
     assert.ok(sailTo(n,ship));
    }
    sighted=true;acknowledge(n);
   }
  }
  assert(sighted&&n.time>start);
  assert(dist(lead,targetOf(c,'e0'))<=radius(target)||v.forced===0);
 }
 for(const lesson of [true,false]){
  const c=newCampaign();
  approach(new Convoy(c));
  assert.equal(engagePatrol(c,0,lesson),'');
  const w=createBattle(c.battle.spec);
  assert.equal(w.contact,lesson?'lesson':'approach');
  if(lesson)assert.equal(order(w,[1],'fire'),'');
  assert.equal(order(w,[],'retreat'),'');
  assert.equal(w.outcome,null);assert.ok(w.withdrawal);
  step(w,Math.ceil(w.limit*20)+1);
  assert.match(w.outcome.reason,/脱离交火区/);
  const invalid={...w.outcome};delete invalid.battleId;
  const before=structuredClone(c);
  assert.ok(settle(c,invalid));assert.deepEqual(c,before);
  assert.equal(settle(c,w.outcome),'');assert.ok(settle(c,w.outcome));
  assert(!targetOf(c,'e0'));
  // Patrols are on a moving circuit. Rule 12 can end withdrawal while
  // the returning patrol would be in range. Wait at sea during respite.
  new Convoy(c).step(60);
  assert(!targetOf(c,'e0'));assert(!c.battle);
  advanceDay(c,c.cruise.respite[0]-c.day);
  const returning=new Convoy(c);
  assert.match(engagePatrol(c,0),/超出接战范围/);assert(!c.battle);
  approach(returning,true);
  assert.equal(engagePatrol(c,0),'');
  assert.equal(createBattle(c.battle.spec).contact,'approach');
  const copy=structuredClone(c);
  assert.ok(settle(c,w.outcome));assert.deepEqual(c,copy);
 }
});

test('旗舰火控反映双舷、指定目标、重新装填和敌舰还击',()=>{
 const w=createBattle({friends:['kite'],enemies:['swift','swift'],reefs:[],deployment:[
  {x:0,z:0,h:0},{x:0,z:-204,h:0},{x:0,z:212,h:Math.PI/2}
 ]});
 const [u,left,right]=w.ships;
 let q=bridgeSolution(w,u,null,left);
 assert.deepEqual(q.ready.map(b=>b.side),[-1,1]);assert.match(q.response,/可还击/);
 q=bridgeSolution(w,u,right,left);
 assert.deepEqual(q.ready.map(b=>b.side),[1]);assert.match(q.response,/射界外/);
 assert.equal(order(w,[1],'fire',{target:right.id}),'');
 q=bridgeSolution(w,u,null,right);
 assert.deepEqual(q.ready.map(b=>b.side),[-1]);assert.ok(q.banks[1].wait>0);
});
test('货舱剩三格时只取三箱，存读后剩余货物还在海面',()=>{
 const c=newCampaign(),v=new Convoy(c);
 const p=targetOf(c,'c0');
 Object.assign(v.lead,{x:p.x,z:p.z});deposit(c.cargo,'grain',free(c)-3);
 assert.equal(startSalvage(c,0),'');assert.equal(takeCache(c,0),0);
 assert.equal(workDeck(c,c.cruise.job.total).count,3);assert.equal(takeCache(c,0),0);
 const s=parseArchive(serialized(c));assert.equal(targetOf(s,'c0').n,p.n-3);
 s.cargo={};assert.equal(startSalvage(s,0),'');assert.equal(workDeck(s,s.cruise.job.total).count,9);assert.equal(qty(s.cargo,p.k),9);
 assert.equal(targetOf(s,'c0'),undefined);
});
