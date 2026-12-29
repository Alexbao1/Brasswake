import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newCampaign,startCareer,moor,sortie,settle,validateState} from '../src/game/campaign.js';
import {launchFleet,berths} from '../src/game/voyage.js';
import {advanceDay,lighter,evade,explore} from '../src/game/calendar.js';
import {FOUNDERS} from '../src/game/founder.js';
import {addShip,blueprint,commission,deposit,equip,group,hullQuote} from '../src/game/company.js';
import {trade} from '../src/game/market.js';
import {invest} from '../src/game/industry.js';
import {NESTS,PERMITS,POOLS,adopt,auctionList,bid,claim,claimable,inquire,reserveLot,sighting} from '../src/game/collection.js';
import {HULLS,TYPES,stats,vessel} from '../src/game/hulls.js';
import {checkCertificate,edition} from '../src/game/keel.js';
import {isWorkboat} from '../src/game/workboat.js';
import {berth,paperwork} from '../src/game/shipyard.js';
import {YARD,SAIL_SLIP,auctionLimit,yardStage,yardGoal} from '../src/game/yardAccess.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {album,operations} from '../src/ui/album.js';
import {showcaseAction,showroom,dockAction} from '../src/ui/dock.js';
import {encounter} from '../src/ui/chronicle.js';

const pack=JSON.parse(readFileSync(new URL('../src/story/lowtide.json',import.meta.url),'utf8'));
const start=(opts={})=>startCareer({lead:'kite',seed:42,...opts});
const fund=c=>Object.assign(c,{credits:1e7,steel:3000,cores:200,renown:200});
const again=c=>parseArchive(serialized(c),c.story?pack:undefined);
const saleTypes=c=>TYPES.filter(k=>!blueprint(c,k));
const tab=(c,albumTab,auction=0)=>album({c,tab:{album:albumTab},regFilter:'all',source:'',yardFamily:-1,auction});
const app=c=>({
 c,page:'showroom',tab:{dock:'status'},anchor:{},showTab:'overview',demo:vessel('kite',0),
 exhibit(k,offer=null){this.offer=offer;this.demo=offer?.v||vessel(k,0)},
 say(message){this.message=message},go(page,tab){this.page=page;this.tab[page]=tab},render(){}
});
// Exercise the actual mooring / settlement path. Only the transit itself is skipped.
function dock(c,id){
 const n=launchFleet(c),{x,z}=berths[id];
 Object.assign(n.fleet[0],{x,z});
 assert.equal(moor(c,id),'');
 if(c.encounter?.kind==='wild')assert.equal(adopt(c,'wait'),'');
 else if(c.encounter)assert.equal(evade(c,c.encounter.kind==='intercept'?'dodge':'ignore'),'');
 assert.equal(validateState(c,c.story?pack:undefined),true);
}
function rejectAll(c){
 const before=structuredClone(c);
 assert.deepEqual(saleTypes(c),[]);
 for(const k of TYPES){
  for(const slot of [0,1,2,SAIL_SLIP]){
   assert.equal(paperwork(c,k,slot),null);
   assert.equal(berth(c,k,slot),null);
   assert.ok(commission(c,k,slot),k+' / '+slot);
  }
  assert.equal(claimable(c,k),false);
  assert.ok(claim(c,k));
 }
 for(const {index} of c.auctions){
  assert.ok(bid(c,index));
  assert.ok(inquire(c,index));
  assert.ok(reserveLot(c,index));
  assert.ok(reserveLot(c,index,true));
 }
 assert.deepEqual(c,before);
}

test('剧情和自由开局 × 四种首船均不可买船。既有船型、钱、声望、许可也不能绕过',()=>{
 for(const lead of FOUNDERS)for(const bonus of [false,true]){
  const c=start({lead,bonus,pack:bonus?null:pack});
  assert.deepEqual(c.ships.map(v=>v.type),[lead]);
  assert.equal(yardStage(c),YARD.local);
  rejectAll(c);
  fund(c);
  c.ports[0].built=true;
  c.permits.push('ark');
  rejectAll(c);
  assert.equal(yardStage(again(c)),YARD.local);
 }
});

