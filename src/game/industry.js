import {workingReserve} from './company.js';
import {sum,clamp,dict,comma} from '../math.js';
import {PORTS,WORKS,nameOf,GOODS} from './atlas.js';
import {entry,earn,renown,qty,take,deposit,free,has,canSupply,supply,weight} from './company.js';

const BUILD=[
 {wood:16,gear:5},{wood:14,copper:7},{lens:7,wood:12},{gear:5,cloth:11},
 {arms:8,wood:16},{lens:7,copper:8},{cloth:11,wood:14},{gear:7,lens:7}
];
export const describe=items=>Object.entries(items).map(([k,n])=>nameOf(k)+' ×'+n).join('　');
export function construction(c,at=c.at){
 const items={...BUILD[at]};
 if(has(c,'demolition')){
  const k=Object.keys(items)[0];items[k]=Math.max(1,items[k]-2);
 }
 return {items,credits:1750+at*212};
}
export function invest(c){
 const rec=c.ports[c.at],p=PORTS[c.at];if(rec.built)return '已经落成';
 const {items,credits}=construction(c);
 if(c.credits<credits||!canSupply(c,items))return '缺少建材或银铢，建材可放在本地私仓或主队货舱';
 supply(c,items);earn(c,-credits,p.name+' · '+p.project,'产业');
 rec.built=true;rec.level=1;rec.prosperity=Math.min(100,rec.prosperity+17);renown(c,3);c.lore+=2;
 entry(c,'竣工 · '+p.project,p.bonus+' 开放定期生产，商会声望 +3。','产业');
 return '';
}
export function upgrade(c){
 const rec=c.ports[c.at];if(!rec.built||rec.level>=2)return '厂区不可再扩建';
 const cost=4100+254*c.at;
 if(c.credits<cost||c.steel<5)return '扩建需要 '+comma(cost)+' 银铢与 5 份钢材';
 earn(c,-cost,'扩建 · '+PORTS[c.at].project,'产业');rec.level=2;c.steel-=5;
 entry(c,'扩建 · '+PORTS[c.at].name,'第二条生产线已开放，自动排班最多可同时排两批。','产业');renown(c);return '';
}
export function production(c,id,n=1,at=c.at,remote=false){
 const rec=c.ports[at],p=PORTS[at],job=WORKS[id];
 if(!job||!Number.isInteger(n)||n<1||n>12)return null;
 const local=p.makers.includes(id);
 const boost=has(c,'reforge')&&!remote&&at===c.at;
 const input=Object.fromEntries(Object.entries(job.input).map(([k,q])=>[k,q*n]));
 const output=Object.fromEntries(Object.entries(job.output).map(([k,q])=>[k,(q+(k==='steel'?Number(at===1&&rec.built)+Number(boost):0))*n]));
 // Visiting engineers can hire out one of their specialist workshops. Native
 // plants require less working capital and have shorter setup times.
 const cost=Math.ceil(job.cost*n*(local?1:1.529)*(rec.built?.78:1));
 const days=Math.max(1,job.days+(local?0:1)+Math.ceil(n/3)-1);
 return {id,n,name:job.name,input,output,cost,days,local,at,remote};
}
const slots=rec=>Math.max(1,rec.level);
export function make(c,id,n=1,at=c.at,remote=false){
 const rec=c.ports[at],q=production(c,id,n,at,remote);
 if(!q)return '批次数量无效';
 if(!remote&&at!==c.at)return '在当地港口开工';
 if(remote&&(!rec.built||!q.local))return '自动生产需要本地特许';
 if(rec.jobs.length>=slots(rec))return '工位已占用';
 if(c.credits<q.cost)return '缺少 '+comma(q.cost-c.credits)+' 银铢';
 if(!canSupply(c,q.input,remote,at))return '等待供货 · '+describe(q.input);
 const cost=supply(c,q.input,remote,at);
 earn(c,-q.cost,PORTS[at].name+' · '+q.name+' × '+n,'产业');
 rec.jobs.push({...q,paid:cost+q.cost,due:c.day+q.days,started:c.day});rec.stalled='';
 return '';
}
export function setAuto(c,id,n=1,at=c.at){
 const p=PORTS[at],rec=c.ports[at];if(!rec.built)return '先投资本港工程，才能雇用驻港工头';
 if(id!==-1&&!p.makers.includes(id))return '驻港工头只接本地工坊订单';
 rec.automation=id;rec.batch=clamp(Math.floor(n),1,12);rec.stalled='';
 if(id!==-1)autoStart(c,rec);return '';
}
function autoStart(c,rec){
 if(rec.automation<0||!rec.built)return;
 while(rec.jobs.length<slots(rec)){
  const task=production(c,rec.automation,rec.batch,rec.id,true);
  if(c.credits<task.cost+workingReserve(c)){rec.stalled='预留周转金不足';break}
  const err=make(c,rec.automation,rec.batch,rec.id,true);
  if(err){rec.stalled=err;break}
 }
}
export function updateProduction(c){
 for(const rec of c.ports){
  if(rec.id===3&&rec.built&&c.day%3===0)deposit(rec.hold,'resin',3);
  const done=rec.jobs.filter(j=>j.due<=c.day);
  rec.jobs=rec.jobs.filter(j=>j.due>c.day);
  for(const job of done){
   for(const [k,q] of Object.entries(job.output)){
    if(GOODS[k])deposit(rec.hold,k,q,job.paid);
    else c[k]+=q;
   }
   const msg=job.name+' · '+describe(job.output);
   rec.log.unshift({day:c.day,msg});rec.log.length=Math.min(10,rec.log.length);
   entry(c,PORTS[rec.id].name+' · 已完工',msg,'产业');
   c.batches+=job.n;rec.prosperity=clamp(rec.prosperity+1.5,10,100);
   if(!c.made.includes(job.id)){c.made.push(job.id);renown(c,1)}
  }
  autoStart(c,rec);
 }
}
