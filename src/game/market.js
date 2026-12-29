import {sum,clamp,dict,rng,random,choose,hash,comma,mod} from '../math.js';
import {GOODS,ITEMS,PORTS,WORKS,SHOCKS,statusDesc,nameOf} from './atlas.js';
import {entry,earn,qty,take,deposit,stockCost,free,has,renown,group,canSupply,supply,weight} from './company.js';
import {canName} from './openingPassage.js';

const needs=(p,k)=>p.makers.some(i=>WORKS[i].input[k]);
const produces=(p,k)=>p.makers.some(i=>WORKS[i].output[k]);
export const rate=(p,k)=>p.raw[k]?-.134:produces(p,k)?-.116:p.burn[k]?.129:needs(p,k)?.113:0;
export function newMarket(id,seed){
 const p=PORTS[id],R=rng(seed+id*113);
 const make=k=>Math.round(GOODS[k].stock*(p.raw[k]?1.546:produces(p,k)?1.295:(p.burn[k]||needs(p,k))?.761:1)*R(.886,1.113));
 return {id,stock:dict(ITEMS,make),hold:{},built:false,level:0,progress:[],jobs:[],automation:-1,stalled:'',news:'calm',
  prosperity:46,delivered:0,last:[],balance:dict(ITEMS,()=>0),rates:dict(ITEMS,()=>[]),rest:0,log:[],report:[],lastDay:0};
}
export function newsFor(c,id,day=c.day){
 if(day<6)return ['calm','fever','mobilize','calm','mobilize','survey','festival','flood'][id];
 const n=Math.floor((day-6)/7),R=rng(hash([id,c.birthSeed,n,'news'].join('/')));
 return choose(['calm','calm','festival','mobilize','fever','survey','calm','flood','calm'],R());
}
export function prices(c,at,k,stock=c.ports[at].stock[k],boats=c.fleet){
 const rec=c.ports[at],g=GOODS[k],p=PORTS[at];
 const shortage=1-stock/g.stock;
 const scarcity=clamp(shortage*.557,-.351,.686);
 const rush=SHOCKS[rec.news]?.[k]||0;
 const value=g.base*(1+rate(p,k)+scarcity+rush*.041+rec.balance[k]+(rec.prosperity-50)*.00091);
 const v=clamp(value,.463*g.base,2.141*g.base);
 // Discounts apply to the locations where a fleet actually operates. The ask of
 // the last bought crate remains above its resale bid even with all perks active.
 let discount=1;
 if(k==='grain'&&has(c,'grainBroker',boats))discount*=.88;
 if(k==='arms'&&has(c,'ordnance',boats))discount*=.86;
 let sale=has(c,'dualRegistry',boats)?1.04:1;
 if(k==='med'&&has(c,'coldChain',boats))sale*=1.091;
 const spread=rec.built?.068:.089;
 const ask=Math.ceil(v*(1+spread)*discount);
 const cheapest=k==='grain'?.88:k==='arms'?.86:1;
 const bid=Math.min(Math.floor(v*(1-spread)*sale),Math.ceil(v*(1+spread)*cheapest)-1);
 return {ask,bid};
}
export function quote(c,at,k,q,buy=true,boats=c.fleet){
 const start=c.ports[at].stock[k];
 if(!Number.isInteger(q)||q<0||!GOODS[k]||buy&&q>start)return null;
 let value=0;
 if(!q)return 0;
 // Each price is evaluated at one edge of the same volume interval.
 // This makes a single large fill identical to a sequence of smaller fills.
 for(let i=0;i<q;i++){
  const point=buy?start-i:start+i+1;
  value+=prices(c,at,k,point,boats)[buy?'ask':'bid'];
 }
 return value;
}
export function affordable(c,k,limit=free(c),at=c.at,boats=c.fleet,budget=c.credits){
 const cap=Math.max(0,Math.min(c.ports[at].stock[k],limit));let n=0,v=0;
 for(;n<cap;n++){const p=prices(c,at,k,c.ports[at].stock[k]-n,boats).ask;if(v+p>budget)break;v+=p}
 return n;
}
export function fill(c,at,k,q,buy=true,boats=c.fleet){
 const cost=quote(c,at,k,q,buy,boats);
 if(cost==null)throw new Error('未满足成交数量');
 const p=c.ports[at];
 p.stock[k]+=(buy?-1:1)*q;
 if(!buy&&PORTS[at].burn[k])p.delivered+=q;
 return cost;
}
function firstReceipt(c,item,n,value,contract=false){
 if(c.tide||c.at!==1||!c.cruise||c.cruise.underway||c.cruise.receipt)return;
 c.cruise.receipt={at:c.at,day:c.day,item,n,value,...(contract?{source:'contract'}:{})};
 c.cruise.guide=false;
}
export function trade(c,k,n,buy=true,store=false){
 const at=c.at,rec=c.ports[at],dest=store?rec.hold:c.cargo;
 if(!GOODS[k]||!Number.isInteger(n)||n<1)return '请输入正整数数量';
 if(buy&&!store&&free(c)<n)return '可用货舱不足，或可直接入库';
 if(!buy&&qty(dest,k)<n)return '货物不足';
 const quoteNow=quote(c,at,k,n,buy);
 if(quoteNow==null)return '市场余货不足';
 if(buy&&quoteNow>c.credits)return '银铢不足';
 const cost=fill(c,at,k,n,buy);
 const title=(buy?'买入':'卖出')+GOODS[k].name+' × '+n+' · '+PORTS[at].name;
 earn(c,(buy?-1:1)*cost,title,'现货');
 if(buy)deposit(dest,k,n,cost);
 else{
  const profit=cost-take(dest,k,n);
  if(!store)firstReceipt(c,k,n,cost);
  c.tradeProfit+=profit;
  if(!store)for(const v of group(c))v.profit+=Math.round(profit/c.fleet.length);
  if(profit>0){c.tradeRemainder+=profit;while(c.tradeRemainder>=4300){c.tradeRemainder-=4300;renown(c)}}
 }
 c.transactions++;return '';
}
export function exchangeBatch(c,k,n,buy,at=c.at){
 const budget=c.credits;
 if(buy){
  const price=quote(c,at,k,n);
  if(price==null||price>budget)return false;
 }
 return !trade(c,k,n,buy,true);
}
export function bestFreight(c,from,to,cap,boats=c.fleet,budget=c.credits,only){
 const result=[];
 for(const k of (only?[only]:ITEMS)){
  const limit=Math.min(cap,c.ports[from].stock[k]);
  let cost=0,gross=0,best=null;
  for(let n=1;n<=limit;n++){
   const a=prices(c,from,k,c.ports[from].stock[k]-n+1,boats).ask;
   const b=prices(c,to,k,c.ports[to].stock[k]+n,boats).bid;
   if(cost+a>budget)break;
   if(b<=a&&!only)break;
   cost+=a;gross+=b;
   if(!best||gross-cost>best.margin)best={k,n,cost,gross,margin:gross-cost,from,to};
  }
  if(best)result.push(best);
 }
 return result.sort((a,b)=>b.margin-a.margin);
}
function npcEconomy(c,rec){
 const p=PORTS[rec.id],source=rec.stock,affluence=rec.prosperity;
 const z=SHOCKS[rec.news];
 let unmet=0;
 for(const k of ITEMS){
  const harvest=(p.raw[k]||0)*(affluence<27?.74:1);
  // Non-player coasters import a trickle, and export surpluses. They never
  // reset a market to its original price at midnight.
  const home=GOODS[k].stock*(p.raw[k]?1.35:p.burn[k]?.84:1.01);
  const flow=(home-source[k])*.071;
  const civ=(p.burn[k]||0)+(z[k]||0);
  const q=Math.floor(harvest+flow-civ+random(c));
  if(source[k]+q<0&&civ>0)unmet+=1;
  source[k]=clamp(source[k]+q,0,Math.round(GOODS[k].stock*2.33));
  rec.balance[k]=clamp(rec.balance[k]*.821+random(c,-.029,.029),-.091,.091);
 }
 const done=[],need=[];
 for(const i of p.makers){
  const work=WORKS[i],key=Object.keys(work.output)[0];
  if(!GOODS[key]&&c.day%2)continue;
  if(GOODS[key]&&source[key]>GOODS[key].stock*1.64)continue;
  const missing=Object.keys(work.input).filter(k=>source[k]<work.input[k]);
  if(missing.length){need.push(...missing);continue}
  for(const [k,n] of Object.entries(work.input))source[k]-=n;
  if(GOODS[key])source[key]+=work.output[key];
  done.push(work.name);
 }
 rec.progress=done;rec.last=[...new Set(need)];
 rec.prosperity=clamp(affluence+Math.min(3,rec.delivered*.061)+(unmet?-.32*unmet:1.008)+done.length*.174-.67*need.length,10,100);
 rec.delivered=0;
}
export function updateMarkets(c){
 for(const rec of c.ports){
  rec.news=newsFor(c,rec.id);
  npcEconomy(c,rec);
  for(const k of ITEMS){
   const r=rec.rates[k];r.push(prices(c,rec.id,k,rec.stock[k],[]).bid);if(r.length>28)r.shift();
  }
 }
}
// Contracts keep their original names and locked terms. Diary entries and
// wrong-port messages must not mark a landfall the crew hasn't identified.
function receiptLabel(c,o,full=false){
 const chart=c.openingLetter&&!c.cruise?.passage?{...c,cruise:{...c.cruise,passage:{}}}:c;
 if(c.at===o.at||canName(chart,'p'+o.at))return full?o.name:PORTS[o.at].name;
 return o.at===1?'双黄旗卸货口':'外港货单 '+o.id;
}
export function scheduleRequests(c){
 // A posted price is locked to that request until its deadline, even if the
 // shortage has since abated. Requests take delivery from the hold or local stores.
 c.requests=c.requests.filter(o=>o.due>=c.day);
 for(const p of PORTS){
  if(c.requests.some(o=>o.at===p.id))continue;
  const r=c.ports[p.id];
  const list=[...r.last,...Object.keys(SHOCKS[r.news]),...Object.keys(p.burn)];
  let k=choose(list,random(c));
  if(c.day===1&&p.id===1)k='grain';
  if(c.day===1&&p.id===3)k='arms';
  const n=Math.max(6,Math.floor(.18*GOODS[k].stock*random(c,.831,1.6)));
  const unit=Math.ceil(Math.max(prices(c,p.id,k).ask,GOODS[k].base*1.366)*1.369);
  const due=c.day+Math.floor(random(c,11,18));
  const reason=r.last.includes(k)?'停工待料':SHOCKS[r.news][k]?statusDesc[r.news]:'季度备货';
  c.requests.push({id:c.nextTask++,name:p.name+' · '+reason,at:p.id,k,n,left:n,unit,due,premium:480+Math.round(n*11)});
 }
 const gone=c.contracts.filter(o=>o.due<c.day);
 for(const o of gone)entry(c,'合约过期 · '+receiptLabel(c,o),'保留已交付货款，失去本次履约奖金。','合约');
 c.contracts=c.contracts.filter(o=>o.due>=c.day);
}
export function sign(c,id){
 const i=c.requests.findIndex(o=>o.id===id);if(i<0)return '该订单已撤销';
 if(c.contracts.length>=4)return '最多同时签署四份商约';
 const o=c.requests.splice(i,1)[0];
 if(has(c,'timekeeper'))o.due+=2;
 c.contracts.push(o);entry(c,'签约 · '+receiptLabel(c,o,true),'第 '+o.due+' 天前交付 '+o.n+' 箱'+nameOf(o.k),'合约');return '';
}
export function deliver(c,id,limit=Infinity){
 const o=c.contracts.find(o=>o.id===id);
 if(!o)return '找不到有效订单';
 if(o.at!==c.at)return '收货地为'+receiptLabel(c,o);
 const key=o.k,local=c.ports[o.at];
 const n=Math.min(o.left,qty(c.cargo,key)+qty(local.hold,key),limit);
 if(n<1||!Number.isInteger(n))return '请先备妥'+nameOf(key);
 const fromHold=n>qty(local.hold,key); // supply takes warehouse stock first
 const paid=supply(c,{[key]:n});o.left-=n;
 local.stock[key]+=n;
 local.prosperity=clamp(local.prosperity+.277*n,10,100);
 const premium=o.left===0?o.premium+(has(c,'express')?320:0)+(c.benefits.witness?480:0):0;
 const revenue=o.unit*n+premium;earn(c,revenue,PORTS[o.at].name+' · 交付'+nameOf(key)+' × '+n,'合约');
 if(fromHold)firstReceipt(c,key,n,revenue,true);
 c.tradeProfit+=revenue-paid;
 if(o.left===0){
  c.contracts=c.contracts.filter(q=>q!==o);renown(c,2);c.ordersDone++;c.lore++;
  entry(c,'如期履约 · '+o.name,'奖励 '+comma(premium)+' 银铢、2 声望、1 见闻。','合约');
 }
 return '';
}
