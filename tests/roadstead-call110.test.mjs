import test from 'node:test';
import assert from 'node:assert/strict';
import {dist,D} from '../src/math.js';
import {startCareer} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {Voyage} from '../src/ui/voyage.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {supplyAt,takeFilms,leaveSupply,sightSupply} from '../src/game/roadsteadCall.js';
import {supplyCue,islandWatch} from '../src/ui/roadsteadCall.js';
import {roadsteads} from '../src/game/world/roadsteads.js';
import {starMenu,reading,doublePrint} from '../src/game/skyLines.js';
import {instruments,sightLine} from '../src/game/sextant.js';
import {openGlass,shootGlass} from '../src/ui/skyGlass.js';
import {expose} from '../src/game/emberLens.js';
import {paceWatch} from '../src/ui/cruisePace.js';
import {openWaterScale} from '../src/game/world/bluewater.js';

function spend(n){
 const a=starMenu(n,'fair',null)[0],b=starMenu(n,'fair',null,a)[0];
 assert.ok(expose(n.ember,doublePrint(n,reading(a,a.altitude/D),reading(b,b.altitude/D))));
 n.time++;
}
function coast(s){
 const c=startCareer({lead:'freight',bonus:true,seed:47,emberKit:true}),v=new Convoy(c);
 c.firstRun.lesson="skip";
 Object.assign(v.lead,{x:s.x,z:s.z,speed:0,anchored:true});
 Object.assign(v.n,{anchor:'down',gear:0,lines:false});
 for(let i=0;i<3;i++)spend(v.n);
 return v;
}
const saved=c=>new Convoy(parseArchive(serialized(c)));
function hud(v){
 const a={c:v.c,options:{},audio:{play(){}},saved:0,persist(){this.saved++},say(text){this.msg=text}};
 return Object.assign(Object.create(Voyage.prototype),{a,convoy:v,lead:v.lead,c:v.c,n:v.n,objects:[],view:{},mode:'pilot',rate:1,
  closest:()=>null,goal:()=>null,releaseMark(){},resetInput(){}});
}

test('十二座海岛 · 锚圈内稳泊 F 或按钮只补烬膜，保留航次和原始记录，读档不能在原处重复领',()=>{
 for(const [i,s] of roadsteads.entries()){
  const v=coast(s),{c,n}=v,old=structuredClone(c),ui=hud(v);
  assert.equal(supplyAt(n),s);
  assert.match(supplyCue(ui,null).actions,/nav:supply:r/);
  assert.equal(supplyCue(ui,{kind:'enemy'}),null);
  if(i%2)ui.action('supply',s.id);else ui.action('use');
  assert.equal(ui.a.saved,1,ui.a.msg);
  assert.equal(n.ember.left,3);assert.equal(n.ember.call,s.id);
  old.cruise.ember.call=s.id;old.cruise.ember.left=3;
  assert.deepEqual(c,old);
  const r=saved(c);spend(r.n);
  assert.equal(takeFilms(r,s.id).error,'已靠泊');
  assert.equal(r.n.ember.left,2);
  r.lead.z+=s.reach+341;leaveSupply(r.n);
  r.lead.z=s.z;
  assert.equal(takeFilms(r,s.id).count,1);
 }
});

test('圈缘按港实值，提前靠泊、忙碌、战时、错港及高速不能补给，存档拒收伪造的到访编号',()=>{
 for(const s of roadsteads){
  const v=coast(s),{lead,n}=v;
  assert.ok(takeFilms(v,'p1').error);
  lead.x=s.x+s.reach+.01;assert.ok(takeFilms(v,s.id).error);
  lead.x=s.x+s.reach-.01;
  for(const o of [{anchor:'up'},{anchor:'drop'},{job:{}},{patch:{}},{report:{}},{detail:{}},{signal:{}},{lines:true}]){
   const keep={...n};Object.assign(n,o);assert.ok(takeFilms(v,s.id).error);
   for(const k in o)if(k in keep)n[k]=keep[k];else delete n[k];
  }
  v.contact={};assert.ok(takeFilms(v,s.id).error);v.contact=null;
  lead.speed=.25;assert.ok(takeFilms(v,s.id).error);lead.speed=0;
  assert.equal(n.ember.left,0);assert.equal(takeFilms(v,s.id).count,3);
  n.ember.call='p2';assert.throws(()=>saved(v.c));
 }
});

test('无烬膜仍可量十二处灯，望灯只记方位和塔距，不动纸标，不给南邮塔两条读数',()=>{
 const prev=Object.getOwnPropertyDescriptor(globalThis,'document');
 globalThis.document={getElementById:()=>null};
 try{
 for(const s of roadsteads){
  const v=coast(s),{n,lead}=v,ui=hud(v);v.weather='fog';
  const before=structuredClone(n);
  assert.equal(sightSupply(v),s,s.id);
  islandWatch(ui);assert.ok(ui.a.msg.includes(s.name));assert.deepEqual(n,before);
  const kinds=instruments(n,'fog');assert.deepEqual(kinds,['lamp:'+s.id]);
  const q=sightLine(n,'fog',kinds[0]);assert.ok(q&&q.height>0);
  openGlass(ui);
  const lens=ui.instrument;
  assert.equal(lens.line.name,s.name);assert.equal(lens.kind,kinds[0]);
  Object.assign(lens,{inspect:false,ready:true,index:q.altitude/D});
  shootGlass(ui);
  assert.ok(lens.fix);assert.equal(n.ember.left,0);
  assert.ok(Math.abs(n.ember.lamp.range-dist(lead,s.lamp))<=5.01);
  assert.equal(n.ember.lamp.bearing,q.bearing);assert.deepEqual(n.plot,before.plot);
  assert.deepEqual(saved(v.c).n.ember,n.ember);
  lead.z-=2400;assert.equal(sightLine(n,'fog',kinds[0]),null);
 }
 const v=coast(roadsteads.find(s=>s.id==='r33'));
 v.n.survey.lights={5:1};
 assert.deepEqual(instruments(v.n,'fog'),['lamp5']);
 }finally{if(prev)Object.defineProperty(globalThis,'document',prev);else delete globalThis.document}
});

test('加速未让玩家越过锚圈，旧档保留传统灯簿且不能领片',()=>{
 for(const s of roadsteads){
  const v=coast(s),{n,lead}=v,ui=hud(v);
  Object.assign(lead,{x:s.x+600*Math.cos(s.h),z:s.z+600*Math.sin(s.h),speed:9,h:s.h+Math.PI,anchored:false});
  n.anchor='up';n.hold=lead.h;v.weather='';
  Object.assign(ui,{autoSetting:true,fastWatch:true,rate:8,steadySeconds:38,steadyMetres:300});
  assert.equal(paceWatch(ui,.1),1);
  assert.equal(v.chartScale,1);assert.equal(openWaterScale(v),1);
  delete n.ember;delete v.c.emberKit;
  assert.ok(!supplyAt(n));assert.ok(!supplyCue(ui,null));
  assert.equal(instruments(n,'fog').some(x=>x.startsWith('lamp:')),false);
  assert.ok(takeFilms(v,s.id).error);
 }
});
