import test from 'node:test';
import assert from 'node:assert/strict';
import {angle,D,dist} from '../src/math.js';
import {startCareer,moor,newCampaign,validateState} from '../src/game/campaign.js';
import {Convoy,holdCourse,drive,toggleAnchor,targetOf,radius,brake,startSalvage} from '../src/game/voyage.js';
import {FOUNDERS} from '../src/game/founder.js';
import {learnPhase,suggestReentry,watchLesson,tackTrial,firstBearing,offsetError,salvageStep,passByCrates} from '../src/game/sailLesson.js';
import {watchSnapshot} from '../src/game/captains.js';
import {hoist,lowerFlag,flagState} from '../src/game/seaOrders.js';
import {NOTE_LIMIT,hailSalvors,takeOnPartner,postPartner,placePartner,bypassLesson} from '../src/game/firstRun.js';
import {daylightLine} from '../src/game/openingPassage.js';
import {firstWatch} from '../src/ui/firstWatch.js';

const resume=c=>{const copy=structuredClone(c);validateState(copy);return copy};
for(const lead of FOUNDERS)test('玩家首航／'+lead+' 单船找到货物，接船后通过信号执行阵位',()=>{
 let c=startCareer({lead,seed:32,name:'拾潮'});
 let convoy=new Convoy(c);
 const {n,lead:l}=convoy;
 assert.deepEqual(c.fleet,[1]);assert.deepEqual(c.watch.names,['yan']);
 assert.equal(c.ships.length,1);assert.equal(c.ships[0].id,1);
 assert.equal(c.log.some(e=>JSON.stringify(e).includes('梅芙')),false);
 assert.equal(hailSalvors(c),false);
 assert.equal(learnPhase(c),'letter');
 const p=targetOf(c,'c0');
 holdCourse(n,firstBearing);assert.equal(toggleAnchor(n),'');convoy.step(4);
 assert.equal(drive(n,2),'');
 let seen=false;
 for(let sec=0;sec<350;sec++){
  convoy.step(1);
  if(n.survey.finds.includes(0))seen=true;
  if(seen&&dist(l,p)<105&&n.gear)brake(n);
  if(!n.gear&&Math.abs(l.speed)<1)break;
 }
 assert.ok(seen&&dist(l,p)<=radius(p));
 assert.equal(toggleAnchor(n),'');convoy.step(5);
 assert.equal(startSalvage(c,0),'');
 assert.equal(n.job.label,lead==='winch'?'吊臂起货':'人力划艇');
 assert.equal(hailSalvors(c),false);
 convoy.step(n.job.total+1);
 watchLesson(convoy);assert.equal(learnPhase(c),'');assert.equal(suggestReentry(resume(c)),'review');
 assert.equal(hailSalvors(c),false);
 assert.equal(takeOnPartner(c),null);
 assert.equal(c.firstRun.v,2);assert.deepEqual(resume(c).fleet,[1]);
 assert.ok(moor(c,1));assert.deepEqual(c.fleet,[1]);
 const port=resume(c); // Independent mooring fixture at the home buoy after real salvage.
 Object.assign(port.cruise.fleet[0],targetOf(port,'p0'));
 port.cruise.fleet[0].id=1;
 assert.equal(moor(port,0),'');assert.equal(port.firstRun.crew,'post');
 assert.equal(port.ships.length,2);assert.deepEqual(port.watch.names,['yan','maeve']);
 const second=new Convoy(port);assert.equal(second.n.fleet.length,2);resume(port);
 assert.equal(moor(port,0),'');assert.equal(port.ships.length,2);
 c.firstRun.v=1; // Continue a saved legacy invitation independently of the new branch.
 assert.ok(hailSalvors(c));
 assert.equal(hailSalvors(c),false);
 c=resume(c);const pos=structuredClone(c.cruise.fleet[0]);
 const log=structuredClone(c.cruise.plot),at=c.cruise.time;
 const b=takeOnPartner(c);
 assert.equal(b.name,'拾潮艇');assert.equal(b.mount,1);assert.equal(b.drivetrain,'sail');
 assert.equal(takeOnPartner(c),null);
 assert.deepEqual(c.fleet,[1,4]);assert.equal(new Set(c.collection).size,c.collection.length);
 assert.equal(c.watch.posts[b.id].captain,'maeve');
 convoy=new Convoy(c);assert.deepEqual(convoy.lead,pos);assert.equal(c.cruise.time,at);
 assert.deepEqual(c.cruise.plot,log);
 assert.ok(dist(convoy.lead,c.cruise.fleet[1])>90);
 const side=structuredClone(c.cruise.fleet[1]);
 assert.equal(postPartner(c,'focus'),false);assert.ok(postPartner(c,'rear'));
 assert.equal(watchSnapshot(c).posts[0].tactic,'rear');
 assert.equal(placePartner(c,40),false);assert.ok(placePartner(c,49));
 assert.deepEqual(c.cruise.fleet[1],side);
 assert.equal(c.cruise.form,'screen');assert.equal(hoist(c,'custom'),'');
 assert.ok(lowerFlag(c.cruise));
 c=resume(c);convoy=new Convoy(c);convoy.step(7);
 assert.ok(flagState(c.cruise).execute);assert.equal(lowerFlag(c.cruise),'');
 assert.equal(c.cruise.custom[4],49);assert.equal(c.cruise.form,'custom');
 assert.ok(dist(c.cruise.fleet[1],side)<5,'落旗前没有位移');
 assert.equal(c.cargo.grain.q,12);resume(c);
});

