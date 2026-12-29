import {jobLine} from './shipFacts.js';
import {likeness} from './portraits.js';
import {freightTrips} from '../game/freight.js';
import {workingReserve} from '../game/company.js';
import {esc,clamp,sum,comma,percent,mod} from '../math.js';
import {ITEMS,nameOf} from '../game/atlas.js';
import {stats} from '../game/hulls.js';
import {typeName,shipTitle} from '../game/shipNames.js';
import {ship,group,assigned,capacity,free,qty} from '../game/company.js';
import {SAIL_STYLE,LOADS,freightPorts,canQuoteRoute,quoteRoute,routeBoats,routeAvailable,scheduleRoute,pauseRoute,recall,redirect,editRoute} from '../game/routes.js';
import {ico,btn,iconBtn,emblem,pic,keycap,act,flag,count,bn,hotkeys,ribbon,gauge,stat,row,price,portName,money,pad2,tabs,select,empty,sideHead,applyArt} from './kit.js';
import {head} from './harbor.js';
import {ware,wareName,materialsList,routeEnd} from './bazaar.js';
function cargoFlow(mode){
 if(mode==='empty')return ico('ship',18)+' 空载　·　照付航费';
 const stock=mode==='warehouse'||mode==='transfer';
 const store=mode==='supply'||mode==='transfer';
 return (stock?ico('warehouse',18)+' 私仓':ico('market',18)+' 市集')+
  '　→　'+ico('ship',21)+'　→　'+(store?ico('warehouse',18)+' 私仓':ico('market',18)+' 市集');
}
const legText=(d)=>LOADS[d.mode]+(!['auto','empty'].includes(d.mode)?' · '+nameOf(d.k):'');
const routeName=(q)=>portName(q.from)+' ↔ '+portName(q.to);
export const routeStatus=q=>q.recall?'到港后归队':q.paused?(q.run?'到港后暂停':'已暂停'):q.run?'在航':q.status?'待命':'待发';
export function draft(a,editId=0){
 const c=a.c,existing=c.routes.find(q=>q.id===editId);
 if(existing){
  const {boat,guard,from,to,style,floor,out,back,allowEmpty}=existing;
  a.routeDraft={id:editId,boat,guard,from,to,style,floor,out:{...out,k:out.k||'grain'},back:{...back,k:back.k||'coal'},allowEmpty};
 }else{
  const valid=routeAvailable(c);
  valid.sort((u,v)=>(Number(c.fleet.includes(u.id))-Number(c.fleet.includes(v.id)))||stats(v).cargo-stats(u).cargo);
  const ports=freightPorts(c),selected=routeEnd(a);
  const to=ports.some(p=>p.id===selected)?selected:ports[0]?.id??null;
  const q={boat:valid[0]?.id||0,guard:0,from:c.at,to,style:'normal',floor:0,allowEmpty:false,out:{mode:'auto',k:'grain'},back:{mode:'auto',k:'coal'}};
  if(q.boat&&c.trips<1&&ports.length>1){
   const rank=j=>{const t={...q,to:j},x=quoteRoute(c,t),y=quoteRoute(c,t,true);return (x.net+y.net)/(x.r.days+y.r.days)};
   q.to=ports.map(p=>p.id).sort((i,j)=>rank(j)-rank(i))[0];
  }
  a.routeDraft=q;
 }
}
function shipOption(c,v){
 const s=stats(v);
 return [v.id,shipTitle(v)+' · '+s.cargo+' 箱'+(c.fleet.includes(v.id)?'（主队）':'')];
}
function dispatch(a){
 const c=a.c,q=a.routeDraft;
 const ids=routeBoats(q),u=ship(c,q.boat),guard=ship(c,q.guard);
 const ships=routeAvailable(c);
 const view=(v,tag)=>{
  const s=stats(v);
  return `<div class="chartered hflex gap">${likeness(v)}
  <div class="grow"><div class="hflex gap"><b class="ellipsis">${esc(v.name)}</b>${flag(tag)}</div>
   <p class="sub">${typeName(v)} · ${s.role}</p>
   <small>${esc(jobLine(s.trait))}</small></div></div>`;
 };
 return `<section class="panel stack pad">
  ${sideHead('fleet','派船',flag(q.id?'已派船':'新航线','gold'))}
  <div class="scroll grow" data-scroll="crewSelect">
   ${q.id?'':`<label class="formLabel">商船 ${select('route:boat',ships.map(v=>shipOption(c,v)),q.boat)}</label>`}
   ${u?view(u,'商船'):empty('主队至少 1 艘 · 需足够舱位')}
   ${q.id?'':`<label class="formLabel">护航 ${select('route:guard',[[0,'无护航'],...ships.filter(v=>v.id!==q.boat).map(v=>shipOption(c,v))],q.guard)}</label>`}
   ${guard?view(guard,'护航'):`<p class="sub hflex gap">${ico('shield',17)} 护航　被劫风险 ↓　养护费 ↑</p>`}
   ${ribbon('航道','route')}
   ${q.id?`<h3>${routeName(q)}</h3>`:`<div class="hflex gap"><span>${portName(q.from)}</span>${ico('trade',18)}${select('route:to',freightPorts(c).map(p=>[p.id,p.name]),q.to)}</div>`}
   <label class="formLabel mt">航法 ${select('route:style',Object.entries(SAIL_STYLE),q.style)}</label>
   ${!q.id&&ids.some(id=>c.fleet.includes(id))?'<p class="bad sub mt">派出后暂离主队，无法参战</p>':''}
  </div>
 </section>`;
}
const numberField=(path,v,max=9999,min=0)=>`<input data-change="route:${path}" type="number" min="${min}" max="${max}" step="1" value="${v??0}">`;
function rules(a,reverse=false){
 const c=a.c,q=a.routeDraft,direction=reverse?'back':'out',d=q[direction],i=reverse?q.to:q.from,j=reverse?q.from:q.to;
 const field='route:'+direction+'.',hasItem=!['auto','empty'].includes(d.mode);
 return `<div class="routeRules">
  <div class="hflex gap">${flag(reverse?'回程':'去程',reverse?'':'gold')}<b>${portName(i)}　→　${portName(j)}</b></div>
  <div class="hflex gap mt">
   ${select(field+'mode',Object.entries(LOADS),d.mode,'grow')+select(field+'k',hasItem?ITEMS.map(k=>[k,nameOf(k)]):[['grain',d.mode==='auto'?'自动挑货':'不装货']],hasItem?d.k:'grain','grow '+(!hasItem?'pass':'') )}
  </div>
  <p class="sub hflex gap">${cargoFlow(d.mode)}</p>
  <div class="volumeRow">
   ${d.mode==='empty'?'':`<label>装载上限 ${numberField(direction+'.limit',d.limit)}</label>`}
   ${['warehouse','transfer'].includes(d.mode)?`<label>本港保留 ${numberField(direction+'.keep',d.keep)}</label>`:''}
   ${['supply','transfer'].includes(d.mode)?`<label>对岸目标 ${numberField(direction+'.target',d.target)}</label>`:''}
  </div>
 </div>`;
}
function overview(q,z,reverse){
 const {r,deal,net,bonus,lost,mode}=z,store=['supply','transfer'].includes(mode);
 const cost=deal?deal.cost+r.cost:0,book=deal?.book||0;
 const fails=q.floor>net&&['market','auto'].includes(mode)&&!(reverse&&q.out.mode==='supply');
 return `<div class="forecast">
  <div class="hflex between"><b>${portName(r.from)} → ${portName(r.to)}</b>${flag(r.days+' 天 · 被劫 '+percent(r.risk),r.risk>.22?'bad':'')}</div>
  ${!deal?`<p class="sub bad mt">${!z.space?'对岸已足额':mode==='warehouse'||mode==='transfer'?'私仓无余货':'无可用交易'}</p>`:`
   ${row(deal.k?wareName(deal.k,deal.n):'空载',store?'存入私仓':'预计卖得 '+comma(deal.gross))}
   ${row('进货 '+comma(deal.cost)+(book?' · 原成本 '+comma(book):''),'航费 '+comma(r.cost))}
   ${row('预计被劫损失 '+lost,store?'存仓没有补贴':bonus?'卖货补贴约 '+bonus:'没有卖货补贴')}
   ${row('本趟要付 '+comma(cost),store?flag('存仓待用'):money(net))}
   ${fails?'<p class="sub bad">低于利润下限</p>':''}`}
 </div>`;
}
export function forecast(a){
 const c=a.c,q=a.routeDraft;
 if(!canQuoteRoute(c,q))return '';
 if(!q.boat)return empty('未选商船','ship');
 const both=[quoteRoute(c,q,false),quoteRoute(c,q,true)];
 if(!both.every(Boolean))return empty('商船不可用','ship');
 const show=both.every(v=>v.deal&&!['supply','transfer'].includes(v.mode));
 return `${overview(q,both[0],false)+overview(q,both[1],true)}
 <div class="row"><span>总舱位</span>${flag(both[0]?.r.slots+' 箱','good')}</div>
 ${show?row('往返预计盈亏',money(both[0].net+both[1].net)):''}
 <div class="sub mt hflex gap">${ico('info',17)} 到港价浮动 · 补贴上限 20 箱 / 15%</div>`;
}
function firstRunNotice(c){
 return `<div class="paper stack center grow launchTrade">
  <div>${pic('freight')}<h2>新商路 · 需靠过外港</h2>
  ${c.routes.length?'<p class="mt mb">已有商路照常</p>':''}
  <div class="actions center">${btn('guide:routes','按键表')+btn('go:market:requests','看货单')+btn('go:chart',bn('看海图','chart'),'primary')}</div></div>
 </div>`;
}
function newRoute(a){
 const c=a.c,q=a.routeDraft;
 if(!canQuoteRoute(c,q))return firstRunNotice(c);
 return `<div class="roomBody arrangeRoom">
  ${dispatch(a)}
  <section class="paper stack pad">
   ${sideHead('trade','运输安排',btn('guide:routes','按键表','sml ghost'))}
   <div class="scroll grow" data-scroll="routeInputs">
   ${rules(a)+rules(a,true)}
   <div class="row">
    <label class="hflex gap" data-tip="择利选货 · 指定货物">利润下限 ${numberField('floor',q.floor,50000,-10000)}</label>
    ${btn('allowEmpty',q.allowEmpty?'可空船接货':'等有货再走','sml '+(q.allowEmpty?'aqua':''))}
   </div>
   <p class="sub mt">箱 · 上限与目标 0 = 不限${q.id?'　·　下趟生效':''}</p>
   </div>
  </section>
  <section class="panel stack pad">
    ${sideHead('trade2','收支预估',flag('按现价估算'))}
    <div class="scroll grow" id="routeForecast" data-scroll="routeForecast">${forecast(a)}</div>
    <div class="actions mt">${q.id?btn('go:routes:list','取消'):' ' }${btn('routeConfirm',q.id?'保存新安排':'开设商路','primary grow','',!q.boat)}</div>
  </section>
 </div>`;
}
function routeRun(c,q){
 const r=q.run,shipName=esc(ship(c,q.boat).name),to=q.reverse?q.from:q.to,from=q.reverse?q.to:q.from;
 const head=`<div class="hflex between"><h3 class="ellipsis">${shipName}</h3>${flag(routeStatus(q),q.run?'good':'gold')}</div>`;
 const x=ship(c,q.boat),y=q.guard&&ship(c,q.guard);
 return `<section class="panel stack pad">
 ${head}
 <div class="dispatchVessel hflex center">${likeness(x)}${y?likeness(y):''}</div>
 <div class="scroll grow" data-scroll="activeRoute-${q.id}">
  <div class="row"><b>${portName(from)}</b>${ico('right',19)}<b>${portName(to)}</b></div>
  ${r?`${gauge((c.day-r.depart)/r.days)}
  ${row(r.k?wareName(r.k,r.n):'空载',flag('第 '+r.due+' 天到港','good'))}
  ${row('这趟花费',count(r.cost+r.travel))+row('被劫风险',percent(r.risk))}
  `:`<div class="tint mt">${esc(q.paused?'已停航':q.status||'即将出发')}</div>`}
  ${ribbon('运货安排','trade')}
  ${row('去程',legText(q.out))+row('回程',legText(q.back))+row('利润下限',comma(q.floor))}
  ${y?row('护航船',esc(shipTitle(y))):''}
 </div>
 <div class="actions mt">
  ${btn('routePause:'+q.id,q.paused?'恢复':'暂停','sml',!q.paused&&q.run?'到港后暂停':'')}
  ${btn('editRoute:'+q.id,'调整安排','sml')}
  ${btn('recall:'+q.id,q.recall?'撤销召回':'召回','sml danger',q.recall?'':q.run?'到港回预备队':'立即回预备队')}
 </div>
 </section>`;
}
function routeList(a){
 const c=a.c,r=c.routes,q=r.find(q=>q.id===a.selectedRoute)||r[0];
 if(!q&&!freightPorts(c).length)return firstRunNotice(c);
 if(!q)return `<div class="paper stack center grow launchTrade">
  <div>${pic('freight')}<h2>暂无商路</h2>
  <div class="actions center">${btn('guide:routes','按键表')+btn('go:routes:new',bn('开设商路','route'),'primary big')}</div></div>
 </div>`;
 const history=q.history.map(h=>`<div class="routePast">
  <div class="row"><small>D${h.day}　${esc(h.msg)}</small>${money(h.netCash)}</div>
  <small>航费 ${h.travel}　进货 ${comma(h.cost)}　售出 ${comma(h.gross)}　${h.delivered==null?'旧账收入':'补贴'} ${h.bonus}</small>
  ${h.delivered==null?'':`<small>送到 ${h.delivered} 箱　${h.book?'出库 '+comma(h.book)+'　':''}${h.inventory?'入库 '+comma(h.inventory)+'　':''}${h.bookLoss?'丢货损失 '+comma(h.bookLoss)+'　':''}盈亏 ${money(h.profit)}${h.mined?'　钢材 +1':''}</small>`}
 </div>`).join('')||empty('暂无到港记录','book');
 return `<div class="roomBody shippingRoom">
 <aside class="panel stack pad">
  ${sideHead('route','商路',flag(r.length+' 条'))}
  <div class="scroll grow" data-scroll="shipping">
  ${r.map(l=>`<button class="regionBtn ${l===q?'on':''}" ${act('selectedRoute:'+l.id)}>
   ${row('<b class="ellipsis">'+esc(ship(c,l.boat).name)+'</b>',flag(routeStatus(l),l.run?'good':''))}
   <small>${routeName(l)}</small>
  </button>`).join('')}
  </div>
  ${btn('go:routes:new',bn('开设商路','plus'),'primary mt')}
 </aside>
 ${routeRun(c,q)}
 <section class="paper stack pad">
  ${sideHead('book','每趟收支',flag('送到货 '+(q.deliveries??q.completed)+' / '+q.completed+' 程'))}
  <div class="hflex gapLg bookMetrics">
   <div>累计收支 ${money(q.cash)}</div>
   <div>商会留用 ${count(c.reserve)}${c.purse?'　竞拍预留 '+count(c.purse.amount):''} ${btn('reserveFund','调整','ghost sml')}</div>
  </div>
  <div class="scroll grow" data-scroll="shipledger-${q.id}">${history}</div>
  ${!q.run?`<div class="tint">仅限本趟<div class="actions mt">${btn('redirect:'+q.id+':1','空船出发','sml')+btn('redirect:'+q.id+':0','自动挑货','sml')}</div></div>`:''}
  <div class="actions mt">
   ${btn('go:chart','海图')+btn('go:works:sites','生产总览')+btn('wait',bn('停泊','clock'),'aqua push')}
  </div>
 </section></div>`;
}
export function routes(a){
 const c=a.c,newer=a.tab.routes==='new',stalled=c.routes.filter(q=>!q.paused&&!q.run).length;
 const draftRoute=a.routeDraft;
 if(newer&&(!canQuoteRoute(c,draftRoute)||(!draftRoute.id&&draftRoute.from!==c.at)))draft(a);
 return `<div class="room">
 ${head('routes',c.routes.length+' 支商队　·　'+c.autoTrips+' 趟，送到货 '+freightTrips(c)+' 趟'+(stalled?'　·　'+stalled+' 队在等待':''),btn('reserveFund',bn((c.purse?'含竞拍预留 ':'周转金 ')+comma(workingReserve(c)),'credits',18),'sml')+tabs('go:routes',[['list','我的商路'],['new',newer&&a.routeDraft?.id?'调整安排':'开设商路']],a.tab.routes))}
 ${newer?newRoute(a):routeList(a)}
 </div>`;
}
export function dispatchChange(a,key,v){
 const q=a.routeDraft;
 if(!canQuoteRoute(a.c,q))return;
 if(key.includes('.')){
  const [leg,k]=key.split('.');
  if(!['out','back'].includes(leg)||!['mode','k','limit','keep','target'].includes(k))return;
  q[leg][k]=['mode','k'].includes(k)?v:clamp(Math.floor(Number(v)||0),0,9999);
 }else{
  if(!['boat','guard','to','style','floor'].includes(key))return;
  if(q.id&&['boat','guard','to'].includes(key))return;
  if(key==='to'&&!freightPorts(a.c).some(p=>p.id===+v))return;
  q[key]=key==='style'?v:Math.floor(Number(v)||0);
  if(q.boat===q.guard)q.guard=0;
 }
 a.render();
}
export function shippingAction(a,key,v,t){
 const c=a.c;
 switch(key){
  case 'allowEmpty':if(canQuoteRoute(c,a.routeDraft)){a.routeDraft.allowEmpty=!a.routeDraft.allowEmpty;a.render()}break;
  case 'selectedRoute':a.selectedRoute=+v;a.render();break;
  case 'routeConfirm':{
   const q=a.routeDraft;
   if(!canQuoteRoute(c,q))break;
   a.run(()=>q.id?editRoute(c,q.id,q):scheduleRoute(c,q),q.id?'运货安排已保存':'商路已开设',()=>{
    a.selectedRoute=q.id||c.routes.at(-1).id;a.routeDraft=null;a.go('routes','list');
   });break;
  }
  case 'editRoute':draft(a,+v);a.go('routes','new');break;
  case 'reserveFund':a.fund=c.reserve;a.show('fund');break;
  case 'funded':a.run(()=>{c.reserve=clamp(Math.floor(Number(a.fund)||0),0,9999999)},'周转金已更新',()=>a.back());break;
  case 'routePause':a.run(()=>pauseRoute(c,+v));break;
  case 'recall':a.run(()=>recall(c,+v),'已通知商船');break;
  case 'redirect':a.run(()=>redirect(c,+v,!!+t));break;
  default:return false;
 }
 return true;
}
