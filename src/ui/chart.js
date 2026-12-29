import {esc,comma} from '../math.js';
import {PORTS,WORKS,nameOf,statusDesc} from '../game/atlas.js';
import {ship,capacity,free,weight,qty} from '../game/company.js';
import {quote,bestFreight} from '../game/market.js';
import {SAIL_STYLE,legInfo} from '../game/routes.js';
import {NESTS,PRIZE_PORTS} from '../game/collection.js';
import {currentScene} from '../game/campaign.js';
import {shipTitle} from '../game/shipNames.js';
import {percentMapped} from '../game/survey.js';
import {lights,knownLight} from '../game/lights.js';
import {lookingForCrates,unknownFurnace,fisher,trader} from '../game/openingPassage.js';
import {lengthText} from '../game/pilotBook.js';
import {ico,btn,act,hint,flag,count,bn,ribbon,stat,row,portName,money,options} from './kit.js';
import {head} from './harbor.js';
import {arrivalChoices} from './journey.js';
import {routeEnd,wareName} from './bazaar.js';
import {publicHint,fishersNote} from './seaChart.js';
import {portPaper,portChartCommand} from './portChart.js';
export {mountPortChart,portChartKey} from './portChart.js';

const calledAt=(c,id)=>id===c.at||c.visited.includes(id);
const registered=(book,id)=>book.ports.some(p=>p.id===id);
function goalText(text,book){
 text=text||'';
 for(const p of PORTS)if(!registered(book,p.id))text=text.replaceAll(p.name,p.id===1?'双黄旗卸货口':'目的港');
 return esc(text);
}
function deskIndex(a,book){
 const c=a.c,{paper,ports}=book,n=paper.cruise;
 const goals=currentScene(c,a.pack)?.where||[];
 const track=NESTS[c.track]?.at??PRIZE_PORTS[c.track];
 const places=ports.map(p=>{
  const id=p.id,here=c.at===id,visited=calledAt(c,id),task=c.contracts.filter(o=>o.at===id).length;
  const tag=here?'本港':visited?'已到访':'未到访';
  const text=tag+' · '+p.name+'　'+statusDesc[c.ports[id].news]+(task?'　待交付商约 '+task+' 份':'')+(goals.includes(id)?'　主线目标':'')+
   (track===id?'　追踪舰船线索':'')+(c.ports[id].built?'　港建完工':'');
  const icon=goals.includes(id)?'story':task?'quest':track===id?'glass':c.ports[id].built?'workshop':null;
  const planned=!here&&routeEnd(a)===id;
  return `<button class="chartLocation ${visited?'visited':'unvisited'}${here?' here':planned?' planned':''}" ${act(here?'portInfo':'choosePort:'+id)} aria-label="${esc(text)}" ${hint((planned?'目的港 · ':'')+text)}>
   ${ico(here?'home':'compass',17)}<span>${p.name}</span>${icon?ico(icon,16):''}<small>${planned?'目的港':tag}</small></button>`;
 }).join('');
 const lamps=lights.map((t,i)=>{
  if(knownLight(n,t.key))return btn('portMap:tower:'+i,ico('lighthouse',18)+t.name,'ghost sml','第 '+n.survey.lights[i]+' 天望见');
  if(!publicHint(paper,i))return '';
  return btn('portMap:light:'+i,ico('glass',17)+t.tale,'ghost sml',t.clue+' · 在全图看大致范围');
 }).join('');
 // A company dispatch is a due date. It is not a continuous ship position.
 const runs=c.routes.filter(q=>q.run).map(q=>{
  const v=ship(c,q.boat),p=q.run;
  if(!v)return '';
  const label=shipTitle(v),to=registered(book,p.to)?portName(p.to):'外港';
  return `<button class="chartConvoy" ${act('convoy:'+q.id)} ${hint(label+' · 第 '+p.due+' 天到'+to)}>
   ${ico('ship',18)}<span class="ellipsis">${esc(label)}</span><small>第 ${p.due} 天到${to}</small></button>`;
 }).join('');
 return `<div class="chartRoster scroll" data-scroll="port-chart-index">
   ${ribbon('图上的港口','home')}${places}
   ${lamps?ribbon('灯塔与传闻','lighthouse')+lamps:''}
   ${runs?ribbon('商船船期','ship')+runs:''}
   ${fishersNote(paper,ports.length)}
  </div>`;
}