test('首日拍卖与次期预留不消耗见闻、银铢或随机数，旧专款可以解冻',()=>{
 for(let seed=1;seed<=256;seed++){
  const c=start({seed,bonus:true}),before=c.seed;
  for(const a of c.auctions){
   assert.ok(auctionLimit(c,a.type));
   for(const step of [1,2,4])assert.ok(bid(c,a.index,step));
   assert.equal(a.sold,false);assert.equal(a.turns.length,0);
  }
  assert.equal(c.seed,before);assert.equal(c.bidsWon,0);
 }
 const c=start({seed:34,bonus:true});
 assert.equal(c.auctions[0].type,'osprey');
 c.purse={round:c.round,type:c.auctions[0].type,index:0,amount:8810};
 assert.equal(reserveLot(c,0),'');assert.equal(c.purse,undefined);
 assert.ok(reserveLot(c,0));assert.equal(c.purse,undefined);
 const next=auctionList(c,c.round+1);
 advanceDay(c,6);
 assert.deepEqual(c.auctions,next);
 assert.ok(c.sales.some(x=>x.type==='osprey'&&!x.won));
 assert.equal(yardStage(c),YARD.local);
});

test('本港投资、短驳、日历、商队和同港靠岸不代替航行。移交许可保留到可领时',()=>{
 const c=start();
 assert.equal(trade(c,'wood',16),'');assert.equal(trade(c,'gear',5),'');
 assert.equal(invest(c),'');assert.equal(c.renown,4);
 assert.equal(c.ports[0].built,true);
 assert.equal(claimable(c,'ark'),false);
 assert.match(claim(c,'ark'),/航次 0 \/ 3 · 已靠港 1 \/ 3/);
 for(let i=0;i<12;i++)lighter(c);
 assert.equal(c.day,13);assert.equal(c.auctions[0].type,'organ');
 c.autoTrips=99;c.ordersDone=33;
 rejectAll(c);
 dock(c,0);assert.equal(c.trips,0);rejectAll(c);
 dock(c,1);assert.equal(yardStage(c),YARD.sail);assert.ok(claim(c,'ark'));
 dock(c,0);assert.equal(yardStage(c),YARD.steam);assert.ok(claim(c,'ark'));
 dock(c,1);assert.equal(yardStage(c),YARD.steam);
 assert.match(yardGoal(c,YARD.offshore),/已靠港 2 \/ 3/);
 dock(c,2);assert.equal(yardStage(c),YARD.offshore);
 assert.equal(claimable(c,'ark'),true);
 assert.equal(claim(c,'ark'),'');
 fund(c);assert.equal(commission(c,'ark'),'');
 assert.ok(commission(c,'ark'));assert.match(blueprint(c,'ark'),/姊妹舰/);
 assert.equal(again(c).ships.at(-1).type,'ark');
});

test('第一座外港只换帆，两趟可改分轴，三趟三港才开双胀，原龙骨与船名不变',()=>{
 for(const lead of FOUNDERS)for(const bonus of [false,true]){
  const c=start({lead,bonus,name:'阿岚'}),v=c.ships[0],paper=structuredClone(v.keel);
  dock(c,0);
  const saved=structuredClone(c);
  for(const owned of c.ships)for(const engine of [1,2]){
   assert.match(equip(c,owned,1,engine),engine===1?/双胀蒸汽机 · 大船台 · 3 趟 \/ 3 港/:/分轴舵机 · 2 趟 \/ 2 港/);
   assert.equal(stats(owned).drive,'sail');
  }
  assert.deepEqual(c,saved);assert.equal(yardStage(c),YARD.local);
  assert.equal(equip(c,v,1,3),'');assert.equal(stats(v).drive,'sail');
  dock(c,1);
  const firstLeg=structuredClone(c);
  assert.match(equip(c,v,1,1),/大船台/);assert.match(equip(c,v,1,2),/分轴舵机 · 2 趟 \/ 2 港/);
  assert.deepEqual(c,firstLeg);
  dock(c,0);fund(c);
  assert.equal(yardStage(c),YARD.steam);assert.equal(equip(c,v,1,2),'');
  assert.notEqual(stats(v).drive,'sail');assert.equal(isWorkboat(v),true);
  assert.match(equip(c,v,1,1),/大船台/);
  dock(c,1);assert.match(equip(c,v,1,1),/大船台/);dock(c,2);
  assert.equal(equip(c,v,1,1),'');
  const q=again(c),first=q.ships[0];
  assert.equal(first.name,'阿岚');
  assert.deepEqual(first.keel,paper);assert.equal(yardStage(q),YARD.offshore);
  assert.equal(equip(q,first,1,0),'');assert.equal(stats(first).drive,'sail');
  q.fleet.reverse();
  assert.equal(yardStage(q),YARD.offshore);
  assert.deepEqual(group(q).at(-1).keel,paper);
 }
});
test('早期存档已经持有的轮机能换回。改帆或换装既有机器不会多收钱',()=>{
 const c=start(),v=c.ships[0];dock(c,0);v.owned[1]|=2;
 const cash=c.credits;assert.equal(equip(c,v,1,1),'');
 assert.equal(equip(c,v,1,0),'');assert.equal(c.credits,cash);
 assert.equal(stats(v).drive,'sail');assert.equal(yardStage(c),YARD.local);
 assert.match(equip(c,v,1,2),/分轴舵机 · 2 趟 \/ 2 港/);again(c);
});

