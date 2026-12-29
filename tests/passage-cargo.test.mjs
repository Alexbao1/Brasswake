import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {dist} from '../src/math.js';
import {newCampaign,validateState} from '../src/game/campaign.js';
import {free,deposit} from '../src/game/company.js';
import {launchFleet} from '../src/game/seaLog.js';
import {Convoy} from '../src/game/voyage.js';
import {captainLead} from '../src/game/captainLeads.js';
import {cacheAt,caches,chartObjects,clear,open} from '../src/game/pilotage.js';
import {updateSurvey,cargoReach} from '../src/game/survey.js';
import {chartSightings,captainTarget,saltBank,sailingTarget,visibleCargo} from '../src/game/sightings.js';
import {observedLocally,rangeOrigin,relativeMark,plotRadius} from '../src/game/chartPosition.js';
import {traverse} from '../src/game/reckoning.js';
import {landWatch} from '../src/game/landWatch.js';
import {startSalvage,workDeck} from '../src/game/roadstead.js';
import {gearAt,deckFraming} from '../src/ui/deckWatch.js';
import {cargoRaft} from '../src/view/archipelago.js';
import {DeckWork} from '../src/view/launchWork.js';
import {recoveryPose} from '../src/view/workboatGear.js';
import {towLane} from '../src/view/towPath.js';

function start(){
 const c=newCampaign({founder:{},lead:'kite',seed:42});
 const n=launchFleet(c);
 n.passage={};
 return new Convoy(c);
}
function move(v,x,z){
 v.n.fleet.forEach((u,i)=>Object.assign(u,{x:x-44*i,z,h:0}));
 v.n.time+=2;updateSurvey(v,2);
}
const clone=x=>JSON.parse(JSON.stringify(x));

