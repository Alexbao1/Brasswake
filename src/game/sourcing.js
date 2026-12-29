// Procurement calculates the missing quantities atomically. Buying a kit and collecting
// it by hand see exactly the same order book. No cost is charged for existing stock.
import {sum,comma} from '../math.js';
import {nameOf} from './atlas.js';
import {free,qty} from './company.js';
import {trade,quote} from './market.js';
export function requisition(c,bag,onlyStore=false){
 const hold=c.ports[c.at].hold;
 const items=Object.entries(bag).map(([k,need])=>{
  const own=qty(hold,k)+(onlyStore?0:qty(c.cargo,k));
  const lack=Math.max(0,need-own);
  const n=Math.min(lack,c.ports[c.at].stock[k]);
  return {k,own,need,lack,n,cost:quote(c,c.at,k,n),unmet:lack-n};
 });
 return {items,cost:sum(items,i=>i.cost),count:sum(items,i=>i.n),unmet:sum(items,i=>i.unmet)};
}
export function sourceKit(c,request,onlyStore=false){
 if(!request||Object.values(request).some(n=>!Number.isInteger(n)||n<0))return '采购清单不可用';
 const bill=requisition(c,request,onlyStore);
 if(!bill.count)return bill.unmet?'本港缺货，需从别港调运':'已有全部材料';
 if(c.credits<bill.cost)return '还差 '+comma(bill.cost-c.credits)+' 银铢';
 for(const i of bill.items)if(i.n){
  const err=trade(c,i.k,i.n,true,true);
  if(err)throw new Error(err);
 }
 return '';
}
