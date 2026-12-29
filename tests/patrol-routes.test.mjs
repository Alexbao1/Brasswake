import test from 'node:test';
import assert from 'node:assert/strict';
import {angle,D,dist,heading,xy} from '../src/math.js';
import {PATROL_ROUTES,closestPhase,validPatrolWatch} from '../src/game/patrolRoutes.js';
import {cacheAt,clear,open,patrolAt,patrolPoint,patrolPose,radius,raiders,within} from '../src/game/pilotage.js';
import {acknowledge,watchForShips} from '../src/game/lookout.js';
import {markSlip,paperPoint} from '../src/game/openingPassage.js';
import {newCampaign,engagePatrol} from '../src/game/campaign.js';
import {Convoy,drive,holdCourse,sailTo,startSalvage,toggleAnchor} from '../src/game/voyage.js';
import {parseArchive,serialized} from '../src/ui/archive.js';

const step=.15;
const round=x=>Math.round(x*100)/100;
const reload=c=>new Convoy(parseArchive(serialized(c)));
const actual=(n,id)=>patrolAt(n,raiders[id]);

test('六条巡线经过各自的传闻海域，整队保留离岸余量，外翼转弯受船型约束',()=>{
 assert.equal(raiders.length,6);
 for(const r of raiders){
  const q=PATROL_ROUTES[r.id];
  assert.ok(q.length>3000&&q.speed>0&&q.speed<=q.limit);
  assert.equal(q.slots.length,r.types.length);
  assert.ok(q.slots.length<=12);
  const near=patrolPoint(r,closestPhase(q,r));
  assert.ok(dist(near,r)<500,r.name);
  let previous=patrolPoint(r,0),wide=0;
  for(let k=1;k<=72;k++){
   const t=q.period*k/72,p=patrolPoint(r,t);
   assert.ok(clear(previous,p,q.pad)&&within(p)&&open(p,q.pad),r.name);
   const a=patrolPoint(r,t-.1),b=patrolPoint(r,t+.1);
   const centres=[];
   for(const [i,{hull,turn}] of q.slots.entries()){
    const ship=patrolPose(p,i),before=patrolPose(a,i),after=patrolPose(b,i);
    assert.ok(open(ship,hull.length*.5)&&dist(ship,p)+hull.length*.5<q.pad);
    assert.ok(ship.speed>0&&ship.speed<=hull.speed&&Math.abs(angle(after.h-before.h))<=turn*.2);
    assert.ok(Math.abs(dist(before,after)/.2-ship.speed)<.18);
    for(const [j,c] of centres.entries())assert.ok(dist(ship,c)>(hull.length+q.slots[j].hull.length)/2);
    centres.push(ship);
   }
   wide=Math.max(wide,dist(r,p));previous=p;
  }
  assert.ok(wide>2150&&dist(previous,patrolPoint(r,0))<1e-6);
 }
});

test('跨出旧驻点仍能目击并起追，失去视野只驶向最后看见的位置，再带整队回巡',t=>{
 const r=raiders[5],route=PATROL_ROUTES[r.id];
 const far=route.points.find(q=>dist(r,q)>4000);
 const p=patrolPoint(r,far.time),lead={...xy(p,568),vx:0,vz:0};
 const n={day:1,time:far.time,fleet:[lead],respite:{},pursuit:{},seen:{},underway:true};
 const v={c:{day:1},n,lead,weather:'fog'};
 assert.equal(watchForShips(v,step),false);assert.equal(n.pursuit[r.id],undefined);
 v.weather='';
 assert.equal(watchForShips(v,step),true);
 assert.equal(n.report.id,r.id);acknowledge(n);
 const w=n.pursuit[r.id],seen=structuredClone(w.goal),start=w.last;
 assert.ok(validPatrolWatch(w,n.time));
 // The same watch cannot choose different headings for two invisible
 // targets that subsequently move to opposite sides.
 const other=structuredClone(v);
 for(const [i,side] of [v,other].entries()){
  side.weather='fog';
  Object.assign(side.lead,xy(p,870,i?-670:670));
  for(let j=0;j<60;j++){side.n.time+=step;watchForShips(side,step)}
 }
 assert.equal(w.last,start);assert.deepEqual(w.goal,seen);
 assert.deepEqual(w,other.n.pursuit[r.id]);
 assert.ok(dist(p,w)>15&&v.forced==null);
 let previous=actual(n,r.id),join,peak=0;
 while(n.pursuit[r.id]&&n.time<start+900){
  Object.assign(lead,xy(lead,step*14,0,p.h));
  n.time+=step;watchForShips(v,step);
  assert.ok(!n.report&&v.forced==null);
  if(w.join!=null&&join==null)join=n.time;
  const next=actual(n,r.id);
  assert.ok(open(next,route.pad));
  for(const [j,{turn,hull}] of route.slots.entries()){
   const a=patrolPose(previous,j),b=patrolPose(next,j);
   peak=Math.max(peak,Math.abs(angle(b.h-a.h))/(turn*step));
   assert.ok(dist(a,b)<=hull.speed*step+.005);
  }
  previous=next;
 }
 assert.ok(join>start+9&&peak<=1.01);
 assert.ok(Number.isFinite(n.patrolPhase?.[r.id])&&!n.pursuit[r.id]);
 t.diagnostic(`王庭舰群失去目标后 +${round(join-start)} s 返巡，+${round(n.time-start)} s 接回，峰值转速占上限 ${round(peak*100)}%`);
});

