// A clue can point at an existing action. It never teleports a fleet, resets
// a patrol, grants a cargo or turns a saved meeting back into an enemy.
import {dist,pickBy} from '../math.js';
import {captainOf,ELITES,watchBook,inPort} from './captains.js';
import {berths,raiders,caches} from './voyage.js';
import {cacheAt} from './pilotage.js';
import {freightTrips} from './freight.js';
import {free} from './company.js';

export function captainLead(c,key){
 const p=captainOf(key);
 if(!p.rare||watchBook(c).names.includes(key)||p.ready(c)||!inPort(c))return null;
 // Before the first cast-off the sealed letter has not yet moved into
 // cruise. A trace button must never sail out to a deliberately hidden fix.
 const n=c.cruise??(c.openingLetter?{passage:{}}:null);
 const origin=berths[c.at],nearest=items=>pickBy(items,t=>dist(origin,t));
 const head=(target,progress='')=>target?{target:target.key,title:'出海前往'+target.name,progress}:null;
 const patrol=id=>{
  const t=n?.respite?.[id];
  if(t>c.day)return {progress:'对方将在第 '+t+' 天重返这片海域',title:'安排停泊',action:'wait'};
  if(id===0&&n?.passage)return {action:'castOff',title:'出海留意黑旗',progress:'看见帆影后，再决定接近还是绕行'};
  return {target:raiders[id].key,title:'去传闻中的海域',progress:'看见帆影后，再决定接近还是绕行'};
 };
 const contract={action:'go:market:requests',title:'查看港口商约'};
 const boss=Object.keys(ELITES).find(id=>ELITES[id]===key);
 if(boss)return patrol(+boss);
 switch(key){
  case 'lin':
   if(free(c)<=0)return {title:'整理货舱',action:'go:market:spot',progress:'请先腾出货舱'};
   const next=nearest(caches.filter(q=>!n?.collected?.includes(q.id)).map(q=>cacheAt(n,q.id)));
   const missing=next&&!n?.survey?.finds.includes(next.id);
   if(missing&&next.id===0&&n?.passage)return {action:'castOff',title:'出海寻找货箱',progress:'按便笺上的航向找，捞起一批货后回港'};
   return missing?
    {target:next.key,title:'去找漂流货箱',progress:'先到附近看看，捞起一批货后回港'}:
    head(next,'捞起一批货后回港');
  case 'kestrel':return patrol(0);
  case 'ember':return head(berths[1]);
  case 'aziz':return head(berths[5]);
  case 'brann':return contract;
  case 'shi':return c.visited.includes(2)?{...contract,progress:'已经到过雾灯角，还差一份履约记录'}:head(berths[2],c.ordersDone?'已履约':'可先在市集签一份商约');
  case 'winter':return {title:'查看商队',action:'go:routes:'+(c.routes.length?'list':'new'),progress:'已实交 '+freightTrips(c)+' / 4 趟，空返不计'};
  case 'zhu':return {title:'前往工坊',action:'go:works',progress:'已加工 '+c.batches+' / 3 批'};
  case 'tide':return head(nearest(berths.filter(t=>!c.visited.includes(t.id))),'已到过 '+new Set(c.visited).size+' / 8 港 · 推荐最近的新港口');
 }
 return null;
}
