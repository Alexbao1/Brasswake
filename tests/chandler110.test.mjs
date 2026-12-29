import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,validateState} from '../src/game/campaign.js';
import {chandler,counterQuote,buyChandler} from '../src/game/chandler.js';
import {fitPrice,bulkPrice} from '../src/game/company.js';
import {validateGear} from '../src/game/loadout.js';
const fresh=()=>newCampaign({seed:71,bonus:true});
function refused(c,...args){
 const before=structuredClone(c);
 assert.ok(buyChandler(c,...args));
 assert.deepEqual(c,before);
}
test('八港三种普通备件，各有货单。只交付给指定船，不动已装部件、货物、航路或拍卖',()=>{
 const lists=new Set();
 for(let port=0;port<8;port++){
  const c=fresh();c.at=port;
  const v=c.ships[0],shop=chandler(c,v.id);
  const parts=shop.items.filter(x=>x.kind==='part');
  assert.equal(parts.length,3);
  lists.add(parts.map(x=>x.key).sort().join());
  for(const x of parts){
   assert.ok([0,2,3].includes(x.slot)&&[1,2,3].includes(x.part));
   if(x.owned)continue;
   c.credits=100000;c.steel=99;c.cores=99;
   const q=counterQuote(c,v.id,x.key),bill=fitPrice(v,x.slot,x.part),before=structuredClone(c);
   assert.equal(q.error,'');
   const args=[v.id,x.key,1,q.ticket];
   assert.equal(buyChandler(c,...args),'');
   for(const k of ['credits','steel','cores'])assert.equal(before[k]-c[k],bill[k]);
   assert.equal(c.ledger[0].delta,-bill.credits);
   assert.equal(c.ledger.length,before.ledger.length+1);
   assert.equal(fitPrice(v,x.slot,x.part).owned,true);
   assert.ok(validateGear(v));
   for(const k of ['fit','starFit','mount','work','tools','keel','drivetrain'])assert.deepEqual(v[k],before.ships[0][k]);
   for(const k of ['cargo','ports','routes','auctions','fleet'])assert.deepEqual(c[k],before[k]);
   assert.deepEqual(c.ships.slice(1),before.ships.slice(1));
   refused(c,...args);
   refused(c,v.id,x.key,1,counterQuote(c,v.id,x.key).ticket);
  }
 }
 assert.equal(lists.size,8);
});
test('采购钢材机芯按船台价记账，旧按钮不重复扣款，存档结构不变',()=>{
 for(const key of ['steel','cores']){
  const c=fresh(),id=c.fleet[0],q=counterQuote(c,id,key,5),before=structuredClone(c);
  const args=[id,key,5,q.ticket];
  assert.equal(buyChandler(c,...args),'');
  assert.equal(c[key],before[key]+5);
  assert.equal(c.credits,before.credits-5*bulkPrice(c,key));
  assert.equal(c.ledger[0].post,c.credits);
  refused(c,...args);
  assert.ok(validateState(c));
 }
});
test('拒绝伪造装备、跨港报价、在途船、无效数量和资金物资不足',()=>{
 const c=fresh(),id=c.fleet[0],key='31';
 const ticket=()=>counterQuote(c,id,key).ticket;
 for(const bad of ['11','12','00','41','__proto__','relic','',null])refused(c,id,bad,1,ticket());
 for(const n of [NaN,-1,1.5,0,100])refused(c,id,'steel',n,ticket());
 refused(c,999,key,1,ticket());refused(c,id,key,2,ticket());
 const stale=ticket();c.at=3;refused(c,id,key,1,stale);c.at=0;
 for(const k of ['credits','steel','cores']){
  const old=c[k];c[k]=0;refused(c,id,key,1,ticket());c[k]=old;
 }
 c.routes.push({boat:id});refused(c,id,key,1,ticket());c.routes=[];
 c.cruise={underway:true};refused(c,id,key,1,ticket());
});