export function chartArtwork(a,book=portPaper(a.c)){
 const legend=[book.filed.visible.some(p=>p.kind==='cache')?'■ 货箱':'',book.filed.echoes.length?'◌ 最近的目击':''].filter(Boolean).join('　');
 const level=(value,label,index,tip)=>btn('portMap:'+value,label,'sml',tip,false,'data-level="'+index+'"');
 return `<div class="portSheet">
  <div class="chartSurface"><canvas width="1530" height="1200" id="portMap" class="interactive" tabindex="0" aria-label="断瓷海海图。左键选港或展开海区，滚轮缩放，拖动平移，右键落尺或收尺。" aria-describedby="portMapKeys"></canvas></div>
  <div class="chartMeter"><output class="chartReading" aria-live="off">本港外锚地 · ${portName(a.c.at)}</output>
  ${btn('portMap:clear','收尺与标记','sml ghost','收起尺脚与灯塔传闻，不改动已绘海图',true)}</div>
 </div>
 <aside class="portIndex">
  <div class="chartTools">${level('all','全图',0,'回到断瓷海全图 · 0')+level('region','海区',1,'以当前图心查看海区')+level('local','近岸',2,'放大图心附近的水道')}
   ${btn('portMap:out','−','sml','缩小 · −')+btn('portMap:home','本港','sml','返回本港附近 · Home')+btn('portMap:in','＋','sml','放大 · ＋')}</div>
  ${deskIndex(a,book)}
  <div class="portMapKey" id="portMapKeys">
   <span>○ 印刷港名　● 已识港</span>
   <span>浅色水带　浅滩　✣ 暗礁</span>
   ${legend?`<span>${legend}</span>`:''}
   <span>滚轮缩放　拖动移图</span><span>右键落尺　再按收尺</span>
   <span>方向键移图　M 收图</span>
  </div>
 </aside>`;
}

