import test from 'node:test';
import assert from 'node:assert/strict';
import {HULLS,TYPES,stats,vessel} from '../src/game/hulls.js';
import {ORIGINS,ORIGIN_KEYS,localOrigin,originOf,patrolOrigin} from '../src/game/shipOrigins.js';
import {newCampaign,validateState,engagePatrol,settle} from '../src/game/campaign.js';
import {advanceDay} from '../src/game/calendar.js';
import {berth} from '../src/game/shipyard.js';
import {commission,group} from '../src/game/company.js';
import {checkCertificate,edition} from '../src/game/keel.js';
import {Convoy,raiders,targetOf} from '../src/game/voyage.js';
import {readContact} from '../src/game/sightings.js';
import {createBattle,replay} from '../src/sim/battle.js';
import {makeUnit} from '../src/sim/world.js';
import {serialized,parseArchive} from '../src/ui/archive.js';

const wealthy=()=>Object.assign(newCampaign({founder:{},lead:'kite'}),{credits:1e7,steel:3000,cores:200,renown:200,trips:4,visited:[0,1,2]});
function contact(c,id){
 const v=new Convoy(c),p=targetOf(c,'e'+id);
 v.n.fleet.forEach((b,i)=>Object.assign(b,{x:p.x-250,z:p.z-i*112}));
 assert.equal(engagePatrol(c,id,false),'');
 return c.battle.spec;
}
test('全船谱同一配置只改来历，展厅属性与战场一致，底图不变',()=>{
 const before=structuredClone(HULLS);
 for(const type of TYPES){
  const v=vessel(type,1),base=stats(v);
  for(const faction of ORIGIN_KEYS){
   const input={...v,faction},s=stats(input),unit=makeUnit(input,1,0);
   const mod=ORIGINS[faction].tuning;
   for(const key of ['speed','turn','wage','cargo','hp','range']){
    let expected=base[key]*(mod[key]??1);
    if(!['speed','turn'].includes(key))expected=Math.round(expected);
    assert.equal(s[key],expected,type+' '+faction+' '+key);
    assert.equal(unit.s[key],s[key]);
   }
   assert.equal(originOf(unit).id,faction);
   assert.equal(unit.hull,s.hp);
   assert.equal(s.drive,base.drive);
   assert.equal(s.guns,base.guns);
  }
 }
 assert.deepEqual(HULLS,before);
});
test('六地船台交付的船与报价、航行、战斗、重开一致，不改变创始船',()=>{
 for(const id of ORIGIN_KEYS.slice(1)){
  const c=wealthy(),start=structuredClone(group(c)),seed=c.seed;
  assert.equal(start.length,2);
  assert.ok(c.ships.every(v=>!v.faction&&!v.keel.faction));
  c.at=ORIGINS[id].port;
  const offer=berth(c,'kite'),trial=berth(c,'kite',1),used=berth(c,'kite',2);
  assert.equal(offer.faction,id);assert.equal(trial.faction,id);
  assert.equal(originOf(used).id,localOrigin(used.keel.yard));
  assert.equal(c.seed,seed);
  assert.equal(commission(c,'kite',0,offer.keel.stamp),'');
  const bought=c.ships.at(-1);
  assert.deepEqual(bought.keel,offer.keel);
  assert.deepEqual(stats(bought),stats(offer));
  assert.equal(checkCertificate(bought),true);
  assert.deepEqual(group(c).slice(0,2),start);
  c.fleet[0]=c.fleet.pop();
  const v=new Convoy(c);
  assert.equal(v.info[0].faction,id);
  const spec=contact(c,0),copy=parseArchive(serialized(c));
  assert.equal(copy.battle.spec.friends[0].faction,id);
  const fight=createBattle(spec),resume=replay(copy.battle.spec,[],0);
  assert.equal(fight.ships[0].faction,id);
  for(const key of ['hp','turn','cargo','speed','range','wage']){
   assert.equal(fight.ships[0].s[key],stats(offer)[key]);
   assert.equal(resume.ships[0].s[key],fight.ships[0].s[key]);
  }
 }
});
test('跨港不沿用别处的新造报价，寄售船保留原来的造法',()=>{
 const c=wealthy(),old=berth(c,'kite'),used=berth(c,'kite',2);
 c.at=4;
 const before=structuredClone(c);
 assert.match(commission(c,'kite',0,old.keel.stamp),/该舰已离台/);
 assert.deepEqual(c,before);assert.deepEqual(berth(c,'kite',2),used);
});
test('远方帆影不泄露阵营，辨认时和交战后保持同一造法',()=>{
 for(const r of raiders){
  const c=wealthy(),v=new Convoy(c),n=v.n,origin=patrolOrigin(r.id);
  const here=targetOf(c,'e'+r.id);
  n.fleet.forEach(b=>Object.assign(b,{x:here.x,z:here.z}));
  for(const [gap,tier] of [[1600,0],[850,1],[540,2],[190,3]]){
   const p={...r,x:here.x+gap,z:here.z},q=readContact(c,p,false);
   assert.equal(q.tier,tier);
   if(tier<3)assert.ok(!('origin' in q));
   if(tier===2)assert.equal(q.title,'陌生船队');
   if(tier===3)assert.equal(q.origin,ORIGINS[origin].name);
  }
  const spec=contact(c,r.id);
  assert.equal(spec.enemyFaction,origin);
  const battle=createBattle(spec);
  for(const u of battle.ships.filter(u=>u.team)){
   assert.equal(u.faction,origin);assert.equal(u.s.faction,origin);
   assert.equal(u.s.turn,stats({...vessel(u.type,u.id),faction:origin}).turn);
  }
  assert.equal(validateState(c),true);
 }
});
test('俘获同型异源的常备舰保留一艘，重样换赎金，不绕过主力和典藏许可',()=>{
 const c=wealthy(),count=c.collection.length,start=c.ships.length,active=c.fleet.slice();
 for(const i of [0,1]){
  const spec=contact(c,0);
  assert.equal(settle(c,{battleId:spec.battleId,won:true,reason:'降旗',time:14,prizes:['swift'],log:[]}), '');
  assert.equal(c.ships.length,start+1);assert.equal(c.collection.length,count);
  assert.deepEqual(c.fleet,active);
  const prize=c.ships.at(-1);
  assert.equal(prize.keel.source,'prize');assert.equal(prize.keel.faction,'blackflag');
  assert.equal(prize.faction,'blackflag');assert.equal(prize.health,.423);
  assert.equal(validateState(c),true);
  assert.match(c.memories[0].reinstate[0],i?/赎金/:/入籍/);
  advanceDay(c,7);
 }
 const spec=contact(c,5),limited=spec.enemies.filter(t=>edition(HULLS[t])!=='line');
 assert.ok(limited.length);
 assert.equal(settle(c,{battleId:spec.battleId,won:true,reason:'降旗',time:12,prizes:limited,log:[]}), '');
 assert.equal(c.ships.length,start+1);
 assert.equal(validateState(c),true);
});
test('无来历的旧交战不追溯改装，拒绝与船契或目击记录不一致的存档',()=>{
 const c=wealthy(),spec=contact(c,0);
 delete spec.enemyFaction;
 const old=parseArchive(serialized(c));
 assert.ok(createBattle(old.battle.spec).ships.every(u=>!u.faction));
 const bad=(fn)=>{const q=structuredClone(c);fn(q);assert.throws(()=>validateState(q),/船契|装造/)};
 bad(q=>q.ships[0].faction='court');
 bad(q=>q.ships[0].faction=q.ships[0].keel.faction='unknown');
 bad(q=>q.battle.spec.friends[0].faction='league');
 bad(q=>q.battle.spec.enemyFaction='court');
 bad(q=>q.battle.spec.enemyFaction='constructor');
});
