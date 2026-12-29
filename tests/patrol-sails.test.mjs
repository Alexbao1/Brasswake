import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial} from 'three';
import {startCareer,newCampaign,engagePatrol,settle,validateState} from '../src/game/campaign.js';
import {Convoy,targetOf} from '../src/game/voyage.js';
import {raiders,patrolAt,patrolPose} from '../src/game/pilotage.js';
import {PATROL_ROUTES,formationYaw} from '../src/game/patrolRoutes.js';
import {PATROLS,patrolBoat,freezePatrol,validEnemySails} from '../src/game/patrols.js';
import {patrolOrigin} from '../src/game/shipOrigins.js';
import {captainOf,ELITES} from '../src/game/captains.js';
import {directContact} from '../src/game/watchDeck.js';
import {isWorkboat} from '../src/game/workboat.js';
import {stats} from '../src/game/hulls.js';
import {createBattle,order,replay,tick} from '../src/sim/battle.js';
import {underSail} from '../src/sim/navalSail.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {makeShip} from '../src/view/ships.js';

function contact(c,id,teach=false){
 const v=new Convoy(c),p=targetOf(c,'e'+id);
 v.n.fleet.forEach((b,i)=>Object.assign(b,{x:p.x-250,z:p.z-i*112}));
 assert.equal(engagePatrol(c,id,teach),'');
 return {p,spec:c.battle.spec};
}
const state=w=>[w.tick,w.seed,w.ships.map(u=>[u.type,u.s.drive,u.faction,u.x,u.z,u.h,u.speed,u.canvas,u.hull])];

test('正式巡逻 · 普通帆船占多数，阵位、追击与安全余量兼容原航线',()=>{
 const n={time:401},types=new Set();
 let total=0,sails=0;
 for(const r of raiders){
  const legacy=patrolAt(n,r),p=patrolAt(n,r,true),route=PATROL_ROUTES[r.id];
  assert.equal(p.types.length,legacy.types.length);
  assert.equal(p.types[0],legacy.types[0]);
  assert.deepEqual(legacy.types,PATROLS[r.mission].enemies);
  assert.equal(legacy.sailSlots,undefined);
  if(r.id===0)assert.deepEqual(p.sailSlots,[0,1]);
  const chase=patrolAt({...n,pursuit:{[r.id]:{x:310,z:-812,h:.3,speed:6,rudder:.01}}},r,true);
  assert.deepEqual(chase.types,p.types);assert.equal(chase.x,310);
  for(const [i,type] of p.types.entries()){
   const v=patrolBoat(p,i),s=stats(v),old=route.slots[i].hull;
   assert.deepEqual(patrolPose(p,i),patrolPose(legacy,i));
   assert.equal(v.faction,patrolOrigin(r.id));
   assert.ok(s.length<=old.length&&s.beam<=old.beam&&s.speed>=old.speed&&s.turn>=old.turn);
   for(const sign of [-1,1]){
    const edge={...chase,speed:route.rush,yaw:sign*formationYaw(route,route.rush)};
    assert.ok(patrolPose(edge,i).speed<=s.speed+1e-6);
   }
   assert.equal(isWorkboat(v),p.sailSlots.includes(i));total++;
   if(isWorkboat(v)){types.add(type);sails++;assert.equal(s.drive,'sail')}
  }
 }
 assert.ok(sails>total/2);
 assert.deepEqual([...types].sort(),['freight','kite','swift','winch']);
});

test('生涯接战 · 六队海面、炮战、船模和读档统一，精英仍在旗舰',()=>{
 const seen=new Set(),basis=new MeshStandardMaterial();
 for(const r of raiders){
  const c=startCareer(),{p,spec}=contact(c,r.id);
  assert.deepEqual(spec.enemies,p.types);assert.deepEqual(spec.enemySails,p.sailSlots);
  assert.notEqual(spec.enemies,p.types);assert.notEqual(spec.enemySails,p.sailSlots);
  assert.deepEqual(spec.approach.patrol.map(q=>q.type),p.types);
  const w=createBattle(spec),fleet=w.ships.filter(u=>u.team);
  assert.equal(fleet[0].id,w.priority);assert.equal(fleet[0].type,r.types[0]);
  if(ELITES[r.id]){
   assert.equal(spec.elite,ELITES[r.id]);
   assert.ok(fleet[0].name.startsWith(captainOf(spec.elite).name+' · '));
  }
  for(const [i,u] of fleet.entries()){
   const boat=patrolBoat(p,i),s=stats(boat);
   assert.equal(u.s.drive,s.drive);assert.equal(u.faction,boat.faction);
   assert.equal(u.s.trait.action,s.trait.action);assert.equal(u.s.hp,s.hp);
   assert.equal(underSail(w,u),isWorkboat(boat));
   if(!underSail(w,u)||seen.has(u.type))continue;
   seen.add(u.type);
   for(const [v,lod] of [[boat,2],[u,0]]){
    const data=makeShip(v,basis,lod).userData;
    assert.ok(data.working&&data.sailOnly);assert.equal(data.drive,'sail');
    assert.equal(data.smokestacks.length,0);
   }
  }
  for(let i=0;i<20;i++)tick(w);
  c.battle.record={at:w.tick,commands:w.commands};
  const copy=parseArchive(serialized(c));
  assert.deepEqual(state(replay(copy.battle.spec,copy.battle.record.commands,w.tick)),state(w));
 }
 assert.equal(seen.size,4);
});

