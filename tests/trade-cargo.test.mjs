import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {ITEMS,PORTS,WORKS} from '../src/game/atlas.js';
import {newCampaign,startCareer,moor,validateState} from '../src/game/campaign.js';
import {ship,qty,weight,deposit,moveCargo,free,stockCost,refit,capacity} from '../src/game/company.js';
import {craftQuote,craftBill,craftKeys,craftFromGoods,buyCraftGoods,checkGalley,mealMarked,pledged,reserveMeal,workshopUses} from '../src/game/tradeCargo.js';
import {fitPrice,swap,validateGear} from '../src/game/loadout.js';
import {trade,quote,sign,deliver,scheduleRequests} from '../src/game/market.js';
import {legInfo} from '../src/game/routes.js';
import {sail} from '../src/game/calendar.js';
import {firstOffer,sellFirst} from '../src/game/journey.js';
import {launchFleet} from '../src/game/seaLog.js';
import {caches,berths} from '../src/game/voyage.js';
import {workDeck,startSalvage} from '../src/game/roadstead.js';
import {market,bazaarAction,ware} from '../src/ui/bazaar.js';
import {portPaper} from '../src/ui/portChart.js';
import {dockAction,resetTrial} from '../src/ui/dock.js';
import {cargoModel} from '../src/view/cargoModels.js';
import {cargoTurntable,registerCargoViewer} from '../src/view/cargoTurntable.js';

const career=()=>startCareer({founder:{},seed:42});
const clone=x=>JSON.parse(JSON.stringify(x));
const flagship=c=>ship(c,c.fleet[0]);
const patterns=[...new Set(ITEMS.flatMap(craftKeys))];
const screen=(c=career())=>({
 c,page:'market',tab:{market:'spot'},to:1,sortBy:'list',buy:true,storage:false,item:'grain',amount:10,sailStyle:'normal',
 anchor:{},render(){},run(fn,note,after){assert.equal(fn(),'');after?.()},
 go(page,tab){this.page=page;this.tab[page]=tab;if(page==='dock')resetTrial(this)},
 click(action){const parts=action.split(':');assert.ok(bazaarAction(this,...parts)||dockAction(this,...parts),action)}
});
const action=(a,prefix)=>{
 const action=[...market(a).matchAll(/data-act="([^"]+)"/g)].map(m=>m[1]).find(s=>s.startsWith(prefix));
 assert.ok(action,'missing '+prefix);
 return action;
};
function rejected(c,fn,pattern){
 const before=structuredClone(c);assert.match(fn(),pattern);assert.deepEqual(c,before);
}

