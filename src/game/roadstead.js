import {liftLog} from './firstTide.js';
import {dist,clamp,heading} from '../math.js';
import {berths} from './archipelago.js';
import {cacheAt,radius,pierInfo} from './pilotage.js';
import {group,free,weight,deposit,entry,earn} from './company.js';
import {stats} from './hulls.js';
import {helmKeys} from './propulsion.js';
import {gradeText,logPassage} from './pilotBook.js';
import {serviceable,acceptMeal} from './shoreMeal.js';

export const livingHold=n=>n?.fleet?.[0]?.drive==='living';
export const anchorName=n=>livingHold(n)?({up:'自由游动',down:n.lines?'已系缆':'原地待命',weigh:n.lines?'正在解缆':'收鳍起游',drop:'摆鳍稳身'})[n.anchor]:({up:'锚已离底',down:n.lines?'已系缆':'锚已抓底',weigh:n.lines?'解缆起锚':'正在起锚',drop:'正在抛锚'})[n.anchor];
export const still=n=>Math.abs(n.fleet[0].speed)<.25;
export function setAnchor(n,down){
 if(!n?.underway)return '尚未离港';
 if(['weigh','drop'].includes(n.anchor))return livingHold(n)?'等它稳住再发令。':'等锚机停下再操作';
 if(down===(n.anchor==='down'))return '';
 if(down&&Math.abs(n.fleet[0].speed)>1.65)return '航速过高，按 X '+helmKeys(n.fleet[0].drive).stop+(livingHold(n)?'，慢到 3.2 节再让它停住。':'，慢到 3.2 节再抛锚');
 n.gear=0;n.job=null;delete n.detail;delete n.launch;delete n.cruiseMark;
 delete n.patch;
 n.anchor=down?'drop':'weigh';n.chain=!n.lines&&livingHold(n)?(down?1.45:.85):down?2.4:n.lines?4.6:3.2;
 return '';
}
export function workAnchor(n,dt){
 if(n.anchor!=='weigh'&&n.anchor!=='drop')return;
 n.chain=Math.max(0,n.chain-dt);
 if(n.chain>.00001)return;
 if(n.anchor==='weigh'){n.lines=false;n.anchor='up'}
 else n.anchor='down';
}
export function approachPier(c,id,s=stats(group(c)[0])){
 const n=c.cruise,p=n.fleet[0],q=pierInfo(p,s,id);
 const near=dist(p,berths[id])<=radius(berths[id]);
 const anchored=n.anchor==='down'&&still(n);
 return {...q,heading:heading(q.facing),near,anchored,moorable:near&&anchored,
  tie:near&&anchored&&q.safe};
}
export function mooringError(c,id){
 const n=c.cruise;
 if(!n?.underway||!berths[id]||c.encounter||c.battle)return '当前不能靠港';
 const q=approachPier(c,id);
 if(!q.near)return '驶入外锚地再停船';
 if(livingHold(n)&&!q.anchored)return n.anchor==='up'?'慢下来，按 Z 让它停在这里。':'等它稳住再带缆。';
 if(n.anchor==='drop')return '等锚抓底再靠岸';
 if(n.anchor==='weigh')return '正在起锚。等锚离底，再决定要不要停。';
 if(n.anchor==='down'&&!q.anchored)return '锚已抓底。等船停稳再按 F 靠岸。';
 if(!q.anchored)return 'X '+helmKeys(c.cruise.fleet[0].drive).stop+'，Z 抛锚，等锚抓底';
 if(n.job)return '请先结束甲板作业';
 return '';
}
export function requestLines(c,id){
 const error=mooringError(c,id);if(error)return error;
 if(!approachPier(c,id).tie)return '靠近护舷至 14 米内，船身与码头平行，停在黄标之间';
 const n=c.cruise;
 if(n.lines)return '缆绳已系好';
 delete n.patch;
 n.job={kind:'lines',id,elapsed:0,total:4.5};return '';
}
export function landingSummary(c,port){
 const n=c.cruise,q=approachPier(c,port);
 const tied=q.tie&&n.lines===true;
 const clean=n.impacts===0;
 const cargo=weight(c.cargo);
 // The actual fraction controls the rebate. 69.9% must not round its
 // way into the seamanship band, and a 420 m last leg never reads 0%.
 const metres=Math.round(n.legMiles||0);
 const handMetres=Math.min(metres,Math.round(n.handMiles||0));
 const fraction=clamp((n.handMiles||0)/Math.max(1,n.legMiles||0));
 const manual=Math.floor(fraction*100+1e-8);
 const ratio=port===n.home||!cargo?0:(tied?(clean?.24:.13):0)+(clean&&fraction>=.7?.06:0);
 const offset=+Math.abs(q.x).toFixed(1),gap=+Math.max(0,q.gap).toFixed(1);
 return {tied,clean,cargo,manual,ratio,impacts:n.impacts,metres,handMetres,offset,gap,angle:+(q.along*180/Math.PI).toFixed(1)};
}
export function payLanding(c,grade){
 const receipt=c.voyage;
 if(!receipt||receipt.pilotage)return;
 const bonus=Math.floor(receipt.cost*grade.ratio);
 if(bonus)earn(c,bonus,'稳运与靠泊减免','航行');
 const signed=logPassage(c,grade,bonus);
 receipt.pilotage={...grade,bonus,signed};
 const note=gradeText(grade)+(bonus?' · 返还 '+bonus+' 银铢':'');
 receipt.benefits.push(note);
 if(signed)receipt.benefits.push(signed);
 entry(c,'引水签单',note+(signed?' · '+signed:''),'航行');
}
export function liftingTeam(c,p,chosen=null){
 const n=c.cruise;
 let best=null;
 const ships=group(c);
 for(let i=0;i<n.fleet.length;i++){
  if(chosen!=null&&i!==chosen)continue;
  const u=n.fleet[i],v=ships[i],d=dist(u,p);
  // Send a launch only from a nearby, slowed ship. A workboat left
  // astern on the other side of a turn cannot lend its crane remotely.
  if(i&&(d>265||Math.abs(u.speed)>2.1))continue;
  const heavy=['winch','diver','dock'].includes(v.type);
  const light=v.type==='swift'&&v.mount===1;
  const label=heavy?'吊臂起货':light?'侧锚绞盘':'人力划艇';
  const seconds=heavy?3.8:light?7.4:17.5;
  const time=seconds+Math.min(3,d/100);
  if(!best||best.time>time)best={worker:i,kind:label,time,name:v.name};
 }
 return best;
}
export function salvageError(c,id){
 const n=c.cruise,p=cacheAt(n,id);
 if(!n?.underway||!p||c.battle||c.encounter||n.collected.includes(id)||dist(n.fleet[0],p)>radius(p))return '货物超出小艇作业范围';
 if(livingHold(n)&&(n.anchor!=='down'||!still(n)))return n.anchor==='up'?'按 X 收力，慢下来按 Z 让它停住。':'等它稳住再打捞。';
 if(n.anchor==='drop')return '等锚抓底再打捞';
 if(n.anchor==='weigh')return '正在起锚。等锚离底，再决定要不要停。';
 if(n.anchor==='down'&&!still(n))return '锚已抓底。等船停稳再按 F 打捞。';
 if(n.anchor!=='down')return 'X '+helmKeys(n.fleet[0].drive).stop+'，Z 抛锚，锚稳后才能打捞';
 if(!free(c))return '船舱已满';
 if(n.job)return '甲板正在作业';
 return '';
}
export function liftTime(c,id,crew){
 const p=cacheAt(c.cruise,id),count=Math.min(c.cruise.cacheRest?.[id]??p.n,free(c));
 return crew.time*(.6+.4*count/p.n);
}
export function startSalvage(c,id,chosen=null){
 const error=salvageError(c,id);if(error)return error;
 const n=c.cruise,p=cacheAt(n,id),crew=liftingTeam(c,p,chosen);
 if(!crew||chosen>0&&(dist(n.fleet[chosen],p)>72||Math.abs(n.fleet[chosen].speed)>.42))return '等打捞船靠近停稳。';
 if(n.detail&&(n.detail.go==null||n.detail.kind!=='lift'||chosen!==n.detail.worker||id!==n.detail.id))return '先收回旗令。';
 delete n.patch;
 n.job={kind:'lift',id,worker:crew.worker,label:crew.kind,elapsed:0,total:liftTime(c,id,crew)};
 return '';
}
// Inventory changes exactly once, on return of the launch. Reloading a
// half-complete operation or cancelling it never deposits the cargo early.
export function takeCache(c,id){
 const n=c.cruise,job=n?.job,p=cacheAt(n,id);
 if(!job||job.kind!=='lift'||job.id!==id||job.elapsed<job.total)return 0;
 n.job=null;delete n.detail;
 if(salvageError(c,id))return 0;
 const left=n.cacheRest?.[id]??p.n,count=Math.min(left,free(c));
 if(count<=0)return 0;
 deposit(c.cargo,p.k,count);
 liftLog(c,id,count);
 if(p.spoils){
  if(count===left){
   delete n.floats[id];
   if(n.route===p.key)n.route='';
   if(n.going===p.key){n.going='';n.path=[]}
  }
  else n.floats[id].left-=count;
 }else if(count===left){
  if(n.floats)delete n.floats[id];
  n.collected.push(id);
  if(n.cacheRest)delete n.cacheRest[id];
 }else{
  n.cacheRest??={};n.cacheRest[id]=left-count;
 }
 entry(c,'海上打捞 · '+p.name,'「'+group(c)[job.worker].name+'」以'+job.label+'收回 '+count+' 箱货物。','航行');
 return count;
}
export function workDeck(c,dt){
 const n=c.cruise,job=n.job;
 if(!job)return null;
 if(job.kind==='barge'){
  if(!serviceable(c)){n.job=null;return {kind:'abort',barge:true}}
  job.elapsed=clamp(job.elapsed+dt,0,job.total);
  if(job.elapsed<job.total)return null;
  const ok=acceptMeal(c);n.job=null;
  if(!ok)return {kind:'abort',barge:true};
  entry(c,'缺口饭驳','水桶灌满了。下一座港口少付半天伙食费。','航行');
  return {kind:'barge'};
 }
 const lifting=job.kind==='lift',cache=lifting?cacheAt(n,job.id):null;
 if(n.anchor!=='down'||!still(n)||c.battle||
    (lifting?(dist(n.fleet[0],cache)>radius(cache)||dist(n.fleet[job.worker],cache)>302):
     !approachPier(c,job.id).tie)){
  n.job=null;delete n.detail;return {kind:'abort',lifting};
 }
 const powered=lifting&&job.worker===0&&n.deck?.active>0&&n.deck.id===n.fleet[0].id&&c.ships.find(q=>q.id===n.deck.id)?.type==='winch';
 job.elapsed=clamp(job.elapsed+dt*(powered?2:1),0,job.total);
 if(job.elapsed<job.total)return null;
 const {id}=job;
 if(lifting)return {kind:'lift',id,count:takeCache(c,id)};
 n.job=null;n.lines=true;
 return {kind:'lines',id};
}