// Follow only what appears on the watch card. Never threshold the ship's
// true distance here; doing so previously hid a stop-and-restart loop.
for(const lead of FOUNDERS)test('照首航提示减帆一次靠稳／'+lead,()=>{
 for(const reaction of [.35,1,2.5,5]){
  const c=startCareer({lead,seed:32}),convoy=new Convoy(c),{n}=convoy,box=targetOf(c,'c0');
  holdCourse(n,firstBearing);toggleAnchor(n);convoy.step(4);
  drive(n,1);convoy.step(2);drive(n,2);
  const orders=[];
  for(let t=0;t<360;t+=reaction){
   convoy.step(reaction);
   if(!n.survey.finds.includes(0))continue;
   const step=salvageStep(n,box);
   if(step==='watch')assert.equal(passByCrates(n,box),'alongside');
   if(['chain','watch','coast'].includes(step))continue;
   orders.push(step);
   if(step==='reef')assert.equal(drive(n,n.gear-1),'');
   else if(step==='stop')brake(n);
   else if(step==='anchor')assert.equal(toggleAnchor(n),'');
   else if(step==='lift'){assert.equal(startSalvage(c,0),'');break}
   else assert.fail(orders.join('/'));
  }
  assert.deepEqual(orders,['reef','stop','anchor','lift']);
  assert.equal(salvageStep(n,box),'working');
  assert.ok(dist(convoy.lead,box)<=radius(box));
 }
});
test('从打捞转到货单，舱里有麦子才提卖货，收据到手不再催人启程',()=>{
 const c=startCareer({lead:'kite',seed:32}),{n,lead}=new Convoy(c),v={c,n,lead};
 assert.equal(firstWatch(v).q.id,'start');
 n.collected.push(0);
 const blank=firstWatch(v).q;
 assert.equal(blank.id,'paper');
 assert.match(blank.text,/赤炉港/);
 assert.doesNotMatch(blank.text,/麦子|卖/);
 c.cargo.grain={q:12,cost:0};
 const laden=firstWatch(v).q;
 assert.match(laden.text,/麦子.*赤炉港.*卖/);
 assert.equal(laden.cue.key,'M');
 assert.equal(laden.cue.target,'map');
 const chosen=firstWatch(v,null,null,false).q;
 assert.deepEqual(chosen.cue,{key:'',label:'航次日志',target:'letter'});
 assert.equal(n.passage.pin==null,true);
 n.receipt={};assert.equal(firstWatch(v),null);
});
test('守一条航向不能自动追货，目视时判断左右，近雾和未发现时不泄露方位',()=>{
 const c=startCareer({lead:'kite',seed:32}),convoy=new Convoy(c);
 const {n,lead}=convoy,box=targetOf(c,'c0');
 holdCourse(n,firstBearing);toggleAnchor(n);convoy.step(4);drive(n,2);
 for(let i=0;i<340&&!n.survey.finds.includes(0);i++)convoy.step(1);
 assert.ok(dist(lead,box)>215&&dist(lead,box)<=410);
 const bearing=Math.atan2(box.z-lead.z,box.x-lead.x);
 assert.equal(passByCrates(n,box),'alongside');
 assert.equal(passByCrates(n,box,true),'');
 assert.equal(passByCrates({...n,survey:{finds:[]}},box),'');
 assert.equal(passByCrates({...n,path:[box]},box),'');
 for(const [turn,expected] of [[-28,'right'],[28,'left'],[180,'past'],[0,'alongside']]){
  const hold=angle(bearing+turn*D);
  assert.equal(passByCrates({...n,hold},box),expected);
  assert.equal(passByCrates({...n,hold:null,fleet:[{...lead,h:hold}]},box),expected);
 }
 assert.equal(n.hold,firstBearing);
});

test('旧档不会再发船，取消教学仍能通过靠港入队',()=>{
 const old=newCampaign({founder:{}});new Convoy(old);
 assert.equal(moor(old,0),'');assert.equal(old.ships.length,2);
 assert.ok(!old.firstRun);resume(old);
 const c=startCareer({bonus:true});new Convoy(c);bypassLesson(c);
 assert.ok(moor(c,1));assert.equal(c.ships.length,1);
 assert.equal(moor(c,0),'');assert.equal(c.ships.length,2);
 assert.equal(c.firstRun.crew,'done');new Convoy(c);assert.equal(moor(c,0),'');
 assert.equal(c.ships.length,2);resume(c);
});
test('换舷必须走到风的两侧。方位题接受正常绕圈但不接受反向',()=>{
 for(const k of ['left','right']){
  let t=tackTrial();assert.equal(t.drive,0);
  for(let i=0;i<2;i++)t=tackTrial(t,k);
  assert.equal(t.drive,0);assert.equal(t.first,0);
  for(let i=0;i<2;i++)t=tackTrial(t,k);
  assert.ok(t.first);assert.ok(t.drive>.6);assert.equal(t.done,false);
  const cross=tackTrial(t,'tack');assert.ok(cross.degrees*t.degrees<0&&cross.done);
 }
 const slip={fisher:true,course:daylightLine};
 assert.equal(offsetError({slip,trim:0}),11);
 assert.equal(offsetError({slip,trim:-11*D}),22);
 assert.equal(offsetError({slip,trim:angle(371*D)}),0);
});
test('手记和首航里程碑随档，损坏或伪造的记录被拦截',()=>{
 const c=startCareer();c.notebook='麦子 <b>五箱</b>\n正东 09:31';
 assert.equal(resume(c).notebook,c.notebook);
 for(const notebook of [false,'海'.repeat(NOTE_LIMIT+1),{}])assert.throws(()=>resume({...c,notebook}));
 for(const p of [{crew:'reply'},{ship:4},{lesson:'invalid'}])assert.throws(()=>resume({...c,firstRun:{...c.firstRun,...p}}));
});