test('首趟跨港只开四种纯帆船。报价、送达、读档一致，同型旗舰与伙伴不重复计入收藏',()=>{
 const quotes={swift:[2040,2],freight:[2720,4],kite:[3910,6],winch:[3995,5]};
 for(const lead of FOUNDERS){
  const c=start({lead});
  dock(c,1);
  assert.equal(yardStage(c),YARD.sail);
  assert.equal(c.ships.filter(v=>v.type==='swift').length,lead==='swift'?2:1);
  assert.equal(c.collection.filter(k=>k==='swift').length,1);
  assert.deepEqual(saleTypes(c).sort(),[...FOUNDERS].sort());
  const before=structuredClone(c);
  for(const k of TYPES)for(const slot of [0,1,2,SAIL_SLIP]){
   if(slot===0&&FOUNDERS.includes(k))continue;
   assert.equal(berth(c,k,slot),null,k+' / '+slot);
   assert.ok(commission(c,k,slot));
  }
  assert.deepEqual(c,before);
  for(const type of FOUNDERS){
   const copy=structuredClone(c),offer=berth(copy,type),p=hullQuote(copy,type);
   assert.deepEqual(p,{credits:quotes[type][0],steel:quotes[type][1],cores:0});
   assert.equal(stats(offer).drive,'sail');assert.equal(isWorkboat(offer),true);
   assert.equal(commission(copy,type,0,offer.keel.stamp),'');
   const saved=again(copy),v=saved.ships.at(-1);
   assert.equal(checkCertificate(v),true);
   assert.deepEqual(v.keel,offer.keel);assert.deepEqual(stats(v),stats(offer));
   assert.equal(v.faction,'forge');assert.equal(offer.keel.faction,'forge');assert.equal(v.skin,0);
   for(const key of ['credits','steel','cores'])assert.equal(c[key]-saved[key],p[key]);
   assert.equal(saved.collection.filter(k=>k===type).length,1);
  }
 }
});

test('改用当地船厂署名前交付的通用帆船读档后仍保留原船籍和参数',()=>{
 const c=start();dock(c,1);
 assert.equal(commission(c,'swift'),'');
 const v=c.ships.at(-1);
 // Older sail orders had the same sealed paper fields except the builder.
 delete v.faction;delete v.keel.faction;
 const old=structuredClone(v.keel),restored=again(c).ships.at(-1);
 assert.equal(restored.faction,undefined);
 assert.deepEqual(restored.keel,old);
 assert.deepEqual(stats(restored),stats(v));
 assert.equal(berth(c,'swift').faction,'forge');
 dock(c,0);assert.equal(berth(c,'swift',SAIL_SLIP).faction,undefined);
});

test('第二趟保留便宜帆装，新造、寄售与海试按原条件开启。过期船契不可买到另一种动力',()=>{
 const c=fund(start());
 dock(c,1);
 const sail=berth(c,'kite');
 dock(c,0);
 assert.equal(yardStage(c),YARD.steam);
 assert.ok(saleTypes(c).every(k=>edition(HULLS[k])==='line'));
 const before=structuredClone(c);
 assert.match(commission(c,'kite',0,sail.keel.stamp),/该舰已离台/);
 for(const slot of [null,-1,1.5,4,'1',NaN])assert.ok(commission(c,'kite',slot));
 assert.ok(commission(c,'unknown'));assert.ok(commission(c,'constructor'));
 assert.ok(commission(c,'lantern',SAIL_SLIP));
 assert.ok(commission(c,'crown'));
 assert.deepEqual(c,before);
 for(const slot of [SAIL_SLIP,0,1,2]){
  const offer=berth(c,'kite',slot);
  assert.equal(stats(offer).drive==='sail',slot===SAIL_SLIP);
  assert.equal(commission(c,'kite',slot,offer.keel.stamp),'');
  assert.deepEqual(c.ships.at(-1).keel,offer.keel);
  if(slot===1||slot===2)assert.equal(berth(c,'kite',slot),null);
 }
 assert.equal(again(c).ships.length,c.ships.length);
 dock(c,2);assert.equal(yardStage(c),YARD.offshore);
 assert.equal(blueprint(c,'crown'),'');
 assert.ok(blueprint(c,'dawn'));assert.ok(blueprint(c,'ark'));
 c.renown=1;assert.match(blueprint(c,'crown'),/声望/);
});

