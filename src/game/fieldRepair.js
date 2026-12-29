// A temporary repair at anchor. Only completion spends silver, writes the
// hull record and credits the repair party. Fouling remains a dockyard job.
import {repairPrice,ship,assigned,earn,stamp} from './company.js';
import {logSeaPractice,trainingOf} from './deckCrew.js';
import {comma} from '../math.js';

const LIMIT=.72,PORTION=.12,EPS=1e-7;
const keys=['id','at','elapsed','total','from','to','fee'];
const stopped=p=>p&&Number.isFinite(p.speed)&&Math.abs(p.speed)<.25&&
 p.anchored!==false&&!p.warp&&!p.warpSpeed&&!p.towing;
const needsWork=v=>Number.isFinite(v?.health)&&v.health>0&&v.health<LIMIT-EPS;
const condition=h=>Math.floor(h*100+1e-8)+'%';
const name=v=>'「'+v.name+'」';

function blocked(c,n,convoy){
 if(!c||n!==c.cruise||!n?.underway||!Number.isFinite(n.time)||n.time<0)return '出海后才能抢修。';
 if(convoy?.drill||n.exerciseFront!=null||n.practiceShift!=null)return '练习时不作抢修。';
 if(c.battle||c.encounter||n.report||convoy?.forced!=null)return '先处理眼前的敌情。';
 if(n.job)return '先等甲板上的活儿做完。';
 if(n.lines)return '已系好缆绳，靠港后可去船坞整修。';
 if(n.anchor!=='down'||n.gear||n.path?.length||!stopped(n.fleet?.[0]))return '先按 X 减速，按 Z 抛锚，等船停稳。';
 return '';
}

// Prefer the flagship. Beyond the emergency ceiling, work on the most
// damaged escort that has actually stopped. Never pull a ship off a route.
function target(c,n){
 let worst=null;
 for(const [i,id] of c.fleet.entries()){
  const p=n.fleet[i],v=ship(c,id);
  if(p?.id!==id||!needsWork(v)||assigned(c,id))continue;
  if(!i)return v;
  if(stopped(p)&&(!worst||v.health<worst.health))worst=v;
 }
 return worst;
}
function job(c,v){
 const from=v.health,to=Math.min(LIMIT,from+PORTION);
 // Price just the change in the dock bill. The difference preserves
 // workshop discounts without charging for strain that is not removed.
 const saving=repairPrice(c,v)-repairPrice(c,{...v,health:to});
 const fee=Math.max(1,Math.ceil(saving*1.25));
 const work=8+14*(to-from)/PORTION;
 const total=Math.ceil(work*10/(1+.30*trainingOf(v).repair)-EPS)/10;
 return {id:v.id,at:c.cruise.time,elapsed:0,total,from,to,fee};
}
function offer(convoy){
 const {c,n}=convoy;
 const error=blocked(c,n,convoy);
 if(error)return {error};
 if(n.patch)return {error:'抢修班已经开工。',v:ship(c,n.patch.id),q:n.patch};
 const v=target(c,n);
 if(!v)return {error:c.fleet.some((id,i)=>i&&needsWork(ship(c,id))&&!stopped(n.fleet[i]))?
  '等受损的僚舰停稳再抢修。':'海上最多修到 72%，其余损伤请回港整修。'};
 const q=job(c,v);
 return {v,q,error:c.credits<q.fee?'抢修'+name(v)+'还差 '+comma(q.fee-c.credits)+' 银铢。':''};
}
export function patchQuote(convoy){
 const {error,v,q}=offer(convoy);
 if(!v||!q)return {label:'海上抢修',hint:error,enabled:false};
 const active=!!convoy.n.patch;
 const seconds=Math.ceil(q.total-q.elapsed);
 const label='抢修'+name(v)+(active?' · '+seconds+' 秒':'');
 return {label,enabled:!error,hint:name(v)+'完好度 '+condition(q.from)+' → '+condition(q.to)+
  '，'+(active?'还需':'约 ')+seconds+' 秒，完工付 '+comma(q.fee)+' 银铢。'+
  (!active&&error?error:'起锚就停工，不收费。')};
}
export function beginPatch(convoy){
 const {q,error}=offer(convoy);
 if(error)return error;
 convoy.n.patch=q;
 return '';
}

function match(c,p){
 // A later arrival at anchor does not change the ship already under repair.
 const a=c.cruise.fleet[c.fleet.indexOf(p.id)],v=ship(c,p.id);
 if(a?.id!==p.id||!stopped(a)||!needsWork(v)||assigned(c,p.id)||v.health!==p.from||
   !Number.isSafeInteger(c.credits)||c.credits<p.fee)return false;
 const q=job(c,v);
 return q.total===p.total&&q.to===p.to&&q.fee===p.fee;
}
function validClock(n,p){
 return p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===keys.length&&
  keys.every(k=>Object.hasOwn(p,k)&&Number.isFinite(p[k]))&&Number.isSafeInteger(p.id)&&p.id>0&&
  p.elapsed>=0&&p.elapsed<p.total&&p.at>=0&&p.at<=n.time;
}
export function validPatch(c){
 const n=c?.cruise,p=n?.patch;
 if(p==null)return true;
 if(!Array.isArray(c.fleet)||!Array.isArray(n.fleet)||!Array.isArray(c.ships)||!Array.isArray(c.routes)||
   !Number.isSafeInteger(c.credits)||!Number.isFinite(n.time)||!validClock(n,p)||
   Math.abs(n.time-p.at-p.elapsed)>EPS||blocked(c,n))return false;
 return match(c,p);
}
export function stepPatch(convoy,dt){
 const {c,n}=convoy,p=n?.patch;
 if(!p)return '';
 if(blocked(c,n,convoy)||!validClock(n,p)||!match(c,p)){
  delete n.patch;return '';
 }
 if(!Number.isFinite(dt)||dt<=0)return '';
 // Convoy owns the sea clock. Repainting a frame, reopening a save or
 // calling this hook twice for one tick cannot advance the same watch.
 const age=n.time-p.at;
 if(age<p.elapsed-EPS||age>p.elapsed+dt+EPS){delete n.patch;return ''}
 if(age<p.total-EPS){p.elapsed=age;return ''}
 const v=ship(c,p.id);
 delete n.patch;
 earn(c,-p.fee,'海上抢修 · '+v.name,'养护');
 v.health=p.to;
 if(p.to-p.from>=.02-EPS)logSeaPractice(v,'repair');
 stamp(c,v,'抛锚抢修，完好度从 '+condition(p.from)+' 恢复到 '+condition(p.to)+'。');
 return name(v)+'抢修完毕，完好度 '+condition(p.to)+'，已付 '+comma(p.fee)+' 银铢。';
}
