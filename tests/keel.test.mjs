import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HULLS,stats,vessel} from '../src/game/hulls.js';
import {newCampaign,OPENING,validateState,sortie,settle} from '../src/game/campaign.js';
import {commission,equip,service,repaint,repairPrice,roster,group,ship,workingReserve,free} from '../src/game/company.js';
import {reserveLot,bid,auctionList,POOLS,inquire,catalogue} from '../src/game/collection.js';
import {paperwork,berth,inspect,original} from '../src/game/shipyard.js';
import {edition,paperWear,weathering,stateOf,serviceWear} from '../src/game/keel.js';
import {createBattle,replay,step} from '../src/sim/battle.js';
import {advanceDay} from '../src/game/calendar.js';
import {scheduleRoute,pauseRoute} from '../src/game/routes.js';
const copy=v=>JSON.parse(JSON.stringify(v));
const rich=()=>({...newCampaign({seed:9801}),credits:1e7,steel:3300,cores:430,renown:200});
test('同型三选 · 验船不动随机数，船台保留另外两艘，交付的是原件，过期报价不可复用',()=>{
 const c=rich(),before=copy(c);
 const boats=[0,1,2].map(i=>berth(c,'kite',i));
 assert.equal(new Set(boats.map(q=>q.keel.monogram)).size,3);
 assert.equal(new Set(boats.map(q=>q.paint)).size,3);
 assert.deepEqual(boats[2].fit.slice(0,3),[0,0,2]);
 assert.notDeepEqual(boats[1].fit,boats[0].fit);assert.ok(boats[1].fit[0]);
 assert.deepEqual(copy(c),before);assert.deepEqual(boats, [0,1,2].map(i=>berth(copy(c),'kite',i)));
 for(const i of [1,2,0]){
  const q=boats[i];
  assert.equal(commission(c,'kite',i,q.keel.stamp),'');
  const v=c.ships.at(-1);assert.deepEqual(v.keel,q.keel);assert.deepEqual(stats(v),stats(q));
  v.fit.forEach((n,j)=>assert.ok(v.owned[j]&1<<n));
  assert.equal(equip(c,v,0,0),'');
  assert.deepEqual(original(v).fit,q.fit);
  const prior=copy(c);
  assert.ok(commission(c,'kite',i,q.keel.stamp));assert.deepEqual(copy(c),prior);
 }
 assert.equal(berth(c,'kite',1),null);
 advanceDay(c,12);assert.notDeepEqual(paperwork(c,'kite',1),boats[1].keel);
 assert.equal(validateState(copy(c)),true);
});
test('日常损耗 · 出勤与商运产生损耗，漆面折旧不变，保养不更改船契、性能调校与漆色',()=>{
 const c=rich(),[flag,second,trader]=c.ships,proof=copy(flag.keel);
 const baseline=stats(flag);
 assert.equal(scheduleRoute(c,{boat:trader.id,to:1,out:{mode:'auto'},back:{mode:'empty'}}),'');
 const run=c.routes[0];assert.ok(run.run);pauseRoute(c,run.id);
 advanceDay(c,run.run.days);assert.ok(trader.strain>0);assert.equal(flag.strain,0);
 advanceDay(c,50,{days:50});assert.ok(flag.strain>250);assert.ok(weathering(flag)>paperWear(proof));
 assert.equal(stats(flag).speed,baseline.speed);assert.ok(stats(flag).wage>baseline.wage);
 assert.equal(repaint(c,flag,2,0),'');flag.name='这一艘';
 const cash=c.credits,fee=repairPrice(c,flag);assert.ok(fee>0);
 assert.equal(service(c,[flag.id]),'');assert.equal(c.credits,cash-fee);
 assert.deepEqual(flag.keel,proof);assert.equal(flag.paint,2);assert.equal(stateOf(flag),'0%');
 assert.equal(stats(flag).wage,baseline.wage);assert.equal(weathering(flag),paperWear(proof));
 assert.ok(second.strain>0);assert.equal(validateState(copy(c)),true);
});
test('舰契供给 · 典藏舰、许可、猎旗与日常俘获互不越权，主力姊妹舰须过航期与出勤两道门',()=>{
 const c=rich();assert.ok(OPENING.every(k=>edition(HULLS[k])==='line'));
 assert.equal(commission(c,'crown'),'');assert.ok(commission(c,'crown'));
 advanceDay(c,80);assert.ok(commission(c,'crown'));
 c.autoTrips=21;assert.equal(commission(c,'crown'),'');
 assert.equal(sortie(c,'patrol',3),'');settle(c,{battleId:c.battle.spec.battleId,won:true,log:[],time:90,prizes:['citadel','clock','osprey','vigil','regent','prism','bastion']});
 assert.ok(c.collection.includes('bastion'));
 for(const type of ['citadel','clock','osprey','vigil','regent','prism'])assert.ok(!c.collection.includes(type));
 c.permits.push('citadel');assert.ok(commission(c,'citadel'));
 assert.equal(validateState(copy(c)),true);
});
test('会场 · 预展与实船一致，放弃不复制，专款不改周转金，转手后可追溯原船号，得标后退出轮换',()=>{
 const c=rich(),a=c.auctions[0],q=copy(a.paper);
 const ahead=auctionList(c,1);const liquid=c.reserve;
 assert.equal(reserveLot(c,0,true),'');assert.ok(workingReserve(c)>liquid);
 advanceDay(c,6);assert.deepEqual(c.auctions,ahead);assert.ok(c.sales.some(v=>v.type===a.type&&v.monogram===q.monogram&&!v.won));
 assert.ok(c.purse);advanceDay(c,6*(POOLS.auction.length-1));assert.equal(c.purse,undefined);
 const next=c.auctions[0];assert.deepEqual(next.paper,q);assert.ok(next.prior);
 assert.equal(inquire(c,0),'');assert.equal(reserveLot(c,0),'');
 const goal=c.purse.amount;
 for(let turns=0;turns<30&&!next.sold;turns++)assert.equal(bid(c,0,1),'');
 assert.ok(next.sold);assert.ok(goal>=next.current);assert.equal(workingReserve(c),liquid);
 const v=ship(c,next.ship);assert.deepEqual(v.keel,q);assert.deepEqual(stats(v),stats(inspect(a.type,q)));
 assert.ok(commission(c,a.type));assert.ok(bid(c,0,1));
 for(let n=1;n<POOLS.auction.length*5;n++){
  const items=catalogue(c.round+n,c);assert.ok(!items.includes(v.type));
  assert.ok(items.filter(t=>edition(HULLS[t])==='heritage').length<=1);
 }
 assert.equal(validateState(copy(c)),true);
});
test('旧档与战场 · 旧船不改舱位，读档不会洗号，战场重播保留出厂调校与折旧',()=>{
 const c=rich();
 commission(c,'kite',1);const v=c.ships.at(-1);
 assert.equal(roster(c,v.id,'flag'),'');
 assert.equal(sortie(c,'patrol',0),'');
 const spec=copy(c.battle.spec),w=createBattle(spec);step(w,11);
 const w2=replay(spec,w.commands,w.tick);
 assert.deepEqual(w2.ships[0].keel,v.keel);assert.deepEqual(w2.ships[0].s,stats(v));
 const old=newCampaign();const cap=free(old);delete old.sales;
 for(const v of old.ships){delete v.keel;delete v.strain}
 for(const q of old.auctions)delete q.paper;
 validateState(old);assert.equal(free(old),cap);const unchanged=copy(old);validateState(old);
 assert.deepEqual(copy(old),unchanged);
 const corrupt=copy(old);corrupt.ships[0].keel.wear=-1;assert.throws(()=>validateState(corrupt));
});
