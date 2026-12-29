import {HULLS,stats} from './hulls.js';
import {single} from './keel.js';
import {freightTrips} from './freight.js';
import {inPort} from './captains.js';
import {legInfo,routeBoats} from './routes.js';
import {assigned,free,ship,stamp} from './company.js';

// Permanent career milestones are the receipt. The company has one physical
// copy of each earned item. There is no second stock counter to reconcile.
const reached=(field,n)=>c=>Number.isSafeInteger(c[field])&&c[field]>=n;
export const RELICS={
 echo:{name:'回声帆骨',role:'借风传令',bond:'echo',source:'创会时，白鲸湾船匠赠予',earned:()=>true,
  effect:'风力占比 +12 个百分点，上限 94%',use:'翼帆里的空腔会传声。顺风加速，逆风或断帆时更慢。转筒舰借横风。'},
 lamp:{name:'引航灯',role:'追踪掩护',bond:'light',source:'创会时，引水师留下',earned:()=>true,
  effect:'烟幕 +1 罐，日养护 +3 银铢',use:'棱镜记下最后一道灯号。灯油也能供一次烟幕，双方都会丢失视线。'},
 wheel:{name:'逆潮副轮',role:'低速回转',source:'赢得 1 场生涯海战',earned:reached('victories',1),
  effect:'分轴操舵，转向 +0.35°/秒，航速 −7%',use:'小轮能独立倒转，减速时更容易把炮口转回目标。与分轴舵机的低速操舵能力重合。'},
 locker:{name:'潮箱浮舱',role:'短途补给',source:'交付 1 份港口货单',earned:reached('ordersDone',1),
  effect:'货舱 +10 箱，转向 −12%',use:'密封浮箱挂在舷外，适合让小型护卫兼带货物。不能把甲板机械装进浮箱。'},
 launch:{name:'白湾抢修艇',role:'随舰抢修',source:'工坊累计完成 4 批加工',earned:reached('batches',4),
  effect:'抢修 +1 次，舷甲 −5 点',use:'拆下一段护板，换上备料齐全的舷边小艇。与工兵舱合用时还可多抢修一次。'},
 still:{name:'雨燕冷凝器',role:'长途节流',source:'商队累计实交货物 3 趟',earned:c=>freightTrips(c)>=3,
  effect:'轮机养护 −22%，航速 −6%',use:'让汽机回收蒸汽，降低日养护费。省下的银铢要与航程变长的代价一起算。引航灯另计。'},
 scale:{name:'折光鳞甲',role:'抗纵向贯穿',source:'在海事拍卖中竞得 1 艘船',earned:reached('bidsWon',1),
  effect:'阻断深穿，舷甲 +5 点，转向 −9%',use:'鳞板连接水密舱门，贯穿伤害最多波及两舱。与水密横舱壁合用时仍为两舱。'},
 dial:{name:'银弧瞄准仪',role:'追瞄快船',source:'亲自到访望月台',earned:c=>Array.isArray(c.visited)&&c.visited.includes(5),
  effect:'双舷半射界 +5°，装填用时 +9%',use:'弧轨放宽舷炮转角，复位更慢。左右不同炮组各自计算，舰艏炮和专用装置保留原射界。'}
};
export const RELIC_KEYS=Object.keys(RELICS);
export const RELIC_BUDGET=2;
const integral={
 manta:'双联艏炮',dawn:'归航电报桅',vigil:'遮火烟道',osprey:'滑翔机弹射轨',hive:'旋翼机巢',cyclone:'反转风筒',
 roost:'突击飞艇泊架',dredge:'舷侧绞链',weaver:'编网绞盘',diver:'潜水压载钟',organ:'风箱火箭架',raft:'双火艇坞',
 lance:'贯穿巨铳',furnace:'焚风喷口',prism:'聚光镜阵',choir:'共振汽笛',gyro:'回旋飞轮',mirror:'镜帆艇架',
 clock:'授时钟',revel:'焰火尾羽',mint:'投信机',abbey:'避难钟楼',nautilus:'闭锁螺壳',ray:'折叠水翼',
 auger:'破甲螺钻',crab:'横移桨列',leviathan:'鲸骨之颚',citadel:'锚桩浮堡'
};
// The class's existing mechanism already supplies its G action. Never serialize
// it as a detachable prize, reapply its effect, or grant a third hardpoint.
export function integralPart(v){
 const s=HULLS[v.type];
 return single(s)?{name:integral[s.frame]||s.trait.action,action:s.trait.action,text:s.trait.combat}:null;
}
export const relicSlots=v=>RELIC_BUDGET-Number(single(HULLS[v.type]));
export const relicOwner=(c,key)=>c.ships.find(v=>v.relics?.includes(key));
const known=key=>typeof key==='string'&&Object.hasOwn(RELICS,key);
export function validRelicFit(v){
 if(!v||typeof v.type!=='string'||!Object.hasOwn(HULLS,v.type))return false;
 const r=v.relics;
 if(r===undefined)return true;
 if(!Array.isArray(r)||r.length>relicSlots(v))return false;
 const seen=new Set();
 for(const key of r){
  if(!known(key)||seen.has(key))return false;
  seen.add(key);
 }
 return true;
}
// The battle copy is evidence of what sailed out, not a second owner. Positive
// serials with a fitted item must match the registrar, including socket order.
function matchesBattle(c,seen){
 const friends=c.battle?.spec?.friends;
 if(!friends)return !c.battle||!seen.size;
 if(!Array.isArray(friends))return false;
 if(!seen.size&&!friends.some(v=>v?.relics!==undefined))return true;
 const copies=new Set();
 for(const v of friends){
  const original=ship(c,v?.id);
  if(!original?.relics?.length&&v?.relics===undefined)continue;
  if(!validRelicFit(v))return false;
  const held=original?.relics||[],r=v.relics||[];
  if(held.length!==r.length||r.some((key,i)=>key!==held[i]))return false;
  if(r.length){
   if(v.type!==original.type||!c.fleet.includes(v.id)||copies.has(v.id))return false;
   copies.add(v.id);
  }
 }
 return c.fleet.every(id=>!ship(c,id)?.relics?.length||copies.has(id));
}
export function checkRelics(c){
 if(!Array.isArray(c?.ships))return false;
 const seen=new Set();
 for(const v of c.ships){
  if(!validRelicFit(v))return false;
  for(const key of v.relics||[]){
   if(seen.has(key)||!RELICS[key].earned(c))return false;
   seen.add(key);
  }
 }
 // Fleet positions are spread over the registrar's vessels on the chart.
 // They own no equipment and must never shadow or inject a second item.
 if(Array.isArray(c.cruise?.fleet)&&c.cruise.fleet.some(p=>p?.relics!==undefined))return false;
 if(seen.size&&RELICS.locker.earned(c)){
  if(!Array.isArray(c.fleet)||!c.cargo||!Array.isArray(c.routes))return false;
  try{
   if(!(free(c)>=0))return false;
   for(const q of c.routes){
    if(!q.run?.n)continue;
    // Preserve real convoy bonuses and the guard's hold, including air freight.
    const leg=legInfo(c,q.run.from,q.run.to,routeBoats(q),q.style,q.run.depart,true);
    if(!leg||q.run.n>leg.slots)return false;
   }
  }catch{return false}
 }
 if(c.battle&&seen.size&&!Array.isArray(c.fleet))return false;
 return matchesBattle(c,seen);
}

