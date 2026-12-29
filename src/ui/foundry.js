import {clamp,comma,esc,percent,sum} from '../math.js';
import {ITEMS,GOODS,WORKS,PORTS,nameOf,LINKS} from '../game/atlas.js';
import {PERMITS} from '../game/collection.js';
import {HULLS} from '../game/hulls.js';
import {typeName} from '../game/shipNames.js';
import {qty,stockCost,worth,knows,canSupply} from '../game/company.js';
import {quote} from '../game/market.js';
import {production,construction,invest,make,describe,setAuto,upgrade} from '../game/industry.js';
import {requisition,sourceKit} from '../game/sourcing.js';
import {ico,btn,iconBtn,emblem,pic,keycap,act,hint,flag,count,bn,hotkeys,ribbon,gauge,stat,row,price,portName,money,pad2,tabs,select,empty,sideHead,applyArt} from './kit.js';
import {head,portNames} from './harbor.js';
import {ware,wareName,materialsList} from './bazaar.js';
const level=r=>!r.built?'租用':r.level===1?'已投资':'已扩建';
export function lotCost(c,bag){
 const r=c.ports[c.at],where=k=>qty(r.hold,k);
 return sum(Object.entries(bag),([k,n])=>stockCost(r.hold,k,Math.min(n,where(k)))+stockCost(c.cargo,k,Math.min(qty(c.cargo,k),Math.max(0,n-where(k)))));
}
export function purchaseButton(c,bag,action){
 const q=requisition(c,bag);
 return q.count?btn(action,(q.unmet?'先买现货 ':'补齐材料 ')+count(q.cost),'aqua','买 '+q.count+' 箱放进本港私仓。仓里和船上已有的材料不会再买。',q.cost>c.credits):q.unmet?btn('go:market','缺货 · 查市价','gold'):flag('原料齐了','good');
}
export function inputList(c,input){
 const {items}=requisition(c,input);
 return `<div class="feeding">${items.map(i=>{
  const cask=qty(c.cargo,i.k),own=qty(c.ports[c.at].hold,i.k);
  return `<div class="feedRow hflex gap">${ware(i.k,25)}
   <div class="grow"><div class="row"><span>${nameOf(i.k)}</span><small>私仓 ${own}　船上 ${cask}</small><b class="${i.lack?'bad':'good'}">${i.own} / ${i.need}</b></div>
    ${gauge(i.own/i.need,i.lack?'gold':'')}</div>
   ${btn('buyBag:'+i.k+':'+i.lack,i.unmet?'缺 '+i.unmet+' 箱':'补货','sml '+(i.unmet?'danger':''),'去市集看价格')}</div>`;
 }).join('')}</div>`;
}
export function jobSummary(c,rec){
 return rec.jobs.map(q=>`<div class="factoryCard">
 ${row(q.name+' ×'+q.n,flag('第 '+q.due+' 天完工'))+gauge((c.day-q.started)/(q.due-q.started))}
 <small>${describe(q.output)}　·　还要 ${q.due-c.day} 天</small>
 </div>`).join('')||'<p class="sub">还没开工</p>';
}
function jobLog(a){
 const c=a.c,r=c.ports[c.at],p=PORTS[c.at];
 const mode=r.automation;
 return `<section class="panel stack pad">
  ${sideHead('clock','工坊进度',flag(r.jobs.length+' / '+Math.max(1,r.level)+' 工位'))}
  <div class="scroll grow" data-scroll="jobLog">
   ${jobSummary(c,r)}
   ${ribbon('工坊管事','gear',flag(level(r),r.built?'good':''))}
   ${!r.built?`<div class="sub">投资本港后，你出海时也能让管事从私仓取料，接着生产。</div>${btn('go:works:project','查看投资','sml mt')}`:`
    <div class="hflex gap">${select('autoWork',[[-1,'暂停自动开工'],...p.makers.map(id=>[id,WORKS[id].name])],a.autoWork,'grow')+select('autoBatch',[1,2,3,4,6,9,12].map(n=>[n,n+' 批']),a.autoBatch)}</div>
    ${row('自动做什么',mode<0?'休息':WORKS[mode].name+' ×'+r.batch)}
    ${r.stalled?`<p class="bad sub">${esc(r.stalled)}</p>`:''}
    <p class="sub">有空位和材料就开工。至少留下 ${comma(c.reserve)} 银铢。</p>
    ${btn('autoSet','交给管事','wide sml mt') }`}
   ${ribbon('完工记录','book')+r.log.map(x=>`<div class="obit"><span>D${x.day}</span><p>${esc(x.msg)}</p></div>`).join('')||''}
   ${r.log.length?'':'<p class="sub">钢材和机芯归商会，其他成品存入本港私仓。</p>'}
  </div>
  <div class="actions stretch mt">${btn('go:market:inventory','仓库')+btn('wait',bn('停泊','clock',17),'aqua')}</div>
 </section>`;
}
// An investor's own jobs must be manageable even when imported papers
// lack a matching survey. Their receipts do not open a chart shortcut.
function factoryBook(c){
 const names=portNames(c);
 const records=c.ports.filter(r=>names.has(r.id)||r.built||r.automation>=0||r.jobs?.length||r.log?.length);
 return {names,records};
}
function productionView(a){
 const c=a.c,r=c.ports[c.at],p=PORTS[c.at],n=a.batch;
 const works=WORKS.slice().sort((x,y)=>Number(p.makers.includes(y.id))-Number(p.makers.includes(x.id)));
 const q=production(c,a.work,n),[out,amount]=Object.entries(q.output)[0],bill=requisition(c,q.input);
 const makers=[...portNames(c)].filter(([i])=>PORTS[i].makers.includes(q.id)).map(([,name])=>name);
 const madeCost=lotCost(c,q.input)+bill.cost+q.cost,est=GOODS[out]?quote(c,c.at,out,amount,false):null;
 const full=r.jobs.length>=Math.max(1,r.level);
 return `<div class="roomBody worksRoom">
 <section class="panel pad stack">
 ${sideHead('workshop','选择配方',flag(p.name))}
 <div class="scroll grow" data-scroll="recipes">
 ${works.map(w=>{
  const i=w.id,local=p.makers.includes(i),[k,n]=Object.entries(production(c,i).output)[0];
  return `<button class="recipe hflex gap ${a.work===i?'on':''}" ${act('recipe:'+i)}>
  ${ware(k,26)}<div class="grow"><b>${w.name}</b><small>${nameOf(k)} × ${n}</small></div>
  ${flag(local?'本地':'外聘',local?'good':'')}</button>`;
 }).join('')}
 </div></section>
 <section class="stack paper pad">
  <div class="scroll grow productionDetails" data-scroll="production-${q.id}">
   <div class="hflex gap">${ware(out,35)}<h2>${q.name}</h2>${flag(q.local?'本港会做':'外聘技师',q.local?'good':'')}<span class="push sub">第 ${c.day+q.days} 天完工</span></div>
   <p class="sub mt">${q.local?'本港就有师傅，省工钱，也省时间。':'请外地师傅要多付约 53% 工钱，还要多等一天。'}${makers.length?'　已知有师傅的港口　'+makers.join('、'):''}</p>
   <div class="row mt">做几批 <div class="actions">${[1,2,3,4,6,9,12].map(x=>btn('batch:'+x,x,'sml '+(n===x?'active':''))).join('')}</div></div>
   ${ribbon('材料','cargo',flag('先用私仓，再用船上'))+inputList(c,q.input)}
   <div class="recipeResult mt">
     <div>${ware(out,38)}<b>${nameOf(out)} × ${amount}</b><small>${GOODS[out]?'存进本港私仓':'交给商会保管'}</small></div>
     <div class="grow">
      ${row('工钱',count(q.cost))+row('连材料共花',bill.unmet?'还缺原料':count(madeCost))}
      ${!bill.unmet&&est!=null?row('在本港卖预计盈亏',money(est-madeCost)):row('工期',q.days+' 天')}
     </div>
   </div>
   ${bill.unmet?`<div class="tint mt">本港还差 ${bill.unmet} 箱。可以先去别港买。跑通商路后，也能让商船送回私仓。</div>`:''}
  </div>
  <div class="actions mt">${purchaseButton(c,q.input,'source:make')+btn('make',full?'没有空位':'开工　'+n+' 批','primary push','',full||!canSupply(c,q.input)||q.cost>c.credits)}</div>
 </section>${jobLog(a)}
 </div>`;
}
function project(a){
 const c=a.c,p=PORTS[c.at],r=c.ports[c.at],plan=construction(c),next={credits:4100+254*c.at,steel:5};
 const grant=Object.keys(PERMITS).find(k=>PERMITS[k]===c.at),link=LINKS.find(k=>k.project===p.id);
 const {names,records}=factoryBook(c);
 const cards=records.map(rec=>{
  const b=PORTS[rec.id];
  const text=`<div class="row">${b.name}${flag(level(rec),rec.built?'good':'')}</div><small>${b.project}</small>`;
  if(!names.has(b.id))return `<div class="regionBtn">${text}<small>商会旧账</small></div>`;
  return `<button class="regionBtn ${p.id===b.id?'on':''}" ${act(b.id===p.id?'portInfo':'dest:'+b.id)}>${text}</button>`;
 }).join('');
 const linkNote=!link?'':link.ends.every(i=>names.has(i))?
  ' 新增'+link.ends.map(portName).join('至')+'的「'+link.name+'」。':
  ' 另有一条外港商路享受航程折扣。';
 return `<div class="roomBody infraRoom">
  <aside class="panel stack pad">
   ${sideHead('chart','各港工程')}
   <div class="scroll grow" data-scroll="projects">${cards}</div>
   ${records.length<PORTS.length?btn('go:album:museum','打听外港特许','sml ghost mt'):''}
 </aside>
 <section class="paper stack">
 <div class="missionImage" style="${applyArt(['office','foundry','vault','garden','court','gate','bazaar','dawn'][p.id])}">
  <div class="actions">${flag(p.name,'gold')+flag(level(r))}</div>
  <h1>${p.project}</h1><p>${p.text}</p>
 </div>
 <div class="pad scroll grow" data-scroll="infra">
  <div class="tint">${p.bonus}${linkNote}　出海后工坊也能开工，港口更繁荣，买卖差价更小。</div>
  ${grant?`<div class="row mt"><span>可获造船许可　${typeName(grant)} · ${HULLS[grant].role}</span>${btn('viewType:'+grant,'查看舰型','sml')}</div>`:''}
  ${!r.built?`${ribbon('工程用料','cargo',count(plan.credits,'credits',true))+inputList(c,plan.items)}
   <div class="actions mt">${purchaseButton(c,plan.items,'source:invest')+btn('invest','投资建设','primary push','',!canSupply(c,plan.items)||c.credits<plan.credits)}</div>`:r.level<2?`
   ${ribbon('扩建第二条生产线','workshop')}
   <div class="row mt">${price(next,c)+btn('upgrade','扩建','primary')}</div>`:
   `<div class="hflex between mt">${flag('已有两条生产线','good')+btn('go:works:make','去工坊')}</div>`}
 </div>
 </section>
 ${jobLog(a)}
 </div>`;
}
function factoryList(a){
 const c=a.c,{names,records}=factoryBook(c);
 return `<div class="scroll grow"><div class="factoryList">
 ${records.map(r=>`<section class="panel pad stack">
  <div class="hflex between mb"><h3>${portName(r.id)}</h3>${flag(level(r),r.built?'good':'')}</div>
  <div class="grow">${jobSummary(c,r)}<div class="mt sub">${PORTS[r.id].makers.map(id=>WORKS[id].name).join('、')}</div></div>
  ${row('自动开工',r.automation<0?'—':WORKS[r.automation].name+' ×'+r.batch)}
  ${r.stalled?`<p class="sub bad">${esc(r.stalled)}</p>`:''}
  <div class="row mt">${r.automation>=0?btn('stopAuto:'+r.id,'暂停自动开工','sml danger'):'<span></span>'}
   ${names.has(r.id)?btn(r.id===c.at?'go:works:make':'dest:'+r.id,r.id===c.at?'进入工坊':'查看航路','sml'):flag('商会旧账')}</div>
 </section>`).join('')}</div></div>`;
}
export function works(a){
 const t=a.tab.works,c=a.c;
 return `<div class="room">
 ${head('works',portName(c.at)+'　·　完工 '+c.batches+' 批　·　做过 '+c.made.length+' / '+WORKS.length+' 种',tabs('go:works',[['make','工坊加工'],['project','港区投资'],['sites','生产总览']],t))}
 ${t==='make'?productionView(a):t==='project'?project(a):factoryList(a)}
 </div>`;
}
export function workshopAction(a,key,v){
 const c=a.c;
 switch(key){
  case 'recipe':a.work=+v;a.batch=1;a.render();break;
  case 'batch':a.batch=+v;a.render();break;
  case 'source':{
   const bag=v==='invest'?construction(c).items:production(c,a.work,a.batch).input;
   a.run(()=>sourceKit(c,bag),'买好的原料已存进本港私仓',null,'money');break;
  }
  case 'make':a.run(()=>make(c,a.work,a.batch),WORKS[a.work].name+' 已开工');break;
  case 'invest':a.run(()=>invest(c),PORTS[c.at].project+' 已落成，声望 +3，见闻 +2',null,'ship');break;
  case 'upgrade':a.run(()=>upgrade(c),'第二条生产线可以开工了');break;
  case 'autoSet':a.run(()=>setAuto(c,a.autoWork,a.autoBatch),'已通知管事');break;
  case 'stopAuto':if(c.ports[+v]?.automation>=0)a.run(()=>setAuto(c,-1,1,+v),'不再自动开工，手头这批会做完');break;
  default:return false;
 }
 return true;
}
