import test from 'node:test';
import assert from 'node:assert/strict';
import {range} from '../tools/pace-study.mjs';
import {drive} from '../src/game/voyage.js';
import {setPace} from '../src/game/cruisePace.js';
import {validateState} from '../src/game/campaign.js';
import {wingLine} from '../src/game/wingCalls.js';
import {paceMatch,enterMatch,drawMatch} from '../src/ui/paceRun.js';
import {status,wingMessage} from '../src/ui/seaWatch.js';
import {Voyage} from '../src/ui/voyage.js';

function ship(){
 const convoy=range(),{n,c,lead}=convoy;
 drive(n,2);
 for(let step=0;step<3200&&!convoy.call;step++)convoy.tick(.15,0);
 assert.equal(convoy.call?.cause,'pace');
 return Object.assign(Object.create(Voyage.prototype),{convoy,c,n,lead,mode:'bow',clock:20,
  a:{audio:{play(){}}},goal:()=>null,closest:()=>null,releaseMark(){}});
}
function advance(v,seconds){
 for(let i=0;i<Math.round(seconds/.15);i++){
  v.convoy.tick(.15,0);v.clock+=.15;paceMatch(v);
 }
}
function start(v){
 const m=paceMatch(v);assert.ok(m&&!m.active);
 v.waterWatch={ref:v.n.hold};enterMatch(v,m);paceMatch(v);
 return m;
}

test('僚舰 · 报告起因和归队，不让船长照读教程',()=>{
 const v=ship();
 for(const key of ['maeve','yan','lin','aziz',''])for(const drive of ['sail','screw','living','paddle','vector','twin']){
  const id=v.convoy.vessels[1].id;
  v.c.watch.posts[id].captain=key;v.convoy.info[1].drive=drive;
  for(const cause of ['pace','start','turn','wind']){
   const r={move:cause==='wind'?'upwind':'astern',cause,i:1};
   const line=wingLine(v,r),back=wingLine(v,{...r,move:'caught'});
   assert.equal(line,wingLine(v,r));
   for(const x of [line,back]){
    assert.ok(x.length>2&&x.length<=20,x);
    assert.doesNotMatch(x,/[A-Za-z0-9%]|点击|按键|小满|菱形/);
    if(drive!=='sail')assert.doesNotMatch(x,/帆/);
   }
   if(cause==='turn')assert.match(line,/弯|外圈/);
   if(cause==='wind'&&drive==='sail')assert.match(line,/风|偏/);
   assert.match(back,/跟上|追上/);
   assert.doesNotMatch(back,/让开|慢点|留点|太近/);
  }
 }
 assert.match(wingMessage(v,{i:1,move:'caught',gap:12,cause:'pace'}),/已归队/);
});

test('同行百米 · 不借迎风、转弯、起步、紧急避让或旧提示邀赛',()=>{
 const v=ship(),r=v.convoy.call;
 for(const cause of ['wind','start','turn',undefined]){
  v.convoy.call={...r,cause};assert.equal(paceMatch(v),null);
 }
 v.convoy.call=r;
 assert.equal(paceMatch(v,false),null);
 v.drill=true;assert.equal(paceMatch(v),null);v.drill=false;
 v.n.approach={stage:'helm'};assert.equal(paceMatch(v),null);v.n.approach=null;
 v.lead.drive='sail';assert.equal(paceMatch(v),null);v.lead.drive='paddle';
 const before=structuredClone(v.n);
 assert.ok(paceMatch(v));assert.equal(v.waterWatch,undefined);
 assert.deepEqual(v.n,before);
 v.clock+=25;assert.equal(paceMatch(v),null);
 assert.equal(paceMatch(v),null);
});

test('同行百米 · 真实驮鲸追雨燕，慢速和精调都能过，过快不计程',()=>{
 const scores=[];
 for(const power of [35,55,60,65,68]){
  const v=ship(),held=v.n.hold,m=start(v);
  if(power!==68)assert.ok(setPace(v.n,power));
  advance(v,25);
  assert.equal(v.n.hold,held);
  if(power>=65){
   assert.equal(m.phase,'losing');assert.equal(m.progress,0);
   setPace(v.n,55);advance(v,17);
  }else scores.push(m.seconds);
  assert.equal(m.phase,'win');
  assert.ok(m.gain>0&&m.progress===100);
  assert.notEqual(v.convoy.call?.move,'caught');
  assert.equal(v.n.seenCues.filter(id=>id==='pace-century').length,1);
  validateState(v.c);
  v.waterWatch=null;assert.equal(paceMatch(v),null);
  v.convoy.call={...v.convoy.call,at:v.n.time,until:v.n.time+9};
  assert.equal(paceMatch({...v,paceOffered:false}),null);
 }
 assert.ok(scores[0]>scores[1]&&scores[1]>scores[2]);
});

