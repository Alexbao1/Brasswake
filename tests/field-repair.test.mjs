import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,startCareer} from '../src/game/campaign.js';
import {Convoy,toggleAnchor} from '../src/game/voyage.js';
import {repairPrice,deposit} from '../src/game/company.js';
import {trainingOf} from '../src/game/deckCrew.js';
import {beginPatch,patchQuote,stepPatch,validPatch} from '../src/game/fieldRepair.js';
import {serialized,parseArchive} from '../src/ui/archive.js';

function ready(h=.55){
 const c=newCampaign();c.ships[0].health=h;
 return new Convoy(c);
}
function start(v){
 assert.equal(beginPatch(v),'');
 assert.equal(validPatch(v.c),true);
 return {...v.n.patch};
}
function advance(v,dt){
 v.n.time+=dt;
 return stepPatch(v,dt);
}
const read=c=>parseArchive(serialized(c));
const accounts=c=>structuredClone([c.credits,c.totalIncome,c.ledger,c.report,c.cargo,c.steel,c.cores]);

test('抢修报价列出实舰、目标、工时和银铢，报价、重复开工与倒计时不扣费',()=>{
 const v=ready(),{c,n}=v,flag=v.vessels[0];
 const before=structuredClone(c),q=patchQuote(v);
 assert.deepEqual(c,before);
 assert.equal(q.enabled,true);
 assert.ok(q.label.includes(flag.name)&&q.hint.includes(flag.name));
 assert.match(q.hint,/55% → 67%.*22 秒.*银铢/);
 const p=start(v);
 assert.ok(q.hint.includes(String(p.fee)));
 assert.equal(advance(v,5),'');
 assert.match(beginPatch(v),/已经/);
 assert.deepEqual(n.patch,{...p,elapsed:5});
 assert.match(patchQuote(v).label,/17 秒/);
 assert.equal(patchQuote(v).enabled,false);
 assert.deepEqual(accounts(c),accounts(before));
 assert.deepEqual(c.ships,before.ships);
});

test('只收本次少付的港修费加四分之一，保留龙骨损耗、造船物资、贵重货物和港修折扣',()=>{
 for(const discount of [false,true]){
  const v=ready(),{c,n}=v,flag=v.vessels[0];
  c.ports[0].built=discount;c.benefits.pardoned=discount;flag.fit[3]=+discount;
  flag.strain=7;
  deposit(c.cargo,'wood',3,204);deposit(c.cargo,'resin',2,187);
  const before=structuredClone(c),bill=repairPrice(c,flag),p=start(v);
  assert.equal(advance(v,p.total-.05),'');
  assert.equal(flag.health,p.from);
  const note=advance(v,.05),saving=bill-repairPrice(c,flag);
  assert.ok(note.includes(flag.name)&&note.includes(String(p.fee)));
  assert.equal(p.fee,Math.ceil(saving*1.25));
  assert.ok(p.fee>saving);
  assert.equal(c.credits,before.credits-p.fee);
  assert.equal(c.ledger[0].kind,'养护');
  assert.equal(c.ledger[0].delta,-p.fee);
  assert.equal(c.ledger.length,before.ledger.length+1);
  assert.equal(c.totalIncome,before.totalIncome);
  assert.deepEqual([c.cargo,c.steel,c.cores],[before.cargo,before.steel,before.cores]);
  assert.match(flag.history[0].msg,/抢修.*55%.*67%/);
  assert.equal(flag.strain,7);assert.equal(flag.health,.67);
  assert.equal(trainingOf(flag).repair,.02);
  assert.equal(n.patch,undefined);
  assert.deepEqual(c.ships.slice(1),before.ships.slice(1));
 }
});

test('没钱不能拿货抵工费，恰好够付可开工，完工前钱不够则停工',()=>{
 const v=ready(),{c,n}=v;
 deposit(c.cargo,'wood',10);deposit(c.cargo,'resin',5);
 c.credits=0;
 const before=structuredClone(c),q=patchQuote(v);
 assert.equal(q.enabled,false);
 assert.ok(q.label.includes(v.vessels[0].name));
 assert.match(q.hint,/还差/);assert.match(beginPatch(v),/还差/);
 assert.deepEqual(c,before);
 c.credits=1000;
 const p=start(v);c.credits=p.fee-1;
 assert.equal(validPatch(c),false);
 assert.equal(advance(v,p.total),'');
 assert.equal(n.patch,undefined);assert.equal(c.credits,p.fee-1);
 assert.deepEqual(c.ships,before.ships);
 c.credits=p.fee;
 assert.ok(advance(v,start(v).total));assert.equal(c.credits,0);
});