test('见过的野生船能先留记，钱和货均不扣，后续可免费重返并任选一种方式接船',()=>{
 const c=start({seed:6});
 dock(c,1);assert.equal(c.seen.gyro,true);
 const {day,credits}=c;
 assert.equal(explore(c,'gyro'),'');
 assert.equal(day,c.day);assert.equal(credits,c.credits);
 assert.match(encounter({c}),/adopt:wait/);
 assert.doesNotMatch(encounter({c}),/adopt:(pay|supplies)/);
 deposit(c.ports[c.at].hold,'gear',4);
 const before=structuredClone(c);
 for(const how of ['pay','supplies'])assert.ok(adopt(c,how));
 assert.deepEqual(c,before);
 assert.equal(adopt(c,'wait'),'');
 const local=operations({c,tab:{operations:'survey'},survey:'gyro'});
 assert.doesNotMatch(local,/data-act="explore:gyro"/);
 dock(c,2);dock(c,1);
 for(const how of ['pay','supplies']){
  const copy=again(c),{credits,day}=copy;
  assert.equal(explore(copy,'gyro'),'');assert.equal(copy.day,day);assert.equal(copy.credits,credits);
  assert.match(encounter({c:copy}),/adopt:pay/);
  assert.equal(adopt(copy,how),'');
  assert.equal(copy.credits,how==='pay'?credits-Math.round(HULLS.gyro.price*.288):credits);
  assert.equal(copy.ports[1].hold.gear?.q||0,how==='supplies'?0:4);
  assert.equal(copy.seen.gyro,undefined);
  assert.equal(again(copy).ships.at(-1).type,'gyro');
  assert.ok(adopt(copy,how));
 }
 for(const [key,{at}] of Object.entries(NESTS)){
  const early=start();early.at=at;sighting(early,key);
  assert.ok(adopt(early,'pay'));assert.equal(adopt(early,'wait'),'');assert.equal(early.seen[key],true);
 }
});

test('有资格的赠舰、特许、拍卖按原途径领取，旧档已持有的船契不会被收回',()=>{
 const c=fund(start());
 for(const k of TYPES.filter(k=>edition(HULLS[k])==='line'))if(!c.collection.includes(k))addShip(c,k,'旧船');
 c.ports[PERMITS.ark].built=true;
 assert.ok(c.collection.length>=10);assert.ok(claim(c,'dawn'));assert.ok(claim(c,'ark'));
 const old=again(c);
 assert.equal(yardStage(old),YARD.local);
 assert.deepEqual(old.ships.map(v=>v.keel),c.ships.map(v=>v.keel));
 assert.equal(equip(old,old.ships.at(-1),0,1),'');
 Object.assign(old,{trips:2,visited:[0,1]});
 assert.ok(bid(old,0));assert.equal(reserveLot(old,1),'');assert.equal(inquire(old,1),'');
 for(let i=0;i<40&&!old.auctions[1].sold;i++)assert.equal(bid(old,1),'');
 assert.equal(old.auctions[1].sold,true);
 Object.assign(old,{trips:3,visited:[0,1,2]});
 assert.ok(claimable(old,'dawn'));assert.equal(claim(old,'dawn'),'');assert.ok(claim(old,'dawn'));
 assert.ok(claimable(old,'ark'));assert.equal(claim(old,'ark'),'');
 for(let i=0;i<40&&!old.auctions[0].sold;i++)assert.equal(bid(old,0),'');
 assert.equal(old.auctions[0].sold,true);
 assert.equal(again(old).bidsWon,2);
 const legacy=fund(newCampaign());
 assert.equal(yardStage(legacy),YARD.offshore);assert.equal(commission(legacy,'regent'),'');
 assert.deepEqual(saleTypes(legacy).filter(k=>!POOLS.yard.includes(k)),[]);
});

