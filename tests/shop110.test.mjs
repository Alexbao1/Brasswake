import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newCampaign,startCareer} from '../src/game/campaign.js';
import {auctionList,updateAuction} from '../src/game/collection.js';
import {market,bazaarAction} from '../src/ui/bazaar.js';
import {albumAction,albumPreview,albumComparison} from '../src/ui/album.js';
import {dockAction,canExhibit} from '../src/ui/dock.js';
import {PORTS} from '../src/game/atlas.js';
import {originOf} from '../src/game/shipOrigins.js';
import {nativeType} from '../src/game/heritage.js';
const app=()=>({
 c:newCampaign({seed:52,bonus:true}),page:'market',tab:{album:'all',market:'local'},auction:0,
 sortBy:'list',storage:false,amount:1,item:'grain',buy:true,anchor:{},to:1,
 go(page,tab){this.page=page;if(tab)this.tab[page]=tab},render(){},say(){},
 exhibit(k,offer){assert.ok(canExhibit(this,k,offer));this.from=this.page;this.page='showroom';this.offer=offer},
 run(fn,msg,then){this.error=fn(this.c);if(!this.error)then?.()}
});
const click=(a,cmd)=>bazaarAction(a,...cmd.split(':'));
const pay=a=>market(a).match(/data-act="(counter:pay:[^"]+)"/)[1];
test('五个页签、按港筛选、报价更新和收件船',()=>{
 const a=app(),c=a.c;
 for(const t of ['spot','inventory','requests','auction','local']){
  a.tab.market=t;
  const html=market(a);
  assert.match(html,/go:market:spot.*go:market:local.*go:market:auction.*go:market:requests.*go:market:inventory/s);
  assert.doesNotMatch(html,/undefined|NaN/);
 }
 const v=c.ships[1];
 click(a,'counter:ship:'+v.id);
 assert.ok(market(a).includes('收件船　·　'+v.id+' 号'));
 assert.ok(market(a).includes(nativeType(v))&&market(a).includes(originOf(v).name));
 click(a,'counter:filter:supply');assert.doesNotMatch(market(a),/counter:pick:22/);
 click(a,'counter:pick:steel');click(a,'counter:qty:5');
 const ticket=pay(a),old=c.steel;
 click(a,ticket);click(a,ticket);assert.equal(c.steel,old+5);
 for(const p of PORTS){
  c.at=p.id;a.tab.market='local';click(a,'counter:filter:raw');
  const key=Object.keys(p.raw)[0],n=c.ports[c.at].stock[key];
  click(a,'counter:pick:'+key);
  assert.ok(market(a).includes('本港库存　'+n+' 箱'));
  click(a,'counter:raw:'+key+':'+p.id);
  assert.equal(a.tab.market,'spot');assert.equal(a.item,key);assert.equal(a.buy,true);
  assert.equal(c.ports[c.at].stock[key],n);
 }
});
test('更换收件船使原单失效，实际购件只记入该船的备件箱',()=>{
 const a=app(),c=a.c,[first,next]=c.ships;
 const key=['22','31','21'].find(k=>!(next.owned[+k[0]]&(1<<+k[1])));
 assert.ok(key);
 click(a,'counter:pick:'+key);
 const stale=pay(a),before=structuredClone(c);
 click(a,'counter:ship:'+next.id);click(a,stale);
 assert.deepEqual(c,before);
 const ticket=pay(a);click(a,ticket);assert.equal(a.error,'');
 assert.deepEqual(first,before.ships[0]);assert.deepEqual(next.fit,before.ships[1].fit);
 assert.equal(next.owned[+key[0]],before.ships[1].owned[+key[0]]|(1<<+key[1]));
 assert.match(market(a),/本船已有/);
 const settled=structuredClone(c);click(a,ticket);assert.deepEqual(c,settled);
});
test('拍卖验船与预展保留船契，返回后仍是原拍品，结算与换场复用行会规则',()=>{
 const a=app(),c=a.c;a.tab.market='auction';c.credits=999999;
 albumAction(a,'lot','1');
 const q=c.auctions[1],v=albumPreview(a);
 assert.equal(v.type,q.type);assert.deepEqual(albumComparison(a,'viewSale','1')[1],v);
 assert.ok(market(a).includes('data-starter-view'));
 for(const action of ['viewSale','viewNext']){
  const expected=action==='viewSale'?q:auctionList(c,c.round+1)[1];
  dockAction(a,action,'1');assert.equal(a.from,'market');
  assert.equal(a.offer.v.type,expected.type);assert.equal(a.offer.v.keel.stamp,expected.paper.stamp);
  a.go(a.from);a.offer=null;assert.equal(a.tab.market,'auction');assert.equal(a.auction,1);
 }
 const ships=c.ships.length;
 for(let i=0;i<100&&!q.sold;i++)albumAction(a,'bid','4');
 assert.ok(q.sold);assert.equal(c.ships.length,ships+1);assert.match(market(a),/已成交 · 去船坞/);
 const cash=c.credits;albumAction(a,'bid','1');assert.ok(a.error);assert.equal(c.credits,cash);
 const next=auctionList(c,c.round+1)[1];c.day=c.auctionEnd+1;updateAuction(c);
 assert.equal(albumPreview(a).type,next.type);assert.match(market(a),/下轮预展/);
});
test('新手可以验船，不能绕过出价限制',()=>{
 const a=app();a.c=startCareer({seed:52});a.tab.market='auction';
 const old=structuredClone(a.c);assert.match(market(a),/viewSale:0/);
 assert.doesNotMatch(market(a),/data-act="bid:/);
 albumAction(a,'bid','1');assert.ok(a.error);assert.deepEqual(a.c,old);
});
test('窄屏按设计宽度检查商品列与两侧栏，独立滚动',()=>{
 const css=readFileSync(new URL('../src/ui/localShop.css',import.meta.url),'utf8');
 assert.match(css,/minmax\(min\(100%,305px\),1fr\)/);
 assert.match(css,/localShop>aside\{overflow:auto/);
 for(const [x,y] of [[1280,720],[1440,900],[960,600]]){
  const width=x/Math.min(x/1536,y/876)-200;
  assert.ok(width-Math.max(222,width*.18)-Math.max(298,width*.25)-36>=630);
 }
});