test('湾南近礁四字段旧追击先减速避让，返巡途中存读和接回时的船位一致',t=>{
 const c=newCampaign(),v=new Convoy(c),{n}=v;
 n.time=930;
 const id=1,route=PATROL_ROUTES[id];
 // The cutter is heading almost straight at the 83 m rock at (-16736,7840).
 n.pursuit[id]={x:-16740,z:7475,h:70*D,speed:8.85};
 const start=structuredClone(n.pursuit[id]),time=n.time;
 assert.ok(validPatrolWatch(start,n.time));
 let previous=actual(n,id),copy,joined,slowest=Infinity,minRoom=Infinity,peak=0;
 while(n.pursuit[id]&&n.time<time+1000){
  n.time+=step;watchForShips(v,step);
  assert.equal(v.forced,null);assert.ok(!n.report);
  const p=actual(n,id);
  const room=dist(p,{x:-16736,z:7840})-83-route.pad;
  minRoom=Math.min(minRoom,room);
  assert.ok(room>0&&open(p,route.pad));
  for(const [i,{hull,turn}] of route.slots.entries()){
   const a=patrolPose(previous,i),b=patrolPose(p,i);
   const rate=Math.abs(angle(b.h-a.h))/step;
   peak=Math.max(peak,rate/turn);
   assert.ok(rate<=turn*1.01,`第 ${round(n.time-time)} 秒第 ${i} 舰转向过快`);
   assert.ok(b.speed<=hull.speed+.01&&dist(a,b)<=hull.speed*step+.004);
  }
  slowest=Math.min(slowest,p.speed);
  assert.ok(dist(previous,p)>.01,'不应卡死或停一帧等接回');
  previous=p;
  if(copy){
   copy.n.time+=step;watchForShips(copy,step);
   assert.deepEqual(actual(copy.n,id),p);
  }
  if(n.pursuit[id]?.join!=null&&joined==null)joined=n.time;
  if(!copy&&joined!=null&&n.time>joined+8){
   assert.ok(validPatrolWatch(n.pursuit[id],n.time));
   copy=reload(c);assert.deepEqual(actual(copy.n,id),p);
  }
 }
 assert.ok(copy&&slowest<start.speed-1);
 assert.equal(n.pursuit[id],undefined);assert.equal(copy.n.pursuit[id],undefined);
 assert.ok(Number.isFinite(n.patrolPhase?.[id]));
 assert.equal(n.patrolPhase[id],copy.n.patrolPhase[id]);
 assert.deepEqual(actual(reload(c).n,id),actual(n,id));
 assert.ok(dist(actual(n,id),patrolPoint(raiders[id],n.time))>20);
 t.diagnostic(`返巡起点 +${round(joined-time)} s，接回 +${round(n.time-time)} s，最慢 ${round(slowest)} m/s，整队余量之外尚余 ${round(minRoom)} m，峰值转速占上限 ${round(peak*100)}%`);
});

test('旧追击正对近礁时先倒出转弯水域，旧版窄位逐船检查，全程不跳船',t=>{
 const id=1,route=PATROL_ROUTES[id];
 for(const [z,speed] of [[7515,8.85],[7650,2]]){
  const v=new Convoy(newCampaign()),{n}=v;
  n.time=930;
  n.pursuit[id]={x:-16736,z,h:Math.PI/2,speed};
  let p=actual(n,id),astern,join,slow=0;
  assert.equal(open(p,route.pad),z===7515);
  const began=n.time;
  while(n.pursuit[id]&&n.time<began+780){
   const prev=p;
   n.time+=step;watchForShips(v,step);p=actual(n,id);
   assert.ok(Math.abs(p.speed-prev.speed)<.6);
   if(p.speed<-.5&&astern==null){
    astern=n.time;
    assert.deepEqual(actual(reload(v.c).n,id),p);
   }
   if(n.pursuit[id]?.join!=null&&join==null)join=n.time;
   slow=Math.abs(p.speed)<.1?slow+step:0;
   assert.ok(slow<2);
   for(const [j,{hull,turn}] of route.slots.entries()){
    const a=patrolPose(prev,j),b=patrolPose(p,j);
    assert.ok(clear(a,b,hull.length*.5)&&dist(a,b)<=hull.speed*step+.005);
    assert.ok(Math.abs(angle(b.h-a.h))<=turn*step*1.01);
   }
  }
  assert.ok(astern>began&&join>astern&&join<n.time);
  assert.equal(n.pursuit[id],undefined);assert.ok(Number.isFinite(n.patrolPhase?.[id]));
  t.diagnostic(`z=${z}，开始倒车 +${round(astern-began)} s，重获转弯余地 +${round(join-began)} s，接回 +${round(n.time-began)} s`);
 }
});

