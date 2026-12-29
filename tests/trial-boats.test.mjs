import test from 'node:test';
import assert from 'node:assert/strict';
import {D,angle,dist} from '../src/math.js';
import {makePilotDrill,trialBoats} from '../src/game/pilotDrill.js';
import {validateState} from '../src/game/campaign.js';
import {addShip} from '../src/game/company.js';
import {Convoy} from '../src/game/voyage.js';
import {readBerth} from '../src/game/leadingLine.js';
import {shores,localPoint} from '../src/game/archipelago.js';
import {portOwner,berthTrial} from '../tools/berth-study.mjs';

test('试船 · 任何港口或自有旗舰，六种动力共用交舵点，图鉴、借船、货舱、时间均不带回商会',()=>{
 const c=portOwner();
 addShip(c,'ray','远航',{join:false});
 c.cargo.grain=11;c.day=12;c.cruise.time=3420;
 assert.equal(Object.keys(trialBoats).length,6);
 for(const land of shores){
  c.at=land.port;
  const owner=structuredClone(c);
  const home=makePilotDrill(c);
  assert.deepEqual(home.fleet,c.fleet);assert.deepEqual(home.cargo,c.cargo);
  for(const plant of Object.keys(trialBoats)){
   const fresh=makePilotDrill(c,plant),v=new Convoy(fresh);
   assert.equal(validateState(fresh,null),true);
   assert.equal(v.lead.drive,plant);
   const a=localPoint(land,v.lead);
   assert.ok(Math.abs(a.x+420)<1e-6&&Math.abs(a.z-land.r-82)<1e-6);
   assert.equal(fresh.day,c.day);assert.equal(v.n.time,c.cruise.time);
   assert.equal(v.n.fleet.length,2);assert.equal(v.n.fleet[1].drive,'sail');
   assert.ok(dist(v.n.fleet[1],v.station(1))<1e-6);
   assert.deepEqual(fresh.cargo,{});
   v.step(2.2,1);fresh.credits++;fresh.ships.at(-1).name='模拟机';
   assert.deepEqual(c,owner);
  }
 }
});

test('泊位观测 · 船身斜进的分量不能再算成岸流，左右舷和倒车同理',()=>{
 for(const side of ['右舷','左舷'])for(const speed of [5,-5]){
  const s=side==='右舷'?-1:1,facing=s>0?0:Math.PI;
  const q={id:0,distance:50,side,facing,gap:18};
  const v={n:{anchor:'up',time:23},lead:{h:angle(facing+Math.asin(-.2)*s),speed}};
  assert.equal(readBerth(v,q),null);
  v.n.time+=.5;assert.equal(readBerth(v,q),null);
  v.n.time+=2;q.gap-=speed*.2*2.5;
  const r=readBerth(v,q);assert.ok(Math.abs(r.drift)<1e-6&&Math.abs(r.closing-speed*.2)<1e-6);
  assert.equal(r.seconds,2.5);assert.equal(readBerth(v,q),r);
  v.n.time+=2.5;q.gap-=speed*.2*2.5+1;
  assert.ok(Math.abs(readBerth(v,q).drift+.26)<1e-6);
  v.n.lastImpact={at:v.n.time};assert.equal(readBerth(v,q),null);
  v.n.time+=3;assert.equal(readBerth(v,q),null);
  v.n.time+=7;assert.equal(readBerth(v,q),null);
  v.n.time+=2.5;assert.equal(readBerth(v,{...q,id:4}),null);
  v.n.anchor='down';assert.equal(readBerth(v,q),null);
  assert.equal(Object.hasOwn(v.n,'quayWatch'),false);
 }
});

test('试船 · 六种动力能以手舵靠泊，暴雨下的单桨也能靠岸距和自选罗经舵完成',()=>{
 const c=portOwner();c.cruise.time=750;
 for(const plant of Object.keys(trialBoats)){
  const r=berthTrial(c,plant,'gap');
  assert.ok(r.clean&&r.taps<=8,JSON.stringify(r));
 }
 c.at=1;
 for(const mode of ['trend','compass']){
  const r=berthTrial(c,'screw',mode,true);
  assert.ok(r.clean&&r.taps>0,JSON.stringify(r));
 }
});
