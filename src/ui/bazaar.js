import {esc,comma,percent} from '../math.js';
import {GOODS,ITEMS,PORTS,SHOCKS,statusDesc,nameOf} from '../game/atlas.js';
import {qty,has,capacity,weight,free,worth,stockCost,moveCargo,unloadAll} from '../game/company.js';
import {prices,quote,trade,affordable,sign,deliver} from '../game/market.js';
import {describe} from '../game/industry.js';
import {legInfo} from '../game/routes.js';
import {currentScene} from '../game/campaign.js';
import {craftKeys,craftQuote,craftBill,buyCraftGoods,craftFromGoods,mealMarked,pledged,reserveMeal,workshopUses} from '../game/tradeCargo.js';
import {registerCargoViewer} from '../view/cargoTurntable.js';
import {supplyLots,freightPlan} from '../game/freightHandling.js';
import {handleFreight,endHandling} from './cargoHandling.js';
import {ico,btn,iconBtn,act,hint,flag,count,gauge,row,price,portName,money,tabs,empty,sideHead,options} from './kit.js';
import {head} from './harbor.js';
import {auction} from './album.js';
import {localShop,shopAction} from './localShop.js';
import {portPaper} from './portChart.js';

registerCargoViewer();

// Kept in one illustrated sheet for the trading floor, manifests, workshop
// and charts. Tools outside the cargo catalogue use the regular UI icons.
export function ware(k,size=22){
 const i=GOODS[k]?.index;
 if(i==null)return ico(k,size);
 return `<span class="cargoArt" role="img" aria-label="${nameOf(k)}" style="width:${size}px;height:${size}px;background-image:url(assets/trade-goods.svg);background-position:${i%7*100/6}% ${i<7?0:100}%"></span>`;
}
export const wareName=(k,n=0,size=23)=>`<span class="wareName">${ware(k,size)}${nameOf(k)}${n?' × '+n:''}</span>`;
export const materialsList=bag=>Object.entries(bag).map(([k,n])=>wareName(k,n)).join('　');
export const routeEnd=a=>a.to!=null&&a.to!==a.c.at?a.to:(a.c.at===1?0:1);
// A signed bill and a stock receipt can survive a missing chart. Neither
// buys access to the distant order book. Use the same names as the chart.
function marketBook(a){
 const c=a.c,{paper,ports}=portPaper(c),target=routeEnd(a);
 const known=new Set(ports.map(p=>p.id)),away=ports.filter(p=>p.id!==c.at);
 const letter=!!paper.cruise.passage;
 const label=id=>known.has(id)?portName(id):id===1&&letter?'双黄旗卸货口':'外港';
 const reported=id=>known.has(id)||id===1&&letter||weight(c.ports[id].hold)>0||c.contracts.some(o=>o.at===id)||
  !!(a.pack&&c.story&&currentScene(c,a.pack)?.where?.includes(id));
 return {known,away,reported,label,to:known.has(target)?target:null};
}
const maxQty=a=>{
 const c=a.c,k=a.item,src=a.storage?c.ports[c.at].hold:c.cargo;
 return a.buy?affordable(c,k,a.storage?100000:free(c)):qty(src,k);
};
const firstSell=(c,at,k)=>quote(c,at,k,1,false);
function sparkline(rates,sz=77,h=23){
 const low=Math.min(...rates),high=Math.max(...rates),n=rates.length;
 const step=sz/Math.max(1,n-1),range=Math.max(1,high-low);
 const points=rates.map((x,i)=>[(i*step).toFixed(2),(3+(h-6)*(high-x)/range).toFixed(2)].join(',')).join(' ');
 const clr=n<2||high===low?'#95aaae':rates.at(-1)>rates[0]?'#7fdccb':'#f29a82';
 return `<svg width="${sz}" height="${h}" viewBox="0 0 ${sz} ${h}" ${hint('近 '+n+' 天的本港基础收购价　'+low+' ~ '+high)}>
  <polyline points="${high===low?'0,'+(h/2)+' '+sz+','+(h/2):points}" fill="none" stroke="${clr}" stroke-width="1.8" stroke-linecap="round"/></svg>`;
}
function tradingSide(a){
 return `<div class="actions cargoSide">${btn('buy:1','买入',a.buy?'active':'')+btn('buy:0','卖出',!a.buy?'active':'')}</div>`;
}
function showroom(a,book){
 const c=a.c,at=c.at,rec=c.ports[at],p=PORTS[at];
 const tiles=ITEMS.map(k=>{
  const aboard=qty(c.cargo,k),ashore=qty(rec.hold,k);
  const available=a.buy?rec.stock[k]:a.storage?ashore:aboard;
  const tag=!available?(a.buy?'售罄':(a.storage?aboard:ashore)?a.storage?'在船上':'在私仓':''):
   k==='grain'&&mealMarked(c)?'船粮':c.contracts.some(o=>o.k===k)?'交货':
   rec.last.includes(k)||SHOCKS[rec.news]?.[k]?'急收':a.buy&&p.raw[k]?'产地':'';
  const ask=a.buy?prices(c,at,k).ask:firstSell(c,at,k);
  const detail=k==='grain'?'能卖给粮商，也能留给厨子做下一趟的船饭。':GOODS[k].desc;
  const desc=nameOf(k)+'　'+(a.buy?'市集余货 '+available:'可卖 '+available)+' 箱\n'+detail;
  return `<button type="button" ${act('ware:'+k)} class="cargoTile${available?'':' gone'}" aria-pressed="${k===a.item}" ${hint(desc)}>
   <span class="cargoPrint">${ware(k,128)}</span>${tag?`<span class="cargoSeal">${tag}</span>`:''}
   <span class="cargoLabel"><b>${nameOf(k)}</b>${available?count(ask):'<small>—</small>'}</span>
  </button>`;
 }).join('');
 return `<section class="paper stack cargoRoom">
  <div class="row"><h3 class="hflex gap">${ico('market',23)}${p.name} <small>${statusDesc[rec.news]}</small></h3>
   <div class="hflex gap"><small>${a.buy?'首箱买价':'首箱卖价'}</small>${tradingSide(a)}</div>
  </div>
  <div class="cargoRack">${tiles}
   <button type="button" class="cargoLedger" ${act('cargoLedger:1')} ${hint('查看库存和近日行情')}>
    ${ico('book',52)}<b>${book.away.length?'各港比价':'本港行情'} ${ico('next',17)}</b>
   </button>
  </div>
 </section>`;
}
function orderList(a,book){
 const c=a.c,at=c.at,rec=c.ports[at],p=PORTS[at],{to}=book,compare=to!=null;
 const picker=book.away.length?`<small>运往</small><select data-change="targetPort" aria-label="比价港口">
  ${compare?'':'<option value="" disabled selected>选择港口</option>'}${options(book.away.map(p=>[p.id,p.name]),to)}
 </select>`:'';
 const rows=ITEMS.map(k=>{
  const own=qty(c.cargo,k),vault=qty(rec.hold,k),ask=prices(c,at,k).ask,bid=firstSell(c,at,k),away=compare?firstSell(c,to,k):null;
  const level=(ask-GOODS[k].base)/GOODS[k].base;
  const mark=rec.last.includes(k)||SHOCKS[rec.news]?.[k]?'急需':p.raw[k]?'产地':p.burn[k]?'常用':'';
  return {k,own,vault,ask,bid,away,mark,delta:compare?away-ask:null,stock:rec.stock[k],level};
 });
 if(a.sortBy!=='list')rows.sort((l,r)=>r[a.sortBy]-l[a.sortBy]);
 const cell=(title,key)=>`<button ${act('sortBy:'+key)} class="${a.sortBy===key?'good':''}" ${hint('按'+title+'排序')}>${title}${a.sortBy===key?'↓':''}</button>`;
 return `<section class="paper pad stack tradeList${compare?'':' localLedger'}">
  <div class="row">
   <div class="hflex gap">${btn('cargoLedger:0',ico('left',17)+' 看货','sml gold')}<h3>${p.name}</h3></div>
   <div class="hflex gap">${picker}${tradingSide(a)}</div>
  </div>
  <div class="tradeHead priceGrid">${cell('货物','list')+cell('库存','stock')+cell('买入','ask')+cell('卖出','bid')+cell('船上','own')+cell('私仓','vault')+(compare?cell('外港售价','away')+cell('价差','delta'):'')}<span>行情</span></div>
  <div class="scroll grow" data-scroll="goods-${a.sortBy}">
   ${rows.map(x=>`<button ${act('ware:'+x.k)} class="priceGrid priceLine ${a.item===x.k?'active':''}">
    <span>${wareName(x.k)}${x.mark?flag(x.mark,x.mark==='急需'?'bad':x.mark==='产地'?'good':''):''}</span>
    <span class="${x.stock?'':'bad'}">${x.stock}</span><span class="${x.level<-.15?'good':x.level>.26?'bad':''}">${x.ask}</span><span>${x.bid}</span>
    <span class="${x.own?'gold':'faint'}">${x.own||'—'}</span><span class="${x.vault?'gold':'faint'}">${x.vault||'—'}</span>
    ${compare?`<span>${x.away}</span><span class="${x.delta>0?'good':x.delta<0?'bad':''}">${x.delta>0?'+':''}${x.delta}</span>`:''}
    <span>${sparkline(rec.rates[x.k])}</span>
   </button>`).join('')}
  </div>
  <small class="tradeCaveat">首箱报价　·　${nameOf(a.item)}基价 ${GOODS[a.item].base}　·　近 ${rec.rates[a.item].length} 天</small>
 </section>`;
}
function tradeTotal(a,max=maxQty(a),book=marketBook(a)){
 const c=a.c,k=a.item,{to}=book,src=a.storage?c.ports[c.at].hold:c.cargo,n=a.amount;
 if(!max){
  const holdFull=a.buy&&!a.storage&&free(c)<=0,out=!c.ports[c.at].stock[k];
  const alt=qty(a.storage?c.cargo:c.ports[c.at].hold,k);
  const why=!a.buy?(a.storage?'私仓':'船上')+'没有'+nameOf(k):
   holdFull?'货舱已满 · 可改存私仓':out?nameOf(k)+' 已售罄':
    '还差 '+comma(quote(c,c.at,k,1,true)-c.credits)+' 银铢才能买一箱'+nameOf(k)+'。';
  return `<p class="sub">${why}</p>
   ${btn('trade',!a.buy?'卖出':a.storage?'买下存仓':'买下装船','wide primary mt','',true)}
   ${holdFull?btn('go:market:inventory','去货舱卸货','wide mt'):!a.buy&&alt?btn('storage:'+Number(!a.storage),a.storage?'卖船上的':'卖私仓里的','wide mt'):''}`;
 }
 const valid=Number.isInteger(n)&&n>0&&n<=max;
 const value=valid?quote(c,c.at,k,n,a.buy):null;
 const local=a.buy&&to==null;
 const estimate=valid&&!local?(a.buy?quote(c,to,k,n,false)-value:value-stockCost(src,k,n)):null;
 const after=a.storage?qty(src,k)+n:free(c)-n;
 const dest=a.storage?'私仓':'货舱',label=a.buy?(a.storage?'买下存仓':'买下装船'):'从'+dest+'卖出';
 const math=valid?'均价 '+(value/n).toFixed(1)+' 银铢 / 箱'+(a.buy?'':'\n这批货的成本 '+comma(stockCost(src,k,n))+' 银铢'):'';
 const note=!a.buy&&!a.storage&&k==='grain'&&mealMarked(c)&&n===max?'卖完会取消船粮':
  !a.buy&&pledged(c,k)>qty(c.cargo,k)+qty(c.ports[c.at].hold,k)-n?'卖完不够交货':'';
 return `<div class="tradeDue row interactive" ${hint(math)}><span>${a.buy?'应付':'实收'}</span>
  ${valid?count(value,'credits',true):'<small class="bad">可'+(a.buy?'买':'卖')+' 1 到 '+max+' 箱</small>'}</div>
  <div class="row tradeGain interactive" ${hint(local?'':a.buy?'按今天的收购价估算，没扣航费。':'已扣进货成本。')}>
   <span>${local?a.storage?'买完库里有':'装完还能装':a.buy?portName(to)+' 预计毛利':'毛利'}</span>
   ${note&&valid?flag(note,'bad'):''}${!valid?'—':local?after+' 箱':money(estimate)}
  </div>
  ${btn('trade',label+'　'+n+' 箱',a.buy?'wide primary mt':'wide aqua mt',
   valid?'预计搬运 '+freightPlan(spotLots(a)).seconds.toFixed(1)+' 秒，搬完结算。':'',!valid)}`;
}
function spotLots({item:key,amount:n,buy,storage}){
 const place=storage?'vault':'ship';
 return [{key,n,from:buy?'market':place,to:buy?place:'market'}];
}
export function updateAmount(a){
 const el=document.getElementById('tradeTotal');
 if(el)el.innerHTML=tradeTotal(a);
}

