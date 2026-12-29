import {typeName} from './shipNames.js';
import {signedBy} from './shipOrigins.js';
import {reconcileWatch,inPort} from './captains.js';
import {issue,certificate,careCost,single} from './keel.js';
import {sister,paperwork,premium,activity} from './shipyard.js';
import {yardLimit,yardStage,YARD} from './yardAccess.js';
import {BROADSIDES} from './battery.js';
import {fitPrice,trial,swap,invoice} from './loadout.js';
export {fitPrice};
import {clamp,dict,sum,random,comma,mod} from '../math.js';
import {HULLS,TYPES,vessel,stats,PAINTS} from './hulls.js';
import {TRAITS,SOURCES} from './registry.js';
import {LIVERIES} from './structure.js';
import {GOODS,ITEMS,PORTS,nameOf} from './atlas.js';

export const MAX_FLEET=12;
export const workingReserve=c=>c.reserve+(c.purse?.amount||0);
export const ship=(c,id)=>c.ships.find(v=>v.id===id);
export const group=(c,ids=c.fleet)=>ids.map(n=>ship(c,n)).filter(Boolean);
export const has=(c,job,ids=c.fleet)=>group(c,ids).some(v=>TRAITS[v.type].jobs.includes(job));
export const knows=(c,type)=>c.collection.includes(type);
export const assigned=(c,id)=>c.routes.find(q=>q.boat===id||q.guard===id);
export const fleetStats=c=>group(c).map(v=>stats(v));
export const capacity=(c,ids=c.fleet)=>sum(group(c,ids),u=>stats(u).cargo);
export const upkeep=(c,ids=c.fleet)=>sum(group(c,ids),u=>stats(u).wage);
export const qty=(hold,item)=>hold[item]?.q||0;
export const weight=hold=>sum(Object.values(hold),lot=>lot.q);
export const free=c=>capacity(c)-weight(c.cargo);
// The company owns a pooled hold, so the same fraction of each vessel's
// bays is occupied. Warehouse cargo and independent routes never count.
export const lading=c=>clamp(weight(c.cargo)/Math.max(1,capacity(c)));
export const worth=hold=>sum(Object.values(hold),lot=>lot.cost);
export const stockCost=(hold,item,q)=>Math.round((hold[item]?.cost||0)*q/Math.max(qty(hold,item),1));
export function deposit(hold,item,q,cost=0){
 if(!GOODS[item]||!Number.isInteger(q)||q<=0||!Number.isFinite(cost))throw new Error('入仓记录异常');
 const lot=hold[item]??={q:0,cost:0};
 lot.q+=q;lot.cost+=Math.round(cost);return lot;
}
export function take(hold,item,q){
 const lot=hold[item];
 if(!Number.isInteger(q)||!lot||q<1||q>lot.q)throw new Error('出仓不足');
 const cost=stockCost(hold,item,q);lot.q-=q;lot.cost-=cost;if(!lot.q)delete hold[item];return cost;
}
export function moveCargo(c,item,n,toStore=true){
 const vault=c.ports[c.at].hold;
 const [src,dest]=toStore?[c.cargo,vault]:[vault,c.cargo];
 if(!GOODS[item]||!Number.isInteger(n)||n<1||qty(src,item)<n)return '仓中数量不足';
 if(!toStore&&n>free(c))return '舰队空舱不足';
 deposit(dest,item,n,take(src,item,n));return '';
}
export function unloadAll(c){
 for(const k of Object.keys(c.cargo))moveCargo(c,k,qty(c.cargo,k));
}
export function canSupply(c,bag,onlyStore=false,at=c.at){
 return Object.entries(bag).every(([k,n])=>qty(c.ports[at].hold,k)+(onlyStore?0:qty(c.cargo,k))>=n);
}
export function supply(c,bag,onlyStore=false,at=c.at){
 if(!canSupply(c,bag,onlyStore,at))throw new Error('原料不足');
 const warehouse=c.ports[at].hold;
 let cost=0;
 for(const [k,q] of Object.entries(bag)){
  const n=Math.min(q,qty(warehouse,k));
  if(n>0)cost+=take(warehouse,k,n);
  if(q>n)cost+=take(c.cargo,k,q-n);
 }
 return cost;
}
export function entry(c,title,text='',category='港务'){
 c.log.unshift({day:c.day,title,text,category});
 if(c.log.length>190)c.log.length=190;
}
export function earn(c,n,what,kind='杂项'){
 if(!Number.isInteger(n)||c.credits+n<0)throw new Error('账款不足 · '+what);
 if(!n)return;
 c.credits+=n;
 c.ledger.unshift({day:c.day,delta:n,what,kind,post:c.credits});
 if(c.ledger.length>360)c.ledger.length=360;
 c.report[kind]=(c.report[kind]||0)+n;
 if(n>0)c.totalIncome+=n;
}
export function renown(c,n=1){
 if(n<=0)return;
 c.renown+=n;
}
export function stamp(c,v,msg){
 v.history.unshift({day:c.day,msg});if(v.history.length>36)v.history.length=36;
}
export function medals(c,v){
 const items=[['初战',v.battles>=1],['老兵',v.battles>=5],['破阵手',v.kills>=5],['远洋客',v.miles>=2800],['百日同行',c.day-v.commission>=100],['金舵',v.profit>=10000]];
 for(const [name,ok] of items)if(ok&&!v.awards.includes(name)){v.awards.push(name);stamp(c,v,'获颁「'+name+'」徽记')}
}
export function addShip(c,type,origin,{name,join=true,health=1,paint,division,paper,channel,faction}={}){
 if(!TYPES.includes(type))throw new Error('舰型不在本航册');
 const count=c.ships.filter(v=>v.type===type).length;
 const s=HULLS[type];
 if(count&&single(s))throw new Error('这份船契已经入籍');
 const q=paper||signedBy(certificate(c.birthSeed,s,channel??s.trait.source,count),faction);
 const v=vessel(type,c.nextShip++,name||HULLS[type].first+(count?' · '+(count+1):''),paint??TRAITS[type].paint);
 issue(v,q);
 if(q.drivetrain==='sail')v.drivetrain='sail';
 if(paint!=null)v.paint=paint;
 v.commission=c.day;v.origin=origin;v.health=health;v.launches=activity(c);
 v.division=division??Math.min(4,Math.floor(c.fleet.length/4)+1);
 stamp(c,v,origin+' · '+PORTS[c.at].name+' 入籍');
 c.ships.push(v);
 if(join&&c.fleet.length<MAX_FLEET)c.fleet.push(v.id);
 if(!knows(c,type)){
  c.collection.push(type);c.catalog[type]={day:c.day,origin};
  const skin=LIVERIES.find(l=>l.unlock===c.collection.length);
  if(skin)entry(c,'新外观 · '+skin.name,'全舰开放，可在船坞更换。','典藏');
  if(c.track===type)c.track='';
 }
 entry(c,'新舰入列 · '+v.name,typeName(type)+' · '+stats(v).role+'　'+origin,'舰籍');
 return v;
}
export function removeCheck(c,id){
 if(!c.fleet.includes(id))return '';
 if(c.fleet.length===1)return '至少留一艘船担任旗舰';
 if(free(c)<stats(ship(c,id)).cargo)return '卸下部分货物后才有足够舱位';
 return '';
}
export function roster(c,id,mode){
 if(!inPort(c))return '请先靠港再调整主队';
 const oldFlag=c.fleet[0];
 const v=ship(c,id),i=c.fleet.indexOf(id);
 if(!v)return '舰船不在本公司';
 if(assigned(c,id))return '请先在商队页召回这艘船';
 if(mode==='reserve'){
  if(i<0)return '已在预备队';
  const error=removeCheck(c,id);if(error)return error;c.fleet.splice(i,1);
 }else{
  if(i<0){
   if(c.fleet.length>=MAX_FLEET)return '主队最多 '+MAX_FLEET+' 艘，先移出其他舰船';
   c.fleet.push(id);
  }
  if(mode==='flag'){c.fleet=c.fleet.filter(q=>q!==id);c.fleet.unshift(id)}
  if(mode==='up'&&i>0)[c.fleet[i],c.fleet[i-1]]=[c.fleet[i-1],c.fleet[i]];
  if(mode==='down'&&i>=0&&i<c.fleet.length-1)[c.fleet[i],c.fleet[i+1]]=[c.fleet[i+1],c.fleet[i]];
 }
 reconcileWatch(c,oldFlag);
 return '';
}
export function repaint(c,v,paint,skin){
 const pattern=LIVERIES[skin];if(!pattern||pattern.unlock>c.collection.length)return '尚未解锁此外观';
 if(!Number.isInteger(paint)||paint<0||paint>=PAINTS.length)return '涂装无效';
 v.paint=paint;v.skin=skin;return '';
}
export function repairPrice(c,v){
 const shipwright=has(c,'mobileWorks')?.75:1,expert=v.fit[3]===1?.65:1;
 return careCost(v,HULLS[v.type])+Math.ceil((1-v.health)*(210+stats(v).price*.137)*shipwright*expert*(c.ports[0].built?.88:1)*(c.benefits.pardoned?.75:1));
}
export function service(c,ids=c.fleet){
 const boats=group(c,ids).filter(v=>(v.health<1||v.strain>0)&&!assigned(c,v.id));
 const cost=sum(boats,v=>repairPrice(c,v));
 if(!boats.length)return '舰体完好';
 if(cost>c.credits)return '还差 '+comma(cost-c.credits)+' 银铢';
 earn(c,-cost,'港修 · '+boats.length+' 艘','养护');
 for(const v of boats){v.health=1;v.strain=0;stamp(c,v,'在'+PORTS[c.at].name+'整修完毕')}
 return '';
}
export const canPay=(c,p)=>c.credits>=(p.credits||0)&&c.steel>=(p.steel||0)&&c.cores>=(p.cores||0);
export function payment(c,p,what,kind){
 if(!canPay(c,p))throw new Error('物资不足 · '+what);
 c.cores-=p.cores||0;c.steel-=p.steel||0;
 earn(c,-(p.credits||0),what,kind);
}
export function shortage(c,p){
 return ['credits','steel','cores'].filter(k=>c[k]<(p[k]||0)).map(k=>comma(p[k]-c[k])+nameOf(k)).join('、');
}
export function checkRefit(c,v,p,r=invoice(v,p)){
 if(!r)return '配置与本舰不兼容';
 if(assigned(c,v.id))return '调回港口后可以改装';
 if(LIVERIES[p.skin].unlock>c.collection.length)return '尚未解锁此外观';
 const s=stats(trial(v,p));
 // A ferry's existing engine mounts can always take their own machinery
 // back. Cutting a new shaft alley needs a yard, not merely a spare engine.
 const fitting=c.firstRun&&v.drivetrain==='sail'&&s.drive!=='sail'&&r.items.find(item=>item.slot===1);
 if(fitting){
  const stage=yardStage(c);
  if(stage===YARD.local)return '先去一座外港。跑满两趟能装分轴舵机，双胀蒸汽机得去大船台。';
  if(fitting.i===1&&stage<YARD.offshore)return '双胀蒸汽机需要大船台。跑满三趟，靠过三座不同的港口。';
  if(stage<YARD.steam)return '再跑一趟就能装分轴舵机，回白鲸湾也行。';
 }
 if(s.shortHold)return '船内空间不足，需再腾出 '+s.shortHold+' 箱舱位';
 if(c.fleet.includes(v.id)&&free(c)+s.cargo<stats(v).cargo)return '请先卸货，改装后舱位不足';
 if(!canPay(c,r))return '还缺 '+shortage(c,r);
 return '';
}
export function refit(c,v,p,note=''){
 const r=invoice(v,p),err=checkRefit(c,v,p,r);if(err)return err;
 if(!r.changed)return '';
 const out=trial(v,p);
 if(!r.owned)payment(c,r,v.name+' · '+r.items.map(x=>x.name).join('、'),'船坞');
 for(const {slot,i} of r.items){
  if(slot===5)(v.tools??=[]).push(i);
  else if(slot===4)v.mounts=(v.mounts??1)|(1<<i);
  else v.owned[slot]|=1<<i;
 }
 v.fit=out.fit;v.mount=out.mount;v.work=out.work;v.paint=out.paint;v.skin=out.skin;
 if(out.starFit==null)delete v.starFit;else v.starFit=out.starFit;
 const recap=r.items.map(x=>x.name).join('、');
 stamp(c,v,note||(recap?'配装 · '+recap:'换装 · 调用船上备件'));
 return '';
}
export function equip(c,v,slot,i,side=0){
 if(![-1,0,1].includes(side)||!Number.isInteger(slot)||slot!==5&&!Number.isInteger(i))return '安装位置无效';
 const p=fitPrice(v,slot,i);if(!p)return '不兼容的部件';
 const note=(slot===0?BROADSIDES[side+1]:'')+(p.owned?'换装':'加装')+p.name;
 return refit(c,v,swap(v,slot,i,side),note);
}
export function hullQuote(c,type,slot=0){
 const s=HULLS[type];
 const core=(has(c,'inspector')?1:0);
 const steel=has(c,'procurement')&&s.rows>=2?3:0;
 const fee=premium(c,type,paperwork(c,type,slot));
 return {credits:Math.round(s.price*(c.ports[0].built?.88:1)*fee.silver),steel:Math.max(1,Math.round(s.steel*fee.iron)-steel),cores:Math.max(0,s.core+fee.core-core)};
}
export function blueprint(c,type,slot=0){
 if(!TYPES.includes(type))return '未登记的船型';
 const s=HULLS[type],source=s.trait.source;
 if(single(s)&&knows(c,type))return '原舰船契已登记，不再签发同型船';
 if(single(s)&&source!=='works'&&source!=='yard')return '须通过「'+SOURCES[source]+'」取得原舰船契';
 const limit=yardLimit(c,type,slot);
 if(limit)return limit;
 const wait=sister(c,type);
 if(wait&&(wait.days||wait.operations))return '姊妹舰签约条件 · '+[wait.days?'第 '+wait.day+' 天开放船台':'',wait.operations?'还需 '+wait.operations+' 次出航、胜仗或履约（商队三程折一次）':''].filter(Boolean).join(' · ');
 if(knows(c,type)||c.permits.includes(type))return '';
 if(source!=='yard')return '首艘须通过「'+SOURCES[source]+'」取得';
 if(c.renown<s.rank)return '声望达到 '+s.rank+' 可建造';
 return '';
}
export function commission(c,type,slot=0,seal){
 const err=blueprint(c,type,slot);if(err)return err;
 const paper=paperwork(c,type,slot);
 if(!paper||seal!=null&&seal!==paper.stamp)return '这艘实舰已离开船台，请重新验船';
 const p=hullQuote(c,type,slot);if(!canPay(c,p))return '还缺 '+shortage(c,p);
 payment(c,p,'造舰 · '+typeName(type),'船坞');
 addShip(c,type,paper.drivetrain==='sail'?'帆船新造':['船台建造','海试交付','寄售转籍'][slot],{paper});
 return '';
}
export function materials(c,key,n){
 if(!['steel','cores'].includes(key)||!Number.isInteger(n)||n<1||n>99)return '采购数量不合适';
 const price=bulkPrice(c,key)*n;
 if(c.credits<price)return '可用银铢不足';
 earn(c,-price,'船台代采 · '+nameOf(key)+' × '+n,'船坞');c[key]+=n;return '';
}
export function bulkPrice(c,key){
 return key==='steel'?(c.at===1?357:481):[0,5,7].includes(c.at)?1390:1710;
}
