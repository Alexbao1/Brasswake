import {reconcileWatch,inPort} from './captains.js';
import {freightBonus,freightPosting,freightTrips} from './freight.js';
import {workingReserve} from './company.js';
import {serviceWear} from './keel.js';
import {mealAllowance} from './mealSite.js';
import {rationSaving} from './tradeCargo.js';
import {clamp,random,sum,comma,choose,hash,pickBy} from '../math.js';
import {PORTS,ITEMS,GOODS,passage,nameOf} from './atlas.js';
import {sailFactor,windAngle} from './propulsion.js';
import {stats,HULLS} from './hulls.js';
import {ship,group,assigned,entry,earn,qty,take,deposit,weight,stockCost,free,has,capacity,renown,removeCheck,stamp,medals} from './company.js';
import {prices,affordable,quote,fill,bestFreight} from './market.js';

export const SAIL_STYLE={safe:'结伴慢行',normal:'顺潮航行',fast:'冒险抢潮'};
export const LOADS={auto:'择利选货',market:'指定货物',supply:'采购入仓',warehouse:'私仓出货',transfer:'仓间转运',empty:'空载移泊'};
export function legInfo(c,i,j,ids=c.fleet,style='normal',day=c.day,automated=false){
 const r=passage(c,i,j,day);
 if(!r||!ids.length||!SAIL_STYLE[style])return null;
 const units=group(c,ids),boats=units.map(stats);
 if(!boats.length)return null;
 const offers=job=>boats.some(s=>s.trait.jobs.includes(job));
 const slow=style==='safe',rush=style==='fast';
 // A windward passage pays for both legs of each tack. Project the
 // close-hauled run onto the route and count the time spent coming about.
 const upwind=Math.abs(windAngle(r.h,r.wind));
 const sailMadeGood=upwind<49*Math.PI/180?
  sailFactor(r.wind+Math.PI+57*Math.PI/180,r.wind)*Math.cos(57*Math.PI/180)*.96/Math.cos(upwind):
  sailFactor(r.h,r.wind);
 const speeds=boats.map((s,i)=>s.speed*(s.drive==='sail'?sailMadeGood:1+s.sail*r.relative*.46)*(.82+.18*units[i].health));
 const cruise=Math.max(offers('harborTow')?11:0,Math.min(...speeds));
 const raw=Math.ceil(r.miles/(cruise*7.26)*(r.storm?1.156:1)*(r.rough?1.091:1));
 const saved=(offers('pilot')&&raw>=3?1:0)+(offers('hydrofoil')&&ids.length===1?1:0)+(automated&&offers('berthing')?1:0)+(c.ports[7].built&&(j===7||i===7||!r.linked)?1:0);
 const days=clamp(raw+(slow?1:rush?-1:0)-saved,1,20);
 const wages=Math.ceil(sum(boats,s=>s.wage)*days*(c.benefits.home&&!automated?.75:1));
 const fuel=Math.round(sum(boats,s=>s.drive==='sail'?0:(s.length/57)*(1-s.sail*.681)*(s.split?1.08:1)*(s.speed/11.5)**.67)*r.miles*.118*(offers('wasteHeat')?.7:1)*(slow?.8:rush?1.621:1));
 const fee=slow?Math.round(95+r.miles*.29):0;
 const provisions=mealAllowance(c,i,ids,wages,days,automated);
 const deductions=provisions+Math.ceil((offers('navigate')&&r.miles>=290?(wages+fuel)*.219:0)+(offers('shuttle')?.26*wages:0));
 const toll=(!r.linked?63:0);
 const ration=rationSaving(c,i,ids,automated,wages,wages+fuel+fee+toll-deductions);
 const saving=deductions+ration;
 const cost=Math.max(1,wages+fuel+fee+toll-saving);
 let risk=r.risk*(slow?.33:rush?1.56:1)*(!automated&&c.benefits.convoy?.669:1);
 if(offers('patrol'))risk*=.722;
 if(offers('nightRun')&&rush)risk*=.53;
 if(automated){
  const g=boats[1];
  if(g)risk*=clamp(1-(g.guns*g.bore+g.hp*.089)*.0023,.16,.844);
  if(offers('armoredEscort'))risk*=.326;
 }
 risk=clamp(risk,0,.785);
 const slots=sum(boats,s=>s.cargo)+(automated&&offers('airFreight')?36:0);
 return {...r,style,days,saved,cruise,slots,wages,fuel,fee,toll,saving,cost,risk,arrive:day+days,...(provisions?{provisions}:{}),...(ration?{ration}:{})};
}
export function routeBoats(route){return [route.boat,route.guard].filter(Boolean)}
export function routeAvailable(c){
 return c.ships.filter(v=>!assigned(c,v.id)&&(!c.fleet.includes(v.id)||!removeCheck(c,v.id)));
}
// A rumour, a price on a signed order and a sighted port are enough to
// plan a personal voyage. A new convoy needs two quays the crew has used.
// Earlier campaigns without the opening passage retain their port directory.
function tradingPort(c,id){
 if(!Number.isInteger(id)||!PORTS[id])return false;
 return id===c.at||c.visited.includes(id)||!(c.firstRun||c.openingLetter||c.cruise?.passage);
}
export const freightPorts=c=>PORTS.filter(p=>p.id!==c.at&&tradingPort(c,p.id));
export function canQuoteRoute(c,q){
 if(!q||q.from===q.to)return false;
 // Prior contracts keep their endpoints in both directions. Their books
 // cannot be used as credentials for a different pair of ports or ships.
 if(q.id!=null)return c.routes.some(r=>r.id===q.id&&r.from===q.from&&r.to===q.to&&
  r.boat===q.boat&&(r.guard||0)===(q.guard||0));
 return tradingPort(c,q.from)&&tradingPort(c,q.to);
}
export function quoteRoute(c,q,reverse=false){
 if(!canQuoteRoute(c,q))return null;
 const ids=routeBoats(q);
 const from=reverse?q.to:q.from,to=reverse?q.from:q.to;
 const r=legInfo(c,from,to,ids,q.style??'normal',c.day,true);if(!r)return null;
 const d=reverse?q.back:q.out,mode=d.mode,k=d.k;
 const cap=d.limit>0?Math.min(r.slots,d.limit):r.slots;
 const shipping=mode==='supply'||mode==='transfer';
 const carry=shipping&&d.target>0?Math.max(0,Math.min(cap,d.target-qty(c.ports[to].hold,k))):cap;
 const space=carry;
 const budget=Math.max(0,c.credits-workingReserve(c)-r.cost);
 let deal=null;
 if(mode==='auto'||mode==='market'){
  deal=bestFreight(c,from,to,space,ids,budget,mode==='market'?k:undefined)[0];
 }else if(mode==='supply'){
  const n=affordable(c,k,space,from,ids,budget),cost=quote(c,from,k,n,true,ids);
  if(n)deal={k,n,cost,gross:0,margin:-cost};
 }else if(mode==='warehouse'||mode==='transfer'){
  const hold=c.ports[from].hold,n=Math.min(space,Math.max(0,qty(hold,k)-(d.keep||0)));
  const cost=0,book=stockCost(hold,k,n);
  const gross=mode==='transfer'?0:quote(c,to,k,n,false,ids);
  if(n)deal={k,n,cost,book,gross,margin:gross-book};
 }else if(mode==='empty')deal={k:'',n:0,cost:0,gross:0,margin:0};
 const revenue=deal?.gross||0;
 const allowance=(c.ports[6].built?210:0)+(has(c,'toll',ids)?322:0);
 const bonus=freightBonus(allowance,deal?.n,revenue);
 const lost=Math.round((shipping?deal?.book||deal?.cost||0:revenue+bonus)*r.risk*.245*(has(c,'concealedHold',ids)?.5:1));
 const net=!deal?-r.cost:shipping?-lost:deal.margin-r.cost+bonus-lost;
 return {r,mode,deal,bonus,allowance,lost,net,space};
}
function routeProblem(c,q){
 const ids=routeBoats(q);if(!ids.length||!q.boat||!ship(c,q.boat)||q.guard&&!ship(c,q.guard))return '请指定商船';
 if(ids[0]===ids[1])return '一艘船不能同时兼任护航';
 if(!PORTS[q.from]||!PORTS[q.to]||q.from===q.to)return '请指定不同港口';
 if(q.from!==c.at)return '航线须从当前港出发';
 if(!q.out||!q.back||!LOADS[q.out.mode]||!LOADS[q.back.mode]||[q.out,q.back].some(o=>!['auto','empty'].includes(o.mode)&&!GOODS[o.k]))return '请指定货物与来回装卸方式';
 if(!SAIL_STYLE[q.style])return '航行方式无效';
 for(const id of ids)if(assigned(c,id))return '船只已经分配给其他航线';
 const after=c.fleet.filter(id=>!ids.includes(id));
 if(!after.length)return '至少一艘舰船要留在主队';
 if(capacity(c,after)<weight(c.cargo))return '主队剩余货舱不足，请先卸货';
 if(q.out.mode==='empty'&&q.back.mode==='empty')return '来回至少有一程要指定货物';
 return '';
}
function depart(c,q){
 const next=quoteRoute(c,q,q.reverse);
 if(!next){q.status='航线失效';return}
 const {deal,r,mode,bonus,net}=next;
 q.status='';
 if((!deal||((mode==='auto'||mode==='market')&&net<q.floor))&&mode!=='empty'&&q.allowEmpty){
  const opposite=quoteRoute(c,q,!q.reverse);
  if(opposite?.deal?.n&&(!['market','auto'].includes(opposite.mode)||opposite.net>=q.floor)){
   const leg=q.reverse?'back':'out',saved=q[leg];
   q[leg]={mode:'empty'};depart(c,q);q[leg]=saved;return;
  }
 }
 if(next.space===0){q.status='目的港库存充足，暂缓发货';return}
 if(!deal){q.status=['warehouse','transfer'].includes(mode)?'私仓缺货，等待入库':mode==='auto'?'暂无有利价差或周转金不足':'指定货物缺货或周转金不足';return}
 if(c.credits<workingReserve(c)+deal.cost+r.cost){q.status='需保留周转金 '+comma(workingReserve(c));return}
 if((mode==='auto'||mode==='market')&&net<q.floor&&!(q.reverse&&q.out.mode==='supply')){
  q.status='估计净利 '+comma(net)+'，低于下限 '+comma(q.floor);return;
 }
 const {k,n}=deal;
 if(mode==='warehouse'||mode==='transfer')take(c.ports[r.from].hold,k,n);
 else if(k)fill(c,r.from,k,n,true,routeBoats(q));
 earn(c,-r.cost-deal.cost,ship(c,q.boat).name+' · '+PORTS[r.from].name+' 装船','商队');
 q.run={...deal,mode,bonus,allowance:next.allowance,from:r.from,to:r.to,cost:deal.cost,travel:r.cost,days:r.days,depart:c.day,due:r.arrive,miles:r.miles,risk:r.risk,forecast:net};
}
const volume=v=>clamp(Math.floor(+v||0),0,9999);
function policy(d={}){
 return {mode:d.mode,k:d.k,limit:volume(d.limit),target:volume(d.target),keep:volume(d.keep)};
}
export function editRoute(c,id,data){
 const q=c.routes.find(t=>t.id===id);
 if(!q)return '找不到要调整的商路';
 const changes={style:data.style,floor:clamp(Math.trunc(+data.floor||0),-10000,50000),
  out:policy(data.out),back:policy(data.back),allowEmpty:!!data.allowEmpty};
 const view={...c,at:q.from,routes:c.routes.filter(r=>r!==q)};
 const err=routeProblem(view,{...q,...changes});if(err)return err;
 Object.assign(q,changes);
 if(!q.paused&&!q.run&&!q.recall)depart(c,q);
 return '';
}
export function scheduleRoute(c,data){
 if(!inPort(c))return '请先靠港再分派商路';
 const q={boat:data.boat,guard:data.guard||0,from:data.from??c.at,to:data.to,style:data.style||'normal',
  floor:clamp(Math.trunc(+data.floor||0),-10000,50000),out:policy(data.out),back:policy(data.back),allowEmpty:!!data.allowEmpty,reverse:false,run:null,paused:false,
  total:0,cash:0,status:'',history:[],completed:0,deliveries:0,outbound:0};
 const err=routeProblem(c,q);if(err)return err;
 if(!tradingPort(c,q.to))return '先由主队在目的港靠一次岸，再派商船。';
 q.id=c.nextRoute++;c.routes.push(q);
 const ids=routeBoats(q),oldFlag=c.fleet[0];c.fleet=c.fleet.filter(id=>!ids.includes(id));
 reconcileWatch(c,oldFlag);
 depart(c,q);
 for(const v of group(c,ids))stamp(c,v,'接手 '+PORTS[q.from].name+' ↔ '+PORTS[q.to].name+' 航线');
 return '';
}
function land(c,q){
 const r=q.run,ids=routeBoats(q),boats=group(c,ids),p=c.ports[r.to];
 const raided=random(c)<r.risk&&r.n>0;
 const loss=raided?Math.ceil(r.n*random(c,.163,.327)*(has(c,'concealedHold',ids)?.5:1)):0;
 const n=r.n-loss;
 const store=['supply','transfer'].includes(r.mode);
 const gross=n&&!store?fill(c,r.to,r.k,n,false,ids):0;
 const {bonus,netCash,profit,inventory,bookLoss}=freightPosting(r,n,gross);
 if(n&&store)deposit(p.hold,r.k,n,inventory);
 earn(c,gross+bonus,boats[0].name+' · '+PORTS[r.to].name+' 抵港','商队');
 const mined=q.reverse&&Math.max(q.outbound||0,n)>=10&&has(c,'mining',ids)&&!!(PORTS[r.from].raw.ore||PORTS[r.to].raw.ore);
 if(mined)c.steel++;
 q.outbound=q.reverse?0:n;
 const msg=PORTS[r.from].name+' → '+PORTS[r.to].name+'　'+(r.k?nameOf(r.k)+' ×'+n:'空载')+(store?' 入库':'')+(raided?' · 遭劫损失 '+loss:'');
 const result={day:c.day,msg,profit,netCash,gross,bonus,cost:r.cost,travel:r.travel,forecast:r.forecast,loss,store,
  delivered:n,book:r.book||0,inventory,bookLoss,mined};
 q.total+=profit;q.cash+=netCash;q.completed++;q.history.unshift(result);if(q.history.length>15)q.history.pop();
 c.freightTrips=freightTrips(c)+Number(n>0);
 q.deliveries=(q.deliveries??q.completed-1)+Number(n>0);
 c.autoTrips++;
 for(const v of boats){
  v.days+=r.days;v.miles+=r.miles;serviceWear(v,HULLS[v.type],r.days);v.profit+=Math.round(profit/ids.length);
  if(raided)v.health=Math.min(v.health,Math.max(.46,v.health-.051));
  if(q.completed===1||raided||q.completed%5===0)stamp(c,v,msg);
  medals(c,v);
 }
 if(n&&q.deliveries%3===0&&profit>0)renown(c,1);
 entry(c,boats[0].name+' · '+(store?'物资到仓':'商船抵港'),msg+'　净现金 '+(netCash>0?'+':'')+comma(netCash),'商队');
 q.reverse=!q.reverse;q.run=null;
}
export function updateRoutes(c){
 for(const q of [...c.routes]){
  if(q.run&&q.run.due<=c.day)land(c,q);
  if(q.run)continue;
  if(q.recall){release(c,q);continue}
  if(!q.paused)depart(c,q);
 }
}
export function pauseRoute(c,id){
 const q=c.routes.find(r=>r.id===id);if(!q)return '航线已撤销';
 q.paused=!q.paused;
 if(!q.paused&&!q.run)depart(c,q);
 return '';
}
function release(c,q){
 for(const v of group(c,routeBoats(q))){
  stamp(c,v,'商路卸任，转入预备队');
  entry(c,'已回队 · '+v.name,'可在舰队页重新安排。','舰籍');
 }
 c.routes=c.routes.filter(r=>r!==q);
}
export function recall(c,id){
 const q=c.routes.find(r=>r.id===id);if(!q)return '航线已撤销';
 if(!q.run)release(c,q);
 else q.recall=!q.recall;
 return '';
}
export function redirect(c,id,empty=true){
 const q=c.routes.find(r=>r.id===id);if(!q||q.run)return '靠港后可以更改';
 const k=q.reverse?'back':'out';
 const old=q[k];q[k]={mode:empty?'empty':'auto'};q.paused=false;
 depart(c,q);q[k]=old;
 return '';
}
