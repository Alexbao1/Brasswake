import assert from 'node:assert/strict';
import test from 'node:test';
import {newCampaign,startCareer,moor,validateState} from '../src/game/campaign.js';
import {arrivalChoices} from '../src/ui/journey.js';
import {operations} from '../src/ui/album.js';
import {launchFleet,caches,berths,startSalvage,takeCache} from '../src/game/voyage.js';
import {deposit,qty,take,free} from '../src/game/company.js';
import {firstOffer,sellFirst,firstSteps,activeGuide,gathered,firstRoute,checkReceipt} from '../src/game/journey.js';
import {quote,trade,sign,deliver} from '../src/game/market.js';
import {workDeck} from '../src/game/roadstead.js';
import {explore,sail} from '../src/game/calendar.js';
import {adopt} from '../src/game/collection.js';

function haul(c){
 assert.equal(takeCache(c,0),0);
 if(!free(c)){assert.match(startSalvage(c,0),/已满/);return 0}
 assert.equal(startSalvage(c,0),'');
 const seconds=c.cruise.job.total;
 assert.equal(workDeck(c,seconds*.5),null);
 assert.equal(takeCache(c,0),0);
 return workDeck(c,seconds*.5).count;
}
function start(n=12){
 const c=newCampaign(),route=launchFleet(c);
 if(n<12)deposit(c.cargo,'cloth',free(c)-n,1200);
 const pos=route.fleet[0];
 Object.assign(pos,{x:caches[0].x,z:caches[0].z});
 assert.equal(haul(c),n);
 return c;
}
function port(c){
 const n=c.cruise,p=berths[1];
 Object.assign(n.fleet[0],{x:p.x,z:p.z});n.cleared=true;
 assert.equal(moor(c,1),'');assert.ok(!c.encounter);
 assert.ok(validateState(structuredClone(c)));
 return c;
}
test('首航 · 目标跟随真实的打捞、靠港和售货，报价不改变任何余额，成交不重复',()=>{
 const c=newCampaign();
 assert.equal(firstRoute(c),'');launchFleet(c);assert.equal(firstRoute(c),'c0');
 Object.assign(c.cruise.fleet[0],{x:caches[0].x,z:caches[0].z});
 assert.equal(haul(c),12);assert.equal(firstRoute(c),'e0');assert.equal(firstOffer(c),null);
 assert.equal(gathered(c),12);port(c);
 const prior=structuredClone(c),offer=firstOffer(c);
 assert.ok(activeGuide(c));assert.deepEqual(prior,c);assert.equal(offer.n,12);
 assert.equal(offer.value,quote(c,1,'grain',12,false));
 assert.equal(sellFirst(c,offer),'');assert.equal(firstOffer(c),null);
 assert.equal(c.credits,prior.credits+offer.value);assert.equal(c.ports[1].stock.grain,prior.ports[1].stock.grain+12);
 assert.ok(c.cruise.receipt);assert.ok(!activeGuide(c));assert.ok(firstSteps(c).every(q=>q[2]));
 const done=structuredClone(c);
 assert.ok(sellFirst(c,offer));assert.deepEqual(done,c);assert.ok(validateState(done));
});
test('首航 · 仓库买卖和调拨不算卖出船货，首笔手动出售结束提示且不会被覆盖',()=>{
 const c=port(start());
 const q=take(c.cargo,'grain',12);deposit(c.ports[1].hold,'grain',12,q);
 assert.equal(firstOffer(c),null);assert.equal(trade(c,'grain',7,false,true),'');
 assert.ok(!c.cruise.receipt&&activeGuide(c));
 assert.equal(trade(c,'ore',3,true,false),'');assert.ok(!c.cruise.receipt);
 assert.equal(trade(c,'ore',1,false,false),'');const receipt=structuredClone(c.cruise.receipt);
 assert.equal(receipt.item,'ore');assert.equal(receipt.n,1);
 assert.equal(trade(c,'ore',1,false,false),'');assert.deepEqual(c.cruise.receipt,receipt);
});
test('首航 · 只卖实际打捞的上限，余舱不足时可部分打捞，满仓时直接跳过',()=>{
 const c=port(start(4));assert.equal(gathered(c),4);
 take(c.cargo,'cloth',25);deposit(c.cargo,'grain',16,800);
 const sale=firstOffer(c);assert.equal(sale.n,4);
 assert.equal(sellFirst(c,sale),'');assert.equal(qty(c.cargo,'grain'),16);
 const full=start(0);assert.equal(gathered(full),0);assert.equal(firstRoute(full),'e0');
 assert.equal(firstOffer(port(full)),null);
});
test('首航 · 商约全额预留，临时另签一份合约后旧报价不扣货也不记收入',()=>{
 const c=port(start()),order=c.requests.find(o=>o.at===1);
 const offer=firstOffer(c);assert.equal(order.k,'grain');assert.equal(sign(c,order.id),'');
 const before=structuredClone(c);
 assert.ok(sellFirst(c,offer));assert.deepEqual(c,before);
 assert.equal(firstOffer(c)?.n||0,Math.max(0,12-order.left));
 const additional=order.left+3-qty(c.cargo,'grain');
 if(additional>0)deposit(c.cargo,'grain',additional,300);
 const after=firstOffer(c);assert.equal(after.reserved,order.left);
 assert.equal(sellFirst(c,after),'');assert.equal(qty(c.cargo,'grain'),order.left);
 assert.equal(deliver(c,order.id),'');assert.equal(c.ordersDone,1);
 assert.equal(c.cruise.receipt.value,after.value);
});
test('首航 · 商约只交私仓不结算首航，交付船货时按实际付款记一笔，不额外发银铢',()=>{
 const c=port(start()),o=c.requests.find(q=>q.at===1);
 assert.equal(sign(c,o.id),'');deposit(c.ports[1].hold,'grain',1,10);
 assert.equal(deliver(c,o.id,1),'');assert.ok(!c.cruise.receipt);
 const before=c.credits;
 assert.equal(deliver(c,o.id,2),'');
 assert.equal(c.credits-before,o.unit*2);
 assert.deepEqual(c.cruise.receipt,{at:1,day:c.day,item:'grain',n:2,value:o.unit*2,source:'contract'});
 assert.ok(!activeGuide(c));assert.ok(validateState(structuredClone(c)));
});
test('首航 · 报价过期、部分字段被改及异常收据拒绝写入，旧存档可继续',()=>{
 const c=port(start());
 for(const field of ['value','n','day','book','reserved']){
  const old=firstOffer(c),before=structuredClone(c);old[field]++;
  assert.ok(sellFirst(c,old));assert.deepEqual(c,before);
 }
 assert.ok(checkReceipt(c));assert.equal(sellFirst(c,firstOffer(c)),'');
 for(const edit of [{value:-5},{day:c.day+1},{at:2},{item:'ghost'},{n:0},{source:'unknown'}]){
  const broken=structuredClone(c);Object.assign(broken.cruise.receipt,edit);
  assert.throws(()=>validateState(broken),/海上/);
 }
 delete c.cruise.receipt;assert.ok(validateState(c));
});

