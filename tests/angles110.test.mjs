import test from 'node:test';
import assert from 'node:assert/strict';
import {D,angle} from '../src/math.js';
import {startCareer,engagePatrol} from '../src/game/campaign.js';
import {meridianChapter} from '../src/game/meridianChapter.js';
import {Convoy} from '../src/game/voyage.js';
import {patrolPose,targetOf} from '../src/game/pilotage.js';
import {BattleTools} from '../src/ui/battleTools.js';
import {createBattle} from '../src/sim/battle.js';
import {receiptCard,plotNote} from '../src/ui/paperPosition.js';
import {drawGlass,openGlass,closeGlass,glassAim,shootGlass,pointGlass,adjustGlass} from '../src/ui/skyGlass.js';
import {markOrigin,sheetOrigin} from '../src/game/paperLog.js';
import {skyRule} from '../src/game/skyLines.js';
import {parseArchive,serialized} from '../src/ui/archive.js';
import {seaMap} from '../src/ui/seaChart.js';

// Only canvas paint, the display and the camera projection are sinks.
// The ring and reflected index compute their real input tolerances.
function terminal(job){
 const prev=Object.getOwnPropertyDescriptor(globalThis,'document');
 const elements=new Map();
 const node=id=>{
  if(id==='northCard')return null;
  if(!elements.has(id))elements.set(id,{classList:{toggle(){},remove(){},add(){}},dataset:{},isConnected:true,
   closest(){return null},replaceChildren(){},innerHTML:'',textContent:'',style:{},disabled:false});
  return elements.get(id);
 };
 globalThis.document={getElementById:node};
 try{return job(node)}finally{if(prev)Object.defineProperty(globalThis,'document',prev);else delete globalThis.document}
}
const ink=new Proxy({createLinearGradient:()=>({addColorStop(){}}),measureText:()=>({width:10})},{get:(o,k)=>o[k]??(()=>{})});
function watch(pack){
 const c=startCareer({seed:47,lead:'kite',pack,emberKit:true});
 const convoy=new Convoy(c),{n,lead}=convoy;c.firstRun.lesson='skip';
 const a={c,W:1440,H:900,scale:1,say(msg){this.msg=msg},persist(){this.saved=serialized(c)},audio:{play(){}}};
 const view={camera:{position:{x:lead.x,y:12,z:lead.z},fov:54},ocean:{useEmberLens(b){this.glass=b}}};
 return {a,c,lead,n,view,convoy,mode:'pilot',look:0,tilt:0,ctx:ink,releaseMark(){},resetInput(){},
  project(){return {visible:true,y:450}}};
}
function align(v,trigger=()=>shootGlass(v)){
 let q=v.instrument;assert.ok(q,v.a.msg);
 const redraw=()=>{const aim=glassAim(v);v.gaze=aim.angle;v.elevation=aim.tilt;drawGlass(v)};
 const {bearing,altitude}=q.line;
 pointGlass(v,angle(bearing-q.yaw)/.0035,(q.pitch-altitude)/.0035);
 redraw();assert.ok(q.ready,q.line.name);trigger();assert.ok(!q.inspect);
 adjustGlass(v,2);redraw();trigger();assert.ok(!q.fix);assert.equal(q,v.instrument);
 adjustGlass(v,-2);redraw();trigger();
}
test('故事和自由航行 · 实际转环、调盘、重选和取消，合印一次才扣片，海图不替玩家点位',()=>terminal(node=>{
 for(const pack of [meridianChapter,null]){
  const v=watch(pack),{n}=v;
  markOrigin(n,{x:830.257,z:270.994});
  const origin=sheetOrigin(n),hull=structuredClone(v.lead),plot=structuredClone(n.plot);
  openGlass(v);align(v);assert.ok(v.instrument.first);assert.equal(n.ember.left,3);closeGlass(v);
  assert.equal(v.view.ocean.glass,false);assert.equal(n.ember.prints.length,0);
  for(let i=0;i<3;i++){
   n.time+=2;
   openGlass(v);const time=n.time;align(v);const first=v.instrument.first;
   assert.ok(first);assert.equal(n.ember.left,3-i);
   openGlass(v,true);assert.equal(v.instrument.first,first);
   align(v);
   assert.equal(n.ember.left,2-i);
   const plate=n.ember.prints.at(-1);assert.equal(plate.at,time);
   assert.notEqual(plate.pair[0].body,plate.pair[1].body);
   assert.match(node('glassDesk').innerHTML,/nav:cross/);
   for(const p of plate.pair)assert.ok(receiptCard(n).includes(skyRule.read(p.alt)));
   assert.equal(n.time,time);assert.equal(sheetOrigin(n),origin);assert.deepEqual(v.lead,hull);assert.deepEqual(n.plot,plot);
   assert.deepEqual(parseArchive(v.a.saved).cruise.ember,n.ember);closeGlass(v);
  }
  openGlass(v);assert.ok(!v.instrument);assert.match(v.a.msg,/没烬膜/);
  assert.match(plotNote(n),/nav:cross/);
  assert.match(seaMap(v.c),/nav:cross/);
  assert.match(seaMap(v.c,'course',true,false,null,true),/nav:cross/);
  const print=receiptCard(n);n.fleet=new Proxy([],{get(){throw Error('实船泄露')}});
  assert.equal(receiptCard(n),print);
 }
}));
test('实海战中双角保存在航次而非战报，N 选择第二颗后相机仍指向新镜，收镜撤滤光并恢复暂停状态',()=>terminal(()=>{
 const v=watch(null),{n,c}=v;
 const p=patrolPose(targetOf(c,'e0'),1);
 Object.assign(v.lead,{x:p.x-280,z:p.z,h:-Math.PI/2,anchored:false});
 Object.assign(n,{gear:0,anchor:'up',chain:0,guide:false,viewMode:'pilot'});
 n.seen[0]=n.time;
 assert.equal(engagePatrol(c,0,false,'fire'),'');
 const spec=c.battle.spec,w=createBattle(spec);
 const d={a:v.a,w,spec,mode:'pilot',look:0,tilt:0,lead:w.ships[0],view:v.view,hud:{c:ink,project:v.project},
  paused:false,resetInput(){},closeMap(){},bridge:true};
 const t=new BattleTools(d),key=code=>t.key({code,preventDefault(){}});
 key('KeyR');assert.ok(d.paused);assert.ok(t.desk.instrument);
 align(t.desk,()=>key('Enter'));assert.equal(d.instrument,t.desk.instrument);assert.equal(n.ember.left,3);
 key('KeyN');assert.equal(d.instrument,t.desk.instrument);assert.ok(d.instrument.first);
 align(t.desk,()=>key('Enter'));assert.ok(d.instrument.fix);
 assert.equal(n.ember.left,2);assert.equal(n.ember.prints[0].combat,true);
 assert.deepEqual(parseArchive(v.a.saved).cruise.ember,n.ember);
 key('Escape');assert.equal(d.view.ocean.glass,false);assert.equal(d.paused,false);
 assert.ok(!c.battle.observation);assert.equal(w.tick,0);
 d.paused=true;key('KeyR');key('Escape');assert.equal(d.paused,true);
}));
