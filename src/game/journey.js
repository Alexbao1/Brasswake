// Derive the short voyage from real actions. An actual spot sale to
// the destination or contract delivery from the hold creates a receipt. Quotes
// and transfers never complete the voyage.
import {qty,free,stockCost,weight} from './company.js';
import {quote,trade} from './market.js';
import {GOODS} from './atlas.js';
import {driveOf,helmKeys} from './propulsion.js';
import {inPort} from './captains.js';
import {firstLesson} from './battleRules.js';
import {fisher,trader,canName,unknownFurnace,lookingForCrates} from './openingPassage.js';
import {caches} from './voyage.js';

export const carried=c=>qty(c.cargo,'grain');
export const bayRun=c=>c?.story?.pack==='meridian-v1'&&c.tide?.v===1;
export function bayTask(c){
 const t=c.tide,n=c.cruise,sea=n?.underway;
 if(!t.paid){
  if(n?.report)return ['瞭望报告','先看清来船，再决定接战还是避开。'];
  if(n?.approach)return ['靠港','留意引航员交舵，停稳后带缆。'];
  if(t.lifted)return ['带航海日志回白鲸湾',sea?'靠近港口后按 J 请人引航，或在外锚地停稳后按 F 接驳。':'从这里出海，回白鲸湾交还日志。'];
  if(n?.job?.kind==='lift'&&n.job.id===0)return ['正在起货','等白布箱上船。'];
  if(!sea)return ['找回航海日志','从白鲸湾出海，找一只系白布的箱子。'];
  if(n.survey?.finds?.includes(0))return ['捞起白布箱','靠近后按 X 收帆，慢到 3.2 节以下按 Z 抛锚，停稳再按 F。'];
  const cue=n.anchor==='down'?'对准后按 B 保向，Z 起锚，锚收好再按 W。':
   n.anchor==='weigh'?'锚收好后按 W 展帆。':'留意前方箱子上系的白布。';
  return ['寻找白布箱','从白鲸湾外锚地往 114° 走约 0.7 海里。'+cue];
 }
 if(!c.story.done)return ['和小满核对日志',!sea&&c.at===0?'日志已送回，去听听小满怎么说。':'靠回白鲸湾，再和小满细说。'];
 if(!t.courier&&c.at===0)return ['水道公文 · 可选','从白鲸湾送到赤炉港，首次送达可领 2,400 银铢。'];
 return ['白鲸近湾','想留在湾里，可以沿断桥看看。'];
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
 const ship=c.ships.find(q=>q.id===c.fleet[0]),{more,stop}=helmKeys(driveOf(ship));
 const contact=n?.won?.includes(0)?'击退私掠者':n?.respite?.[0]?'已撤离':arrived?'平安通过':'';
 const searching=lookingForCrates(c);
 const departure=searching&&n.hold==null
  ?'在白鲸湾外锚地对准 114°，按 B 保向。需要核对船位时再按 R。'
  :n?.anchor==='weigh'?'等锚链收完。':(n?.anchor==='down'?'Z 起锚，':'')+'W '+more+'。';
 return [
  [searching&&!moved&&n.hold==null?'按口信找货箱':'掌舵离港',moved?'已启航':departure,moved],
  ['打捞漂流货箱',haul?'已捞起 '+haul+' 箱麦粮':arrived?'本次略过':searching?fisher+' 看见货箱后再靠近。':'靠近货箱，X '+stop+'。慢到 3.2 节，按 Z 抛锚，停稳后按 F 打捞。',!!haul],
  ['通过盐滩',contact||(firstLesson(c,0)?'早点转舵能绕开。F 带指引开战，H 从当前船位开打。两种都会伤船。':'趁早转舵绕开，或按 F 接战。贴得太近会直接开打。'),!!contact],
  ['在赤炉港靠岸',arrived?'已抵达':unknownFurnace(c)?trader+' 按 M 翻航次日志，取航向。望见港灯后按 J 引航。':'港外抛锚停稳后按 F 进港，或亲自靠岸系绳。',arrived],
  ['在赤炉港卖货',receipt?(receipt.source==='contract'?'交付商约 · ':'')+GOODS[receipt.item].name+' × '+receipt.n+'　实收 '+receipt.value.toLocaleString('zh-CN')+' 银铢':
    emptyArrival(c)?'船上还没有货。下趟带些货到赤炉港，卖给市集或交订单。':'去市集卖一笔船上的货，或用船上的货交订单。',!!receipt]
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
 if(!offer||!now||['day','n','value','book','reserved'].some(k=>now[k]!==offer[k]))return '货舱或行情有变，请重新查看报价';
 return trade(c,'grain',now.n,false,false);
}
export function checkReceipt(c){
 const q=c.cruise?.receipt;
 return q==null||!!(q&&q.at===1&&Object.hasOwn(GOODS,q.item)&&typeof q.item==='string'&&
  (q.source==null||q.source==='contract')&&[q.n,q.value,q.day].every(v=>Number.isSafeInteger(v)&&v>0)&&q.day<=c.day);
}