test('市集先看十四件货，只有选中货样用转台。比价、备货和修改箱数都不成交',()=>{
 const a=screen(newCampaign({founder:{},seed:42})),before=structuredClone(a.c),first=market(a);
 assert.equal(first.match(/data-act="ware:/g).length,ITEMS.length);
 assert.equal(first.match(/<cargo-sample /g).length,1);
 assert.equal(first.match(/<canvas /g).length,1);
 assert.doesNotMatch(first,/priceGrid|priceByPort|外港售价|平均每箱|undefined|NaN/);
 for(const k of ITEMS){
  a.click('ware:'+k);const html=market(a);
  assert.ok(html.includes('data-item="'+k+'"'));assert.ok(html.includes(ware(k,128)));
  assert.match(html,/data-turn="-1"/);assert.match(html,/data-turn="1"/);
  a.click(action(a,'cargoUse:'));assert.doesNotMatch(market(a),/undefined|NaN/);
  if(k!=='grain')assert.ok(craftKeys(k).length);
  for(const w of workshopUses(k))assert.ok(market(a).includes('cargoWorkshop:'+w.id));
 }
 a.click('cargoLedger:1');a.click('sortBy:delta');a.click('toCompare:3');
 const ledger=market(a);
 assert.match(ledger,/priceGrid/);assert.match(ledger,/priceByPort/);assert.match(ledger,/花冠洲/);
 assert.equal(ledger.match(/data-act="ware:/g).length,ITEMS.length);
 a.click('cargoLedger:0');a.click('ware:coal');a.click('changeN:half');
 assert.doesNotMatch(market(a),/priceGrid/);assert.deepEqual(a.c,before);
});

test('市集与同一份海图同步。新档和刚回港时不把未见的港名、报价、航期塞进提示或下拉菜单',()=>{
 for(const docked of [false,true]){
  const a=screen(),c=a.c;
  if(docked){launchFleet(c);assert.equal(moor(c,0),'')}
  const before=structuredClone(c);
  assert.deepEqual(portPaper(c).ports.map(p=>p.id),[0]);
  const fresh=market(a);
  assert.match(fresh,/本港行情/);assert.match(fresh,/装完还能装/);
  a.click('cargoLedger:1');const quoted=market(a);
  a.click('toCompare:6');assert.equal(a.to,1);a.click('cargoUse:meal');const meal=market(a);
  a.go('market','inventory');const stores=market(a);
  a.go('market','requests');const asks=market(a);
  const all=[fresh,quoted,meal,stores,asks].join('');
  for(const p of PORTS.slice(1))assert.ok(!all.includes(p.name),p.name);
  assert.doesNotMatch(all,/targetPort|toCompare:|外港售价|价差|预计毛利|天能到|data-act="sail"/);
  assert.match(asks,/双黄旗卸货口/);assert.equal(asks.match(/data-act="sign:/g).length,2);
  const unknown=c.requests.find(o=>o.at===6);
  a.click('sign:'+unknown.id);a.click('stockOrder:'+unknown.id);
  assert.equal(a.tab.market,'requests');assert.deepEqual(c,before);
 }
});

test('旧货单能接能备货，约定单价保留。签约、误交、过期都不透露未认出的真名',()=>{
 const a=screen(),c=a.c,order=c.requests.find(o=>o.at===1),unit=order.unit;
 a.go('market','requests');a.click('sign:'+order.id);
 assert.equal(c.contracts[0].unit,unit);assert.match(c.log[0].title,/双黄旗卸货口/);
 assert.match(deliver(c,order.id),/双黄旗卸货口/);
 a.click('stockOrder:'+order.id);assert.equal(a.item,order.k);assert.equal(a.amount,order.left);
 assert.doesNotMatch(market(a),/赤炉港|预计毛利/);a.click('trade');
 assert.equal(qty(c.cargo,order.k),order.left);
 const expired=clone(c);expired.day=order.due+1;scheduleRequests(expired);
 assert.match(expired.log[0].title,/过期.*双黄旗卸货口/);
 assert.equal(sail(c,1,'normal',{cleared:true}),'');
 a.go('market','requests');assert.match(market(a),/赤炉港/);
 assert.equal(deliver(c,order.id),'');assert.match(c.log[0].title,/履约.*赤炉港/);
});

test('只让海图已经印出的港口比价。已存货的外港保留仓单，听过的任务、已签商约不额外开放行情',()=>{
 const a=screen(),c=a.c;
 c.visited.push(2);c.cruise={passage:{coasts:[3]},collected:[]};
 deposit(c.ports[4].hold,'silk',3,630);
 const signed=c.requests.find(o=>o.at===6);assert.equal(sign(c,signed.id),'');
 const before=structuredClone(c);a.click('cargoLedger:1');
 const known=portPaper(c).ports.map(p=>p.id);
 assert.deepEqual(known,[0,2,3]);
 const ledger=market(a);assert.match(ledger,/选择港口/);
 assert.doesNotMatch(ledger,/赤炉港|铁棘堡|鳐背集市|外港售价/);
 for(const p of PORTS.slice(1))assert.equal(ledger.includes('toCompare:'+p.id+'"'),known.includes(p.id));
 a.click('toCompare:3');assert.equal(a.to,3);assert.match(market(a),/花冠洲 预计毛利/);
 a.go('market','inventory');const stores=market(a);
 assert.match(stores,/铁棘堡/);assert.match(stores,/羽绡 ×3/);assert.doesNotMatch(stores,/鳐背集市/);
 a.go('market','requests');const contracts=market(a);
 assert.ok(contracts.includes('stockOrder:'+signed.id+'"'));assert.doesNotMatch(contracts,/鳐背集市/);
 assert.deepEqual(c,before);
 const pack={id:'waybill',start:'one',nodes:{one:{lines:['信'],choices:[],where:[7],goal:'送信'}}};
 const b=screen(startCareer({seed:42,pack}));b.pack=pack;b.go('market','requests');
 const posted=b.c.requests.find(o=>o.at===7);
 assert.ok(market(b).includes('stockOrder:'+posted.id+'"'));assert.doesNotMatch(market(b),/折光岬/);
});

test('货舱和私仓的标价、成交、转仓及工坊取用沿用同一批实货',()=>{
 const a=screen(),c=a.c,k='ore',price=quote(c,0,k,4),credits=c.credits,capacity=free(c);
 a.click('buyBag:ore:4');a.click('trade');
 assert.equal(c.credits,credits-price);assert.equal(free(c),capacity-4);assert.equal(c.cargo.ore.cost,price);
 const book=stockCost(c.cargo,k,2);
 a.click('move:ore:1:2');assert.equal(c.ports[0].hold.ore.cost,book);assert.equal(free(c),capacity-2);
 a.click('cargoUseBag:ore:1');a.click(action(a,'cargoWorkshop:'));
 assert.equal(a.page,'works');assert.ok(WORKS[a.work].input.ore);assert.equal(a.batch,1);
 const bid=quote(c,0,k,2,false);
 a.click('sellBag:ore:1');assert.match(market(a),/从私仓卖出/);a.click('trade');
 assert.equal(c.credits,credits-price+bid);assert.equal(c.tradeProfit,bid-book);
 assert.equal(qty(c.cargo,k),2);assert.equal(qty(c.ports[0].hold,k),0);
 assert.equal(validateState(clone(c)),true);
});

test('船粮自愿留用一箱。旧档、取消、清舱、重新购买和无人商路没有隐性消耗',()=>{
 const c=career();assert.ok(checkGalley(c));assert.ok(validateState(clone(c)));
 const ordinary=legInfo(c,0,1),base=ordinary.cost;
 assert.equal(ordinary.ration,undefined);rejected(c,()=>reserveMeal(c,true),/装一箱/);
 assert.equal(trade(c,'grain',2),'');assert.equal(reserveMeal(c,true),'');
 const marked=clone(c);assert.ok(validateState(marked));assert.ok(mealMarked(marked));
 const loaded=structuredClone(c);
 for(let i=0;i<4;i++)assert.ok(legInfo(c,0,1).cost<base);
 assert.deepEqual(c,loaded);assert.equal(legInfo(c,0,1,c.fleet,'normal',c.day,true).ration,undefined);
 assert.equal(legInfo(c,1,0).ration,undefined);
 assert.equal(reserveMeal(c,false),'');assert.equal(legInfo(c,0,1).cost,base);
 assert.deepEqual(c.cargo.grain,{q:2,cost:marked.cargo.grain.cost});
 assert.equal(reserveMeal(c,true),'');assert.equal(moveCargo(c,'grain',1),'');assert.ok(mealMarked(c));
 assert.equal(moveCargo(c,'grain',1),'');assert.ok(!mealMarked(c));assert.ok(checkGalley(c));
 assert.equal(moveCargo(c,'grain',1,false),'');assert.ok(!mealMarked(c));
 assert.equal(reserveMeal(c,true),'');assert.equal(trade(c,'grain',1,false),'');assert.equal(trade(c,'grain',1),'');
 assert.ok(!mealMarked(c));assert.ok(validateState(clone(c)));
 for(const [target,k,value] of [['store','grain',true],['cargo','grain','1'],['cargo','grain',false],['cargo','ore',true]]){
  const bad=clone(c);deposit(target==='store'?bad.ports[0].hold:bad.cargo,k,1).galley=value;
  assert.ok(!checkGalley(bad));assert.throws(()=>validateState(bad),/伙食/);
 }
});

test('航费按实付价收一次。没钱靠港、回头、报价不吃货，正常结算留有货本',()=>{
 const c=career(),a=screen(c);a.click('buyBag:grain:3');a.click('trade');
 const base=legInfo(c,0,1),book=stockCost(c.cargo,'grain',1),cost=c.cargo.grain.cost;
 a.click('cargoUse:meal');a.click(action(a,'cargoMeal:1'));
 const r=legInfo(c,0,1);assert.ok(r.ration>0&&r.ration<=50&&r.cost>=1);assert.equal(base.cost-r.cost,r.ration);
 assert.equal(c.cargo.grain.q,3);assert.ok(mealMarked(c));
 const n=launchFleet(c);rejected(c,()=>reserveMeal(c,false),/靠港/);
 Object.assign(n.fleet[0],{x:berths[0].x,z:berths[0].z});assert.equal(moor(c,0),'');
 assert.equal(qty(c.cargo,'grain'),3);assert.ok(mealMarked(c));
 const c2=clone(c);assert.ok(validateState(c2));
 const leg=legInfo(c2,0,1);c2.credits=leg.cost-1;
 rejected(c2,()=>sail(c2,1),/航费/);
 c2.credits=leg.cost;
 assert.equal(sail(c2,1,'normal',{cleared:true}),'');assert.equal(c2.at,1);
 assert.equal(qty(c2.cargo,'grain'),2);assert.equal(c2.cargo.grain.cost,cost-book);
 assert.ok(!mealMarked(c2));assert.equal(c2.voyage.cost,leg.cost);
 assert.ok(c2.voyage.benefits.some(s=>s.includes('麦粮')));assert.ok(!legInfo(c2,1,0).ration);
 assert.equal(c2.tradeProfit,0);assert.ok(validateState(clone(c2)));
});

test('接单、饭驳和首航打捞有优先权。先留船粮后接单也不会吃掉交货的货物',()=>{
 const c=career(),order=c.requests.find(q=>q.k==='grain'&&q.at===1);
 assert.ok(order&&order.left<free(c));assert.equal(trade(c,'grain',order.left),'');
 assert.equal(reserveMeal(c,true),'');assert.equal(sign(c,order.id),'');
 assert.equal(pledged(c,'grain'),order.left);assert.equal(legInfo(c,0,1).ration,undefined);
 assert.equal(sail(c,1,'normal',{cleared:true}),'');assert.equal(qty(c.cargo,'grain'),order.left);
 assert.equal(deliver(c,order.id),'');assert.equal(qty(c.cargo,'grain'),0);
 const d=newCampaign({founder:{},seed:42});const n=launchFleet(d);
 Object.assign(n.fleet[0],{x:caches[0].x,z:caches[0].z});
 assert.equal(startSalvage(d,0),'');assert.equal(workDeck(d,n.job.total).count,caches[0].n);
 Object.assign(n.fleet[0],{x:berths[1].x,z:berths[1].z});
 assert.equal(moor(d,1),'');assert.equal(pledged(d,'grain'),caches[0].n);
 rejected(d,()=>reserveMeal(d,true),/交货/);assert.equal(sellFirst(d,firstOffer(d)),'');
 assert.equal(pledged(d,'grain'),0);assert.ok(validateState(clone(d)));
 const e=career();deposit(e.cargo,'grain',8);e.cruise={collected:[],cacheRest:{0:5}};
 assert.equal(pledged(e,'grain'),caches[0].n-5);
 assert.equal(reserveMeal(e,true),'');e.cruise={underway:true,home:0,mess:{packed:true}};
 const both=legInfo(e,0,1);assert.ok(both.provisions>0);assert.ok(both.cost>=1);
 assert.ok(both.ration>0&&both.ration<=50);
});

test('先用私仓修最重的破损，封顶满耐久。航行磨损不重置，不额外付工钱',()=>{
 const c=newCampaign({founder:{},seed:42}),v=ship(c,c.fleet[1]),lead=flagship(c);
 rejected(c,()=>craftFromGoods(c,'patch',lead.id),/完好/);
 v.health=.79;v.strain=200;lead.health=.91;
 for(const k of ['wood','resin']){deposit(c.cargo,k,2,101);deposit(c.ports[0].hold,k,1,42)}
 const q=craftQuote(c,'patch'),old=c.credits;
 assert.equal(q.shipId,v.id);assert.equal(q.book,84);assert.equal(q.repair,.16);
 rejected(c,()=>craftFromGoods(c,'patch',lead.id),/变化/);
 assert.equal(craftFromGoods(c,'patch',q.shipId),'');assert.ok(Math.abs(v.health-.95)<1e-7);assert.equal(lead.health,.91);
 assert.equal(weight(c.ports[0].hold),0);assert.equal(weight(c.cargo),4);
 assert.equal(craftFromGoods(c,'patch',lead.id),'');assert.equal(lead.health,1);
 assert.equal(craftFromGoods(c,'patch',v.id),'');assert.equal(v.health,1);assert.equal(v.strain,200);
 assert.equal(c.credits,old);assert.equal(weight(c.cargo),0);assert.ok(validateState(clone(c)));
});

test('从原料备齐到七种真备件。货、工钱、钢材和机芯各扣一次，试装后由船坞确认',()=>{
 assert.equal(patterns.length,8);
 for(const key of patterns.filter(k=>k!=='patch')){
  const c=career(),v=flagship(c),q=craftQuote(c,key),bill=craftBill(c,q),old=structuredClone(c);
  const retail=fitPrice(v,q.slot,q.part);assert.equal(retail.name.endsWith(q.name),true);
  assert.deepEqual([q.cost.steel,q.cost.cores],[retail.steel,retail.cores]);
  assert.equal(q.owned,false);assert.ok(bill&&!bill.missing);
  rejected(c,()=>craftFromGoods(c,key,v.id),/还差/);
  rejected(c,()=>buyCraftGoods(c,key,v.id,bill.cost-1),/变了/);
  assert.equal(buyCraftGoods(c,key,v.id,bill.cost),'');
  assert.equal(c.credits,old.credits-bill.cost);
  for(const [k,n] of Object.entries(q.bag)){
   assert.equal(qty(c.ports[0].hold,k),n);assert.equal(c.ports[0].stock[k],old.ports[0].stock[k]-n);
  }
  assert.deepEqual(v.owned,old.ships[0].owned);assert.deepEqual(v.fit,old.ships[0].fit);
  assert.equal(craftFromGoods(c,key,v.id),'');assert.equal(weight(c.ports[0].hold),0);
  assert.equal(c.credits,old.credits-bill.cost-q.cost.credits);
  assert.equal(c.steel,old.steel-retail.steel);assert.equal(c.cores,old.cores-retail.cores);
  assert.equal(fitPrice(v,q.slot,q.part).owned,true);assert.deepEqual(v.fit,old.ships[0].fit);
  assert.equal(validateGear(v),true);assert.ok(validateState(clone(c)));
  rejected(c,()=>craftFromGoods(c,key,v.id),/已有/);
  const ledger=c.ledger.length;assert.equal(refit(c,v,swap(v,q.slot,q.part)),'');
  assert.equal(c.ledger.length,ledger);assert.equal(v.fit[q.slot],q.part);assert.ok(validateState(clone(c)));
  if(key==='hold')assert.ok(capacity(c)>capacity(old));
 }
});

test('拒绝偷用已签订单、给别船发货、库存或机芯不足时的半笔采购',()=>{
 const c=career(),v=flagship(c),key='aid',q=craftQuote(c,key),bill=craftBill(c,q);
 c.cores=0;
 rejected(c,()=>buyCraftGoods(c,key,v.id,bill.cost),/机芯/);c.cores=3;
 c.ports[0].stock.med=1;
 rejected(c,()=>buyCraftGoods(c,key,v.id,bill.cost),/变了/);
 for(const [k,n] of Object.entries(q.bag))deposit(c.ports[0].hold,k,n,42);
 rejected(c,()=>craftFromGoods(c,key,v.id+1),/变化/);
 c.contracts.push({k:'med',left:3});
 rejected(c,()=>craftFromGoods(c,key,v.id),/交货/);assert.equal(craftBill(c,craftQuote(c,key)),null);
 deposit(c.cargo,'med',2);const top=craftBill(c,craftQuote(c,key));
 assert.equal(top.count,1);assert.equal(buyCraftGoods(c,key,v.id,top.cost),'');
 assert.equal(craftFromGoods(c,key,v.id),'');assert.equal(qty(c.cargo,'med')+qty(c.ports[0].hold,'med'),3);
 assert.equal(craftQuote(c,'__proto__'),null);assert.equal(craftQuote(c,'toString'),null);
});

test('从市集直接试装和做完再试装都只改预览。市价能让委做和直接买各有优势',()=>{
 const a=screen(),c=a.c,v=flagship(c),old=structuredClone(c);
 a.click('ware:silk');a.click('cargoUse:rig');a.click(action(a,'cargoFit:'));
 assert.equal(a.page,'dock');assert.equal(a.fitSlot,1);assert.equal(a.plan.fit[1],3);assert.deepEqual(c,old);
 a.go('market','spot');a.click(action(a,'cargoSource:'));a.click(action(a,'cargoCraft:'));
 const done=structuredClone(c);a.click(action(a,'cargoFit:'));assert.equal(a.plan.fit[1],3);assert.deepEqual(c,done);
 assert.equal(fitPrice(v,1,3).owned,true);assert.equal(v.fit[1],old.ships[0].fit[1]);
 const d=career();
 for(const key of patterns.filter(k=>k!=='patch')){
  const spread=PORTS.map(p=>{
   d.at=p.id;const q=craftQuote(d,key);return q.retail-q.cost.credits-craftBill(d,q).cost;
  });
  assert.ok(Math.min(...spread)<0&&Math.max(...spread)>0,key);
 }
});

test('货样图册内容和货名顺序一一对应，模型能在深度遮挡下独立旋转',()=>{
 const xml=readFileSync(new URL('../assets/trade-goods.svg',import.meta.url),'utf8');
 const ids=[...xml.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 assert.deepEqual(ids.filter(k=>ITEMS.includes(k)),ITEMS);
 for(const [,key] of xml.matchAll(/(?:url\(#|href="#)([\w-]+)/g))assert.ok(ids.includes(key),key);
 assert.doesNotMatch(xml,/<script|<image|<foreignObject|javascript:/i);
 const positions=new Set(),shadows=new Set();
 for(const k of ITEMS){
  positions.add(ware(k,128).match(/background-position:([^"]+)/)[1]);
  const {position,normal,tint}=cargoModel(k);assert.equal(position.length,tint.length*9);
  assert.equal(normal.length,position.length);assert.ok(position.every(Number.isFinite)&&normal.every(Number.isFinite));
  assert.ok(tint.length>500&&tint.length<=8000);assert.ok(new Set(tint).size>=4);
  const table=cargoTurntable(k,160,102),rgba=table.draw().slice(),second=table.draw(2.1,.5);
  assert.notDeepEqual(second,rgba);assert.deepEqual(table.draw(),rgba);
  const mask=rgba.filter((_,i)=>i%4===3),count=mask.filter(x=>x).length;
  assert.ok(count>900&&count<160*102*.8,k);assert.equal(mask.slice(0,160).some(Boolean),false);
  shadows.add(Buffer.from(mask).toString('base64'));
 }
 assert.equal(positions.size,ITEMS.length);assert.equal(shadows.size,ITEMS.length);
 assert.throws(()=>cargoModel('constructor'),/货样/);
});

test('转台只在装入和输入后重画。方向键、转动按钮、拖动和离开界面都能收尾',t=>{
 const captures=new Set(),frames=new Map(),types=new Map();
 let serial=1,drawn=0,last;
 const ctx={putImageData(image){last=image.data.slice();drawn++}};
 const canvas={width:150,height:95,getContext(kind){assert.equal(kind,'2d');return ctx}};
 class Viewer{
  dataset={item:'gear'};isConnected=true;classList={add(){}};
  querySelector(name){assert.equal(name,'canvas');return canvas}
  setPointerCapture(id){captures.add(id)}
  hasPointerCapture(id){return captures.has(id)}
 }
 const mocks={
  customElements:{define:(k,v)=>types.set(k,v),get:k=>types.get(k)},HTMLElement:Viewer,
  requestAnimationFrame(fn){frames.set(++serial,fn);return serial},
  cancelAnimationFrame(key){frames.delete(key)},
  ImageData:class{constructor(data){this.data=data}}
 };
 for(const [name,value] of Object.entries(mocks)){
  const prior=Object.getOwnPropertyDescriptor(globalThis,name);
  Object.defineProperty(globalThis,name,{value,configurable:true});
  t.after(()=>{if(prior)Object.defineProperty(globalThis,name,prior);else delete globalThis[name]});
 }
 const flush=()=>{for(const [id,fn] of [...frames]){frames.delete(id);fn()}};
 registerCargoViewer();const Model=types.get('cargo-sample'),model=new Model();
 model.connectedCallback();flush();assert.equal(drawn,1);assert.equal(frames.size,0);
 const first=last;model.onclick({target:{closest:()=>({dataset:{turn:'1'}})}});flush();
 assert.notDeepEqual(last,first);assert.equal(frames.size,0);
 model.onkeydown({key:'Home',preventDefault(){},stopPropagation(){}});flush();assert.deepEqual(last,first);
 const e={isPrimary:true,target:{closest:()=>null},clientX:20,clientY:30,pointerId:1,preventDefault(){}};
 model.onpointerdown(e);model.onpointermove({...e,clientX:31});model.onpointermove({...e,clientX:52});
 assert.equal(frames.size,1);flush();assert.notDeepEqual(last,first);
 model.onpointermove({...e,clientY:80});model.disconnectedCallback();assert.equal(frames.size,0);
});
