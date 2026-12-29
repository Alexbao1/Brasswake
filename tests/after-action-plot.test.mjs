import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,engagePatrol,settle,sortie,validateState} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {afterActionPlot} from '../src/game/afterActionPlot.js';
import {bounds,islets} from '../src/game/archipelago.js';
import {weatherAt,fronts,phenomenon} from '../src/game/lookout.js';
import {windAt} from '../src/game/atlas.js';
import {clearanceAt,crossCurrent} from '../src/game/shiphandling.js';
import {logSight} from '../src/game/reckoning.js';
import {dist} from '../src/math.js';

function underway({x=100000,z=60000}={}){
 const c=newCampaign({founder:{}});c.day=2;
 const {n}=new Convoy(c);
 n.fleet.forEach((u,i)=>Object.assign(u,{x:x-140*i,z,h:.25+i*.1,anchored:false}));
 Object.assign(n,{time:70,anchor:'up',wake:[{x:x-5,z,h:.25}],legMiles:370,handMiles:190,
  plot:{x:x-33,z:z+12,fixX:x-193,fixZ:z-10,miles:164,at:20,afloat:21}});
 return c;
}
const finish=(c,time)=>({battleId:c.battle.spec.battleId,won:true,time,log:[],prizes:[]});

test('海战漂移 · 在接战日的实测洋流中收拢，保留纸图、旧误差与航程，复测后才能消除',()=>{
 const c=underway(),n=c.cruise,lead=n.fleet[0];
 assert.equal(weatherAt(c),'');
 n.pursuit[0]={x:lead.x+200,z:lead.z,h:0,speed:1};
 assert.equal(engagePatrol(c,0,false),'');
 n.sight=1.7;n.sightingLight=0;
 const old=structuredClone(n),t=123.5,report=finish(c,t);
 // Independent 20 Hz reference, deliberately crossing a change of daily wind.
 const point={...lead},wind=windAt(c.day);
 for(let i=1;i<=t*20;i++){
  const u=crossCurrent(point,old.time+i/20,wind);
  point.x+=u.x/20;point.z+=u.z/20;
 }
 assert.equal(settle(c,report),'');validateState(c);
 assert.notEqual(windAt(c.day),wind);
 assert(dist(lead,point)<.2);assert(dist(lead,old.fleet[0])>20);
 assert.equal(n.time,old.time+t);assert.equal(n.sight,0);assert(!('sightingLight' in n));
 assert.deepEqual(n.plot,{...old.plot,afloat:old.plot.afloat+t,battleAt:n.time});
 for(const key of ['legMiles','handMiles','sailed','fronts','lastFix'])assert.deepEqual(n[key],old[key]);
 assert(Math.abs(n.wake[0].x-lead.x+5)<1e-7);assert.equal(n.wake[0].z,lead.z);
 assert(settle(c,report));assert.equal(n.time,old.time+t);
 const fix=logSight(n,lead);
 assert.equal(fix.drift.seconds,21+t);assert.equal(fix.error,dist(old.plot,lead));
 assert.equal(n.plot.afloat,0);assert(!('battleAt' in n.plot));
});

test('海战漂移 · 流带增幅、战斗限时、连续作战与没有 afloat 的旧纸图',()=>{
 const c=underway(fronts.find(p=>phenomenon(p.id,2)==='set')),n=c.cruise;
 assert.equal(weatherAt(c),'set');
 const p={...n.fleet[0]},u=crossCurrent(p,n.time+.5,windAt(c.day));
 delete n.plot.afloat;
 afterActionPlot(c,{limit:1},{time:1000});
 assert(dist(n.fleet[0],{x:p.x+u.x*2.6,z:p.z+u.z*2.6})<1e-7);
 assert.equal(n.plot.afloat,51);assert.equal(n.plot.battleAt,71);
 afterActionPlot(c,{limit:420},{time:7.125});
 assert.equal(n.plot.afloat,58.125);assert.equal(n.plot.battleAt,78.125);
 assert.equal(n.plot.at,20);assert.equal(n.plot.x,p.x-33);
});

test('海战漂移 · 僚舰贴礁则全队停住，逼近海图边界时在最后安全点停漂，海钟照走',()=>{
 const c=underway(),n=c.cruise,b=islets[0],wing=n.fleet[1];
 Object.assign(wing,{x:b.x+b.r+28,z:b.z});
 const old=structuredClone(n.fleet);
 afterActionPlot(c,{limit:420},{time:60});
 assert.deepEqual(n.fleet,old);assert.equal(n.time,130);
 const d=underway({x:bounds.right-192,z:56500}),m=d.cruise;
 m.fleet[1].x=bounds.right-52;
 afterActionPlot(d,{limit:420},{time:120});
 assert(m.fleet[0].x>bounds.right-192);
 assert(clearanceAt(m.fleet[1])>24);assert.equal(m.time,190);
 assert(Math.abs(m.fleet[1].x-m.fleet[0].x-140)<1e-7);
});

test('海战漂移 · 旧战报缺时长不假造位移，压缩海图等候迁移，港务出击不动海上状态',()=>{
 const c=underway(),n=c.cruise,old=structuredClone(n.fleet);
 for(const time of [undefined,-5,NaN,Infinity])afterActionPlot(c,{},{time});
 assert.equal(n.time,70);assert.deepEqual(n.fleet,old);
 const before=structuredClone(n);
 assert.equal(sortie(c,'patrol',0),'');assert.equal(settle(c,finish(c,40)),'');
 assert.deepEqual(n,before);
 n.v=1;delete n.plot;
 afterActionPlot(c,{},{time:40});
 assert.equal(n.time,110);assert.deepEqual(n.fleet,old);assert(!n.plot);
});
