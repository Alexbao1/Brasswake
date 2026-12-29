// Private inputs stay in a separate QA directory. Persist only numeric checks,
// clock values, and hashes in the public verification receipt.
import assert from 'node:assert/strict';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import {parseArchive,serialized} from '../../../src/ui/archive.js';
import {meridianChapter as pack} from '../../../src/game/meridianChapter.js';
import {Convoy,targetOf,nearby,drive,toggleAnchor,brake,sailTo,startSalvage,radius} from '../../../src/game/voyage.js';
import {engagePatrol,settle} from '../../../src/game/campaign.js';
import {mateAtSea} from '../../../src/game/companion.js';
import {firstRoute} from '../../../src/game/journey.js';
import {createBattle,replay,tick,order} from '../../../src/sim/battle.js';
import {firstFight} from '../../../src/ui/firstFight.js';
import {dist,xy} from '../../../src/math.js';
import {returnTrip} from '../../Windows-1.9/inlet/back.mjs';
import {beginning,reload} from '../../Windows-1.9/inlet/voyages.mjs';
import {landTide} from '../../../src/game/firstTide.js';

const project=fileURLToPath(new URL('../../../',import.meta.url));
const {version}=JSON.parse(fs.readFileSync(path.join(project,'package.json'),'utf8'));
assert.match(version,/^\d+\.\d+\.\d+$/);
const receipts=path.join(project,'qa','Windows-'+version,'hotfix','release');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex').toUpperCase();
const read=(base,name)=>fs.readFileSync(path.join(base,name),'utf8').replace(/^\uFEFF/,'');
const readSave=(base,name)=>parseArchive(read(base,name),pack);
const [mode,base,key,zipHash]=process.argv.slice(2);
const expected={
 "Fixtures/approach.json": "95278DECD61D28F322540072D0515555709815B19942698857744466B37B4521",
 "OriginalSave/slot.0.json": "56B753E8B70D5760AB3D82D4BA5717091FFEACACA56861C7F4B40F77734B1143",
 "OriginalSave/slot.0.json.bak": "D789F7F18D92920D8A757D2E7B7ECBF9DC3B73F82687AF8F8F0EE9A9D4CE19F4"
};

function newApproach(){
 const v=beginning(32),{c,n,lead}=v;
 toggleAnchor(n);v.step(4);drive(n,1);v.step(7);
 const p=targetOf(c,'e0');
 Object.assign(lead,{x:p.x-360,z:p.z});
 assert.ok(dist(lead,p)>radius(p)&&!nearby(c)&&!n.report&&!n.path.length);
 return reload(c);
}

function checkDesktop(){
 const id=path.basename(base);
 assert.match(id,/^[\da-f]{32}$/);
 assert.match(key,/^m19-early-(?:enter|watch|sail|withdraw|save|backup)$/);
 assert.match(zipHash,/^[0-9A-F]{64}$/);
 const start=readSave(base,key+'.json'),last=readSave(base,'Saves/slot.0.json');
 const old=start.battle?.record;
 const observed=dist(start.cruise.fleet[0],targetOf(start,'e0'));
 const hash=digest(fs.readFileSync(path.join(base,key+'.json')));
 const kind=key.split('-').at(-1);
 if(kind==='sail')assert.ok(observed>352);
 else {
  assert.equal(hash,Object.values(expected)[kind==='save'?1:kind==='backup'?2:0]);
  assert.ok(observed>350&&observed<=352);
 }
 const log=read(base,'test.txt');
 assert.ok(log.trimEnd().endsWith('PASS')&&!log.includes('= false'));
 assert.equal(last.tide.lifted,false);
 assert.equal(last.tide.paid,false);
 assert.equal(last.tide.duel,'');
 assert.equal(last.battle,null);
 assert.equal(firstRoute(last),'c0');
 assert.ok(last.cruise.underway&&!last.cruise.collected.includes(0));
 assert.ok(!last.tide.sawChaser&&!last.story.flags.box);
 const out={key,zipHash,id,source:hash,range:+observed.toFixed(4),commandsIn:old?.commands.length??0,
  timer:0,commandsSaved:0,log:digest(fs.readFileSync(path.join(base,'test.txt'))),route:firstRoute(last)};
 if(kind==='watch'){
  assert.ok(log.includes('lookout without forced battle = true'));
  assert.equal(last.memories.length,start.memories.length);
  assert.ok(last.cruise.time>start.cruise.time);
  out.result='report';
 }else{
  const running=readSave(base,'running.json'),r=running.battle.record;
  assert.ok(r.at>0&&running.battle.spec.beforeHaul);
  const w=replay(running.battle.spec,r.commands,r.at);
  assert.equal(w.tick,r.at);
  assert.ok(w.time>=.95&&w.bayRun.beforeHaul&&!w.outcome);
  out.timer=w.time;
  out.commandsSaved=r.commands.length;
  if(old){
   assert.equal(old.at,0);
   assert.equal(old.commands.length,kind==='save'?28:14);
   assert.deepEqual(r.commands.slice(0,old.commands.length),old.commands);
  }
  if(kind==='enter'){
   assert.equal(log.split('keyboard KeyQ = true').length-1,2);
   assert.equal(log.split('pointer on sea 0 = true').length-1,2);
   assert.match(last.reportBattle.reason,/快艇已退走/);
   assert.ok(log.includes('mainMenu = true')&&log.split('load:0 = true').length===3);
  }
  assert.equal(last.memories.length,start.memories.length+1);
  const r0=last.reportBattle;
  assert.ok(r0.time>w.time);
  assert.equal(r0.battleId,running.battle.spec.battleId);
  assert.equal(r0.won,kind==='enter'||kind==='save');
  assert.equal(r0.income,r0.won?180:0);
  assert.equal(!!last.tide.bounty,r0.won);
  assert.match(r0.reason,/继续寻找白布箱/);
  if(kind==='withdraw')assert.match(r0.reason,/已甩开快艇/);
  out.result=r0.reason;
  out.duration=r0.time;
  out.reward=r0.income;
 }
 out.shots=Object.fromEntries(fs.readdirSync(base).filter(n=>n.startsWith(key)&&n.endsWith('.png')).map(n=>[n,digest(fs.readFileSync(path.join(base,n)))]));
 assert.equal(Object.keys(out.shots).length,kind==='watch'?1:kind==='enter'?4:3);
 out.folder=path.relative(project,base).replaceAll('\\','/');
 fs.mkdirSync(receipts,{recursive:true});
 fs.writeFileSync(path.join(receipts,key+'.json'),JSON.stringify(out,null,2)+'\n');
 console.log(kind,out.timer,out.commandsSaved,out.result);
}

