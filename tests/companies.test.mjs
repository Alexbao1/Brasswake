import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,validateState,settle,sortie} from '../src/game/campaign.js';
import {ship,group,assigned,free,commission,service,addShip,weight,deposit,qty,equip,moveCargo,roster,materials,repairPrice} from '../src/game/company.js';
import {newMarket,bestFreight,trade,quote,prices,affordable,sign,deliver,fill} from '../src/game/market.js';
import {make,production,invest,setAuto,construction} from '../src/game/industry.js';
import {legInfo,scheduleRoute,quoteRoute,recall,pauseRoute,redirect} from '../src/game/routes.js';
import {advanceDay,lighter,layover,sail,explore,evade} from '../src/game/calendar.js';
import {bid,inquire,claim,trackHull,adopt,NESTS,POOLS,PERMITS,PRIZE_PORTS} from '../src/game/collection.js';
import {TYPES,HULLS,stats} from '../src/game/hulls.js';
import {ITEMS,PORTS,WORKS} from '../src/game/atlas.js';
import {rng,choose,random,sum} from '../src/math.js';

test('市场逐箱结算，先买后卖或换船不能在同一报价获利',()=>{
 const c=newCampaign({bonus:true});c.credits=1e7;
 for(const type of ['regent','dawn','fog'])addShip(c,type,'检验');
 const orig=c.fleet.slice();
 for(const p of PORTS)for(const k of ITEMS){
  c.at=p.id;const stocks=c.ports[p.id].stock,n=Math.min(32,stocks[k]);
  const initial=c.credits,x=quote(c,c.at,k,n);
  roster(c,3,'join');
  assert.equal(trade(c,k,n,true),'');
  const before=c.credits;
  c.fleet=orig.slice();
  assert.equal(trade(c,k,n,false),'');assert.ok(c.credits<initial,k);
  const y=c.credits;
  assert.equal(trade(c,k,n,true),'');assert.equal(y-c.credits,x);
  assert.equal(trade(c,k,n,false),'');assert.ok(c.credits<y);
  assert.ok(c.credits>before-x);
 }
 validateState(c);
});
test('履约部分交付，过期与应用折扣都保留可核对的记录',()=>{
 const c=newCampaign(),o=c.requests.find(q=>q.at===1);assert.ok(o);
 assert.equal(sign(c,o.id),'');assert.equal(trade(c,o.k,o.n),'');
 assert.equal(sail(c,1,'safe'),'');if(c.encounter)evade(c,'dodge');
 const initial=c.credits;assert.equal(deliver(c,o.id,2),'');assert.equal(o.left,o.n-2);
 assert.equal(deliver(c,o.id),'');assert.equal(c.credits-initial,o.unit*o.n+o.premium);
 assert.equal(c.contracts.length,0);assert.equal(c.ordersDone,1);
 const req=c.requests[1];sign(c,req.id);advanceDay(c,req.due-c.day+1);assert.equal(c.contracts.length,0);
 validateState(c);
});
test('真实生产消耗，停产后补货可以复工，产业特许可领',()=>{
 const c=newCampaign({bonus:true});c.at=1;
 const p=c.ports[1],recipe=production(c,0);
 assert.equal(recipe.days,2);assert.ok(make(c,0));
 for(const [k,n] of Object.entries(construction(c).items))deposit(p.hold,k,n);
 assert.equal(invest(c),'');assert.ok(c.ports[1].built);assert.equal(claim(c,'forge'),'');
 assert.equal(setAuto(c,0),'');assert.ok(p.stalled);
 for(const [k,n] of Object.entries(recipe.input))deposit(p.hold,k,n);
 const before=c.steel;advanceDay(c,1);assert.equal(p.jobs.length,1);
 assert.equal(weight(p.hold),0);advanceDay(c,2);assert.equal(c.steel,before+4);
 assert.ok(p.stalled);assert.equal(commission(c,'forge'),'');
 validateState(c);
});
test('装配永久购置，超载不能换船，加入与退役保留舰名和战史',()=>{
 const c=newCampaign({bonus:true}),v=c.ships[0],base=c.credits;
 assert.equal(equip(c,v,0,1),'');assert.ok(c.credits<base);
 const paid=c.credits;assert.equal(equip(c,v,0,0),'');assert.equal(equip(c,v,0,1),'');assert.equal(c.credits,paid);
 deposit(c.cargo,'grain',free(c));
 assert.ok(roster(c,v.id,'reserve'));assert.ok(equip(c,v,2,3));
 assert.equal(moveCargo(c,'grain',qty(c.cargo,'grain')),'');assert.equal(roster(c,v.id,'reserve'),'');
 assert.equal(roster(c,v.id,'flag'),'');assert.equal(c.fleet[0],v.id);validateState(c);
});
test('雇佣的是实体商船，不能重复分配，预留现金可暂停，召回不会销毁船和货',()=>{
 const c=newCampaign({bonus:true});
 const q={boat:3,to:1,out:{mode:'auto'},back:{mode:'auto'}};
 const initial=c.credits;
 assert.equal(scheduleRoute(c,q),'');assert.ok(scheduleRoute(c,q));
 assert.ok(roster(c,3,'join'));const a=assigned(c,3);
 assert.ok(a.run);assert.ok(c.credits<initial);
 assert.equal(pauseRoute(c,a.id),'');advanceDay(c,a.run.days);
 assert.equal(a.completed,1);assert.equal(a.run,null);
 assert.equal(c.credits-initial,a.history[0].netCash);
 assert.equal(recall(c,a.id),'');assert.equal(c.routes.length,0);assert.ok(ship(c,3));
 c.reserve=c.credits;assert.equal(scheduleRoute(c,q),'');assert.equal(c.routes[0].run,null);
 validateState(c);
});
test('商队定向供货，仓间原料进入第二港私仓，工头自动消耗',()=>{
 const c=newCampaign({bonus:true});c.ports[1].built=true;c.ports[1].automation=0;c.ports[1].batch=1;
 deposit(c.ports[0].hold,'ore',8);deposit(c.ports[1].hold,'coal',3);
 assert.equal(scheduleRoute(c,{boat:3,to:1,out:{mode:'transfer',k:'ore'},back:{mode:'empty'}}),'');
 const q=c.routes[0];q.run.risk=0;
 advanceDay(c,q.run.days);
 assert.equal(q.completed,1);assert.equal(qty(c.ports[1].hold,'ore'),3);
 const old=c.steel;advanceDay(c,2);assert.equal(c.steel,old+4);
 validateState(c);
});
test('穷困有恢复渠道，探险保底可以暂离重返，拍卖和海战不会丢失藏船',()=>{
 const c=newCampaign({lead:'kite'});c.credits=0;
 for(let i=0;i<3;i++)lighter(c);assert.ok(c.credits>0);
 c.credits=4e5;c.at=3;trackHull(c,'ray');
 for(let i=0;i<3&&!c.encounter;i++)assert.equal(explore(c),'');
 assert.equal(c.encounter.type,'ray');assert.equal(adopt(c,'wait'),'');assert.equal(c.encounter,null);
 assert.equal(explore(c),'');assert.equal(adopt(c,'pay'),'');assert.ok(c.collection.includes('ray'));
 const a=c.auctions[0];assert.equal(inquire(c,0),'');
 let turns=0;while(!a.sold&&turns++<23)assert.equal(bid(c,0,1),'');
 assert.ok(a.sold);const length=c.ships.length;
 sortie(c,'patrol',0);const log=c.battle.spec.friends.map(v=>({serial:v.id,team:0,max:stats(v).hp,end:0,kills:0,damage:0}));
 settle(c,{battleId:c.battle.spec.battleId,won:false,reason:'失利',log,prizes:[],time:90});assert.equal(c.ships.length,length);
 assert.ok(group(c).every(v=>v.health>0&&v.battles===1));validateState(c);
});
test('48 种舰船全有对应来源与获取入口，所有造船许可均能在自由生涯中取得',()=>{
 const c=newCampaign();c.credits=8e6;c.steel=7000;c.cores=1550;c.renown=30;
 for(const type of POOLS.yard)if(!c.collection.includes(type))assert.equal(commission(c,type),'');
 for(const type of POOLS.works){c.ports[PERMITS[type]].built=true;assert.equal(claim(c,type),'');assert.equal(commission(c,type),'')}
 for(const type of POOLS.wild){
  c.at=NESTS[type].at;for(let i=0;i<3&&!c.encounter;i++)explore(c,type);
  assert.equal(c.encounter.type,type);assert.equal(adopt(c,'pay'),'');
 }
 for(let i=0;i<8;i++){
  for(const a of c.auctions){
   if(c.collection.includes(a.type))continue;
   for(let n=0;n<11&&!a.sold;n++)bid(c,a.index,2);
   assert.ok(a.sold);
  }
  advanceDay(c,6);
 }
 for(const type of POOLS.prize){
  c.at=PRIZE_PORTS[type];assert.equal(sortie(c,'hunt',type),'');assert.equal(c.battle.spec.enemies[0],type);
  settle(c,{battleId:c.battle.spec.battleId,won:true,reason:'降旗',log:[],prizes:[type],time:113});
 }
 for(const type of [...POOLS.museum,...POOLS.story])assert.equal(claim(c,type),'');
 assert.deepEqual(c.collection.slice().sort(),TYPES.slice().sort());validateState(c);
});
test('长时间随机交易、换港、调拨和每日更新仍能通过存档校验',()=>{
 const c=newCampaign({bonus:true}),R=rng(3293);
 for(let j=0;j<666;j++){
  const k=choose(ITEMS,R()),n=Math.ceil(R(1,30));
  if(c.encounter?.kind==='wild')adopt(c,'wait');
  else if(c.encounter)evade(c,c.encounter.kind==='intercept'?'dodge':'ignore');
  switch(Math.floor(R(0,8))){
   case 0:case 1:trade(c,k,n,true,R()>.5);break;
   case 2:trade(c,k,qty(c.cargo,k),false);break;
   case 3:trade(c,k,qty(c.ports[c.at].hold,k),false,true);break;
   case 4:sail(c,Math.floor(R(0,8)),choose(['fast','normal','safe'],R()));break;
   case 5:moveCargo(c,k,n,R()>.5);break;
   case 6:make(c,Math.floor(R(0,9)));break;
   default:lighter(c);
  }
  validateState(c);
 }
});