test('同行百米 · 停车、转弯与暂停不能刷进度，收起即退出',()=>{
 const v=ship(),m=start(v);
 setPace(v.n,55);advance(v,5);assert.ok(m.progress>0);
 const saved=m.progress;
 v.paused=true;paceMatch(v);assert.equal(m.progress,saved);
 v.paused=false;v.lead.h+=.5;paceMatch(v);assert.equal(m.progress,0);
 drive(v.n,0);advance(v,4);assert.equal(m.phase,'idle');
 v.waterWatch=null;assert.equal(paceMatch(v),null);
});

test('同行百米 · 在原舰队栏自愿点入，P 板再跑与退出，舰队不换船',t=>{
 const old=globalThis.document;
 function element(){
  return {children:[],dataset:{},style:{setProperty(){}},hidden:true,
   append(child){this.children.push(child);child.parentElement=this},
   insertBefore(child){this.append(child)},
   remove(){const p=this.parentElement;p.children=p.children.filter(x=>x!==this)},
   querySelectorAll(){return []},
   querySelector(key){
    if(key==='.paceAgain')return this.again??=element();
    return this.children.find(x=>key==='#'+x.id||key==='.'+x.className);
   }};
 }
 const nodes={stationNote:element(),paceDial:element(),waterWatch:element()};
 nodes.waterWatch.append(nodes.paceDial);
 globalThis.document={getElementById:id=>['navMini','passageNote','lessonLight'].includes(id)?null:nodes[id]??=element(),
  querySelector:()=>null,createElement:element};
 t.after(()=>{globalThis.document=old});
 const v=ship(),lead=v.lead;
 status(v);
 const btn=nodes.stationNote.querySelector('.paceInvite');
 assert.ok(btn);status(v);assert.equal(btn,nodes.stationNote.querySelector('.paceInvite'));
 btn.onclick();status(v);
 assert.equal(nodes.waterWatch.hidden,false);
 const slot=nodes.waterWatch.querySelector('#paceRun');
 assert.ok(slot);assert.match(slot.innerHTML,/同行百米/);
 v.action('pace','55');advance(v,15);
 drawMatch(v,v.paceRun);assert.match(slot.innerHTML,/再跑/);
 slot.again.onclick();assert.equal(v.paceRun.progress,0);
 assert.equal(lead,v.lead);assert.equal(v.n.cruiseMark,55);
 v.action('water');status(v);
 assert.equal(v.paceRun,null);assert.ok(!nodes.waterWatch.querySelector('#paceRun'));
});

test('抢到前头的雨燕 · 接赛立即收掉旧通话，全程静默，保留避让与归队消息',t=>{
 const v=ship(),r=v.convoy.call;
 const old=globalThis.document,stopped=[];
 const bubble={hidden:false},roster={querySelector(){return null}};
 globalThis.document={getElementById:id=>id==='wingBubble'?bubble:roster};
 t.after(()=>{globalThis.document=old});
 v.a.audio.stopSpeech=k=>stopped.push(k);
 v.a.audio.speak=k=>stopped.push(k);
 Object.assign(v,{talk:r,talkUntil:v.clock+7.5});
 v.placeCall();
 assert.match(roster.innerHTML,/等等我/);
 assert.doesNotMatch(roster.innerHTML,/阵位|\d+ 米/);
 start(v);bubble.hidden=false;
 v.placeCall();
 assert.equal(bubble.hidden,true);assert.equal(roster.innerHTML,'');
 assert.equal(v.talk,null);assert.equal(v.talkUntil,0);
 assert.deepEqual(stopped,[]);
 for(const move of ['left','caught']){
  v.talk={...r,move,urgent:move==='left'};v.talkUntil=v.clock+5;
  v.placeCall();assert.match(roster.innerHTML,move==='left'?/我往左/:/已归队/);
 }
});

test('不点邀请直接调速 · 倍速回位早于气泡结束时同步撤下，无自动降速或弹板',t=>{
 const v=ship(),r=v.convoy.call;
 const old=globalThis.document,roster={hidden:true,querySelector(){return null}};
 globalThis.document={getElementById:()=>roster};
 t.after(()=>{globalThis.document=old});
 Object.assign(v,{talk:r,talkUntil:v.clock+7.5,rate:16});
 assert.ok(paceMatch(v));
 v.placeCall();
 assert.equal(v.rate,16);assert.equal(v.n.gear,2);
 assert.ok(setPace(v.n,35));
 for(let i=0;i<710;i++){
  v.convoy.tick(.15,0);v.clock+=.15/16;
  if(i%12===0){paceMatch(v);v.placeCall()}
 }
 assert.ok(v.convoy.formation.worst<43);
 assert.ok(v.clock<27.5);
 assert.equal(v.talk,null);assert.equal(v.paceRun,null);assert.equal(roster.innerHTML,'');
 assert.ok(!v.waterWatch&&!v.n.seenCues?.includes('pace-century'));
 assert.equal(v.rate,16);
});