function sample(k){
 return `<cargo-sample class="interactive" tabindex="0" role="group" data-item="${k}" aria-label="${nameOf(k)}货样，可拖动或用方向键转动">
  <div class="cargoDais"></div>${ware(k,168)}
  <canvas width="576" height="366" aria-hidden="true"></canvas>
  <button type="button" data-turn="-1" aria-label="向左转" ${hint('向左转 · 也可拖动货样')}>${ico('prev',22)}</button>
  <button type="button" data-turn="1" aria-label="向右转" ${hint('向右转 · 也可拖动货样')}>${ico('next',22)}</button>
 </cargo-sample>`;
}
function priceBook(a,book){
 const c=a.c,k=a.item,{to}=book;
 if(!book.away.length)return btn('go:chart',ico('chart',18)+' 查海图','wide sml mt');
 const best=book.away.map(p=>({id:p.id,bid:firstSell(c,p.id,k),n:qty(c.ports[p.id].hold,k)})).sort((x,y)=>y.bid-x.bid);
 return `<div class="priceByPort">${best.map(p=>`<button class="${p.id===to?'on':''}" ${act('toCompare:'+p.id)} ${hint('收购价 · 你的私仓有 '+p.n+' 箱')}>${portName(p.id)}<b>${p.bid}</b></button>`).join('')}
  ${btn('go:chart',to==null?'查海图':portName(to)+' 航路','sml')}
 </div>`;
}
function salesSlip(a,book){
 const c=a.c,k=a.item,max=maxQty(a),rec=c.ports[c.at],marked=k==='grain'&&mealMarked(c);
 return `<div class="cargoSlip">
  <div class="row"><div class="actions">
   ${btn('storage:0','货舱 '+qty(c.cargo,k),'sml '+(!a.storage?'aqua':''))+btn('storage:1','私仓 '+qty(rec.hold,k),'sml '+(a.storage?'aqua':''))}
  </div><small>${a.buy?'余货 '+rec.stock[k]+' 箱':'可卖 '+max+' 箱'}${marked?' · 留了船粮':''}</small></div>
  ${!max?'':`<div class="quantity actions">
   ${iconBtn('changeN:-1','minus','减少一箱','sml')}<input aria-label="交易箱数" type="number" data-input="amount" min="1" max="${max}" step="1" value="${a.amount}">
   ${iconBtn('changeN:1','plus','增加一箱','sml')+btn('changeN:10','+10','sml')+btn('changeN:half','一半','sml')+btn('changeN:max','全部','sml')}
  </div>`}
  <div id="tradeTotal">${tradeTotal(a,max,book)}</div>
 </div>`;
}
function mealSlip(a,book){
 const c=a.c,{to}=book,n=qty(c.cargo,'grain'),kept=pledged(c,'grain'),marked=mealMarked(c);
 // Preview a single surplus crate using exactly the route that will be billed.
 const grain={q:Math.max(n,kept+1),galley:true};
 const sample={...c,cargo:{...c.cargo,grain}};
 const saving=to==null?null:legInfo(sample,c.at,to,c.fleet,a.sailStyle)?.ration||0;
 const need=Math.max(0,kept+1-n),transfer=Math.min(need,free(c),qty(c.ports[c.at].hold,'grain'));
 const note=need?(marked?'这趟得先交货，厨子不会动这批粮。':kept?'先留够交货的份，还差 '+need+' 箱。':'先装一箱麦粮上船。'):
  saving===0?'这趟用不着动船粮。':'靠港时用掉一箱，只管这一趟。';
 const choose=marked?btn('cargoMeal:0','撤回船粮','wide mt aqua'):
  !need?btn('cargoMeal:1','留一箱当船粮','wide mt primary','',saving===0):
  !free(c)?btn('go:market:inventory','去货舱卸货','wide mt'):
  transfer?btn('move:grain:0:'+transfer,'从私仓装 '+transfer+' 箱','wide mt primary'):
  btn('cargoNeed:grain:'+Math.min(free(c),need),'去买麦粮','wide mt primary');
 return `<div class="cargoSlip">
  <div class="row"><h4>船粮</h4>${wareName('grain',1,38)}</div>
  <div class="row mt">${to==null?'下一趟去外港，能省些伙食费。':`<span>去${portName(to)}${need?'备足后可省':'能省'}</span>${count(saving,'credits',true)}`}</div>
  <p class="sub mt">${note}</p>
  ${choose}
 </div>`;
}
function craftSlip(a,list,selected){
 const c=a.c,q=selected,work=workshopUses(a.item);
 if(!q)return '';
 const kit=craftBill(c,q),patch=q.key==='patch',complete=patch&&!q.repair;
 const choose=list.length>1?`<div class="actions cargoChoices">${list.map(r=>btn('cargoUse:'+r.key,r.name,'sml '+(r.key===q.key?'active':''))).join('')}</div>`:'';
 const material=q.contents.map(x=>{
  const ready=Math.min(x.n,Math.max(0,x.available-x.held));
  return `<span class="cargoNeed interactive" ${hint(nameOf(x.k)+'　有 '+x.available+' 箱'+(x.held?'，要留 '+x.held+' 箱交货':''))}>
   ${ware(x.k,38)}<span>${nameOf(x.k)}<small class="${x.lack?'bad':'good'}">${ready} / ${x.n}</small></span></span>`;
 }).join('');
 const error=kit?(kit.missing?'备料和开工还缺 '+kit.missing:''):q.error;
 const recipe=q.key+':'+q.shipId;
 const comparable=!patch&&!q.owned&&!q.contents.some(x=>x.held||x.lack&&!kit);
 const difference=comparable?q.retail-q.book-q.cost.credits-(kit?.cost||0):0;
 const comparison=difference?
  `<small class="${difference>0?'good':'bad'}">${difference>0?'比现货省 ':'比现货多花 '}${comma(Math.abs(difference))} 银铢</small>`:
  `<small>船坞现货 ${comma(q.retail)} 银铢</small>`;
 const action=q.owned?btn('cargoFit:'+recipe,'去船坞试装','wide aqua mt'):complete?btn('cargoUse:back','船板完好 · 回去看货','wide mt'):
  kit?btn('cargoSource:'+recipe+':'+kit.cost,'买齐缺料入仓　'+comma(kit.cost)+' 银铢','wide mt aqua','只买缺的原料，是否动工由你决定。',!!kit.missing):
  btn('cargoCraft:'+recipe,patch?'用料补船板':'用料做备件','wide primary mt','先用本港私仓的货，再用船上的。',!!q.error);
 const detail=q.owned?flag('已有备件','good'):patch?(complete?'':flag('船体恢复 '+percent(q.repair),'good')):price(q.cost,c);
 return `<div class="cargoSlip">
  ${choose}<div class="row"><h4 class="cargoMake interactive" ${hint(q.shipName)}><span class="ellipsis">${esc(q.shipName)}</span> · ${q.name}</h4>${detail}</div>
  ${q.owned?'':`<div class="cargoNeeds">${material}</div>`}
  ${patch?'':`<p class="sub">${q.effect}</p>`}
  ${patch||q.owned?'':`<div class="row interactive" ${hint('按已有原料的进价、补料费和工钱算。两种做法用的钢材和机芯一样多。')}>
   ${comparison}${btn('cargoFit:'+recipe,'去船坞试装'+ico('next',14),'sml ghost','在船坞先试装，确认后才付钱。')}
  </div>`}
  ${!complete&&!q.owned&&error?`<small class="bad">${error}</small>`:''}
  ${action}
  ${work.length?`<div class="cargoWorkshop">${ico('workshop',18)}${work.map(w=>btn('cargoWorkshop:'+w.id,nameOf(Object.keys(w.output)[0]),'sml ghost',w.name+' · 去工坊加工')).join('')}</div>`:''}
 </div>`;
}
function exchange(a,book){
 const c=a.c,k=a.item,item=GOODS[k],view=a.tab.cargoUse;
 const use=view?.item===k&&view.at===c.at&&view.key,ledger=a.tab.cargoLedger===c.at;
 const list=craftKeys(k).map(key=>craftQuote(c,key)).filter(Boolean);
 const chosen=list.find(q=>q.key===use)||list.find(q=>!q.owned&&(q.key!=='patch'||q.repair))||list[0];
 const link=k==='grain'?'船粮':chosen?.name;
 const extra=use?btn('cargoUse:back',ico('left',18)+' 买卖','sml gold'):link?
  btn('cargoUse:'+(chosen?.key||'meal'),(k==='grain'&&mealMarked(c)?'已留船粮':'自用 · '+link)+ico('next',16),'sml gold'):'';
 return `<div class="roomBody spotRoom">
 ${ledger?orderList(a,book):showroom(a,book)}
 <section class="panel stack orderPad${use||ledger?' examining':''}">
  <div class="row"><h3 class="hflex gap">${item.name}${flag(item.family)}</h3>${extra}</div>
  ${sample(k)}
  <div class="scroll grow" data-scroll="order-${k}-${use||'trade'}">
   ${use?(k==='grain'?mealSlip(a,book):craftSlip(a,list,chosen)):salesSlip(a,book)}
   ${ledger?priceBook(a,book):''}
  </div>
 </section>
 </div>`;
}
function contract(a,o,signed,book){
 const c=a.c,k=o.k,same=o.at===c.at,known=book.known.has(o.at),label=book.label(o.at);
 const stocked=qty(c.cargo,k)+qty(c.ports[o.at].hold,k);
 const days=same||!known?0:legInfo(c,c.at,o.at,c.fleet,a.sailStyle).days;
 const late=o.due<c.day+days,n=Math.min(stocked,o.left);
 const bonus=o.premium+(has(c,'express')?320:0)+(c.benefits.witness?480:0);
 return `<article class="supplyOrder">
  <div class="hflex between"><span class="hflex gap">${ware(k,46)}<b>${nameOf(k)} × ${o.left}</b>${flag(label,same?'good':'')}</span><small class="${late?'bad':''}">第 ${o.due} 天到期</small></div>
  <div class="sub mt">${known?esc(o.name)+'　·　'+(same?'本港':days+' 天能到'):'货单 '+o.id+'　·　卸货口还没上图'}</div>
  ${row('每箱 '+o.unit+'　·　交齐奖 '+comma(bonus),count(o.left*o.unit+bonus))}
  ${signed?`<div class="sub">已交 ${o.n-o.left} / ${o.n} 箱　·　随船及收货港库存 ${stocked} 箱${gauge((o.n-o.left)/o.n)}</div>`:''}
  <div class="actions mt">
   ${btn('stockOrder:'+o.id,'备货','sml','先看本港的买价和箱数，再决定买多少。')}
   ${same?'':btn('dest:'+o.at,known?'航线':'查海图','sml')}
   ${signed?same?btn('deliver:'+o.id,'交货 '+n+' 箱','sml primary push','先交本港私仓里的货，再用船上的。',!n):flag(late?'可能赶不上':'已接单',late?'bad':'good'):btn('sign:'+o.id,'接单','sml gold push','同时最多接四单，接单后价格就定了。',c.contracts.length>=4)}
  </div>
 </article>`;
}
function contracts(a,book){
 const c=a.c;
 return `<div class="roomBody contractsRoom">
 <section class="paper stack pad">
 ${sideHead('quest','各港收货单',flag('接单就定价','gold'))}
 <div class="scroll grow" data-scroll="requests">
 <div class="requestGrid">${c.requests.filter(o=>book.reported(o.at)).map(o=>contract(a,o,false,book)).join('')||empty('今天的单接完了，明天再来。','quest')}</div></div>
 </section>
 <aside class="panel stack pad">
 ${sideHead('book','我的商约',flag(c.contracts.length+' / 4'))}
 <div class="scroll grow" data-scroll="contracts">
 ${c.contracts.map(o=>contract(a,o,true,book)).join('')||empty('暂无商约','quest')}
 <div class="tint mt">${row('分批交货','含到期当日')}${row('逾期','保留已收货款')}${row('交齐奖励','奖金 · 声望 +2 · 见闻 +1')}</div>
 </div></aside></div>`;
}
function inventory(a,book){
 const c=a.c,at=c.at,r=c.ports[at];
 const stock=(hold,aboard)=>Object.keys(hold).map(k=>{
  const n=qty(hold,k),can=Math.min(n,aboard?n:free(c)),value=quote(c,c.at,k,n,false);
  return `<div class="stockCard">
   <div class="hflex between">${wareName(k,n,54)}${hold[k].galley?flag('留了船粮','good'):flag('成本 '+comma(hold[k].cost))}</div>
   <div class="actions mt">
    ${btn('move:'+k+':'+Number(aboard)+':1',aboard?'卸 1':'装 1','sml','',can<=0)+btn('move:'+k+':'+Number(aboard)+':'+can,(aboard?'卸 ':'装 ')+can,'sml','',can<=0)}
    ${btn('cargoUseBag:'+k+':'+Number(!aboard),'自用','sml gold')}
    ${btn('sellBag:'+k+':'+Number(!aboard),'卖出 '+count(value),'sml push','先看本港报价，确认后再卖。')}
   </div></div>`;
 }).join('')||empty(aboard?'货舱还空着。':'本港空仓','cargo');
 return `<div class="roomBody storesRoom">
  <section class="stack pad panel">${sideHead('cargo','主队货舱',flag(weight(c.cargo)+' / '+capacity(c)))+gauge(weight(c.cargo)/capacity(c))}
   <div class="scroll grow mt" data-scroll="cargo">${stock(c.cargo,true)}</div>
   <div class="row mt"><span>成本 ${count(worth(c.cargo))}</span>${btn('unload','全部卸货','sml','把船上的货都存进本港私仓。',!weight(c.cargo))}</div>
  </section>
  <section class="stack pad paper">${sideHead('warehouse',portName(at)+' · 私仓',flag(weight(r.hold)+' 箱','gold'))}
   <div class="scroll grow" data-scroll="vault">${stock(r.hold,false)}</div>
   <div class="actions mt">${btn('go:works','加工原料','grow')+btn('go:market:spot','交易','primary grow')}</div>
  </section>
  <aside class="stack pad panel">${sideHead('chart','其他港口的存货')}
   <div class="scroll grow">${c.ports.filter(p=>p.id!==at&&(book.known.has(p.id)||weight(p.hold))).map(p=>`<button class="otherVault" ${act('dest:'+p.id)}>
    ${row(portName(p.id),weight(p.hold)+' 箱')}<small>${describe(Object.fromEntries(Object.entries(p.hold).map(([k,d])=>[k,d.q])))||'空仓'}</small></button>`).join('')||empty('外港还没存货。','warehouse')}</div>
   <div class="tint mt">${ico('workshop',17)} 工坊优先取料　${ico('ship',17)} 商队跨港转运</div>
  </aside>
 </div>`;
}
export function market(a){
 const c=a.c,t=a.tab.market;
 const sub=t==='auction'?'第 '+(c.round+1)+' 场':t==='local'?PORTS[c.at].name:t==='requests'?'已交齐 '+c.ordersDone+' 单':'船上还能装 '+free(c)+' 箱';
 const pages=[['spot','现货交易'],['local','船具与材料'],['auction','海事拍卖'],['requests','商约　'+c.contracts.length+'/4'],['inventory','货舱与仓库']];
 return `<div class="room marketHall">
 ${head('market',sub,tabs('go:market',pages,t))}
 ${t==='local'?localShop(a,ware):t==='auction'?auction(a):t==='requests'?contracts(a,marketBook(a)):t==='inventory'?inventory(a,marketBook(a)):exchange(a,marketBook(a))}
 </div>`;
}
export function bazaarAction(a,key,v,t,j){
 const c=a.c,at=c?.at;
 const shop=()=>{a.tab.cargoUse=null;a.tab.cargoLedger=null;a.go('market','spot')};
 if(key==='counter')return shopAction(a,v,t,j);
 switch(key){
  case 'freightCancel':case 'freightFinish':endHandling(a,key==='freightFinish');break;
  case 'loadCargo':{
   // A departure shortcut must not inherit a previous sale or warehouse order.
   const requested=a.buy&&!a.storage&&Number.isInteger(a.amount)&&a.amount>0?a.amount:10;
   if(!ITEMS.includes(a.item))a.item='grain';
   a.buy=true;a.storage=false;a.amount=Math.min(requested,maxQty(a));
   shop();break;
  }
  case 'cargoLedger':a.tab.cargoLedger=v==='1'?at:null;a.tab.cargoUse=null;a.render();break;
  case 'cargoUse':{
   a.tab.cargoUse=v==='back'?null:{at,item:a.item,key:v};
   if(v==='back')a.amount=Math.max(1,Math.min(a.amount,maxQty(a)));
   a.render();break;
  }
  case 'cargoUseBag':{
   a.item=v;a.storage=!!+t;a.buy=false;a.amount=maxQty(a);
   a.tab.cargoUse={at,item:v,key:'auto'};a.tab.cargoLedger=null;a.go('market','spot');break;
  }
  case 'cargoMeal':a.run(()=>reserveMeal(c,v==='1'),v==='1'?'这一趟，留一箱麦粮给厨子。':'麦粮放回货堆了。');break;
  case 'cargoNeed':a.item=v;a.buy=true;a.storage=false;a.amount=+t;shop();break;
  case 'cargoSource':case 'cargoCraft':case 'cargoFit':{
   const q=craftQuote(c,v);
   if(!q||q.shipId!==+t||!craftKeys(a.item).includes(v)){a.render();break}
   if(key==='cargoSource'){
    const bill=craftBill(c,q);
    const lots=bill?.cost===+j&&!bill.missing?q.contents.filter(x=>x.lack).map(x=>({key:x.k,n:x.lack,from:'market',to:'vault'})):[];
    handleFreight(a,lots,()=>buyCraftGoods(c,v,+t,+j),'原料存进私仓了　−'+comma(+j)+' 银铢',null,'money');
   }else if(key==='cargoCraft'){
    handleFreight(a,q.error?[]:supplyLots(c,q.bag,'shop'),()=>craftFromGoods(c,v,+t),q.repair?q.shipName+' 补好了船板':q.name+' 已放进'+q.shipName+'的备件箱',()=>{
     a.tab.cargoUse={at,item:a.item,key:v};a.render();
    });
   }else if(q.key!=='patch'){
    a.filterDock=-1;a.focus=q.shipId;a.go('dock','fit');
    // Stage the part on the dock's normal preview. The player must still
    // confirm it, including space checks and any broadside selection.
    if(a.page==='dock'&&a.focus===q.shipId){a.fitSlot=q.slot;a.click('fitOption:'+q.part)}
   }
   break;
  }
  case 'cargoWorkshop':a.work=+v;a.batch=1;a.go('works','make');break;
  case 'toCompare':if(+v!==at&&marketBook(a).known.has(+v)){a.to=+v;a.render()}break;
  case 'sortBy':a.sortBy=v;a.render();break;
  case 'ware':a.tab.cargoUse=null;a.item=v;a.amount=Math.min(10,Math.max(1,maxQty(a)));a.render();break;
  case 'buy':a.tab.cargoUse=null;a.buy=!!+v;a.amount=Math.max(1,Math.min(a.amount,maxQty(a)));a.render();break;
  case 'storage':a.storage=!!+v;a.amount=Math.max(1,Math.min(a.amount,maxQty(a)));a.render();break;
  case 'changeN':{
   const max=maxQty(a);a.amount=Math.max(1,Math.min(max,v==='max'?max:v==='half'?Math.floor(max/2):a.amount+Number(v)));a.render();break;
  }
  case 'trade':{
   const {item,amount,buy,storage}=a,value=quote(c,at,item,amount,buy);
   const lots=amount>0&&amount<=maxQty(a)&&value!=null?spotLots(a):[];
   handleFreight(a,lots,()=>quote(c,at,item,amount,buy)!==value?'行情有变，请重新确认。':trade(c,item,amount,buy,storage),
    (buy?'购入':'售出')+nameOf(item)+' ×'+amount+'　'+(buy?'−':'+')+comma(value)+' 银铢',()=>{
    a.amount=Math.max(1,Math.min(a.amount,maxQty(a)));a.render()
   },'money');break;
  }
  case 'move':{
   const lots=[{key:v,n:+j,from:+t?'ship':'vault',to:+t?'vault':'ship'}];
   handleFreight(a,lots,()=>moveCargo(c,v,+j,!!+t),nameOf(v)+' ×'+j+(+t?' 已存仓':' 已装船'));break;
  }
  case 'unload':{
   const lots=Object.entries(c.cargo).map(([key,{q:n}])=>({key,n,from:'ship',to:'vault'}));
   handleFreight(a,lots,()=>unloadAll(c),'船上的货已全部存进本港私仓');break;
  }
  case 'sellBag':a.buy=false;a.storage=!!+t;a.item=v;a.amount=maxQty(a);shop();break;
  case 'buyBag':a.buy=true;a.storage=false;a.item=v;a.amount=Math.max(1,+t||1);shop();break;
  case 'stockOrder':{
   const q=[...c.contracts,...c.requests].find(o=>o.id===+v);
   if(!q||!c.contracts.includes(q)&&!marketBook(a).reported(q.at))return true;
   a.to=q.at;a.item=q.k;a.buy=true;a.storage=at===q.at;a.amount=Math.max(1,q.left-qty(c.cargo,q.k)-qty(c.ports[q.at].hold,q.k));shop();break;
  }
  case 'sign':{
   const o=c.requests.find(o=>o.id===+v);
   if(o&&marketBook(a).reported(o.at))a.run(()=>sign(c,+v),'接单成功，每箱的价格已定');
   break;
  }
  case 'deliver':{
   const o=c.contracts.find(o=>o.id===+v);
   const n=o&&o.at===at?Math.min(o.left,qty(c.ports[at].hold,o.k)+qty(c.cargo,o.k)):0;
   handleFreight(a,n?supplyLots(c,{[o.k]:n},'market'):[],()=>deliver(c,+v),'这批货款已收到',null,'money');break;
  }
  default:return false;
 }
 return true;
}
