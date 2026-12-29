import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy,drive,holdCourse} from '../src/game/voyage.js';
import {instruments,sightLine,transitFix,courseSlip} from '../src/game/sextant.js';
import {markWake,readWake,setSheet,rigBalance,sheetDrive,measuredSet,driftAdvice,startWatch} from '../src/game/seamanship.js';
import {paperLog,canDelegate,paperPointOf} from '../src/game/paperLog.js';
import {fixShip} from '../src/game/reckoning.js';
import {yawLoad} from '../src/game/shiphandling.js';
import {leadTransit,rangeBoards} from '../src/game/leadingLine.js';
import {shores,globalPoint} from '../src/game/archipelago.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {D,angle,xy,dist} from '../src/math.js';

const h=.06,p={x:-57000,z:-77555};
function exercise(sheet=0,held=false){
 const v=new Convoy(newCampaign({founder:{},openingLetter:true})),{n,lead}=v;
 Object.assign(n,{time:440,anchor:'up',lines:false,guide:false});
 n.fleet.forEach((o,i)=>Object.assign(o,xy(p,i*117,i*88,h),{h,anchored:false,speed:6,gear:3,shaft:6,canvas:1}));
 fixShip(n);drive(n,3);if(held)holdCourse(n,h);
 assert.equal(setSheet(lead,sheet),true);
 let peak=0;
 for(let i=0;i<4000;i++){
  v.tick(.15,0);peak=Math.max(peak,Math.abs(angle(lead.h-h)/D));
  if(!i&&sheet)assert.ok(Math.abs(lead.sheet)>0&&Math.abs(lead.sheet)<1);
 }
 assert.equal(n.impacts,0);assert.equal(n.report||null,null);assert.equal(lead.sheet,sheet);
 return {v,n,lead,peak,yaw:angle(lead.h-h)/D};
}
test('双帆航段 · 顺斜风十分钟，微松既减轻迎风舵又增速，过松反偏掉速',()=>{
 const tight=exercise(-1),normal=exercise(),ease=exercise(1),slack=exercise(2);
 assert.ok(tight.yaw>normal.yaw&&normal.yaw>9);
 assert.ok(Math.abs(ease.yaw)<normal.yaw*.45&&slack.yaw<-3);
 // Here the wind is 132° off the bow. A small ease now fills the
 // after sail. A further ease or hauling it in still costs time.
 assert.ok(ease.n.plot.miles>normal.n.plot.miles*1.01);
 assert.ok(slack.n.plot.miles<normal.n.plot.miles*.98&&tight.n.plot.miles<normal.n.plot.miles);
 for(const q of [normal,ease,slack,tight])assert.ok(q.v.formation.worst<5);
 for(const k of [-1,0,1,2]){
  assert.ok(Math.abs(rigBalance(1,-.88,k)+rigBalance(1,.88,k))<1e-8);
  assert.ok(sheetDrive(k,.9)<=1);
 }
 const {lead,v}=ease;
 for(const bad of [-2,.5,3,NaN])assert.equal(setSheet(lead,bad),false);
 assert.equal(setSheet({...lead,drive:'screw'},1),false);
 assert.equal(yawLoad(lead,v.info[0],{anchor:true,wind:v.wind},35),0);
 assert.equal(yawLoad({...lead,speed:0},v.info[0],{wind:v.wind},35),0);
});
test('尾迹只反映对水运动 · 匀流不改变读数，转急弯、锚泊和倒拖立即失去准线',()=>{
 for(const z of [-2.4,0,1.8]){
  const v={lead:{h:0,speed:7,vx:8,vz:z+.24},current:{x:1,z},n:{anchor:'up',time:10}};
  for(let i=0;i<60;i++)markWake(v,.1);
  assert.equal(readWake(v),null);
  markWake(v,.1);
  assert.equal(readWake(v).slip,2);assert.equal(readWake(v).stern,-2);
  v.lead.h+=2*D;assert.equal(readWake(v),null);
  v.lead.h=0;v.lead.rudder=.1;markWake(v,.1);assert.equal(v.waterLog,null);
  v.lead.rudder=0;v.n.anchor='down';markWake(v,.1);assert.equal(v.waterLog,null);
  v.n.anchor='up';v.lead.warp=1;markWake(v,.1);assert.equal(v.waterLog,null);
 }
});
test('保向稳住艏向仍会偏航，测位缩圈并反推出修正，罗盘和六分仪共用一份读数',()=>{
 const {v,n,lead,peak}=exercise(0,true),before=paperLog(n),error=dist(n.plot,lead);
 assert.ok(peak<1&&error>150&&before.radius>=450&&dist(lead,before.center)<before.radius);
 assert.equal(measuredSet(n,lead),null);
 const key=instruments(n,v.weather).find(k=>k==='sun'),line=sightLine(n,v.weather,key);
 const fix=transitFix(n,line,Math.round(line.altitude/D*10)/10);
 assert.ok(fix.drift.seconds>599&&dist(n.plot,lead)>1&&dist(n.plot,lead)<fix.precision);
 assert.ok(paperLog(n).radius<before.radius);
 const goal=xy(n.plot,10000,0,h),advice=driftAdvice(n,lead,h,v.wind);
 assert.ok(advice.knots>0&&advice.correction>D);
 assert.ok(Math.abs(courseSlip(v,goal).correction-advice.correction)<1e-8);
 const old=n.hold;
 startWatch(v);assert.equal(n.hold,old);
 const copy=parseArchive(serialized(v.c)).cruise;
 assert.deepEqual(copy.lastFix,n.lastFix);assert.deepEqual(paperLog(copy),paperLog(n));
 for(const field of ['seconds','x','z']){
  const bad=structuredClone(v.c);bad.cruise.lastFix.drift[field]='oops';assert.throws(()=>parseArchive(serialized(bad)));
 }
 n.plot.battleAt=n.time;
 assert.equal(canDelegate(n,false),false);assert.equal(driftAdvice(n,lead,h,v.wind),null);
 delete n.plot.battleAt;
 n.time+=901;assert.equal(courseSlip(v,goal).drift,null);assert.equal(driftAdvice(n,lead,h,v.wind),null);
});
test('海图 · 量尺不追随实际船身、坐标、保向或领航节点，手动校准也保留误差带',()=>{
 const v=new Convoy(newCampaign({founder:{},openingLetter:true})),{n,lead}=v;
 Object.assign(lead,p,{h});fixShip(n);
 const q=paperLog(n),point=paperPointOf(n);
 n.path=[{x:p.x+3300,z:p.z-1700}];n.hold=-Math.PI/2;
 Object.assign(lead,{x:p.x+144,z:p.z+904,h:h+1.5});
 assert.deepEqual(paperLog(n),q);assert.deepEqual(paperPointOf(n),point);
 assert.ok(dist(q.center,p)>0&&q.radius>0);
});
test('八港两向叠标 · 目线对齐、向两舷偏移、近距离转为泊位，不在任意海面投射航向',()=>{
 for(const l of shores)for(const side of [1,-1]){
  const n={approach:{port:l.port,side,stage:'helm'}};
  const boat=(x,z)=>({...globalPoint(l,x*side,l.r+z),h:l.yaw+(side>0?Math.PI:0)});
  const t=leadTransit(n,boat(420,82)),marks=rangeBoards(l,side);
  assert.equal(t.word,'对齐');assert.ok(Math.abs(t.split)<1e-8&&marks.b.y>marks.a.y);
  assert.ok(leadTransit(n,boat(420,62)).split*leadTransit(n,boat(420,102)).split<0);
  assert.ok(leadTransit(n,boat(273,72)).turn);
  assert.equal(leadTransit(n,boat(235,72)),null);
  assert.equal(leadTransit(n,{...boat(420,82),h:l.yaw+1.5}),null);
  n.approach=null;assert.equal(leadTransit(n,boat(420,82)),null);
 }
});
