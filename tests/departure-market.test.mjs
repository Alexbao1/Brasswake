import assert from 'node:assert/strict';
import test from 'node:test';
import {newCampaign,moor} from '../src/game/campaign.js';
import {free,deposit,qty} from '../src/game/company.js';
import {quote} from '../src/game/market.js';
import {legInfo,SAIL_STYLE} from '../src/game/routes.js';
import {firstOffer,sellFirst} from '../src/game/journey.js';
import {berths,caches,launchFleet,startSalvage} from '../src/game/voyage.js';
import {workDeck} from '../src/game/roadstead.js';
import {bazaarAction,market} from '../src/ui/bazaar.js';
import {harbor,navbar} from '../src/ui/harbor.js';
import {chart,chartAction,voyagePlan} from '../src/ui/chart.js';

const pack={id:'passage',start:'first',nodes:{first:{lines:['海图'],choices:[],where:[1],goal:'送信'}}};
function screen(founder={}){
 const c=newCampaign({pack,founder,seed:42});
 return {c,pack,options:{},focus:1,page:'port',tab:{market:'inventory'},to:1,sailStyle:'normal',
  buy:false,storage:true,item:'ore',amount:99,sortBy:'list',render(){},
  go(page,tab){this.page=page;if(tab)this.tab[page]=tab},
  run(fn,note,after){assert.equal(fn(),'');after?.()}};
}
function open(a){
 const before=structuredClone(a.c);
 assert.ok(bazaarAction(a,'loadCargo'));
 assert.deepEqual([a.page,a.tab.market,a.buy,a.storage],['market','spot',true,false]);
 const html=market(a);
 assert.deepEqual(a.c,before);
 return html;
}

test('装货与普通市集各走自己的入口，离港前确认也能直接备货',()=>{
 const a=screen();
 assert.match(harbor(a),/data-act="loadCargo"[^>]*>.*装货/);
 assert.match(chart(a),/data-act="loadCargo"[^>]*>.*装货/);
 assert.match(navbar(a),/data-act="go:market"/);
 a.confirm=(_,body)=>assert.match(body,/data-act="loadCargo"/);
 assert.ok(chartAction(a,'sail'));
 a.go('market');
 assert.deepEqual([a.tab.market,a.storage,a.buy],['inventory',true,false]);
 assert.match(open(a),/买下装船　10 箱/);
 assert.equal(a.item,'ore');
 assert.equal(a.amount,10);
 assert.ok(bazaarAction(a,'trade'));
 assert.equal(qty(a.c.cargo,'ore'),10);
 assert.equal(qty(a.c.ports[0].hold,'ore'),0);
});

test('首航打捞与第一次售罄后，再点装货不沿用旧卖单',()=>{
 const a=screen(),c=a.c,n=launchFleet(c);
 const move=p=>Object.assign(n.fleet[0],{x:p.x,z:p.z});
 move(caches[0]);
 assert.equal(startSalvage(c,0),'');
 assert.equal(workDeck(c,n.job.total).count,12);
 move(berths[1]);
 assert.equal(moor(c,1),'');
 Object.assign(a,{buy:false,storage:false,item:'grain',amount:12,to:0});
 assert.equal(sellFirst(c,firstOffer(c)),'');
 assert.equal(qty(c.cargo,'grain'),0);
 assert.match(open(a),/买下装船　10 箱/);
 assert.equal(a.item,'grain');
 assert.ok(bazaarAction(a,'trade'));
 assert.equal(qty(c.cargo,'grain'),10);
 assert.equal(c.cruise.receipt.n,12);
});

test('装货保留有效选货和主动填写的箱数，按余舱、库存与逐箱价格取上限',()=>{
 for(const key of ['own','stock','credit','choice']){
  const a=screen(),{c}=a;
  if(key==='own')deposit(c.cargo,'grain',free(c)-3);
  if(key==='stock')c.ports[c.at].stock.ore=3;
  if(key==='credit')c.credits=quote(c,0,'ore',3,true);
  if(key==='choice')Object.assign(a,{buy:true,storage:false,amount:3});
  assert.match(open(a),/买下装船　3 箱/);
  assert.equal(a.item,'ore');
  assert.equal(a.amount,3);
 }
});

test('满舱、售罄或余额不足时给出原因，并保持未成交',()=>{
 for(const [why,copy] of [['hold',/货舱已满/],['stock',/已售罄/],['credit',/还差 1 银铢/]]){
  const a=screen(),{c}=a;
  if(why==='hold')deposit(c.cargo,'grain',free(c));
  if(why==='stock')c.ports[0].stock.ore=0;
  if(why==='credit')c.credits=quote(c,0,'ore',1,true)-1;
  const html=open(a);
  assert.equal(a.amount,0);
  assert.match(html,copy);
  assert.match(html,/data-act="trade"[^>]*disabled/);
  if(why==='hold'){
   assert.match(html,/去货舱卸货/);
   assert.ok(bazaarAction(a,'storage','1'));
   assert.match(market(a),/买下存仓　1 箱/);
  }
 }
});

test('实船航行卡按航法报价，纯帆不提示耗煤，商约到期日含当天',()=>{
 for(const founder of [{},null]){
  const a=screen(founder),c=a.c;
  c.contracts.push({at:1,k:'grain',left:1,due:17});
  for(const style of Object.keys(SAIL_STYLE)){
   const r=legInfo(c,0,1,c.fleet,style);
   const card=voyagePlan(a,r);
   assert.doesNotMatch(card,/海上航速看风和船况/);
   assert.doesNotMatch(card,/拦截风险|截击风险|多花一天|缩短一天/);
   assert.ok(card.includes('第 17 天到期'));
   assert.equal(card.includes('燃煤 '),r.fuel>0);
   assert.ok(card.includes('靠港结算 '+r.days+' 天 · 航费 '+r.cost+' 银铢'));
   if(founder)assert.equal(r.fuel,0);
   else assert.ok(r.fuel>0);
  }
 }
});
