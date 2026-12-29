import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,validateState,engagePatrol,settle,moor} from '../src/game/campaign.js';
import {layover} from '../src/game/calendar.js';
import {solarDay} from '../src/game/almanac.js';
import {Convoy,patrolAt,raiders,sailTo,targetOf,checkCruise} from '../src/game/voyage.js';
import {PATROL_ROUTES,patrolFrame} from '../src/game/patrolRoutes.js';
import {acknowledge} from '../src/game/lookout.js';
import {chartSightings,reportedMark,readContact} from '../src/game/sightings.js';
import {contactOnPaper,markContact} from '../src/game/survey.js';
import {paperPointOf} from '../src/game/paperLog.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {dist,mod} from '../src/math.js';

const fresh=()=>newCampaign({founder:{},lead:'kite'});
const copy=c=>parseArchive(serialized(c));
const close=(a,b)=>assert.ok(dist(a,b)<1e-6,JSON.stringify([a,b]));

test('首次离港前已等了两天，六条巡线按本地航期前进，未改天空或本船航时',()=>{
 const c=fresh();assert.equal(layover(c,2),'');
 const v=new Convoy(c),n=v.n;
 assert.equal(n.time,0);assert.equal(n.day,3);
 for(const r of PATROL_ROUTES){
  const p=patrolAt(n,raiders[r.id]);
  close(p,patrolFrame(r,solarDay*2));
  assert.ok(Math.abs(n.patrolPhase[r.id]-mod(2*solarDay,r.period))<1e-7);
  assert.ok(dist(p,patrolFrame(r,0))>60);
 }
 const again=new Convoy(copy(c));
 assert.deepEqual(again.n.patrolPhase,n.patrolPhase);
 assert.equal(again.n.time,0);
});

test('停港再出发只推进在港天数，立即离港不让正在追赶的船消失',()=>{
 const c=fresh(),v=new Convoy(c),n=v.n;
 const r=raiders[0],p=patrolAt(n,r);
 n.pursuit[0]={x:p.x+40,z:p.z-29,h:p.h,speed:p.speed};
 const position=patrolAt(n,r);
 assert.equal(moor(c,0),'');
 const again=copy(c),sail=new Convoy(again);
 close(patrolAt(sail.n,r),position);
 assert.equal(moor(again,0),'');assert.equal(layover(again,3),'');
 const after=new Convoy(copy(again));
 assert.deepEqual(after.n.pursuit,{});
 close(patrolAt(after.n,r),patrolFrame(PATROL_ROUTES[0],3*solarDay));
 const prev=after.n.patrolPhase[0];
 assert.equal(moor(after.c,0),'');
 assert.equal(layover(after.c,1),'');
 const last=new Convoy(copy(after.c));
 assert.equal(last.n.patrolPhase[0],mod(prev+solarDay,PATROL_ROUTES[0].period));
});

test('旧版本正停在目击窗，重开保留当时所见，不捏造别处目击',()=>{
 for(const stored of [true,false]){
  const c=fresh(),v=new Convoy(c),n=v.n;
  delete n.patrolEdition;
  const r=raiders[0],old={x:r.x+(stored?42:54),z:r.z};
  Object.assign(v.lead,{x:old.x-600,z:old.z});
  n.report={id:0,ship:0,at:n.time};n.seen[0]=n.time;
  if(stored)n.survey.reports[0]={...old,at:n.time,day:c.day};
  const first=new Convoy(copy(c));
  assert.equal(first.n.patrolEdition,1);assert.equal(first.n.report.id,0);
  close(targetOf(first.c,'e0'),old);
  assert.deepEqual(Object.keys(first.n.pursuit),['0']);
  assert.equal(first.advance(.1,256),0);
  close(targetOf(new Convoy(copy(first.c)).c,'e0'),old);
  acknowledge(first.n);first.step(.1);
  assert.ok(dist(targetOf(first.c,'e0'),old)<2);
 }
});

test('不接受越界、未来或伪造的巡线状态，停港也校验会带出港的追击',()=>{
 const c=fresh(),v=new Convoy(c);
 const valid={x:1650,z:-709,h:.11,speed:4.25};
 v.n.pursuit[0]=valid;
 assert.ok(validateState(c));
 for(const change of [
  n=>n.patrolEdition=3,n=>n.day=2,n=>n.patrolPhase={'01':0},n=>n.patrolPhase={6:0},
  n=>n.patrolPhase={0:-1},n=>n.patrolPhase={0:PATROL_ROUTES[0].period},n=>n.patrolPhase={0:NaN},
  n=>n.pursuit[0].last=2,n=>n.pursuit[0].join=5,n=>n.pursuit[0].goal={x:1e9,z:0},
  n=>n.pursuit[0].wheel=5,n=>n.pursuit[0].speed=1000,n=>n.pursuit[0]=null,
  n=>{n.underway=false;n.pursuit[0].x=Infinity}
 ]){
  const q=structuredClone(c);change(q.cruise);assert.equal(checkCruise(q),false,change.toString());
 }
});

