import assert from 'node:assert/strict';
import test from 'node:test';
import {newCampaign,moor} from '../src/game/campaign.js';
import {launchFleet,berths} from '../src/game/voyage.js';
import {sail} from '../src/game/calendar.js';
import {legInfo} from '../src/game/routes.js';
import {stats} from '../src/game/hulls.js';
import {deposit,group} from '../src/game/company.js';
import {alongside} from '../src/game/pilotage.js';
import {logbook} from '../src/ui/chronicle.js';
import {passageCard,voyagePlan} from '../src/ui/chart.js';

const pack={id:'passage',start:'first',nodes:{first:{lines:['海图'],choices:[],where:[1],goal:'送信'}}};
function landing({cargo=true,tie=true,impacts=0,hand=700}={}){
 const c=newCampaign({pack,founder:{},seed:42});
 launchFleet(c);
 const n=c.cruise;
 if(cargo)deposit(c.cargo,'grain',24);
 const p=tie?alongside(1,stats(group(c)[0])):berths[1];
 Object.assign(n.fleet[0],{x:p.x,z:p.z,h:p.h??0});
 Object.assign(n,{anchor:'down',lines:tie,impacts,legMiles:1000,handMiles:hand});
 const r=legInfo(c,c.at,1,c.fleet,n.style);
 c.credits=r.cost;
 return {c,n,r};
}

test('航费按全额验资，少一银铢时海上提示免费返航，在港提示先筹款',()=>{
 const {c,r}=landing();
 const a={c,pack};
 assert.match(voyagePlan(a,r),/靠港全额航费/);
 c.credits--;
 assert.match(voyagePlan(a,r),/航费还差 1 银铢/);
 const before=structuredClone(c);
 const reason=moor(c,1);
 assert.match(reason,/还差 1 银铢.*白鲸湾免费返航/);
 assert.doesNotMatch(reason,/卖货|短驳/);
 assert.deepEqual(c,before);
 c.credits++;
 assert.equal(moor(c,1),'');
 assert.equal(c.voyage.cost,r.cost);
 assert.equal(c.credits,Math.floor(.3*r.cost));
 const retry=sail(c,0);
 assert.match(retry,/^航费还差 [\d,]+ 银铢$/);
 assert.doesNotMatch(retry,/返航/);
});

test('跨港缺款仍能免费回出发港，不扣天数、不签章、不多记账',()=>{
 const {c,n}=landing();
 c.credits=0;
 assert.match(moor(c,1),/免费返航/);
 const before=structuredClone([c.day,c.trips,c.voyage,n.deliveries,c.cargo]);
 Object.assign(n.fleet[0],{x:berths[0].x,z:berths[0].z});
 n.lines=false;
 assert.equal(moor(c,0),'');
 assert.equal(n.underway,false);
 assert.equal(c.credits,0);
 assert.deepEqual([c.day,c.trips,c.voyage,n.deliveries,c.cargo],before);
});

test('引水簿按到港载货量签章，满七成手航的额外返还也适用于外锚地',()=>{
 for(const [situation,rate,stamp] of [
  [{hand:699},.24,true],[{},.30,true],[{impacts:1},.13,false],
  [{tie:false},.06,false],[{tie:false,hand:699},0,false],
  [{tie:false,impacts:1},0,false],[{cargo:false},0,false]
 ]){
  const {c,n,r}=landing(situation);
  assert.equal(moor(c,1),'');
  const p=c.voyage.pilotage;
  assert.equal(p.ratio,rate);
  assert.equal(p.bonus,Math.floor(r.cost*rate));
  assert.equal(c.credits,p.bonus);
  assert.equal(!!p.signed,stamp);
  assert.equal(!!n.deliveries.ports[1],stamp);
  const book=logbook({c,pack,tab:{log:'pilots'}});
  assert.match(book,/靠港载货 · 全额航费/);
  assert.match(book,/双缆靠泊.*返 13%.*双缆且无碰撞.*返 24%.*手动掌舵 ≥ 70%.*6%（含接驳）/s);
  if(situation.cargo===false){
   const card=passageCard({c,pack},c.voyage);
   assert.match(card,/data-act="loadCargo"/);
   assert.doesNotMatch(card,/去市集卖货/);
  }
 }
});
