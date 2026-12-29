import {typeName} from './shipNames.js';
import {clamp,random,choose,mod,hash,rng,comma,dict} from '../math.js';
import {PORTS,nameOf} from './atlas.js';
import {HULLS,TYPES,stats} from './hulls.js';
import {certificate,condition,paperWear,single,edition,editionOf} from './keel.js';
import {inspect} from './shipyard.js';
import {YARD,yardGoal,auctionLimit,sailOrder} from './yardAccess.js';
import {TRAITS,SOURCES} from './registry.js';
import {addShip,has,group,entry,earn,renown,stamp,knows,qty,take,deposit,blueprint} from './company.js';

import {POOLS,NESTS,PERMITS,AWARDS,PRIZE_PORTS} from './origins.js';
export {POOLS,NESTS,PERMITS,AWARDS,PRIZE_PORTS};
export function collectionLead(c,key){
 const t=TRAITS[key],s=HULLS[key],src=t.source;
 if(knows(c,key))return '已入籍 · '+c.catalog[key].origin+'。'+(src==='yard'&&blueprint(c,key)||editionOf(s).stock+'。');
 if(c.permits.includes(key))return '已领许可。'+(blueprint(c,key)||'可在船台建造。');
 if(qualified(c,key))return yardGoal(c,YARD.offshore)||(key in PERMITS?'可领造舰许可。':'可在典藏馆接船。');
 switch(src){
  case 'yard':return blueprint(c,key)||(sailOrder(c,key)?'船台可订纯帆船。':'可在船台建造');
  case 'works':return '投资'+PORTS[PERMITS[key]].name+'的「'+PORTS[PERMITS[key]].project+'」后取得特许。';
  case 'story':return '正篇相关人物的赠舰。也可凭 '+AWARDS[key]+' 种舰籍向典藏馆领取。';
  case 'wild':return c.seen[key]?'已在'+PORTS[NESTS[key].at].name+'外海留记。'+(yardGoal(c,YARD.offshore)||'可从当地的远洋勘探重返。'):'目击于'+PORTS[NESTS[key].at].name+'外海 · '+NESTS[key].title+'。当地勘探时可追索。';
  case 'prize':return '在'+PORTS[PRIZE_PORTS[key]].name+'发起猎旗截击，标记首舰并下令接舷。只在此行动中移交船契。';
  case 'museum':return '登记 '+AWARDS[key]+' 种舰籍后，到典藏馆接收。';
  case 'auction':{
   if(c.auctions.some(a=>a.type===key&&!a.sold))return auctionLimit(c,key)||'本轮在拍 · 第 '+c.auctionEnd+' 天闭场';
   let n=1;while(n<=POOLS.auction.length&&!catalogue(c.round+n,c).includes(key))n++;
   return '下次预展在第 '+(c.auctionEnd+1+(n-1)*6)+' 天。可追踪提醒。';
  }
 }
 return '';
}
function qualified(c,key){
 if(!TYPES.includes(key))return false;
 if(knows(c,key)||c.permits.includes(key))return false;
 if(key in AWARDS)return c.collection.length>=AWARDS[key];
 if(key in PERMITS)return c.ports[PERMITS[key]].built;
 return false;
}
export function claimable(c,key){
 return qualified(c,key)&&!yardGoal(c,YARD.offshore);
}
export function claim(c,key){
 if(!qualified(c,key))return '尚未满足领取条件';
 const limit=yardGoal(c,YARD.offshore);
 if(limit)return limit;
 if(key in PERMITS){
  c.permits.push(key);entry(c,'特许造舰 · '+typeName(key),'许可已归档，船台开放。','典藏');
 }else addShip(c,key,'典藏馆移交');
 return '';
}
export function trackHull(c,key){
 if(!TYPES.includes(key))return '未登记的舰种';
 c.track=c.track===key?'':key;return '';
}
export function rotation(list,round,slots=1){
 const n=Math.min(list.length,slots);
 return Array.from({length:n},(_,i)=>list[mod(round+Math.floor(i*list.length/n),list.length)]);
}
export function catalogue(round,c=null){
 const [k]=rotation(POOLS.auction,round);
 const unique=k&&(!c||!knows(c,k)||!single(HULLS[k]));
 const used=POOLS.yard.filter(t=>edition(HULLS[t])==='line');
 // A missing ship returns under its original bill of sale. A sold one
 // leaves an empty date, not a licence to mint another rare vessel.
 const rest=rotation(used,round,2);
 return unique?[k,...rest.slice(0,1)]:rest;
}
const BIDDERS=[
 ['蒲家船行','常买航速出众的船，见到重炮反而会退让。'],
 ['檐下旅馆','想把转轮和吊机改成流动旅店，偏好货舱。'],
 ['奥斯汀中尉','搜罗有军籍的船，为火力多出一轮。'],
 ['盐田合社','船长们凑份子。通常不愿意超过公价。']
];
export const inMarket=(c,a)=>!a.sold&&!(single(HULLS[a.type])&&knows(c,a.type));
export function lotPaper(c,type,round){
 const s=HULLS[type];
 if(single(s))return certificate(c.birthSeed,s,'auction');
 // An exchange boat can carry its own history and an alternate fitting.
 const q=certificate(c.birthSeed,s,round%2?'used':'trial',1,round);
 if(round%2){q.fit[0]=1+q.pattern%3;q.star=q.pattern%2?0:q.fit[0]}
 return q;
}
export function auctionList(c,round){
 return catalogue(round,c).map((type,index)=>{
  const paper=lotPaper(c,type,round),s=stats(inspect(type,paper)),R=rng(hash([c.birthSeed,round,index,'sale'].join('/')));
  const heritage=single(s);
  const prior=heritage?c.sales?.find(q=>q.type===type):null;
  const price=s.price*(heritage?1.29+(1-paperWear(paper))*.233:1.04-.341*paperWear(paper));
  const bidders=BIDDERS.map(([name,hint],id)=>{
   const talent=[s.speed>=13,s.cargo>=65,s.guns*s.bore>=73,false][id];
   return {name,hint,limit:Math.round((R(.56,.852)+(talent?.147:0))*price/50)*50};
  }).filter((v,i)=>v.name!==prior?.who&&(i===3||R()>.29));
  if(!bidders.length)bidders.push({name:'鲸湾船社',hint:'只收购低于估价的船。',limit:Math.floor(price*.71/50)*50});
  const base=Math.round(price*(c.ports[6].built?.41:.502)/50)*50;
  return {type,index,paper,prior:prior?.who,bidders,base,current:base,step:Math.ceil(price*.046/50)*50,leader:'开价',turns:[],sold:false,known:!!c.benefits.printer};
 });
}
function registerSale(c,a,day,who,value,won=false){
 const paper=a.paper||lotPaper(c,a.type,c.round);
 c.sales??=[];
 c.sales.unshift({type:a.type,day,who,value,won,monogram:paper.monogram});
 if(c.sales.length>180)c.sales.length=180;
}
export function updateAuction(c){
 const round=Math.floor((c.day-1)/6);
 if(c.round===round)return;
 for(const a of c.auctions){
  if(!inMarket(c,a))continue;
  const [winner,next]=a.bidders.slice().sort((a,b)=>b.limit-a.limit);
  if(winner){
   const price=Math.max(a.current,Math.min(winner.limit,(next?.limit??a.base)+a.step));
   registerSale(c,a,c.auctionEnd,winner.name,price);
   if(a.type===c.track||a.turns.length)entry(c,'落槌 · '+typeName(a.type),winner.name+' 以 '+comma(price)+' 银铢竞得。'+(single(HULLS[a.type])?'船契会随原舰再度上拍。':''),'拍卖');
  }
 }
 if(c.purse?.round<round)delete c.purse;
 c.auctions=auctionList(c,round);
 c.round=round;c.auctionEnd=(round+1)*6;
 if(c.auctions.some(a=>a.type===c.track))entry(c,'追踪舰已入场 · '+typeName(c.track),'本场拍卖持续到第 '+c.auctionEnd+' 天。','拍卖');
}
export function estimate(a){
 const high=a.known?Math.max(...a.bidders.map(b=>b.limit))+a.step:Math.ceil(a.base*1.69/a.step)*a.step;
 return Math.max(a.current+a.step,high);
}
export function reserveLot(c,index,next=false){
 const round=c.round+Number(next),a=(next?auctionList(c,round):c.auctions)[index];
 if(!a||!inMarket(c,a))return '拍品已离场';
 if(c.purse?.type===a.type&&c.purse.round===round)delete c.purse;
 else{
  const limit=auctionLimit(c,a.type);if(limit)return limit;
  c.purse={type:a.type,round,amount:estimate(a),index};
 }
 return '';
}
export function inquire(c,i){
 const a=c.auctions[i];if(!a||a.sold||a.known)return '无可探听的消息';
 const limit=auctionLimit(c,a.type);if(limit)return limit;
 if(!c.lore)return '需要 1 份见闻';
 c.lore--;a.known=true;
 if(c.purse?.type===a.type&&c.purse.round===c.round)c.purse.amount=estimate(a);
 return '';
}
export function bid(c,i,step=1){
 const a=c.auctions[i];if(!a||!inMarket(c,a))return '拍品已离场';
 const limit=auctionLimit(c,a.type);if(limit)return limit;
 if(![1,2,4].includes(step))return '出价幅度不合规';
 const price=a.current+step*a.step;
 if(c.credits<price)return '最高可出 '+comma(c.credits)+' 银铢';
 a.turns.unshift({who:c.company,value:price});
 const candidates=a.bidders.filter(b=>b.limit>=price+a.step);
 if(candidates.length){
  const b=choose(candidates,random(c));a.leader=b.name;
  a.current=Math.min(b.limit,price+(b.limit-price>5*a.step&&step>1?2:1)*a.step);
  a.turns.unshift({who:b.name,value:a.current});
 }else{
  a.sold=true;a.leader=c.company;a.current=price;
  const refund=has(c,'treasury')?Math.round(price*.1):0;
  earn(c,-price+refund,'竞得 · '+typeName(a.type),'拍卖');c.bidsWon++;
  const paper=a.paper||lotPaper(c,a.type,c.round);
  const v=addShip(c,a.type,'海事拍卖',{health:.93,paper});
  if(c.purse?.round===c.round&&c.purse.type===a.type)delete c.purse;
  a.ship=v.id;registerSale(c,a,c.day,c.company,price,true);
  stamp(c,v,'第 '+(c.round+1)+' 场 · '+(a.prior?'原属'+a.prior+'，':'')+comma(price)+' 银铢落槌');
  renown(c);
 }
 return '';
}
export function huntSpec(c,key){
 const port=PRIZE_PORTS[key];if(port!==c.at)return null;
 const s=HULLS[key];
 return {id:'hunt-'+key,name:'猎旗 · '+s.first,tip:'目标是「'+s.first+'」。靠近后换霰弹，下令接舷，保留船体。若误击瘫痪，三天后可再找它的姊妹舰。',goal:'capture',
  enemies:[key,...(s.rank>=6?['swift','kite']:s.rank>=4?['swift']:[])],setup:port===4?'reef':'meeting',
  map:port,wind:Math.PI*.333,weather:PORTS[port].sky,ai:'hunter',limit:351};
}
export const surveyCost=(c)=>c.ports[5].built?230:460;
export function survey(c,at=c.at){
 const found=POOLS.wild.filter(k=>NESTS[k].at===at&&!knows(c,k));
 const auto=found.includes(c.track)?c.track:found[0];
 if(!auto)return null;
 c.scans[auto]=(c.scans[auto]||0)+1;
 const chance=.361+(c.scans[auto]-1)*.29+(has(c,'observe')?.19:0);
 if(c.scans[auto]>=3||random(c)<chance)return auto;
 return null;
}
export function sighting(c,key){
 const spec=NESTS[key];if(!spec||knows(c,key))return;
 c.encounter={kind:'wild',type:key};entry(c,'目击 · '+spec.title,spec.trace,'发现');
}
export function adopt(c,how){
 const key=c.encounter?.type,record=NESTS[key];
 if(!record||knows(c,key)||c.encounter?.kind!=='wild')return '当前未遇见野生舰';
 const [k,n]=record.need,s=HULLS[key];
 if(how==='wait'){
  c.seen[key]=true;
  c.encounter=null;entry(c,'海图留记 · '+record.title,'可以在这里再次赴约，不必重新寻找。','发现');return '';
 }
 const limit=yardGoal(c,YARD.offshore);if(limit)return limit;
 if(how==='supplies'){
  const hold=c.ports[c.at].hold;
  if(qty(hold,k)+qty(c.cargo,k)<n)return '需 '+nameOf(k)+' ×'+n;
  const from=Math.min(n,qty(hold,k));if(from)take(hold,k,from);if(n>from)take(c.cargo,k,n-from);
 }else if(how==='pay'){
  const price=Math.round(s.price*.288);
  if(c.credits<price)return '协助费用不足，可标记地点后再来';
  earn(c,-price,record.title,'勘探');
 }else return '未知的方式';
 c.encounter=null;delete c.seen[key];
 const v=addShip(c,key,'远洋相遇',{health:.894});stamp(c,v,how==='pay'?record.offer:record.method);renown(c,2);c.lore++;
 return '';
}