test('远洋目击跟随纸上估位，重新校位不会移动过去的标记，失联后标记会过期',()=>{
 const c=fresh(),v=new Convoy(c),n=v.n,p=targetOf(c,'e0');
 n.fleet.forEach((u,i)=>Object.assign(u,{x:p.x-410,z:p.z+90*i}));
 Object.assign(n.plot,{x:v.lead.x+385,z:v.lead.z-260,miles:1800});
 const center=paperPointOf(n),stamp=contactOnPaper(n,p);
 close(stamp,{x:center.x+410,z:center.z});
 assert.ok(dist(p,stamp)>100);
 markContact(n,p);
 n.plot.x=v.lead.x;n.plot.z=v.lead.z;
 n.fleet.forEach(u=>u.z+=2000);
 n.time+=80;
 const hidden=chartSightings(c);
 const last=hidden.echoes.find(e=>e.lastId===0);
 close(last,stamp);assert.equal(last.name,'最后目击');
 assert.equal(hidden.visible.some(p=>p.key==='e0'),false);
 n.time+=821;
 assert.equal(reportedMark(c,0),null);
});

test('同一目击在 1 倍与 256 倍下都会截停，读档后仍等玩家答复',()=>{
 const runs=[1,256].map(rate=>{
  const c=fresh(),v=new Convoy(c),n=v.n;
  assert.equal(sailTo(n,targetOf(c,'e0')),true);
  for(let ticks=0;ticks<6400&&!n.report;ticks++)v.advance(.05,rate);
  assert.equal(n.report?.id,0);assert.equal(v.forced,null);
  const time=n.time,position=targetOf(c,'e0');
  assert.equal(v.advance(.25,256),0);
  const resumed=new Convoy(copy(c));
  assert.equal(resumed.advance(.25,256),0);
  assert.equal(resumed.n.time,time);
  close(targetOf(resumed.c,'e0'),position);
  return {time,position};
 });
 assert.ok(Math.abs(runs[0].time-runs[1].time)<2);
 assert.ok(dist(runs[0].position,runs[1].position)<10);
});

test('能看见时修正截击点，失联后停止更新，传闻或旧记号不能自动追船',()=>{
 const c=fresh(),v=new Convoy(c),n=v.n;
 const p=targetOf(c,'e0');
 n.fleet.forEach((u,i)=>Object.assign(u,{x:p.x-815,z:p.z+110*i,h:0}));
 n.anchor='up';n.time=1.9;
 assert.ok(readContact(c,p,false).tier);
 assert.ok(sailTo(n,p));
 const first=structuredClone(n.path.at(-1));
 assert.equal(first.gate,'intercept');
 v.step(.05);
 assert.equal(n.report?.id,0);
 assert.deepEqual(n.path.at(-1),first);
 acknowledge(n);
 v.step(.2);
 assert.ok(dist(first,n.path.at(-1))>1);
 n.patrolPhase={0:PATROL_ROUTES[0].period/2};
 assert.equal(readContact(c,targetOf(c,'e0'),false).tier,0);
 const final=structuredClone(n.path.at(-1));
 v.step(6);
 assert.deepEqual(n.path.at(-1),final);
 delete n.patrolPhase;
 const seen=targetOf(c,'e0');
 assert.ok(sailTo(n,{...seen,kind:'trace'}));
 const paper=structuredClone(n.path.at(-1));
 assert.notEqual(paper.gate,'intercept');
 v.step(4);assert.deepEqual(n.path.at(-1),paper);
});

test('战斗落幕清理已过期的目击与追击，其他巡逻只走过实战经过的海秒',()=>{
 const c=fresh(),v=new Convoy(c),n=v.n,r=raiders[0],p=patrolAt(n,r);
 n.fleet.forEach((u,i)=>Object.assign(u,{x:p.x-265,z:p.z+i*100}));
 markContact(n,p);n.pursuit[0]={x:p.x,z:p.z,h:p.h,speed:p.speed};
 assert.equal(engagePatrol(c,0,false),'');
 const spec=c.battle.spec;
 assert.equal(settle(c,{battleId:spec.battleId,won:true,time:35,reason:'降旗',prizes:[],log:[]}), '');
 assert.equal(n.time,35);assert.equal(n.day,c.day);
 assert.equal(targetOf(c,'e0'),undefined);assert.equal(n.survey.reports[0],undefined);
 assert.equal(n.pursuit[0],undefined);
 const next=new Convoy(copy(c));
 close(targetOf(next.c,'e1'),patrolFrame(PATROL_ROUTES[1],35));
});