test('先救旗舰，再选停稳的最重损僚舰，开工后不因另一艘停稳而换船',()=>{
 const v=ready(.70),[flag,a,b]=v.vessels,{c,n}=v;
 const reserve=c.ships.find(s=>!c.fleet.includes(s.id));
 a.health=.49;b.health=.32;reserve.health=.18;
 let p=start(v);assert.equal(p.id,flag.id);
 assert.ok(advance(v,p.total));assert.equal(flag.health,.72);
 assert.equal(trainingOf(flag).repair,.02);
 assert.ok(patchQuote(v).label.includes(b.name));
 n.fleet[2].speed=-.3;n.fleet[2].anchored=false;
 p=start(v);assert.equal(p.id,a.id);
 n.fleet[2].speed=0;n.fleet[2].anchored=true;
 assert.equal(validPatch(c),true);
 assert.ok(advance(v,p.total).includes(a.name));
 assert.equal(a.health,.61);assert.equal(trainingOf(a).repair,.02);
 assert.equal(b.health,.32);assert.equal(trainingOf(b).repair,0);
 assert.equal(reserve.health,.18);assert.equal(trainingOf(reserve).repair,0);
 assert.ok(patchQuote(v).label.includes(b.name));
 c.routes.push({boat:b.id,guard:a.id});
 assert.equal(patchQuote(v).enabled,false);
});

test('单次最多恢复十二个百分点，海上封顶 72%，只差一点不能练班，反复维修不超过一成',()=>{
 for(const h of [1,.8,.72,0,-1,NaN,Infinity]){
  const v=ready(h);
  assert.equal(patchQuote(v).enabled,false);
  assert.ok(beginPatch(v));assert.equal(v.n.patch,undefined);
 }
 const small=ready(.711),a=start(small);
 assert.ok(advance(small,a.total));assert.equal(small.vessels[0].health,.72);
 assert.equal(small.vessels[0].hands,undefined);
 const v=ready(.14),flag=v.vessels[0];
 for(let i=0;i<5;i++){
  const p=start(v);
  assert.ok(p.to-p.from<=.12+1e-9);
  assert.ok(advance(v,p.total));
 }
 assert.equal(flag.health,.72);assert.equal(trainingOf(flag).repair,.1);
 assert.ok(beginPatch(v));assert.equal(patchQuote(v).enabled,false);
 flag.health=.48;
 assert.ok(advance(v,start(v).total));
 assert.equal(trainingOf(flag).repair,.1);
});

test('损管训练提高工速，费用、修复幅度和港修上限不变',()=>{
 const v=ready(),a=start(ready()),flag=v.vessels[0];
 flag.hands={seamanship:0,gunnery:0,repair:1000,signals:0,at:0,battle:0};
 const b=start(v);
 assert.equal(b.total,Math.ceil(a.total*10/1.3)/10);
 assert.equal(b.to,a.to);assert.equal(b.fee,a.fee);
 assert.ok(advance(v,b.total));assert.equal(trainingOf(flag).repair,1);
});

test('试航、缆绳、航行、甲板作业和接敌都不能开工，中途发生即停且不白拿经验',()=>{
 for(const interrupt of [
  v=>v.drill={},v=>v.n.exerciseFront={},v=>v.n.practiceShift=0,
  v=>v.n.underway=false,v=>v.n.lines=true,v=>v.n.path.push({x:1,z:1}),
  v=>v.n.anchor='drop',v=>v.n.gear=1,v=>v.lead.speed=-.25,
  v=>v.lead.anchored=false,v=>v.lead.warp=1,v=>v.lead.towing=true,
  v=>v.n.job={kind:'lift'},v=>v.c.battle={},v=>v.n.report={},
  v=>v.c.encounter={},v=>v.forced=0
 ]){
  const v=ready(),{c,n}=v,books=accounts(c),hulls=structuredClone(c.ships);
  const p=start(v);advance(v,p.total-.1);interrupt(v);
  assert.equal(advance(v,.1),'');
  assert.equal(n.patch,undefined);assert.ok(beginPatch(v));
  assert.equal(patchQuote(v).enabled,false);
  assert.deepEqual(c.ships,hulls);assert.deepEqual(accounts(c),books);
 }
 const v=ready();start(v);assert.equal(toggleAnchor(v.n),'');
 assert.equal(stepPatch(v,0),'');assert.equal(v.n.patch,undefined);
});

