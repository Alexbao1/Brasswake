import {typeName} from './shipNames.js';
import {serviceWear} from './keel.js';
import {serveMeal} from './tradeCargo.js';
import {clamp,random,sum,choose,comma,pickBy,hash,rng,dict} from '../math.js';
import {HULLS,stats} from './hulls.js';
import {PORTS,ITEMS,GOODS,WORKS,SHOCKS,passage,nameOf,windAt,skyAt} from './atlas.js';
import {entry,earn,deposit,qty,take,ship,group,has,upkeep,free,assigned,capacity,knows,renown,stamp,medals} from './company.js';
import {fill,updateMarkets,scheduleRequests,newsFor,quote} from './market.js';
import {updateProduction} from './industry.js';
import {updateRoutes,legInfo} from './routes.js';
import {updateAuction,survey,surveyCost,NESTS,sighting,adopt,POOLS} from './collection.js';

export function advanceDay(c,days=1,voyage=null){
 for(let i=0;i<days;i++){
  c.day++;
  updateMarkets(c);
  updateRoutes(c);
  updateProduction(c);
  updateAuction(c);
  scheduleRequests(c);
  if(voyage&&has(c,'dryDock')){
   const v=pickBy(group(c),v=>v.health);v.health=Math.min(1,v.health+.06);
  }
  if(voyage&&has(c,'sift')&&i%2===1)c.steel++;
  for(const v of group(c)){
   if(voyage){v.days++;serviceWear(v,HULLS[v.type],1)}
   else if(v.health<.51)v.health=Math.min(.51,v.health+.056);
   medals(c,v);
  }
  if(c.day%12===0)c.lore++;
 }
}
export function layoverFee(c){
 return Math.ceil(upkeep(c)*.226);
}
export function layover(c,n=1){
 if(!Number.isInteger(n)||n<1||n>30)return '靠港天数需在 1 至 30 之间';
 const fee=layoverFee(c)*n;
 if(c.credits<fee)return '不足以支付停泊费，可承接短驳';
 earn(c,-fee,'停泊 '+n+' 天','养护');advanceDay(c,n);
 return '';
}
export function lighter(c){
 const low=c.credits<1100,fee=Math.round((low?490:186)+(has(c,'charity')&&low?560:0));
 earn(c,fee,'港内短驳'+(low?' · 船员工会补助':''),'杂项');advanceDay(c);
 const v=pickBy(group(c),v=>v.health);
 v.health=Math.min(1,v.health+(low?.19:.064));v.profit+=fee;
 entry(c,'短驳完工','净得 '+fee+' 银铢，轮匠顺手修补了「'+v.name+'」。');return '';
}
export function skillSale(c,key,n){
 const gross=fill(c,c.at,key,n,false);
 earn(c,gross,'随船作业 · '+nameOf(key)+' × '+n,'作业');
 return gross;
}
function arrive(c,r){
 const first=!c.visited.includes(r.to),benefits=[];
 if(r.provisions)benefits.push('缺口饭驳 · 伙食费少付 '+r.provisions+' 银铢');
 if(r.ration)benefits.push('船上用了 1 箱麦粮，省了 '+r.ration+' 银铢');
 if(first){
  c.visited.push(r.to);renown(c,1);c.lore++;
  benefits.push('初次抵港，声望与见闻各 +1');
 }
 c.trips++;c.miles+=r.miles;
 const rec=c.ports[r.to],notes=(n,tag)=>{if(n){earn(c,n,tag,'作业');benefits.push(tag+' +'+n)}};
 for(const v of group(c)){
  v.miles+=r.miles;medals(c,v);
  if(first)stamp(c,v,'首抵'+PORTS[r.to].name+' · '+r.name);
 }
 if(first&&has(c,'chart'))notes(480,'新港图绘');
 if(has(c,'airMail'))notes(Math.round(r.miles*.931),'航空邮袋');
 if(has(c,'observe')){c.lore++;benefits.push('观测 +1 见闻')}
 if(has(c,'windHarvest')&&r.relative<-.28){c.cores++;benefits.push('逆风回收 +1 机芯')}
 if(r.risk>=.19||!r.linked||r.rough){
  if(has(c,'deepRecovery')){c.cores++;benefits.push('深潜 +1 机芯')}
  if(has(c,'sweep'))notes(697,'清障津贴');
 }
 if(has(c,'fishery'))benefits.push('近海渔获 +'+skillSale(c,'grain',8));
 if(has(c,'desalinate')&&['fair','sunset'].includes(r.weather))benefits.push('太阳蒸馏 +'+skillSale(c,'med',3));
 if(has(c,'bulletin'))notes(c.visited.length*67,'港口钟讯');
 if(has(c,'festival')&&rec.prosperity>=54)notes(641,'节庆承办');
 if(has(c,'herbalist')){deposit(rec.hold,'med',4);benefits.push('潮生药 4 箱已入仓')}
 if(has(c,'smelt')&&qty(c.cargo,'ore')>=2&&c.autoForge){take(c.cargo,'ore',2);c.steel++;benefits.push('铁矿自铸 +1 钢材')}
 c.voyage={name:r.name,from:r.from,to:r.to,days:r.days,cost:r.cost,miles:r.miles,day:c.day,benefits};
 entry(c,'抵达'+PORTS[r.to].name,r.name+' · '+r.days+' 天 · 费用 '+comma(r.cost)+(benefits.length?'。'+benefits.join('，'):''),'航行');
}
const convoyEnemies=at=>[
 ['swift','freight'],['manta','swift'],['raft','layer','swift'],['weaver','swift'],
 ['vigil','bastion','heron'],['hive','kite'],['mirror','clipper'],['lance','heron','bastion']
][at];
function surprise(c,r,cleared=false){
 const roll=random(c);
 const danger=r.risk;
 // The opening passage already offers a live encounter with an explicit
 // bypass. Preserve the player's choice until their first dockside sale.
 const guided=c.trips===1&&r.from===0&&r.to===1&&c.cruise?.underway&&c.cruise.guide&&!c.cruise.receipt;
 const track=c.track&&NESTS[c.track]?.at===r.to?c.track:null;
 const hidden=POOLS.wild.filter(k=>NESTS[k].at===r.to&&!knows(c,k));
 if(roll<danger){
  if(cleared||guided)return;
  c.encounter={kind:'intercept',title:'拦截 · '+r.name,at:r.to,enemy:convoyEnemies(r.to),
   bid:Math.max(210,Math.round(371+r.miles*1.83)),r};
  entry(c,'黑旗靠近','船影横过你的船首。可入阵、交费或绕过。','警报');return;
 }
 const wild=(track&&!knows(c,track)?track:choose(hidden,random(c)));
 if(wild&&!c.seen[wild]&&roll<danger+(track?.34:.126)){
  sighting(c,wild);
  if(guided){
   adopt(c,'wait');
   c.voyage.benefits.push('已记下「'+typeName(wild)+'」的位置。');
  }
  return;
 }
 if(roll<danger+.31&&c.trips>1){
  const kind=choose(['wreck','courier','beacon'],random(c));
  c.encounter={kind,title:{wreck:'折断的桅杆',courier:'信件与底价',beacon:'滩上的灯火'}[kind],r};
 }
}
export function sail(c,to,mode='normal',{cleared=false}={}){
 if(c.encounter||c.battle)return '请先处理眼前的事件';
 const r=legInfo(c,c.at,to,c.fleet,mode);
 if(!r)return '请选择其他港口';
 if(c.credits<r.cost){
  const due='航费还差 '+comma(r.cost-c.credits)+' 银铢。';
  return due+(c.cruise?.underway?'按 M 选「外锚地」，点'+PORTS[c.at].name+'免费返航。':'可先卖货或接一趟短驳。');
 }
 if(free(c)<0)return '主队超载';
 earn(c,-r.cost,PORTS[c.at].name+' → '+PORTS[to].name,'航行');
 serveMeal(c,r);
 if(r.provisions)c.cruise.mess.packed=false;
 advanceDay(c,r.days,r);c.at=to;
 arrive(c,r);
 surprise(c,r,cleared);
 return '';
}
export function evade(c,choice){
 const e=c.encounter;if(!e)return '没有待处理的事件';
 if(e.kind==='wild')return '目击事件需在现场作出决定';
 if(e.kind==='intercept'){
  if(choice==='pay'){
   if(c.credits<e.bid)return '银铢不足，可选择绕行';
   earn(c,-e.bid,'买通黑旗','航行');
  }else if(choice==='dodge'){
   const wage=Math.min(c.credits,Math.round(e.bid*.22));
   earn(c,-wage,'绕过拦截','航行');advanceDay(c,2);entry(c,'甩脱追兵','多走两天，避开了黑旗。','航行');
  }else return '选择应对办法';
 }else if(choice==='ignore'){
  entry(c,'继续前行',e.title,'航行');
 }else if(e.kind==='wreck'){
  if(choice==='rescue'){advanceDay(c);renown(c,2);c.lore+=2;earn(c,680,'救助遇险船员','作业')}
  else if(choice==='salvage'){c.steel+=has(c,'salvage')?6:3;c.cores++;advanceDay(c)}
  else return '选择打捞办法';
 }else if(e.kind==='courier'){
  if(choice==='listen'){for(const a of c.auctions)a.known=true;c.lore+=1}
  else if(choice==='mail'){earn(c,has(c,'airMail')?1660:774,'转交挂号信','作业');advanceDay(c)}
  else return '选择回信';
 }else if(e.kind==='beacon'){
  if(choice==='repair'){
   if(qty(c.cargo,'wood')<3)return '货舱中缺少 3 箱密木';
   take(c.cargo,'wood',3);c.lanes[e.r.key]=c.day+36;renown(c,2);earn(c,1110,'修复灯船','作业');
  }else if(choice==='rescue'){c.lanes[e.r.key]=c.day+16;renown(c);advanceDay(c)}
  else return '选择对策';
 }
 c.encounter=null;return '';
}
export function explore(c,key=''){
 if(c.encounter||c.battle)return '请先处理眼前的事件';
 const here=POOLS.wild.filter(k=>NESTS[k].at===c.at&&!knows(c,k));
 if(!here.length)return '当地已没有未登记的远洋目击';
 const tracked=here.includes(c.track)?c.track:here[0];
 const focus=here.includes(key)?key:tracked;
 if(c.seen[focus]){sighting(c,focus);return ''}
 const fee=surveyCost(c);
 if(c.credits<fee)return '勘探费用不足';
 earn(c,-fee,'勘探 · '+PORTS[c.at].name,'勘探');advanceDay(c,2);
 const before=c.track;c.track=focus;
 const found=survey(c);c.track=before;
 c.lore+=c.ports[5].built?2:1;
 if(has(c,'hunt'))earn(c,881,'猎场赏金','作业');
 if(c.ports[7].built)earn(c,226,'鲸门航标','勘探');
 if(found)sighting(c,found);
 else entry(c,'航迹 · '+typeName(focus),NESTS[focus].trace+'　'+c.scans[focus]+' / 3','发现');
 return '';
}
