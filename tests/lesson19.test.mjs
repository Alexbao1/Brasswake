import test from 'node:test';
import assert from 'node:assert/strict';
import {startCareer,moor} from '../src/game/campaign.js';
import {Convoy,holdCourse,drive,toggleAnchor,targetOf,brake,startSalvage} from '../src/game/voyage.js';
import {firstBearing,salvageStep} from '../src/game/sailLesson.js';
import {firstWatch} from '../src/ui/firstWatch.js';
import {teachNow,runLesson,meetCrew,lessonKeys,lessonLocksHelm,blockedDuringLesson,guidingToCrates} from '../src/ui/firstSail.js';

function setup(bay=true){
 const c=startCareer({lead:'freight',seed:32}),convoy=new Convoy(c),{lead,n}=convoy;
 if(bay){
  c.story={pack:'meridian-v1',at:'t_bill',flags:{}};
  c.tide={v:1,lifted:false,paid:false,sight:'',duel:''};
  n.passage.bay=true;
 }
 return {c,n,convoy,lead,a:{options:{},persist(){},audio:{play(){}}},resetInput(){},goal:()=>targetOf(c,'c0')};
}
function card(v,cmd){
 const host={dataset:{}},root={classList:{toggle(){}},dataset:{},querySelector:()=>null};
 const old=globalThis.document;
 try{
  globalThis.document={getElementById:id=>id==='firstSail'?host:root};
  if(cmd)runLesson(v,cmd);else teachNow(v);
  return host.hidden?'':host.innerHTML;
 }finally{
  if(old)globalThis.document=old;else delete globalThis.document;
 }
}
test('驮鲸纯帆从锚地到稳锚打捞，拿日志后放行，白鲸湾停靠才接船',()=>{
 const v=setup(),{c,n,lead,convoy}=v,box=v.goal();
 assert.equal(lead.drive,'sail');
 assert.match(card(v),/白布箱.*日志.*114°/s);
 assert.doesNotMatch(card(v),/老许|赤炉港|梅芙/);
 assert.ok(!blockedDuringLesson(v,'lock'));
 holdCourse(n,firstBearing);assert.match(card(v),/纸船/);
 for(let i=0;i<6&&!v.practice.first;i++)card(v,'right');
 assert.match(card(v,'tack'),/收起纸船/);
 assert.match(card(v,'continue'),/起锚/);
 toggleAnchor(n);convoy.step(4);assert.match(card(v),/展帆/);
 drive(n,1);convoy.step(2);drive(n,2);
 const seeking=card(v);
 assert.match(seeking,/寻找白布箱.*nav:mentor:skip/s);
 assert.doesNotMatch(seeking,/<footer>|暂停|视角|手记/);
 const orders=[];
 for(let i=0;i<360;i++){
  convoy.step(1);
  if(!n.survey.finds.includes(0))continue;
  const phase=salvageStep(n,box);
  if(['watch','coast','chain'].includes(phase))continue;
  const text=card(v);
  assert.doesNotMatch(text,/梅芙|赤炉港|麦子/);
  orders.push(phase);
  if(phase==='reef')drive(n,1);
  else if(phase==='stop')brake(n);
  else if(phase==='anchor')toggleAnchor(n);
  else if(phase==='lift'){
   assert.equal(meetCrew(v,true),false);
   assert.match(text,/F.*打捞/s);assert.equal(startSalvage(c,0),'');break;
  }else assert.fail(phase);
 }
 assert.deepEqual(orders,['reef','stop','anchor','lift']);
 const working=card(v);assert.ok(working.includes(n.job.label));assert.match(working,/\d+ 秒/);convoy.step(n.job.total+1);
 assert.ok(n.collected.includes(0));
 // The frozen 1.8 simulation has no tide writer.
 c.tide.lifted=true;
 assert.equal(card(v),'');assert.equal(c.firstRun.crew,'away');
 assert.equal(meetCrew(v),false);assert.equal(c.fleet.length,1);
 assert.match(firstWatch(v,{key:'p0'}).q.text,/两根断桥柱/);
 assert.equal(firstWatch(v).q.cue.label,'辨灯 · 可选');
 assert.ok(!lessonLocksHelm(v));
 // Start the independent mooring check at the home buoy.
 Object.assign(lead,targetOf(c,'p0'),{id:1});
 assert.equal(moor(c,0),'');c.tide.paid=true;
 assert.equal(c.firstRun.crew,'post');assert.equal(c.fleet.length,2);
 const next=new Convoy(c);
 assert.match(card({...v,convoy:next,n:next.n,lead:next.lead}),/梅芙.*遇敌分工.*nav:mentor:/s);
});
test('离课、遇敌、返航、观灯和走甲板均不占键，旧课状态也不倒灌',()=>{
 const v=setup(),{c,n}=v;
 c.firstRun.lesson='skip';n.guide=false;
 assert.equal(firstWatch(v),null);assert.equal(card(v),'');
 n.guide=true;c.tide.lifted=true;c.firstRun.lesson='wind';
 assert.ok(!lessonLocksHelm(v));assert.equal(lessonKeys(v,{code:'KeyD'}),false);
 for(const a of ['walk','anchor','contact','port','fire','sight'])assert.equal(blockedDuringLesson(v,a),false);
 for(const key of ['foot','scope','instrument','panel','photo']){
  v[key]=true;assert.equal(firstWatch(v),null);v[key]=null;
 }
 v.convoy.threat=true;assert.equal(firstWatch(v),null);v.convoy.threat=false;
 assert.equal(firstWatch(v,null,{key:'e0'}),null);
 n.anchor='up';assert.equal(firstWatch(v),null);n.anchor='down';
 n.seenCues=['bayPosts'];assert.equal(firstWatch(v),null);
 n.seenCues=[];c.tide.sight='yellow';assert.equal(firstWatch(v),null);
 n.route='c0';c.firstRun.lesson='lift';assert.equal(guidingToCrates(v),false);
});
test('旧生涯仍有渔船口信、货单和赤炉港，保留原引导',()=>{
 const v=setup(false);
 assert.match(card(v),/老许/);
 v.teaching=false;assert.equal(firstWatch(v).q.id,'start');
 v.n.collected.push(0);assert.match(firstWatch(v).q.text,/赤炉港.*货单/);
});