function dockFirst(seed,guide){
 const c=newCampaign({seed}),n=launchFleet(c);
 Object.assign(n.fleet[0],{x:caches[0].x,z:caches[0].z});
 assert.equal(haul(c),12);
 Object.assign(n.fleet[0],{x:berths[1].x,z:berths[1].z});
 n.guide=guide;
 assert.equal(moor(c,1),'');
 assert.ok(validateState(structuredClone(c)));
 return c;
}
test('首航 · 随机目击自动留记，可先成交再不花勘探费重返，不自动付款或收船',()=>{
 const guided=dockFirst(6,true),free=dockFirst(6,false);
 assert.equal(free.encounter.kind,'wild');assert.equal(free.encounter.type,'gyro');
 assert.equal(guided.encounter,null);assert.equal(guided.seen.gyro,true);
 const receipt=arrivalChoices({c:guided},guided.voyage);
 assert.match(receipt,/已记下「陀螺型」的位置/);
 assert.doesNotMatch(receipt,/远洋勘探|重返标记地点/);
 assert.equal(guided.credits,free.credits);assert.deepEqual(guided.cargo,free.cargo);
 assert.equal(adopt(free,'wait'),'');assert.deepEqual(guided.seen,free.seen);
 assert.equal(sellFirst(guided,firstOffer(guided)),'');
 const c=structuredClone(guided);assert.ok(validateState(c));
 const {credits,day}=c;
 assert.equal(explore(c,'gyro'),'');assert.equal(c.encounter.kind,'wild');
 assert.equal(c.credits,credits);assert.equal(c.day,day);
 assert.equal(c.collection.includes('gyro'),false);
 assert.equal(adopt(c,'pay'),'');assert.ok(c.credits<credits);assert.equal(c.seen.gyro,undefined);
 assert.equal(c.ships.filter(v=>v.type==='gyro').length,1);
 assert.ok(validateState(c));
});
test('首航 · 新档先留记，三趟三港后才在当地显示免费重返入口',()=>{
 const c=startCareer({seed:6});
 const dock=id=>{
  const n=launchFleet(c),{x,z}=berths[id];
  Object.assign(n.fleet[0],{x,z});
  assert.equal(moor(c,id),'');
 };
 const survey=()=>operations({c,tab:{operations:'survey'},survey:'gyro'});
 dock(1);
 assert.equal(c.seen.gyro,true);
 const receipt=arrivalChoices({c},c.voyage);
 assert.match(receipt,/已记下「陀螺型」的位置/);
 assert.doesNotMatch(receipt,/远洋勘探|重返标记地点/);
 assert.doesNotMatch(survey(),/data-act="explore:gyro"|重返标记地点/);
 dock(2);
 dock(1);
 assert.equal(c.trips,3);
 assert.equal(new Set(c.visited).size,3);
 assert.match(survey(),/data-act="explore:gyro"[^>]*>重返标记地点/);
 const {day,credits}=c;
 assert.equal(explore(c,'gyro'),'');
 assert.equal(c.encounter.type,'gyro');
 assert.equal(c.day,day);
 assert.equal(c.credits,credits);
 assert.ok(!c.collection.includes('gyro'));
});
test('首航 · 盐滩已给过交战选择，实航靠岸不再二次掷出拦截，直接派遣仍有风险',()=>{
 const guided=dockFirst(14,true),free=dockFirst(14,false);
 assert.equal(free.encounter,null);
 const commercial=newCampaign({seed:14});
 assert.equal(sail(commercial,1),'');
 assert.equal(commercial.encounter.kind,'intercept');
 assert.equal(guided.encounter,null);assert.equal(guided.trips,1);assert.equal(firstOffer(guided).n,12);
 assert.equal(guided.credits,free.credits);
 assert.deepEqual(guided.cargo,free.cargo);
});