test('保留凭战果获得的猎旗俘舰。俘获实船不授予同型建造权',()=>{
 const c=start();assert.equal(sortie(c,'hunt','auger'),'');
 const battleId=c.battle.spec.battleId;
 assert.equal(settle(c,{battleId,won:true,reason:'降旗',time:73,prizes:['auger'],log:[]}), '');
 assert.equal(c.ships.at(-1).type,'auger');assert.equal(c.ships.at(-1).keel.source,'prize');
 assert.equal(yardStage(c),YARD.local);assert.ok(commission(c,'auger'));assert.ok(commission(c,'kite'));
 assert.equal(again(c).ships.at(-1).type,'auger');
});

test('第一天可查看自己的船和实拍报价。未入籍舰型只有线索，不提供试航或购买入口',()=>{
 const c=start({name:'海<茶>'}),a=app(c),before=structuredClone(c),yard=tab(c,'yard');
 assert.match(yard,/海&lt;茶&gt;/);assert.match(yard,/yardRefit:1/);assert.match(yard,/go:chart/);
 assert.doesNotMatch(yard,/viewBerth:|orderHull:|拾潮|梅芙|undefined|NaN/);
 assert.equal((tab(c,'all').match(/data-act="viewType:/g)||[]).length,TYPES.length);
 for(const k of TYPES){
  a.exhibit(k);
  assert.doesNotMatch(showcaseAction(c,k),/viewBerth:|claim:/);
  const html=showroom(a);
  if(c.collection.includes(k)){
   assert.match(html,/data-act="trial"/);assert.match(html,/showOrigin:/);
  }else{
   assert.match(html,/shipSilhouette/);assert.match(html,/data-act="track:/);
   assert.doesNotMatch(html,/data-act="trial"|showOrigin:|tryPaint:|cycleType:|data-print=/);
  }
  assert.doesNotMatch(html,/orderHull:|viewBerth:|undefined|NaN/);
  dockAction(a,'viewBerth',k);assert.ok(a.message);assert.equal(a.offer,null);
 }
 for(const lot of c.auctions){
  const html=tab(c,'auction',lot.index);
  assert.match(html,/viewSale:/);assert.doesNotMatch(html,/data-act="(bid:|reserveLot:|inquire)/);
  dockAction(a,'viewSale',String(lot.index));
  assert.equal(a.demo.type,lot.type);
  assert.match(showroom(a),/data-act="trial"/);
  dockAction(a,'orderHull',lot.type);assert.match(a.message,/验船/);
 }
 assert.deepEqual(c,before);
 dockAction(a,'yardRefit','1');assert.equal(a.focus,1);assert.equal(a.tab.dock,'fit');
});

test('首趟船台与合同呈现的是真帆船。轮机船开放后仍可选帆船并照报价交付',()=>{
 const c=fund(start()),a=app(c);
 dock(c,1);
 const html=tab(c,'yard');
 assert.equal((html.match(/data-act="viewBerth:/g)||[]).length,4);
 const filtered=album({c,tab:{album:'yard'},regFilter:'missing',source:'museum',yardFamily:99});
 assert.equal((filtered.match(/data-act="viewBerth:/g)||[]).length,4);
 assert.doesNotMatch(html,/高速通报舰|远洋货轮|重型捕鲸船|undefined|NaN/);
 for(const k of FOUNDERS){
  assert.ok(html.includes(stats(berth(c,k)).role));
  dockAction(a,'viewBerth',k);
  const contract=showroom(a);
  assert.match(contract,/新造帆船/);assert.match(contract,/不用机芯/);
  assert.doesNotMatch(contract,/data-act="slip:|undefined|NaN/);
  const old=a.offer;dockAction(a,'slip','1');assert.equal(a.offer,old);
 }
 dock(c,0);
 dockAction(a,'viewBerth','kite');assert.match(showroom(a),/slip:3/);
 dockAction(a,'slip',String(SAIL_SLIP));assert.equal(stats(a.demo).drive,'sail');
 const original=structuredClone(a.demo.keel);
 a.confirm=(name,body,fn,label,disabled)=>{
  assert.match(name,/建造/);assert.match(body,/巡航帆船/);assert.equal(disabled,false);
  fn();
 };
 a.run=(fn,_,next)=>{assert.equal(fn(),'');next()};
 dockAction(a,'orderHull','kite');
 assert.equal(a.offer,null);assert.equal(a.tab.album,'yard');
 assert.deepEqual(c.ships.at(-1).keel,original);
});
