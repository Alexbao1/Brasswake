import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,validateState} from '../src/game/campaign.js';
import {ship,addShip,deposit,qty,worth} from '../src/game/company.js';
import {freightBonus,freightPosting,freightTrips} from '../src/game/freight.js';
import {scheduleRoute,pauseRoute,recall,updateRoutes,quoteRoute} from '../src/game/routes.js';
const empty={mode:'empty'};
const grain=(limit,mode='market')=>({mode,k:'grain',limit});
function outfit(out,back=empty,{guard='citadel',to=1,before}={}){
 const c=newCampaign({bonus:true});
 c.ports[6].built=true;c.credits=500000;
 const v=addShip(c,guard,'商路试航',{join:false});
 before?.(c);
 const data={boat:3,guard:v.id,to,floor:-10000,out,back};
 const offer=quoteRoute(c,{...data,from:c.at});
 assert.equal(scheduleRoute(c,data),'');
 const q=c.routes[0];assert.ok(q.run,q.status);
 return {c,q,offer};
}
function dock(c,q,raided=false){
 assert.ok(q.run,q.status);
 q.run.risk=Number(raided);
 c.day=q.run.due;updateRoutes(c);
 return q.history[0];
}

test('商路 · 一箱、十箱和满载按销售额及实售数量双重封顶',()=>{
 for(const [n,value] of [[0,0],[1,26],[10,266],[19,505],[20,532],[50,532]]){
  assert.equal(freightBonus(532,n,2e4),value);
  assert.equal(freightBonus(532,n,27),Math.min(value,4));
  assert.equal(freightBonus(532,n,0),0);
 }
 assert.equal(freightBonus(210,10,9999),105);
 assert.equal(freightBonus(322,5,9999),80);
 assert.equal(freightBonus(0,200,9999),0);
 const {c,q,offer}=outfit(grain(1));
 assert.equal(offer.allowance,532);assert.equal(offer.bonus,Math.floor(offer.deal.gross*.15));
 assert.equal(q.run.bonus,offer.bonus);
 const out=dock(c,q);
 assert.equal(out.bonus,Math.floor(out.gross*.15));assert.equal(out.delivered,1);
 assert.equal(q.run.bonus,0);
 assert.equal(pauseRoute(c,q.id),'');
 const back=dock(c,q,true);
 assert.equal(back.bonus,0);assert.equal(back.profit,-back.travel);
 assert.deepEqual([c.autoTrips,freightTrips(c),q.completed,q.deliveries],[2,1,2,1]);
 assert.equal(q.cash,c.credits-500000);assert.equal(q.total,q.cash);
 assert.ok(q.total<0);
 assert.equal(validateState(c),true);
});

test('商路 · 全损不记实交、不发补贴，遭劫不修复重伤船',()=>{
 for(const mode of ['supply','market','transfer']){
  const {c,q}=outfit(grain(1,mode),empty,{before:c=>deposit(c.ports[0].hold,'grain',1,40)});
  const vessel=ship(c,3);vessel.health=.423;
  pauseRoute(c,q.id);
  const h=dock(c,q,true);
  assert.equal(vessel.health,.423);
  assert.deepEqual([h.loss,h.delivered,h.gross,h.bonus,h.inventory,freightTrips(c),q.deliveries],[1,0,0,0,0,0,0]);
  assert.equal(h.bookLoss,h.cost+h.book);
  assert.equal(q.total,-h.bookLoss-h.travel);
  assert.equal(q.cash,c.credits-500000);
  assert.equal(qty(c.ports[1].hold,'grain'),0);
  assert.equal(validateState(c),true);
 }
});

test('商路 · 数量按遭劫后实交结算，销售使用实际港价和出航时的票号条款',()=>{
 const {c,q}=outfit(grain(17),empty,{guard:'auger'});
 assert.equal(q.run.allowance,210);
 c.ports[6].built=false;
 c.ports[1].stock.grain=0;
 pauseRoute(c,q.id);
 const h=dock(c,q,true);
 assert.ok(h.delivered>0&&h.delivered<17);assert.equal(h.delivered+h.loss,17);
 assert.equal(h.bonus,Math.min(Math.floor(h.delivered*210/20),Math.floor(h.gross*.15)));
 assert.equal(h.profit,h.gross+h.bonus-h.cost-h.travel);
 assert.equal(h.profit,c.credits-500000);
});

