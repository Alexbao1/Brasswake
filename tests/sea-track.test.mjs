import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,engagePatrol,settle} from '../src/game/campaign.js';
import {weatherAt} from '../src/game/lookout.js';
import {Convoy,localFlow} from '../src/game/voyage.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {createBattle,replay,order,tick} from '../src/sim/battle.js';
import {afterActionPlot} from '../src/game/afterActionPlot.js';
import {chartOrigin,dueSight,plotRadius} from '../src/game/chartPosition.js';
import {logSight} from '../src/game/reckoning.js';
import {checkCruise} from '../src/game/seaLog.js';
import {islets} from '../src/game/archipelago.js';
import {clearanceAt} from '../src/game/shiphandling.js';
import {angle,coords,dist,xy} from '../src/math.js';

function underway(h=.58,lead='kite'){
 const c=newCampaign({founder:{},lead}),{n}=new Convoy(c);
 const flag=n.fleet[0];
 Object.assign(flag,{x:100000,z:60000,h,anchored:false});
 Object.assign(n.fleet[1],xy(flag,-145,110),{h:angle(h+.17),anchored:false});
 Object.assign(n,{anchor:'up',time:70,wake:[],legMiles:370,handMiles:190,
  plot:{x:flag.x-33,z:flag.z+12,fixX:flag.x-193,fixZ:flag.z-10,miles:164,at:20,afloat:21}});
 n.pursuit[0]={...xy(flag,219,0),h:angle(h+Math.PI),speed:1};
 return c;
}
function meet(c,lesson){
 assert.equal(engagePatrol(c,0,lesson),'');
 const {spec}=c.battle;
 assert.equal(spec.seaTrack,true);assert.equal(spec.approach.lesson,lesson);
 return createBattle(spec);
}

test('接战航向 · 不摆教学阵时保留实测阵位，教侧炮和鱼叉时随旗舰一起转向',()=>{
 for(const h of [0,.71,Math.PI/2,Math.PI,-Math.PI/2,-2.31]){
  const c=underway(h),[flag,wing]=c.cruise.fleet;
  const w=meet(c,false),[u,v,t]=w.ships;
  assert(w.marine);assert(Math.abs(angle(u.h-h))<1e-9);
  assert(Math.abs(angle(v.h-wing.h))<1e-9);
  assert(Math.hypot(v.x-u.x-wing.x+flag.x,v.z-u.z-wing.z+flag.z)<1e-7);
  assert(Math.abs(coords(u,t).f-219)<1e-7);
  for(const lead of ['kite','winch']){
   const a=meet(underway(h,lead),true),[ship,,enemy]=a.ships;
   assert(Math.abs(angle(ship.h-h))<1e-9);
   const {f,r}=coords(ship,enemy),bow=lead==='winch';
   assert(bow?f>240&&Math.abs(r)<1e-7:r< -190&&Math.abs(f)<50);
   assert.equal(order(a,[ship.id],bow?'skill':'fire',{target:0}),'');
   const worked=()=>bow?a.cables.some(q=>q.owner===ship.id&&q.phase==='bound'):ship.score.shots>0;
   while(!worked()&&a.time<9&&!a.outcome)tick(a);
   assert(worked(),lead+' '+h);
  }
 }
});

