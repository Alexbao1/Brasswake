// Meals are marked on a physical lot. Selling or unloading the last crate
// cancels the instruction; a later purchase can't silently turn it back on.
import {qty,take,group,entry,stamp,supply,payment,shortage,canPay,assigned,ship,stockCost} from './company.js';
import {requisition,sourceKit} from './sourcing.js';
import {inPort} from './captains.js';
import {fitPrice,fitSpec} from './loadout.js';
import {nameOf,WORKS} from './atlas.js';
import {caches} from './pilotage.js';

export function checkGalley(c){
 return [c.cargo,...c.ports.map(p=>p.hold)].every(hold=>Object.entries(hold).every(([k,lot])=>
  lot.galley===undefined||hold===c.cargo&&k==='grain'&&lot.galley===true&&lot.q>0));
}
export function pledged(c,k){
 const promised=c.contracts.reduce((n,q)=>q.k===k?n+q.left:n,0);
 const n=c.cruise;
 if(k!=='grain'||!n||n.receipt)return promised;
 const rescued=n.collected?.includes(0)?caches[0].n:n.cacheRest?.[0]?caches[0].n-n.cacheRest[0]:0;
 return promised+Math.max(0,rescued);
}
export const mealMarked=c=>c.cargo.grain?.galley===true;
export function reserveMeal(c,wanted){
 if(!inPort(c))return '等靠港再分船粮。';
 if(wanted===false){
  if(c.cargo.grain)delete c.cargo.grain.galley;
  return '';
 }
 if(wanted!==true||!qty(c.cargo,'grain'))return '先装一箱麦粮上船。';
 if(qty(c.cargo,'grain')<=pledged(c,'grain'))return '船上的麦粮还得交货。';
 c.cargo.grain.galley=true;
 return '';
}

// A quote is read-only. A charter, a turn back to port or a failed landing
// never uses the meal. Leave at least one silver of the actual passage fee.
export function rationSaving(c,from,ids,automated,wages,net){
 if(automated||!mealMarked(c)||from!==c.at||ids.length!==c.fleet.length||
    ids.some((id,i)=>id!==c.fleet[i])||qty(c.cargo,'grain')<=pledged(c,'grain'))return 0;
 return Math.max(0,Math.min(50,Math.floor(wages*.55),net-1));
}
export function serveMeal(c,r){
 if(!mealMarked(c))return;
 delete c.cargo.grain.galley;
 if(r.ration)take(c.cargo,'grain',1);
}

// Local craftspeople accept materials in lieu of part of the silver price.
// Steel, cores and the actual vessel's part ownership still use the dock rules.
// Prepare a spare only. Fitting it remains a separate choice, with the normal
// space, loadout and compatibility checks.
const patterns={
 patch:{bag:{wood:1,resin:1}},
 hold:{slot:2,part:2,bag:{wood:5,resin:3,cloth:2},fee:160},
 rig:{slot:1,part:3,bag:{cloth:3,silk:1,dye:1},fee:105},
 screen:{slot:3,part:2,bag:{coal:4,salt:2,resin:3},fee:160},
 aid:{slot:3,part:1,bag:{med:2,gear:1,copper:1},fee:225},
 guns:{slot:0,part:2,bag:{arms:3,copper:2},fee:230},
 glass:{slot:0,part:1,bag:{arms:2,lens:2,copper:1},fee:250},
 plates:{slot:2,part:1,bag:{ore:8,coal:5,wood:3},fee:195}
};
export const craftKeys=k=>Object.keys(patterns).filter(key=>patterns[key].bag[k]);
export const workshopUses=k=>WORKS.filter(work=>work.input[k]);
export function craftQuote(c,key){
 if(!Object.hasOwn(patterns,key))return null;
 const {slot,part,bag,fee}=patterns[key];
 const v=key==='patch'?group(c).filter(q=>!assigned(c,q.id)).sort((a,b)=>a.health-b.health)[0]:ship(c,c.fleet[0]);
 if(!v)return null;
 const patch=key==='patch',p=patch?null:fitPrice(v,slot,part);
 if(!patch&&!p)return null;
 const name=patch?'补船板':p.name.split(' · ').at(-1),owned=!!p?.owned;
 const cost=patch||owned?{credits:0,steel:0,cores:0}:{credits:fee,steel:p.steel,cores:p.cores};
 const contents=Object.entries(bag).map(([k,n])=>{
  const available=qty(c.ports[c.at].hold,k)+qty(c.cargo,k);
  const held=pledged(c,k);
  return {k,n,available,held,lack:Math.max(0,n+held-available)};
 });
 const missing=contents.find(l=>l.lack);
 const repair=patch?Math.min(.16,Math.max(0,1-v.health)):0;
 const error=!inPort(c)||assigned(c,v.id)?'要等这艘船靠港。':
  patch&&!repair?'船板完好':owned?'已有这件备件':
  missing?(missing.held?'留够交货的份，还差 ':'还差 ')+missing.lack+' 箱'+nameOf(missing.k):
  !canPay(c,cost)?'还缺 '+shortage(c,cost):'';
 const book=contents.reduce((value,{k,n})=>{
  const hold=c.ports[c.at].hold,local=Math.min(n,qty(hold,k));
  return value+stockCost(hold,k,local)+stockCost(c.cargo,k,Math.min(n-local,qty(c.cargo,k)));
 },0);
 return {key,shipId:v.id,shipName:v.name,slot,part,name,owned,bag:{...bag},contents,cost,repair,error,book,retail:p?.credits,
  effect:patch?'修补受损最重的船':fitSpec(v,slot,part)[1]};
}
// Buying missing raw materials is a separate, reversible-by-resale decision.
// Do not buy crates for outstanding contracts under cover of buying a kit.
export function craftBill(c,q){
 if(!q||q.owned||q.key==='patch'&&!q.repair||!inPort(c))return null;
 if(q.contents.some(x=>x.held>x.available))return null;
 const need=Object.fromEntries(q.contents.map(d=>[d.k,d.n+d.held]));
 const {cost,count,unmet}=requisition(c,need);
 if(!count||unmet)return null;
 const missing=shortage(c,{...q.cost,credits:q.cost.credits+cost});
 return {need,cost,count,missing};
}
export function buyCraftGoods(c,key,id,agreed){
 const q=craftQuote(c,key),bill=craftBill(c,q);
 if(!bill||q.shipId!==id||bill.cost!==agreed)return '原料或价钱变了，请再看一眼。';
 if(bill.missing)return '备料和开工还缺 '+bill.missing;
 return sourceKit(c,bill.need);
}
export function craftFromGoods(c,key,id){
 const q=craftQuote(c,key);
 if(!q||q.shipId!==id)return '船队有变化，重新选一艘吧。';
 if(q.error)return q.error;
 const v=ship(c,id);
 const paid=supply(c,q.bag);
 if(q.repair){
  v.health=Math.min(1,v.health+q.repair);
  stamp(c,v,'用密木和琥珀脂补好了船板');
 }else{
  payment(c,q.cost,v.name+' · '+q.name+' 工钱','船坞');
  v.owned[q.slot]|=1<<q.part;
  stamp(c,v,'收下备件 · '+q.name);
 }
 const material=q.contents.map(x=>nameOf(x.k)+' × '+x.n).join('、');
 entry(c,q.name+' · '+v.name,material+'，原料成本 '+paid+' 银铢。'+(q.repair?'':'已存入船上备件。'),q.repair?'养护':'船坞');
 return '';
}