test('四种新档旗舰 · 实射从右舷带入第 2 艘，炮班准备完毕才开火',()=>{
 for(const lead of ['swift','kite','winch','freight']){
  const c=startCareer({lead}),v=new Convoy(c),patrol=targetOf(c,'e0'),p=patrolPose(patrol,1);
  Object.assign(v.lead,{x:p.x-142,z:p.z,h:-Math.PI/2});
  const shot=directContact(v.lead,patrol,v.info[0],v.weather);
  assert.equal(shot.index,1);assert.ok(shot.side>0);
  assert.equal(engagePatrol(c,0,false,'fire'),'');
  const spec=c.battle.spec,w=createBattle(spec),u=w.ships[0];
  assert.equal(spec.approach.lesson,false);assert.ok(w.ships.every(s=>underSail(w,s)));
  const target=w.ships.filter(s=>s.team)[shot.index].id;
  assert.equal(order(w,[w.flag],'fire',{target,right:shot.side>0}),'');
  const ready=u.unlash.star.at;
  assert.equal(u.unlash.star.target,target);
  while(w.tick<ready&&!w.outcome)tick(w);
  assert.equal(u.score.shots,0);
  for(let i=0;i<30&&!w.outcome&&!u.score.shots;i++)tick(w);
  assert.ok(u.score.shots>0);assert.ok(u.star>0);
  assert.deepEqual(state(replay(spec,w.commands,w.tick)),state(w));
 }
});

test('首场教学与俘获 · 没有舰队凭接战或入籍自动加装轮机',()=>{
 const c=startCareer({lead:'swift'}),{spec}=contact(c,0,true);
 assert.ok(spec.approach.lesson);
 assert.ok(createBattle(spec).ships.every(u=>u.s.drive==='sail'));
 assert.equal(settle(c,{battleId:spec.battleId,won:true,reason:'降旗',time:14,prizes:['freight'],log:[]}), '');
 const v=c.ships.at(-1);
 assert.equal(v.type,'freight');assert.equal(v.faction,'blackflag');
 assert.equal(stats(v).drive,'sail');assert.equal(validateState(c),true);
});

test('旧档无帆装位不推断，已有战例不跟随新船表，拒绝重复、错型及越界',()=>{
 const c=newCampaign({founder:{}}),{p,spec}=contact(c,0);
 assert.equal(spec.enemySails,undefined);assert.ok(validEnemySails(spec));
 const old=replay(spec,[],20);
 assert.deepEqual(old.ships.filter(u=>u.team).map(u=>u.s.drive),['paddle','screw']);
 const q=structuredClone(patrolAt(c.cruise,raiders[0],true)),next=structuredClone(spec);
 freezePatrol(next,q);q.sailSlots.pop();q.types[0]='regent';
 assert.deepEqual(next.enemySails,[0,1]);assert.equal(next.enemies[0],'swift');
 const w=createBattle(next);
 assert.ok(w.ships.filter(u=>u.team).every(u=>underSail(w,u)));
 assert.deepEqual(state(replay(parseArchive(serialized(c)).battle.spec,[],20)),state(old));
 for(const slots of [null,{},[],[1,1],[1,0],[0,2],[.5],['0'],[-1]]){
  assert.equal(validEnemySails({...next,enemySails:slots}),false);
 }
 const bad=structuredClone(c);bad.battle.spec.enemySails=[1,1];
 assert.throws(()=>validateState(bad),/帆装/);
 assert.equal(validEnemySails({...next,rules:9}),false);
 assert.equal(validEnemySails({...next,cruise:false}),false);
 assert.equal(validEnemySails({...next,enemies:['clock','swift']}),false);
 assert.equal(p.sailSlots,undefined);
});

test('既有正式档 · 海上读档后换新巡逻配置，但战斗中读档不追溯换船',()=>{
 const c=startCareer();new Convoy(c);
 const sailing=parseArchive(serialized(c));
 assert.deepEqual(targetOf(sailing,'e1').types,['swift','winch']);
 const {spec}=contact(sailing,0);
 delete spec.enemySails; // shape of a campaign battle saved before this change
 const before=replay(spec,[],18);
 sailing.battle.record={at:before.tick,commands:before.commands};
 const copy=parseArchive(serialized(sailing));
 assert.ok(copy.firstRun);assert.equal(copy.battle.spec.enemySails,undefined);
 const restored=replay(copy.battle.spec,[],18);
 assert.deepEqual(state(restored),state(before));
 assert.deepEqual(restored.ships.filter(u=>u.team).map(u=>u.s.drive),['paddle','screw']);
});
