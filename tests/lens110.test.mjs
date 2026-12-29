import test from 'node:test';
import assert from 'node:assert/strict';
import {angle} from '../src/math.js';
import {startCareer,engagePatrol} from '../src/game/campaign.js';
import {Voyage} from '../src/ui/voyage.js';
import {sheetOrigin} from '../src/game/paperLog.js';
import {plotSpace} from '../src/ui/paperScale.js';
import {bench} from '../qa/world/star110/bench.mjs';
import {meridianChapter} from '../src/game/meridianChapter.js';
import {Convoy} from '../src/game/voyage.js';
import {patrolPose,targetOf} from '../src/game/pilotage.js';
import {BattleTools} from '../src/ui/battleTools.js';
import {createBattle} from '../src/sim/battle.js';

import {drawGlass,openGlass,closeGlass,glassAim,shootGlass,pointGlass,adjustGlass} from '../src/ui/skyGlass.js';
import {skyRule} from '../src/game/skyLines.js';
import {parseArchive,serialized} from '../src/ui/archive.js';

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

// Reuse the two canvas surfaces from the plotting tests. Drop their
// internal listeners first so only production entry points can commit.
function bridge(t,v,readOnly=false){
 const b=bench(v.n,skyRule,{readOnly});
 b.release();t.after(()=>b.dispose());
 const nodes=new Map();
 document.getElementById=id=>{
  if(id==='northCard')return null;
  if(!nodes.has(id)){
   const node=Object.assign(document.createElement('canvas'),{width:1200,height:800,
    classList:{add(){},remove(){},toggle(){}},style:{},dataset:{},isConnected:true,
    closest(){return null},replaceChildren(){},querySelector:k=>k==='#crossDesk'?b.desk:null});
   nodes.set(id,node);
  }
  return nodes.get(id);
 };
 return b;
}
function transfer(b,plate){
 for(const [i,p] of plate.pair.entries())b.type(i,skyRule.read(p.alt).match(/\d+/g));
}
function tap(b,p){
 const [x,y]=plotSpace(b.sheet).at(p);
 b.tap(b.sheet,x/b.sheet.width,y/b.sheet.height);
}
function print(v){
 openGlass(v);align(v);openGlass(v,true);align(v);
 return v.n.ember.prints.at(-1);
}
function eye(){
 const v=Object.assign(Object.create(Voyage.prototype),watch(meridianChapter),
  {panel:'',method:'course',sheet:0,keys:new Set()});
 delete v.resetInput;
 v.view.canvas={style:{}};
 return v;
}
const key=code=>({code,preventDefault(){}});

test('双角印片到纸图 · M 清掉舵键，不吸附，落笔清掉旧尺脚，船位不动，读档再量',t=>{
 const v=eye(),{n}=v,b=bridge(t,v);
 const hull=structuredClone(v.lead),plot=structuredClone(n.plot);
 const plate=print(v);
 v.chartDraft().foot={x:1,z:2};
 v.keys.add('KeyA');v.keydown(key('KeyM'));
 assert.equal(v.keys.size,0);assert.equal(v.panel,'cross');assert.ok(!v.instrument);
 assert.match(document.getElementById('navPanel').innerHTML,/crossDesk/);
 b.key('Space');b.key('Enter');
 v.action('ahead');assert.equal(n.gear,0);
 tap(b,{x:0,z:0});assert.equal(v.panel,'cross');assert.deepEqual(n.plot,plot);
 transfer(b,plate);
 const wrong={x:559.255,z:-777.251};
 tap(b,wrong);
 assert.equal(v.panel,'map');assert.equal(v.letter,false);
 assert.equal(v.divider,null);assert.equal(v.chartDraft().foot,null);
 assert.ok(Math.hypot(sheetOrigin(n).x-wrong.x,sheetOrigin(n).z-wrong.z)<1e-6);
 assert.equal(n.plot.x,sheetOrigin(n).x);assert.equal(n.plot.z,sheetOrigin(n).z);
 assert.deepEqual(v.lead,hull);assert.equal(n.ember.left,2);
 const copy=parseArchive(v.a.saved).cruise;
 assert.deepEqual(sheetOrigin(copy),sheetOrigin(n));assert.deepEqual(copy.ember,n.ember);
 assert.ok([...b.listeners.values()].every(set=>!set.size));
 v.action('cross');b.key('Escape');
 assert.equal(v.panel,'map');assert.deepEqual(n.ember,copy.ember);
});

test('甲板上的海图也能翻到旧片 · 一分钟后重新落笔不冲销后来的推算',t=>{
 const v=eye(),{n}=v,b=bridge(t,v);
 const old=print(v);closeGlass(v);
 n.time+=64;
 print(v);v.awayStep={};v.action('cross');assert.equal(v.panel,'cross');
 b.fire('click','prev');transfer(b,old);
 const plot=structuredClone(n.plot);
 tap(b,{x:7312,z:-4005});
 assert.equal(v.panel,'map');assert.ok(v.awayStep);assert.ok(Math.abs(n.ember.pencil.x-7312)<1e-6);
 assert.deepEqual(n.plot,plot);assert.equal(n.ember.left,1);
 v.action('cross');v.keydown(key('KeyM'));assert.equal(v.panel,'map');
 v.action('cross');b.key('KeyM');assert.equal(v.panel,'map');
});

test('实战印片经 M 到战时海图 · 试画与翻回不能改航次，收起后复原开战时钟',tc=>{
 const v=watch(null),{n,c}=v;
 const b=bridge(tc,v,true);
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
 key('KeyM');assert.equal(t.mode,'map');assert.ok(d.paused);
 t.navAction('cross');assert.ok(t.cross);assert.match(document.getElementById('navPanel').innerHTML,/data-readonly="true"/);
 const before=structuredClone(c);
 transfer(b,n.ember.prints[0]);tap(b,{x:1414,z:516});
 assert.ok(t.cross);assert.equal(n.ember.pencil,undefined);
 b.key('KeyM');assert.equal(t.mode,'map');assert.ok(!t.cross);assert.ok(d.paused);
 assert.deepEqual(c,before);assert.equal(w.tick,0);
 key('Escape');assert.ok(!t.active);assert.equal(d.paused,false);
});