test('同一时刻重复调用、暂停、撤锚、回拨、跳过未施工时间和重伤都不能白修',()=>{
 for(const change of [
  v=>v.n.time--,v=>v.n.time+=12,v=>v.vessels[0].health=.45,v=>v.n.anchor='weigh',
  v=>v.n.patch.fee--,v=>v.n.patch.to=1,v=>v.n.patch.total=4
 ]){
  const v=ready(),{c,n}=v,books=accounts(c);
  start(v);advance(v,5);
  for(const dt of [0,NaN,Infinity,-1,2,5,40])assert.equal(stepPatch(v,dt),'');
  assert.equal(n.patch.elapsed,5);assert.equal(validPatch(c),true);
  change(v);assert.equal(validPatch(c),false);
  assert.equal(stepPatch(v,.05),'');assert.equal(n.patch,undefined);
  assert.equal(trainingOf(v.vessels[0]).repair,0);
  assert.deepEqual(accounts(c),books);
 }
});

test('老档无字段放行，新档拒绝伪造工时、价款、修幅、跨船、非有限数和附加字段',()=>{
 assert.equal(validPatch(newCampaign()),true);
 const v=ready(),{c}=v;
 assert.equal(validPatch(c),true);
 start(v);advance(v,7);
 const p=v.n.patch;
 for(const bad of [
  false,0,'',[],{},[p],{...p,at:100},{...p,elapsed:1},{...p,total:p.elapsed},
  {...p,total:NaN},{...p,id:3},{...p,id:'1'},{...p,to:.71},{...p,from:-1},
  {...p,fee:0},{...p,fee:p.fee-1},{...p,goods:{}},{...p,elapsed:Infinity}
 ]){
  const copy=structuredClone(c);copy.cruise.patch=bad;
  assert.equal(validPatch(copy),false);
 }
 assert.equal(validPatch(c),true);
});

test('中途归档续修与直接完工相同，完工后重开不再扣款、记舰历或发经验',()=>{
 const v=ready(),p=start(v);
 advance(v,5.15);
 const resume=new Convoy(read(v.c));
 assert.equal(validPatch(resume.c),true);
 assert.equal(patchQuote(resume).hint,patchQuote(v).hint);
 const remaining=p.total-5.15;
 assert.equal(advance(v,remaining),advance(resume,remaining));
 const snapshot=c=>[accounts(c),c.ships];
 assert.deepEqual(snapshot(resume.c),snapshot(v.c));
 const after=new Convoy(read(resume.c));
 assert.equal(advance(after,p.total),'');
 assert.deepEqual(snapshot(after.c),snapshot(v.c));
});

test('实航逐步作业，起锚立即清工，篡改工费拒读，读档前后领航与帆速随完好度一起恢复',()=>{
 const c=startCareer({seed:42,lead:'kite'});c.ships[0].health=.47;
 const v=new Convoy(c),p=start(v),speed=v.sailSpeed;
 v.step(5.15);
 const bad=structuredClone(c);bad.cruise.patch.fee=1;
 assert.throws(()=>read(bad),/海上|抢修/);
 const abort=new Convoy(read(c)),resume=new Convoy(read(c));
 assert.equal(toggleAnchor(abort.n),'');
 assert.equal(abort.n.patch,undefined);
 assert.equal(read(abort.c).credits,c.credits);
 abort.step(p.total);
 assert.equal(abort.vessels[0].health,.47);assert.equal(trainingOf(abort.vessels[0]).repair,0);
 for(const w of [v,resume]){
  w.step(16.7);
  assert.equal(w.sailSpeed,speed);assert.equal(w.vessels[0].health,.47);
  w.step(.2);
  assert.equal(w.n.patch,undefined);
  assert.ok(w.patchNote.includes(w.vessels[0].name));
  assert.equal(w.vessels[0].health,.59);assert.equal(trainingOf(w.vessels[0]).repair,.02);
  assert.ok(w.sailSpeed>speed);assert.equal(w.sailSpeed,w.cruise);
  assert.equal(new Convoy(read(w.c)).sailSpeed,w.sailSpeed);
 }
 assert.deepEqual(accounts(c),accounts(resume.c));
});