test('旧档在巡区十余公里外且背向巡区，转舵必须持续到对正航段',()=>{
 const v=new Convoy(newCampaign()),{n}=v,q=PATROL_ROUTES[0];
 n.time=930;
 n.pursuit[0]={x:14910,z:2300,h:.5,speed:4};
 const gap=p=>dist(p,patrolPoint(raiders[0],closestPhase(q,p)));
 const first=actual(n,0);let previous=first;
 for(let i=0;i<1500;i++){
  n.time+=step;watchForShips(v,step);
  const p=actual(n,0);
  assert.ok(dist(p,previous)<=step*q.limit&&open(p,q.pad));
  previous=p;
 }
 assert.ok(gap(first)>10000&&gap(previous)<gap(first)-200);
 assert.ok(Math.abs(angle(first.h-previous.h))>2);
});

// Use real propulsion, visibility, deck work and helm inputs for both
// choices. Fork the in-memory archive only when the lookout interrupts.
test('首日鸢尾从白鲸湾打捞后，沿纸图直航可以通过，目击后左转可接战',t=>{
 const c=newCampaign({lead:'kite',founder:{},openingLetter:true,seed:42}),v=new Convoy(c),{n}=v;
 const trace=[];
 const mark=label=>trace.push(label+' '+round(n.time)+'s');
 function until(done){
  const until=n.time+420;
  while(!done()&&n.time<until){
   assert.ok(v.forced==null&&!n.report,'货筏作业或启航前遭打断');
   v.tick(step,0);
  }
  assert.ok(done());assert.equal(n.impacts,0);
 }
 assert.ok(holdCourse(n,24*D));assert.equal(toggleAnchor(n),'');assert.equal(drive(n,1),'');
 until(()=>n.survey.finds.includes(0));mark('发现');
 const raft=cacheAt(n,0);
 assert.deepEqual([raft.x,raft.z],[1186,552]);
 assert.ok(sailTo(n,raft));until(()=>n.anchor==='down');
 assert.equal(startSalvage(c,0),'');until(()=>!n.job);mark('起货完毕');
 assert.ok(n.collected.includes(0));
 const slip=markSlip(n,paperPoint(11.5,8));
 n.passage.pin=slip.pin;assert.ok(holdCourse(n,slip.course));
 assert.equal(toggleAnchor(n),'');assert.equal(drive(n,2),'');
 until(()=>n.report);mark('目击');
 assert.equal(n.report.id,0);assert.ok(!n.pursuit[0]);
 const meet=reload(c),m=meet.n,at=n.time;
 acknowledge(n);acknowledge(m);
 // The old 45° turn crosses the new white light's masonry. Clear the
 // posts to port before the intercept. Both forks must remain damage-free.
 holdCourse(m,m.hold-60*D);
 let closest=Infinity;
 while(n.time-at<300){
  v.tick(step,0);closest=Math.min(closest,dist(v.lead,actual(n,0)));
  assert.ok(!n.report&&v.forced==null&&n.impacts===0);
 }
 assert.ok(closest>radius(raiders[0])&&dist(v.lead,actual(n,0))>1400);
 const distance=()=>dist(meet.lead,actual(m,0));
 let chase;
 while(m.time-at<300&&distance()>radius(raiders[0])&&meet.forced==null){
  meet.tick(step,0);
  assert.ok(!m.report&&m.impacts===0);
  if(m.pursuit[0]&&!chase)chase=m.time;
 }
 t.diagnostic(trace.join('，')+`。守 ${heading(n.hold)} 最近 ${round(closest)} m，改 ${heading(m.hold)} 于 ${round(chase)} s 起追，${round(m.time)} s 距 ${round(distance())} m`);
 assert.ok(chase&&distance()<=radius(raiders[0]));
 assert.equal(engagePatrol(meet.c,0),'');
 assert.equal(meet.c.battle.context.patrolId,0);
});