function completeVoyage(saved){
 const c=reload(saved);
 assert.ok(!c.tide.lifted&&!c.tide.paid&&!c.tide.duel);
 const v=new Convoy(c),{n,lead}=v;
 assert.equal(firstRoute(c),'c0');
 assert.ok(sailTo(n,targetOf(c,'c0')));
 let started=0;
 for(let i=0;i<1600&&!c.tide.lifted;i++){
  v.step(.5);
  assert.equal(v.forced,null);
  if(!n.path.length&&n.anchor==='up'&&Math.abs(lead.speed)<1.4){brake(n);toggleAnchor(n)}
  if(!c.tide.lifted&&n.anchor==='down'&&!n.job&&Math.abs(lead.speed)<.25){
   assert.equal(startSalvage(c,0),'');started++;
  }
 }
 assert.ok(c.tide.lifted&&!c.tide.paid);assert.equal(started,1);
 assert.equal(firstRoute(c),'p0');
 const home=returnTrip(reload(c));
 assert.ok(home.c?.tide.paid,home.failed);
 const moored=reload(home.c),balance=moored.credits;
 assert.equal(moored.story.at,'t_bill');
 assert.equal(moored.fleet.length,2);
 assert.equal(moored.cruise.collected.filter(id=>id===0).length,1);
 assert.ok(!moored.tide.duel&&!moored.story.flags.beat&&!moored.story.flags.evaded);
 assert.equal(landTide(moored,0),0);
 assert.equal(moored.credits,balance);
 assert.equal(moored.fleet.length,2);
 return {lifts:started,crewShips:moored.fleet.length,quest:moored.story.at,duel:moored.tide.duel,secondFee:moored.credits-balance};
}
function checkSource(){
 for(const [i,k] of Object.keys(expected).entries())for(const action of i?['replay']:['fire','retreat','drift']){
  assert.equal(digest(fs.readFileSync(path.join(base,k))),expected[k]);
  let c=readSave(base,k);
  if(!i){
   const p=nearby(c);
   assert.equal(p.key,'e0');assert.ok(!c.cruise.report);
   assert.equal(mateAtSea(c,{near:p.key,target:p.key,auto:false,urgent:false}),null);
   assert.equal(engagePatrol(c,0,false),'');
  }
  c=reload(c);
  const {spec,record}=c.battle;
  assert.ok(spec.beforeHaul&&!c.tide.lifted);
  const w=record?replay(spec,record.commands,record.at):createBattle(spec);
  assert.equal(w.tick,0);
  assert.match(firstFight(w,w.ships[0],w.ships[1]).goal,i===1?/^脱离接战$/:/^击退快艇/);
  const shots=[];
  if(action==='retreat')assert.equal(order(w,[w.flag],'retreat'),'');
  for(let step=0;step<4000&&!w.outcome;step++){
   if(action==='fire'&&(w.rules<13||w.time>=(shots.length?24:15))&&firstFight(w,w.ships[0],w.ships[1])?.text.includes(w.rules>=13?'按 Q 瞄准海面':'左击')){
    assert.equal(order(w,[w.flag],'fire',w.rules>=13?{point:xy(w.ships[1],11)}:{target:w.ships[1].id}),'');
    shots.push(w.tick);
   }
   tick(w);
  }
  assert.ok(w.outcome);
  assert.equal(w.outcome.won,action==='fire'||i===1);
  assert.match(w.outcome.reason,/继续寻找白布箱/);
  if(action==='fire')assert.equal(shots.length,2);
  const before=c.memories.length;
  assert.equal(settle(c,w.outcome,w),'');
  assert.equal(c.memories.length,before+1);
  assert.equal(c.reportBattle.income,w.outcome.won?180:0);
  const after=completeVoyage(c);
  console.log(JSON.stringify({source:i,commands:record?.commands.length??0,action,shots,tick:w.tick,result:w.outcome.reason,reward:c.reportBattle.income,after}));
 }
}
function fromDesktop(){
 for(const k of ['enter','withdraw','save','backup','sail']){
  const out=JSON.parse(read(receipts,'m19-early-'+k+'.json'));
  const c=readSave(path.resolve(project,out.folder),'Saves/slot.0.json');
  assert.ok(c.reportBattle&&c.reportBattle.reason===out.result);
  console.log(JSON.stringify({desktop:k,...completeVoyage(c)}));
 }
}

if(mode==='--source')checkSource();
else if(mode==='--home')fromDesktop();
else if(mode==='--sail')fs.writeFileSync(base,serialized(newApproach()),{flag:'wx'});
else if(mode==='--verify')checkDesktop();
else throw Error('expected --sail, --verify, --source or --home');
