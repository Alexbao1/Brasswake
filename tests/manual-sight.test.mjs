import test from 'node:test';
import assert from 'node:assert/strict';
import {D,dist,heading} from '../src/math.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {checkCruise} from '../src/game/seaLog.js';
import {beginSight,canHandOff,fixShip} from '../src/game/reckoning.js';
import {paperPointOf} from '../src/game/paperLog.js';
import {sightLine,takeSight} from '../src/game/sextant.js';
import {checkReading,checkPencil,sightSheet,putSight,pencil,splitReading,pencilPoint,sightDelta} from '../src/game/sightPlot.js';
import {Voyage} from '../src/ui/voyage.js';
import {exerciseSight} from './fixtures/manual-sight.mjs';
import {glassAim} from '../src/ui/skyGlass.js';

function station(t,first=false){
 const noop=()=>{},ctx=new Proxy({createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop});
 const el=()=>({classList:{remove:noop,toggle:noop},dataset:{},getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:488,height:488})});
 const nodes={},old=globalThis.document;
 globalThis.document={getElementById:id=>nodes[id]??=el(),querySelector:()=>null};
 t.after(()=>{globalThis.document=old});
 const c=newCampaign({founder:{},openingLetter:first,seed:42}),convoy=new Convoy(c),{n,lead}=convoy;
 if(!first){
  Object.assign(lead,{x:-57000,z:-77555,speed:7,h:0});
  n.time=500;n.anchor='up';n.lines=false;n.guide=false;
  fixShip(n,{x:lead.x+340,z:lead.z-650});n.plot.afloat=200;n.plot.at=300;
 }
 const v=Object.assign(Object.create(Voyage.prototype),{c,n,lead,convoy,mode:'bow',panel:'',
  a:{audio:{play:noop},persist:noop,say:noop},view:{},releaseMark:noop,resetInput:noop,goal:()=>null,objects:[],keys:new Set()});
 return {c,n,lead,v,convoy,nodes,key:(code,shiftKey=false)=>v.keydown({code,shiftKey,preventDefault:noop})};
}

test('首次测天 · 船头和镜口初始同向，未举到太阳时连按 R 不会读数或标出箱子',t=>{
 const {v,key,n,lead}=station(t,true),before=structuredClone(n.plot);
 key('KeyR');
 const q=v.instrument;
 assert.ok(q.inspect);
 assert.equal(heading(q.yaw),heading(lead.h));
 assert.ok(!sightDelta(q.line,q.yaw,q.pitch).centred);
 key('KeyR');key('Enter');key('KeyR');
 assert.equal(q.shot,undefined);assert.deepEqual(before,n.plot);assert.ok(!n.lastFix&&!n.sights);
 const f=exerciseSight(v);
 assert.equal(f.kind,'sun');assert.ok(n.passage.logged);assert.equal(n.sights.count,1);
 assert.equal(heading(q.slip.course+q.trim),'114°');assert.equal(n.hold,null);
 assert.equal(n.mark,null);assert.deepEqual(n.path,[]);assert.equal(n.survey.finds.includes(0),false);
 key('Enter');assert.equal(heading(n.hold),'114°');assert.equal(n.anchor,'down');
});
test('镜像与刻度联动，没贴线不记，贴线后 R 一次记录角度与时间，放弃不再多记',t=>{
 const {key,n,v}=station(t);
 const before=structuredClone(n.plot);
 key('KeyR');
 const q=v.instrument;
 q.yaw=q.line.bearing;q.pitch=q.line.altitude;
 q.ready=true;key('KeyR');
 assert.equal(q.inspect,false);
 const prior=q.index;
 key('ArrowUp');assert.equal(q.index,prior-.5);
 key('ArrowDown');assert.equal(q.index,prior);
 q.ready=true;q.index=Math.round(q.line.altitude/D*10)/10+1;
 key('KeyR');assert.ok(!q.shot);assert.deepEqual(before,n.plot);
 q.index-=1;key('KeyR');
 assert.ok(q.fix&&!q.sheet);assert.equal(q.fix.reading,q.index);
 assert.equal(n.lastFix.at,n.time);assert.equal(n.sights.count,1);
 const fixed=structuredClone(n.plot);
 v.action('foldGlass');assert.equal(v.instrument,null);assert.deepEqual(fixed,n.plot);
 key('KeyR');v.action('foldGlass');assert.equal(n.sights.count,1);
});
test('度与分分开读，跨整度正常归零，不能用十进制小数冒充角分',()=>{
 for(const [d,good,bad] of [[.1,'0006','0010'],[8.5,'830','850'],[12.9,'1254','1290'],[42,'4200','4260'],[89.9,'8954','8909']]){
  assert.equal(checkReading({read:d},good),'');assert.ok(checkReading({read:d},bad));
 }
 assert.deepEqual(splitReading(19.9999),[20,0]);
 for(const digits of ['','180','0.3','+71','1212a'])assert.ok(checkReading({read:18.5},digits));
});
test('绘图 · 校正基准是推算处，画反、未落笔和过期读数不改写航海记录',t=>{
 const {n,lead}=station(t),from=paperPointOf(n),line=sightLine(n,'','sun');
 const shot=takeSight(n,line,Math.round(line.altitude/D*10)/10);
 const s=sightSheet(n,shot);assert.deepEqual(from,s.from);
 const before=structuredClone(n);
 assert.equal(putSight(n,shot,s),null);
 pencil(s,s.course+Math.PI,s.range);assert.ok(checkPencil(s));assert.equal(putSight(n,shot,s),null);
 pencil(s,s.course,s.range-s.tick);assert.ok(checkPencil(s));assert.equal(putSight(n,shot,s),null);
 pencil(s,s.course,s.range);assert.equal(checkPencil(s),'');assert.deepEqual(n,before);
 n.time+=1;assert.equal(putSight(n,shot,s),null);
 n.time=shot.at;
 const p=pencilPoint(s),f=putSight(n,shot,s);
 assert.ok(f&&f.error>500);assert.equal(n.plot.x,p.x);assert.equal(n.plot.z,p.z);
 assert.ok(dist(n.plot,lead)<=f.precision);assert.ok(dist(n.plot,lead)>.01);
});
test('代测要亲手记录三次 · 同一刻反复举镜无效，间隔、存档、天气和失去视野仍有效',t=>{
 const {c,n,v,convoy,key}=station(t);
 assert.match(beginSight(convoy),/手测 0 \/ 3/);assert.equal(n.sight,0);
 for(const [time,count] of [[500,1],[500,1],[529.999,1],[530,2],[560,3]]){
  n.time=time;key('KeyR');
  exerciseSight(v);key('KeyR');
  assert.equal(n.sights.count,count);assert.equal(canHandOff(n),count===3);
  assert.ok(checkCruise(c));
 }
 assert.equal(beginSight(convoy),'');assert.equal(n.sight,4);
 const valid=structuredClone(n.sights);
 for(const bad of [{count:6,at:42},{count:-1,at:42},{count:1.1,at:42},{count:3,at:n.time+1},{count:3,at:NaN}]){
  n.sights=bad;assert.ok(!checkCruise(c));
 }
 n.sights=valid;n.sight=0;convoy.weather='fog';assert.match(beginSight(convoy),/雾/);
});
test('定格以后不随船钟、镜头重新推算天体',t=>{
 const {v,key,n}=station(t);
 key('KeyR');exerciseSight(v);
 const old=v.instrument.line,now=glassAim(v);n.time+=3000;
 assert.deepEqual(glassAim(v),now);assert.equal(v.instrument.line,old);
});