test('商路 · 采购或跨仓时只资本化存活货物和航费，售出不重复入账',()=>{
 for(const mode of ['supply','transfer'])for(const attacked of [false,true]){
  const balance=mode==='transfer'?860:0;
  const {c,q,offer}=outfit(grain(20,mode),grain(20,'warehouse'),{before:c=>{if(balance)deposit(c.ports[0].hold,'grain',20,balance)}});
  assert.equal(offer.bonus,0);
  pauseRoute(c,q.id);
  const h=dock(c,q,attacked);
  assert.equal(h.store,true);assert.equal(h.bonus,0);assert.equal(h.book,balance);
  assert.equal(h.bookLoss,Math.round((h.book+h.cost)*h.loss/20));
  assert.equal(h.inventory,h.book+h.cost-h.bookLoss+h.travel);
  assert.equal(h.inventory,worth(c.ports[1].hold));assert.equal(h.profit+h.bookLoss,0);
  assert.equal(q.total,c.credits-500000+h.inventory-balance);
  assert.deepEqual([q.deliveries,freightTrips(c)],[1,1]);
  pauseRoute(c,q.id);pauseRoute(c,q.id);
  assert.equal(q.run.book,h.inventory);
  const sale=dock(c,q);
  assert.equal(sale.gross+sale.bonus-sale.travel-h.inventory,sale.profit);
  assert.equal(worth(c.ports[1].hold),0);assert.equal(q.total,c.credits-500000-balance);
  assert.equal(q.cash,c.credits-500000);assert.equal(freightTrips(c),2);
  assert.equal(validateState(c),true);
 }
});

test('商路 · 独角往返矿港，任一程实交十箱才采一次，召回不重复采矿',()=>{
 for(const [n,m,to,paid] of [[9,9,1,false],[10,0,1,true],[0,10,1,true],[10,10,1,true],[13,10,3,false]]){
  const {c,q}=outfit(n?grain(n,'warehouse'):empty,m?grain(m,'warehouse'):empty,{guard:'auger',to,before:c=>{
   if(n)deposit(c.ports[0].hold,'grain',n,20*n);
   if(m)deposit(c.ports[to].hold,'grain',m,20*m);
  }});
  const start=c.steel;
  assert.equal(dock(c,q).mined,false);assert.equal(q.outbound,n);assert.equal(c.steel,start);
  assert.equal(validateState(c),true);
  recall(c,q.id);assert.equal(dock(c,q).mined,paid);
  updateRoutes(c);
  assert.equal(c.routes.length,0);assert.equal(c.steel,start+Number(paid));
  assert.equal(freightTrips(c),Number(n>0)+Number(m>0));
 }
});

test('商路 · 旧档保留既有解锁进度，旧在途定额受新规限制',()=>{
 const {c,q}=outfit(grain(1));
 c.autoTrips=34;q.completed=34;
 delete c.freightTrips;delete q.outbound;delete q.deliveries;
 delete q.run.allowance;q.run.bonus=532;
 assert.equal(validateState(c),true);assert.equal(freightTrips(c),34);
 const h=dock(c,q);assert.equal(h.bonus,Math.min(Math.floor(h.gross*.15),26));
 assert.equal(q.deliveries,35);
 delete q.run.allowance;q.run.bonus=532;
 assert.equal(dock(c,q).bonus,0);
 assert.deepEqual([freightTrips(c),c.autoTrips,q.deliveries,q.completed],[35,36,35,36]);
 assert.equal(validateState(c),true);
 const emptyRun={mode:'empty',n:0,travel:80,cost:0,bonus:532};
 assert.deepEqual(freightPosting(emptyRun,0,0),{bonus:0,netCash:-80,profit:-80,inventory:0,bookLoss:0});
});

test('商路 · 拒绝逆序或非整数的实交、去程记录',()=>{
 const {c}=outfit(grain(1));
 for(const [field,value] of [['freightTrips',1],['freightTrips',-1],['deliveries',.5],['deliveries',1],['outbound',-1],['outbound',3]]){
  const state=structuredClone(c);
  (field==='freightTrips'?state:state.routes[0])[field]=value;
  assert.throws(()=>validateState(state),/商队交付记录/);
 }
});
