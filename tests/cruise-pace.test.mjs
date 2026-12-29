import test from 'node:test';
import assert from 'node:assert/strict';
import {range,trade,mixed} from '../tools/pace-study.mjs';
import {setPace,paceReading,stepGear,requestedFraction} from '../src/game/cruisePace.js';
import {Convoy,holdCourse,drive,brake,splitDrive,toggleAnchor,sailTo,checkCruise} from '../src/game/voyage.js';
import {validateState,engagePatrol,settle} from '../src/game/campaign.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {createBattle} from '../src/sim/battle.js';
import {gearFraction} from '../src/sim/navalMotion.js';

test('长航 · 只给普通前进车令，不改轴速、实速、舵和航向',()=>{
 for(const type of ['swift','kite','winch','ray','gyro']){
  const v=range(type),{n,lead}=v;
  const before=structuredClone(lead),aim=n.hold;
  for(const pct of [20,25,30,35,40,45,50,55,60,65,70,75,80,85,90,95,100]){
   assert.ok(setPace(n,pct));
   assert.equal(requestedFraction(n),pct/100);
   assert.equal(paceReading(v).setting,pct);
   assert.equal(n.hold,aim);
   assert.deepEqual(lead,before);
   assert(checkCruise(v.c));
   if([35,100].includes(pct))assert.equal(n.cruiseMark,undefined);
   if(pct<100)assert(gearFraction(stepGear(n,1))>pct/100);
   assert(gearFraction(stepGear(n,-1))<pct/100);
  }
  setPace(n,55);v.step(.05);
  assert(lead.shaft!==before.shaft&&Math.abs(lead.shaft-before.shaft)<1);
  assert.equal(n.cruiseMark,55);
  v.step(.05,1);assert.equal(n.hold,null);assert.equal(n.cruiseMark,55);
  holdCourse(n,.4);assert.equal(n.cruiseMark,55);
  drive(n,stepGear(n,1));assert.equal(n.gear,2);
  assert.equal(n.cruiseMark,undefined);assert.equal(paceReading(v).setting,68);
 }
});
test('长航 · 纯帆、锚泊、作业、领航、分车、拖船和报告阻止新车令，不抢舵',()=>{
 for(const type of ['sail','swift']){
  const v=range(type),{n}=v;
  if(type==='sail'){assert(!setPace(n,60));assert.equal(paceReading(v).locked,true);continue}
  for(const props of [{anchor:'down'},{anchor:'weigh'},{split:{port:1,starboard:2}},{job:{}},{path:[{x:0,z:0}]},{report:{}},{approach:{stage:'pilot'}},{underway:false},{fleet:[{drive:'twin',warp:30}]}]){
   const q={...n,...props},before=structuredClone(q);
   assert(!setPace(q,55));assert.deepEqual(q,before);
   assert.deepEqual(paceReading({...v,n:q}).limit,null);
  }
  for(const mark of [NaN,-5,0,1,18,21,52.5,68,101,105,Infinity,'55',null]){
   assert(!setPace(n,mark));assert.equal(n.gear,1);assert.equal(n.cruiseMark,undefined);
  }
 }
});
test('长航 · 刻度来自船册和来风，观察不动船，不偷看僚舰位置、海流或下一阵风',()=>{
 const v=range('ray',null),{n,lead}=v;
 const before=structuredClone(n),estimate=paceReading(v).limit;
 assert(estimate>0&&estimate<=100);assert.deepEqual(n,before);
 n.fleet[1].x-=3000;n.fleet[1].speed=0;v.current={x:500,z:500};
 assert.equal(paceReading(v).limit,estimate);
 setPace(n,75);lead.h=v.wind+Math.PI;
 assert.equal(paceReading(v).limit,0);assert.equal(n.cruiseMark,75);
 assert.equal(paceReading({...v,info:[v.info[0]]}).limit,null);
 assert.equal(paceReading({}).limit,null);
});
test('长航 · 存档中途接手没有跳速和变档，无效组合拒收',()=>{
 const v=range('ray'),{n}=v;setPace(n,55);v.step(1.2);
 const resume=new Convoy(parseArchive(serialized(v.c)));
 assert.equal(resume.n.cruiseMark,55);assert.deepEqual(v.lead,resume.lead);
 for(let i=0;i<120;i++){v.step(.05);resume.step(.05)}
 assert.deepEqual(v.n.fleet,resume.n.fleet);
 for(const props of [{cruiseMark:56.03},{cruiseMark:200},{cruiseMark:'55'},{cruiseMark:35},{anchor:'down'},{gear:3},{split:{port:2,starboard:2}},{path:[{x:10,z:30}]}]){
  const copy=structuredClone(v.c);Object.assign(copy.cruise,props);assert(!checkCruise(copy));
 }
 for(const props of [{underway:false},{v:1}]){
  const copy=structuredClone(v.c);Object.assign(copy.cruise,props);assert(!checkCruise(copy));
 }
 const invalid=range('sail');invalid.n.cruiseMark=-25;assert(!checkCruise(invalid.c));
});
test('长航 · 收力、领航、分车和落锚切断细调，失败的命令保留',()=>{
 for(const release of [brake,n=>sailTo(n,{x:-55200,z:-77555}),n=>splitDrive(n,'port',1),toggleAnchor]){
  const v=range('kite'),{n}=v;
  setPace(n,60);assert(toggleAnchor(n));assert.equal(n.cruiseMark,60);
  assert(!sailTo(n,null));assert.equal(n.cruiseMark,60);
  v.lead.speed=1;release(n);assert.equal(n.cruiseMark,undefined);validateState(v.c);
 }
});
test('长航 · 实距接敌带入原实速，战时和战后不自动追加巡航命令',()=>{
 const v=range('swift'),{n,c,lead}=v;setPace(n,60);v.step(1.5);
 const speed=lead.speed;
 assert(engagePatrol(c,0,false));assert.equal(n.cruiseMark,60);
 n.pursuit[0]={x:lead.x+190,z:lead.z,h:0,speed:1};
 assert.equal(engagePatrol(c,0,false),'');assert.equal(n.cruiseMark,undefined);
 const saved=parseArchive(serialized(c)),{spec}=saved.battle;
 const fight=createBattle(spec);assert.equal(fight.ships[0].speed,speed);
 const invalid=structuredClone(saved);
 Object.assign(invalid.cruise,{cruiseMark:55,gear:2});assert(!checkCruise(invalid));
 assert.equal(settle(saved,{battleId:spec.battleId,won:false,time:14,log:[],prizes:[]}), '');
 const after=new Convoy(saved);after.step(.25);
 assert.equal(after.n.cruiseMark,undefined);assert.equal(after.lead.shaft,0);validateState(saved);
});
test('长航 · 一档与半速之间有实用空间，转弯后的帆船不会自动跟上快船',()=>{
 const slow=trade('swift',35),matched=trade('swift',60),fast=trade('swift',68);
 assert(matched.log>slow.log+1800&&matched.peakGap<10&&matched.impacts===0);
 assert(fast.endGap>500&&fast.outSeconds>300);
 const over=mixed(null),early=mixed(60),catchUp=mixed(60,75);
 assert.equal(over.close.request,80);assert(over.close.endGap>220&&over.close.outSeconds>245);
 assert(early.close.endGap<6&&early.close.outSeconds===0);
 assert(catchUp.close.log>early.close.log+400&&catchUp.close.outSeconds<35);
});
