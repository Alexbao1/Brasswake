// Derive the short voyage from real actions. An actual spot sale to
// the destination or contract delivery from the hold creates a receipt. Quotes
// and transfers never complete the voyage.
import {qty,free,stockCost,weight} from './company.js';
import {quote,trade} from './market.js';
import {GOODS} from './atlas.js';

import {inPort} from './captains.js';
import {noteLine,trader,canName,unknownFurnace,lookingForCrates} from './openingPassage.js';
import {caches} from './voyage.js';

export const carried=c=>qty(c.cargo,'grain');
export const bayRun=c=>c?.story?.pack==='meridian-v1'&&c.tide?.v===1;
export function bayTask(c){
 const t=c.tide,n=c.cruise,sea=n?.underway;
 if(!t.paid){
  if(n?.report)return ['瞭望报告','来船'];
  if(n?.approach)return ['靠港','引航中'];
  if(t.lifted)return ['带航海日志回白鲸湾',sea?'外锚地':'白鲸湾'];
  if(n?.job?.kind==='lift'&&n.job.id===0)return ['正在起货','白布箱'];
  if(!sea)return ['找回航海日志','白鲸湾外 · 白布箱'];
  if(n.survey?.finds?.includes(0))return ['捞起白布箱','已目击'];
  return ['寻找白布箱',noteLine];
 }
 if(!c.story.done)return ['和小满核对日志','白鲸湾'];
 if(!t.courier&&c.at===0)return ['水道公文 · 可选','白鲸湾 → 赤炉港　·　首送 2,400 银铢'];
 return ['白鲸近湾','断桥'];
}
export function gathered(c){
 const n=c.cruise,total=caches[0].n;
 if(n?.collected.includes(0))return total;
 return n?.cacheRest?.[0]?total-n.cacheRest[0]:0;
}
// A crew that sailed past the wreck can revisit it. Never offer an
// uncharted cache as a pin, or dispatch an empty hold to the sell page.
export function emptyArrival(c){
 if(bayRun(c))return '';
 const n=c.cruise;
 if(!n||n.underway||n.receipt||c.at!==1||weight(c.cargo))return '';
 return n.survey?.finds.includes(0)&&!n.collected.includes(0)&&free(c)>0?'recover':'empty';
}
export const reached=c=>c.visited.includes(1)||c.at===1;
export const activeGuide=c=>!!c.cruise?.guide&&!(bayRun(c)?c.tide.paid:c.cruise.receipt);
export function firstRoute(c){
 if(bayRun(c))return c.tide.paid?'':c.tide.lifted?'p0':'c0';
 const n=c.cruise;
 if(!n||n.receipt)return '';
 if(!c.trips&&c.at===0){
  if(!n.collected.includes(0)&&free(c)>0&&!n.respite[0])return 'c0';
  if(!n.respite[0]&&!n.lessonUsed&&canName(c,'e0'))return 'e0';
 }
 return c.at===1&&!n.underway?'':'p1';
}
export function firstSteps(c){
 if(bayRun(c))return [[...bayTask(c),false]];
 const n=c.cruise,receipt=n?.receipt,arrived=reached(c),moved=n?.sailed>=15||c.trips>0,haul=gathered(c);

 const contact=n?.won?.includes(0)?'击退私掠者':n?.respite?.[0]?'已撤离':arrived?'平安通过':'';
 const searching=lookingForCrates(c);
 const departure=searching&&n.hold==null?noteLine:n?.anchor==='weigh'?'起锚中':'白鲸湾';
 return [
  [searching&&!moved&&n.hold==null?'寻找货箱':'掌舵离港',moved?'已启航':departure,moved],
  ['打捞漂流货箱',haul?'已捞起 '+haul+' 箱麦粮':arrived?'已略过':searching?noteLine:'已目击',!!haul],
  ['通过盐滩',contact||'黑旗出没',!!contact],
  ['在赤炉港靠岸',arrived?'已抵达':unknownFurnace(c)?trader:'外锚地',arrived],
  ['在赤炉港卖货',receipt?(receipt.source==='contract'?'交付商约 · ':'')+GOODS[receipt.item].name+' × '+receipt.n+'　实收 '+receipt.value.toLocaleString('zh-CN')+' 银铢':
    emptyArrival(c)?'空舱':'现货 / 商约',!!receipt]
 ];
}
export function firstOffer(c){
 if(bayRun(c))return null;
 if(!inPort(c)||!c.cruise||c.cruise.receipt||c.at!==1)return null;
 // The quick action has no quantity picker. Reserve outstanding deliveries in
 // full, even when some of the same cargo may be available at a warehouse.
 const reserved=c.contracts.filter(o=>o.k==='grain').reduce((n,o)=>n+o.left,0);
 const n=Math.min(Math.max(0,carried(c)-reserved),gathered(c));
 if(!n)return null;
 const value=quote(c,1,'grain',n,false);
 if(!value)return null;
 return {n,value,reserved,book:stockCost(c.cargo,'grain',n),day:c.day};
}
export function sellFirst(c,offer){
 const now=firstOffer(c);
 if(!offer||!now||['day','n','value','book','reserved'].some(k=>now[k]!==offer[k]))return '报价已变更';
 return trade(c,'grain',now.n,false,false);
}
export function checkReceipt(c){
 const q=c.cruise?.receipt;
 return q==null||!!(q&&q.at===1&&Object.hasOwn(GOODS,q.item)&&typeof q.item==='string'&&
  (q.source==null||q.source==='contract')&&[q.n,q.value,q.day].every(v=>Number.isSafeInteger(v)&&v>0)&&q.day<=c.day);
}