// The same helm order can turn through the wrap without completing half
// a circle after damage. Exercise the original heading and a longer turn.
for(const startHeading of [.58,2.5])test('战场航迹 · 右满舵穿过正负 π，读档后仍按实际航程、转角与接战日海流收拢 '+startHeading,()=>{
 const c=underway(startHeading),n=c.cruise,weather=weatherAt(c);
 const w=meet(c,false),{spec}=c.battle,[ship]=w.ships;
 const start={...ship},old=structuredClone(n);
 spec.limit=w.limit=80;
 assert.equal(order(w,[ship.id],'gear',{value:3}),'');
 assert.equal(order(w,[ship.id],'helm',{value:1}),'');
 let run=0,turn=0,mid,crossed=false;
 while(!w.outcome){
  const {x,z,h}=ship;
  tick(w);run+=Math.hypot(ship.x-x,ship.z-z);turn+=Math.abs(angle(ship.h-h));
  if(h>0&&ship.h<0&&h-ship.h>Math.PI)crossed=true;
  if(w.time===30){
   c.battle.record={at:w.tick,commands:structuredClone(w.commands),selection:[ship.id],target:0,bridge:true};
   mid=parseArchive(serialized(c));
  }
 }
 assert(run>200&&crossed&&turn>Math.PI-startHeading);
 if(startHeading===2.5)assert(turn>Math.PI);
 const r=w.outcome.atSea;
 assert.deepEqual(r,{x:ship.x-start.x,z:ship.z-start.z,h:ship.h,run,turn});
 const {record}=mid.battle,again=replay(mid.battle.spec,record.commands,record.at);
 while(!again.outcome)tick(again);
 assert.deepEqual(again.outcome.atSea,r);
 // Reference at 20 Hz. Only the voyage endpoint is measured, not every battle bend.
 const mark={...old.fleet[0]},steps=Math.ceil(w.time*20),dt=w.time/steps;
 for(let i=0;i<steps;i++){
  const {current}=localFlow(mark,old.time+(i+.5)*dt,c.day,weather);
  mark.x+=r.x/steps+current.x*dt;mark.z+=r.z/steps+current.z*dt;
 }
 assert.equal(settle(c,w.outcome),'');assert.equal(settle(mid,again.outcome),'');
 const saved=parseArchive(serialized(mid)),sea=new Convoy(saved);
 assert.deepEqual(sea.n.fleet,n.fleet);assert.deepEqual(sea.n.plot,n.plot);
 assert(checkCruise(saved));assert(dist(sea.lead,mark)<.2);assert.equal(sea.lead.h,r.h);
 const {unlogged,...paper}=sea.n.plot;
 assert(unlogged>run);assert(dueSight(sea.n));
 assert.deepEqual(paper,{...old.plot,afloat:old.plot.afloat+w.time,battleAt:old.time+w.time});
 assert.equal(chartOrigin(sea.n),sea.n.plot);assert(dist(sea.n.plot,sea.lead)>35);
 assert.equal(sea.n.legMiles,old.legMiles);assert.equal(sea.n.handMiles,old.handMiles);
 sea.n.plot.unlogged=-1;assert(!checkCruise(saved));
});

test('复测 · 绕了一圈回到接战点也要扩大误差，不能把漏记的转向误报成海流',()=>{
 const c=underway(),n=c.cruise,flag=n.fleet[0],radius=plotRadius(n);
 afterActionPlot(c,{seaTrack:true,limit:420},{time:200,atSea:{x:0,z:0,h:flag.h,run:2200,turn:Math.PI*2}});
 assert(plotRadius(n)>radius+2000&&dueSight(n));
 assert.equal(chartOrigin(n),n.plot);assert(dist(n.plot,flag)/n.plot.afloat<3.5);
 const fix=logSight(n,flag);
 assert(fix.error>0&&!fix.drift);
 assert.equal(plotRadius(n),0);assert.equal(dist(chartOrigin(n),flag),0);
 assert(!n.plot.battleAt&&!n.plot.unlogged&&!dueSight(n));
});

test('战场外有暗礁 · 即使终点在礁后开阔水面，僚舰过不去，全队也得停在礁前',()=>{
 const c=underway(),n=c.cruise,[flag,wing]=n.fleet,b=islets[0];
 Object.assign(wing,{x:b.x-b.r-350,z:b.z});Object.assign(flag,{x:wing.x,z:b.z+b.r+260});
 const old=structuredClone(n.fleet);
 assert(clearanceAt({x:wing.x+1100,z:wing.z})>60);
 afterActionPlot(c,{seaTrack:true,limit:420},{time:35,atSea:{x:1100,z:0,h:0,run:1110,turn:.58}});
 assert.equal(n.time,105);assert(wing.x>old[1].x+150&&wing.x<b.x-b.r);
 assert(clearanceAt(wing)>24&&clearanceAt(flag)>32);
 assert(Math.abs(wing.x-flag.x)<1e-6);
 assert(Math.abs(wing.z-flag.z-old[1].z+old[0].z)<1e-6);
});

test('旧接战存档 · 保留原教学开场和复播，无战斗航迹时只随海流漂移',()=>{
 const c=underway(-1.1);
 assert.equal(engagePatrol(c,0,true),'');
 delete c.battle.spec.seaTrack;
 const saved=parseArchive(serialized(c)),{spec}=saved.battle,n=saved.cruise;
 const origin={...n.fleet[0]},old=structuredClone(n.plot);
 spec.limit=32;
 const w=createBattle(spec);
 assert.equal(w.ships[0].h,0);assert(!w.atSea);
 assert.equal(order(w,[w.flag],'fire',{target:0}),'');
 while(!w.outcome)tick(w);
 assert(!w.outcome.atSea);assert.deepEqual(replay(spec,w.commands,w.tick).outcome,w.outcome);
 assert.equal(settle(saved,w.outcome),'');
 assert(checkCruise(saved));assert.equal(n.fleet[0].h,origin.h);
 assert.deepEqual(n.plot,{...old,afloat:old.afloat+w.time,battleAt:n.time});
 const drift=dist(n.fleet[0],origin);
 assert(drift>0&&drift<2.7*w.time);
 assert(logSight(n,n.fleet[0]).drift);
});