export function voyagePlan(a,r,book=portPaper(a.c)){
 if(!r||!registered(book,r.to))return unchartedPlan(a,r?.to??routeEnd(a),book);
 const c=a.c,to=r.to,p=PORTS[to],rec=c.ports[to],task=c.contracts.filter(q=>q.at===to),story=currentScene(c,a.pack);
 const styleButton=([key,label])=>{
  const option=key===r.style?r:legInfo(c,c.at,to,c.fleet,key);
  return btn('sailStyle:'+key,label,'sml '+(key===r.style?'active':''),
   '靠港结算 '+option.days+' 天 · 航费 '+comma(option.cost)+' 银铢');
 };
 const forecast=bestFreight(c,c.at,to,free(c),c.fleet,Math.max(0,c.credits-r.cost)).slice(0,3);
 const typed=Object.entries(c.cargo).map(([k,v])=>[k,v.q,quote(c,to,k,v.q,false)-v.cost]);
 return `<div class="scroll grow" data-scroll="plan-${to}">
  <div class="planHead hflex between">
  <small>商会估算${r.shortcut?' · '+r.name+'折算':''}${r.patrol?' · 巡防覆盖':''}</small>
  ${btn('portMap:target',bn('看目的港','glass',16),'sml ghost','放大目的港附近的海图')}
  </div>
  <div class="hflex between planNums">
  ${stat('预计航费',comma(r.cost)+' 银铢')+stat('结算航时',r.days+' 天')+stat('预计抵达','第 '+r.arrive+' 天')}
  </div>
  <div class="actions stretch sailStyles">${Object.entries(SAIL_STYLE).map(styleButton).join('')}</div>
  <div class="row sub"><span>养护 ${r.wages}${r.fuel?' · 燃煤 '+r.fuel:''}${r.fee?' · 结伴费 '+r.fee:''}${r.toll?' · 通行费 '+r.toll:''}${r.saving?' · 节约 '+r.saving:''}</span><b>${count(r.cost)}</b></div>
  <p class="sub">${c.credits<r.cost?'航费还差 '+comma(r.cost-c.credits)+' 银铢。可先卖货或接一趟短驳。':'靠港先付全额航费，请留足银铢。海上航速看风和船况，遇敌听瞭望手报告。'}</p>
  ${story?.where?.includes(to)?`<div class="tint mt gold">${bn(goalText(story.goal,book),'story',18)}</div>`:''}
  ${task.map(o=>`<div class="row sub"><span>${bn('交付 '+nameOf(o.k)+' ×'+o.left,'quest',16)}</span>${flag('第 '+o.due+' 天到期',o.due<r.arrive?'bad':'good')}</div>`).join('')}
  ${chartNotes(c,book)}
  ${ribbon('沿岸商报','market',btn('go:market:requests','当地订单','sml ghost'))}
  <div class="sub">${statusDesc[rec.news]}。${rec.last.length?'缺料　'+rec.last.map(nameOf).join('、'):'工坊　'+p.makers.map(i=>WORKS[i].name).join('、')}</div>
  ${row('产地',Object.keys(p.raw).map(k=>wareName(k)).join(' '),'sub')}
  ${typed.length?`${ribbon('货舱毛利估算','cargo')}
  ${typed.map(([k,n,v])=>row(wareName(k,n),money(v))).join('')}`:''}
  ${ribbon('余舱选货','trade2',flag('可用 '+free(c)+' 箱'))}
  ${forecast.map(q=>`<button class="suggestCargo hflex gap" ${act('buyBag:'+q.k+':'+q.n)} ${hint('去现货市场确认买入 · 估计毛利未扣航费，价格可能变化')}>${wareName(q.k,q.n)}<span class="push">${money(q.margin)}</span>${ico('next',15)}</button>`).join('')||'<small>没有适合余舱与预算的现货。</small>'}
 </div>`;
}
function chartNotes(c,book,expand=false){
 const {paper}=book,pages=c.cruise?.coastNotes||[];
 const tip=pages.find(p=>p.key==='bargeTip'),latest=pages.at(-1);
 const slips=[];
 if(lookingForCrates(paper))slips.push(['渔人的口信',fisher]);
 if(unknownFurnace(paper))slips.push(['旧货单 · 双黄旗',trader]);
 if(tip)slips.push(['西口的饭驳 · 第 '+tip.day+' 天',tip.text]);
 if(latest&&latest!==tip)slips.push(['沿岸见闻 · 第 '+latest.day+' 天',latest.text]);
 if(!slips.length)return '';
 const title=tip?'西口的饭驳'+(slips.length>1?'等 '+slips.length+' 则口信':''):'随图口信　·　'+slips.length+' 则';
 return `<details class="chartNotes" ${expand?'open':''}><summary>${title}</summary>
  ${slips.map(([label,text])=>`<p><b>${label}</b>${esc(text)}</p>`).join('')}
  ${pages.length?btn('portNotes',bn('翻阅沿岸见闻','story',17),'sml ghost'):''}
 </details>`;
}
function unchartedPlan(a,to,book){
 const c=a.c,story=currentScene(c,a.pack),task=c.contracts.filter(o=>o.at===to);
 const tracked=(NESTS[c.track]?.at??PRIZE_PORTS[c.track])===to;
 return `<div class="scroll grow" data-scroll="plan-uncharted">
  ${ribbon('待查的航程','compass')}
  <p class="sub">这处港口还没上图，领航员也指不出路。</p>
  ${story?.where?.includes(to)?`<div class="tint mt gold">${bn(goalText(story.goal,book),'story',18)}</div>`:''}
  ${tracked?'<p class="sub">舰谱里记着这座港的造船线索。</p>':''}
  ${task.map(o=>`<div class="row sub"><span>${bn('交付 '+nameOf(o.k)+' ×'+o.left,'quest',16)}</span>${flag('第 '+o.due+' 天到期')}</div>`).join('')}
  ${task.length?btn('go:market:requests','查看商约','sml ghost'):''}
  ${chartNotes(c,book,true)}
 </div>`;
}
export function chart(a){
 const c=a.c,book=portPaper(c),to=routeEnd(a),known=registered(book,to);
 const r=known?legInfo(c,c.at,to,c.fleet,a.sailStyle):null;
 const list=book.ports.filter(p=>p.id!==c.at).map(p=>[p.id,p.name]);
 const caption='断瓷海　·　已绘 '+percentMapped(book.paper.cruise.survey)+'　·　到访 '+book.ports.filter(p=>calledAt(c,p.id)).length+' 港';
 return `<div class="room">
 ${head('chart',caption,btn('go:routes:list',bn('商队 '+c.routes.length,'route'))+btn('go:market:inventory',bn('舱单 '+weight(c.cargo)+' / '+capacity(c),'cargo'))+btn('go:operations:survey',bn('本地勘探','glass')))}
 <div class="roomBody chartRoom">
  <section class="paper chartPanel">${chartArtwork(a,book)}</section>
  <aside class="stack panel planCard">
   <div class="planRoute hflex gap"><h3>${portName(c.at)}</h3>${ico('right',24)}
    ${list.length?`<select data-change="targetPort" aria-label="目的港">${known?'':'<option value="" disabled selected>选择已知港口</option>'}${options(list,to)}</select>`:'<span class="sub">向外海</span>'}
    ${known&&!calledAt(c,to)?flag('未到访','gold'):''}</div>
   ${voyagePlan(a,r,book)}
   <div class="actions mt">
    ${btn('loadCargo',bn('装货','cargo'))}
    ${r?btn('sail',bn('领航出海　'+comma(r.cost)+' 银铢','compass'),'primary grow','在海面自动领航，靠港时扣除航费并结算天数'):
     btn('castOff',bn('掌舵出海','compass'),'primary grow','从本港出海，自行量向')}
   </div>
  </aside>
 </div></div>`;
}
export function passageCard(a,p){
 const c=a.c,g=p.pilotage;
 return `<h2>抵达${portName(p.to)}</h2><p class="dialogText">${PORTS[p.to].text}</p>
 <div class="planNums hflex between">
  ${stat('启航港',portName(p.from))+stat(g?'实际航迹':'折算里程',g?lengthText(g.metres):p.miles+' 海里')+stat('商会用时',p.days+' 天')+stat(g?.bonus?'实付航费':'航费',count(p.cost-(g?.bonus||0)))}
 </div>
 ${g?.tied?`<div class="hflex gap tint mb">${ico('home',23)}<b>带缆完成</b>偏离中线 ${g.offset.toFixed(1)} 米　离岸 ${g.gap.toFixed(1)} 米　夹角 ${g.angle.toFixed(1)}°<div class="push"></div>${btn('go:log:pilots','查看引水簿','sml')}</div>`:''}
 ${arrivalChoices(a,p)||`${p.benefits.length?`<div class="tint mb">${p.benefits.map(x=>esc(x)).join('<br>')}</div>`:''}
 <div class="actions">
  ${btn('back','进入港湾')+btn('go:market:spot',weight(c.cargo)?'去市集卖货':'现货交易',weight(c.cargo)?'primary':'')+(c.contracts.some(q=>q.at===c.at)?btn('go:market:requests','交付商约','aqua'):'')+(currentScene(c,a.pack)?.ready?btn('story','继续剧情',weight(c.cargo)?'':'primary'):'')}
 </div>`}`;
}
export function chartAction(a,key,v,t){
 const c=a.c;
 switch(key){
  case 'portMap':portChartCommand(a,v,t);break;
  case 'portNotes':if(c.cruise?.coastNotes?.length)a.show('journey',{coast:true});break;
  // Trade and story links may name an uncharted destination. Keep the
  // order in view without creating a landmark or enabling pilotage.
  case 'dest':if(PORTS[+v]){a.to=+v;a.go('chart')}break;
  case 'choosePort':
   if(+v!==c.at&&registered(portPaper(c),+v)){a.to=+v;a.render()}
   break;
  case 'sailStyle':if(Object.hasOwn(SAIL_STYLE,v)){a.sailStyle=v;a.render()}break;
  case 'convoy':if(c.routes.some(q=>q.id===+v&&q.run)){a.selectedRoute=+v;a.go('routes','list')}break;
  case 'sail':{
   const p=routeEnd(a),from=c.at;
   const canDepart=()=>a.c===c&&c.at===from&&p!==from&&!c.cruise?.underway&&registered(portPaper(c),p);
   if(!canDepart())break;
   const r=legInfo(c,from,p,c.fleet,a.sailStyle);
   const start=()=>{if(canDepart())a.castOff(p)};
   const needs=c.contracts.filter(o=>o.at===p&&qty(c.cargo,o.k)+qty(c.ports[p].hold,o.k)<o.left);
   if(!weight(c.cargo)&&!c.trips||needs.length){
    a.confirm('准备离港',`<p class="dialogText">${needs.length?'尚缺 '+needs.map(o=>nameOf(o.k)+' ×'+(o.left-qty(c.cargo,o.k)-qty(c.ports[p].hold,o.k))).join('、')+'，也可以先到目的地再筹集。':'主队货舱还是空的。可以先去市集装货，记得留足靠港的航费。'}</p>
    <div class="row mt">${btn('loadCargo','先去装货','aqua')}<span>${portName(p)}　·　${r.days} 天　·　${count(r.cost)}</span></div>`,start,'按计划出航');
   }else start();
   break;
  }
  default:return false;
 }
 return true;
}