test('航路便笺 · 新档与旧档并存，未目视不得用传闻、旧航点或船长追踪首箱与盐滩',()=>{
 const {n,c}=start(),p=cacheAt(n,0),old=new Convoy(newCampaign({founder:{}}));
 assert.deepEqual(p,{...caches[0],x:1186,z:552});
 assert.deepEqual([caches[0].x,caches[0].z],[452,36]);
 assert.equal(cacheAt(old.n,0),caches[0]);assert.equal(cacheAt(n,1),caches[1]);
 assert.equal(cargoReach(old.n,caches[0],false),865);assert.equal(cargoReach(n,caches[1],true),380);
 assert.ok(open(p,85)&&clear(n.fleet[0],p,2));assert.ok(dist(n.fleet[0],p)>1300);
 assert.equal(chartObjects(c).find(q=>q.key==='c0'),p);assert.deepEqual(n.survey.finds,[]);
 assert.equal(saltBank(c),null);assert.ok(!chartSightings(c).visible.some(q=>q.key==='c0'||q.key==='e0'));
 for(const key of ['c0','e0','shoal0','tip0']){
  assert.ok(!captainTarget(c,key));assert.ok(!sailingTarget(c,key));assert.ok(!sailingTarget(clone(c),key));
 }
 assert.equal(captainTarget(c,'c1').kind,'trace');assert.equal(captainTarget(c,'e1').kind,'trace');
 assert.equal(sailingTarget(old.c,'c0'),caches[0]);assert.equal(saltBank(old.c).key,'e0');
});
test('船长线索 · 收到便笺后先出航搜索，回港已知货箱才可标点',()=>{
 const c=newCampaign({founder:{},openingLetter:true});
 for(const key of ['lin','kestrel']){
  const hint=captainLead(c,key);assert.equal(hint.action,'castOff');assert.equal(hint.target,undefined);
 }
 const v=new Convoy(c),{n}=v,p=cacheAt(n,0);
 assert.deepEqual(n.passage,{});assert.equal(c.openingLetter,undefined);
 move(v,p.x-100,p.z);n.underway=false;
 assert.equal(captainLead(c,'lin').target,'c0');assert.equal(captainTarget(c,'c0'),p);
 assert.equal(captainLead(c,'kestrel').action,'castOff');
});
for(const [fog,reach] of [[false,410],[true,215]])test('货箱目视 · '+reach+' 米内同步发现、绘制、呼报与实测距离',()=>{
 const v=start(),{n,c}=v,p=cacheAt(n,0);
 v.weather=fog?'fog':'clear';n.anchor='up';n.route='c0';
 assert.equal(cargoReach(n,p,fog),reach);
 move(v,p.x-reach-1,p.z);landWatch(v);
 assert.deepEqual(n.survey.finds,[]);assert.ok(!v.hail);assert.ok(!v.discovery);
 assert.equal(visibleCargo(n,p,fog),false);assert.equal(observedLocally(n,p,fog),false);
 assert.equal(rangeOrigin(n,p,fog),n.plot);assert.equal(sailingTarget(c,'c0'),undefined);
 move(v,p.x-reach,p.z);landWatch(v);
 assert.deepEqual(n.survey.finds,[0]);assert.equal(v.discovery,p);assert.match(v.hail,/发现漂浮物/);
 assert.ok(visibleCargo(n,p,fog));assert.ok(observedLocally(n,p,fog));
 assert.equal(rangeOrigin(n,p,fog),v.lead);assert.equal(relativeMark(n,caches[0],fog),p);
 assert.equal(sailingTarget(c,'shoal0'),p);assert.equal(captainTarget(c,'c0'),p);
 move(v,0,0);assert.equal(visibleCargo(n,p,fog),false);assert.equal(observedLocally(n,p,fog),false);
 assert.equal(sailingTarget(clone(c),'c0'),p);
});
test('僚舰可以在目视范围内先发现，旗舰远处仍依靠推算航位',()=>{
 const v=start(),{n,c}=v,p=cacheAt(n,0);
 move(v,p.x-550,p.z);Object.assign(n.fleet[1],{x:p.x-370,z:p.z});
 n.time+=2;updateSurvey(v,2);
 assert.equal(v.discovery,p);assert.equal(captainTarget(c,'c0'),p);
 assert.equal(visibleCargo(n,p,false),true);assert.equal(observedLocally(n,p,false),false);
 assert.equal(rangeOrigin(n,p,false),n.plot);
});
test('作业 · 旧位置不能起货，侧锚钩和镜头对准新筏，半程存档后入舱一次',()=>{
 const v=start(),{n,c,info}=v,p=cacheAt(n,0);
 move(v,caches[0].x,caches[0].z-54);
 assert.match(startSalvage(c,0),/超出/);assert.ok(!n.job);
 move(v,p.x,p.z-54);assert.equal(startSalvage(c,0),'');
 const {job}=n,{worker,label}=job;
 assert.equal(gearAt(n,info,0,worker,label),'kedge');assert.equal(worker,1);
 const frame=deckFraming(n,info,1.6);
 assert.ok(dist(frame,p)<57&&frame.distance<300);
 const islands=new Group(),deck=new DeckWork({islands}),raft=cargoRaft(null,chartObjects(c).find(q=>q.key==='c0'));
 islands.add(raft);
 try{
  assert.equal(workDeck(c,job.total*.38),null);
  deck.update(n,info);assert.equal(deck.mode,'kedge');
  const u={...n.fleet[worker],type:'swift',mount:1};
  const pose=recoveryPose({passage:n.passage,deckHaul:job,v:u,s:info[worker]});
  assert.equal(pose.side,1);assert.ok(pose.travel>0&&pose.travel<16);
  assert.ok(dist(deck.parts.kedge.getWorldPosition(new Vector3()),p)<2);
  const copy=clone(c);validateState(copy);const reloaded=new Convoy(copy);
  assert.equal(cacheAt(reloaded.n,0),p);
  assert.deepEqual(workDeck(copy,job.total),{kind:'lift',id:0,count:12});
  assert.equal(workDeck(copy,job.total),null);assert.equal(copy.cargo.grain.q,12);
  assert.equal(sailingTarget(copy,'c0'),undefined);
  move(v,caches[0].x,caches[0].z-54);
  assert.deepEqual(workDeck(c,job.total),{kind:'abort',lifting:true});assert.equal(c.cargo.grain,undefined);
 }finally{deck.dispose();raft.traverse(o=>o.geometry?.dispose())}
});
test('半舱打捞后存读，海图、瞄准和船长指向原筏的剩余箱数',()=>{
 const v=start(),{n,c}=v,p=cacheAt(n,0);
 move(v,p.x-44,p.z);
 deposit(c.cargo,'ore',free(c)-5);
 assert.equal(startSalvage(c,0),'');assert.equal(workDeck(c,60).count,5);
 const copy=clone(c);validateState(copy);
 const next=new Convoy(copy),q=captainTarget(next.c,'c0');
 assert.deepEqual(q,{...p,n:7});assert.equal(relativeMark(next.n,q),q);
 assert.deepEqual(sailingTarget(next.c,'c0'),q);
 assert.equal(cacheAt(next.n,0).n,12);assert.equal(caches[0].n,12);
});
test('桨艇避开真正的货筏，打捞后可以从原位置通过',()=>{
 const {n,info}=start(),p=cacheAt(n,0);
 const path={fleet:[{x:p.x-60,z:p.z,h:0}],passage:{}};
 const near=towLane(path,info,0,1),empty=towLane({...path,collected:[0]},info,0,1);
 assert.ok(near&&empty&&near.turn!==empty.turn);
 assert.ok(dist(near.b,p)>19);assert.ok(dist(empty.b,p)<19);
 assert.deepEqual(towLane({...path,passage:null},info,0,1),empty);
});
test('战斗未记航程计入误差，重获港灯后清除',()=>{
 const v=start(),{n}=v;
 Object.assign(n.plot,{unlogged:96,miles:1000,afloat:120});
 assert.equal(plotRadius(n),Math.round(Math.hypot(96,42,51.6)));
 traverse(v,.01);assert.equal(n.plot.unlogged,undefined);assert.equal(plotRadius(n),0);
});