// A quote may describe a museum preview even when a commitment is blocked.
// Supplying an empty key explicitly removes the part named by replace.
export function quoteRelic(c,id,key,replace=''){
 const v=ship(c,id);
 if(!v||!validRelicFit(v))return {error:'请选择在册舰船'};
 if((key!==''&&!known(key))||(!key&&!replace))return {error:'请选择一件珍藏'};
 const prior=v.relics||[],slot=replace?prior.indexOf(replace):prior.length;
 if(replace&&(!known(replace)||slot<0))return {error:'这件配件已不在本舰'};
 if(prior.includes(key))return {error:'本舰已装有这件配件'};
 if(slot>=relicSlots(v))return {error:'请指定要换下的配件'};
 const donor=key?relicOwner(c,key):null;
 const next=prior.slice();
 if(key)next[slot]=key;else next.splice(slot,1);
 const preview={...v,relics:next},other=donor&&{...donor,relics:donor.relics.filter(k=>k!==key)};
 const seal=JSON.stringify([v.id,v.type,v.name,prior,key,replace,donor?.id,donor?.name,donor?.relics]);
 let error='';
 if(!inPort(c))error='靠港后才能换装珍藏';
 else if(assigned(c,v.id))error='本舰正在商路上，请先召回';
 else if(key&&!RELICS[key].earned(c))error=RELICS[key].source;
 else if(donor&&assigned(c,donor.id))error='原舰正在商路上，请先召回';
 else if(key==='locker'||replace==='locker'){
  let space=free(c);
  for(const [before,after] of [[v,preview],[donor,other]]){
   if(before&&c.fleet.includes(before.id))space+=stats(after).cargo-stats(before).cargo;
  }
  if(space<0)error='主队将超载，请先卸下 '+(-space)+' 箱';
 }
 return {v,key,replace,donor,preview,other,error,seal};
}
function setParts(c,v,after,msg){
 if(after.relics.length)v.relics=after.relics;
 else delete v.relics;
 stamp(c,v,msg);
}
export function changeRelic(c,id,key,replace='',seal){
 if(!checkRelics(c))return '商会珍藏记录异常';
 const q=quoteRelic(c,id,key,replace);
 if(q.error)return q.error;
 if(seal!==undefined&&q.seal!==seal)return '配件归属有变，请重新确认';
 const {v,donor,preview,other}=q;
 const name=RELICS[key||replace].name;
 if(donor)setParts(c,donor,other,'将「'+name+'」移交给「'+v.name+'」');
 const note=!key?'拆回「'+name+'」':(replace?'换下「'+RELICS[replace].name+'」，':'')+'装上「'+name+'」';
 setParts(c,v,preview,note);
 return '';
}
