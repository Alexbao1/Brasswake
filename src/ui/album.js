import {typeName} from '../game/shipNames.js';
import {likeness} from './portraits.js';
import {originOf} from '../game/shipOrigins.js';
import {nativeType} from '../game/heritage.js';
import {berth,inspect} from '../game/shipyard.js';
import {YARD,yardStage,yardGoal,auctionLimit} from '../game/yardAccess.js';
import {saleTag,inspectOffer} from './certificate.js';
import {previewWindow} from './previewControls.js';
import {mountComparisons,keyNumbers} from './shipCompare.js';
import {editionOf} from '../game/keel.js';
import {esc,clamp,sum,mod,percent,comma} from '../math.js';
import {HULLS,TYPES,stats} from '../game/hulls.js';
import {FAMILIES,SOURCES,TRAITS} from '../game/registry.js';
import {LIVERIES} from '../game/structure.js';
import {PORTS,GOODS,skyAt,nameOf} from '../game/atlas.js';
import {knows,group,qty,has,blueprint,hullQuote,canPay} from '../game/company.js';
import {explore} from '../game/calendar.js';
import {surveyCost,NESTS,PRIZE_PORTS,PERMITS,AWARDS,POOLS,claimable,huntSpec,inquire,bid,catalogue,auctionList,lotPaper,estimate,reserveLot} from '../game/collection.js';
import {PATROLS,sortie} from '../game/campaign.js';
import {WEATHER_NAME} from '../sim/world.js';
import {GOALS} from '../sim/battle.js';
import {ico,btn,iconBtn,emblem,pic,keycap,act,hint,flag,count,bn,hotkeys,ribbon,gauge,stat,row,price,portName,money,pad2,tabs,select,empty,sideHead,applyArt} from './kit.js';
import {head,knownHere,localPrize,portNames,permitRumour} from './harbor.js';
import {counts} from './landing.js';
import {hullCard,silhouette,gallerySample,albumShip,canExhibit} from './dock.js';
import {hullCanvas,mountHullCanvas} from './hullCanvas.js';

// The gallery also serves the title screen and drills. Reuse its admission
// check before requesting a sheet, even when a previous preview was open.
export function mountGalleryArt(a){
 if(a.page!=='showroom')return;
 const room=a.screen.querySelector('.showroom.gallery');
 if(!room)return;
 const v=a.demo,old=room.querySelector('[data-hull-art]');
 if(!v||a.offer||a.showTab==='colors'||!canExhibit(a,v.type)){
  old?.remove();return;
 }
 if(old?.dataset.hullArt!==v.type){
  old?.remove();
  const html=hullCanvas(a,v);
  if(html)room.insertAdjacentHTML('beforeend',html);
 }
 mountHullCanvas(a);
}

function yardSteps(c,stage){
 const steps=[['repair','改装'],['ship','帆船'],['gear','轮机船'],['fleet','大型船台']];
 return `<ol class="yardSteps">${steps.map(([icon,label],i)=>
  `<li ${i===stage?'aria-current="step"':''} class="${i<=stage?'open':''}"${hint(yardGoal(c,i))}>${ico(icon,20)}${label}</li>`).join('')}</ol>`;
}
function firstYard(a){
 const c=a.c;
 const v=group(c)[0],s=stats(v);
 return `<div class="scroll grow firstYard">
  <section class="paper workBench">
   <div class="benchHull"><div class="modelBay">${previewWindow(a,v,v.drivetrain==='sail')}${hullCanvas(a,v,'works')}</div>
    <h2>「${esc(v.name)}」</h2><small>${typeName(s)} · ${s.role}</small>
    ${btn('yardRefit:'+v.id,bn('改装这艘船','repair'),'aqua')}
   </div>
   <div class="benchNext">${yardSteps(c,YARD.local)}
    <h2>帆船订造条件</h2><p>${yardGoal(c,YARD.sail)}</p>
    ${btn('go:chart',bn('看海图','chart'),'primary')}
   </div>
  </section>
 </div>`;
}
const fleetPlate=(c,k)=>knows(c,k)?pic(k):silhouette(k);
function yardTypes(a){
 const stage=yardStage(a.c);
 return TYPES.filter(k=>(stage===YARD.sail||!(a.yardFamily>=0)||HULLS[k].trait.family===a.yardFamily)&&!blueprint(a.c,k));
}
const lotVessel=(c,q)=>q&&inspect(q.type,q.paper||lotPaper(c,q.type,c.round));
export function albumPreview(a){
 const c=a.c;
 if(!c||!a.tab)return null;
 if((a.page==='market'?a.tab.market:a.tab.album)==='auction')return lotVessel(c,c.auctions[a.auction]||c.auctions[0])||null;
 if(a.tab.album!=='yard')return null;
 if(yardStage(c)===YARD.local)return group(c)[0];
 const items=yardTypes(a),k=items.includes(a.yardPick)?a.yardPick:items[0];
 return k?berth(c,k):null;
}
export function albumComparison(a,key,value){
 const c=a.c,flagship=group(c)[0];
 if(key==='viewType'&&knows(c,value))return [flagship,gallerySample(a,value)];
 if(!['lot','viewSale','viewNext','yardPick','viewBerth','yardContract'].includes(key))return;
 const current=albumPreview(a);
 if(!current)return;
 if(['lot','viewSale','viewNext'].includes(key)){
  const lot=(key==='viewNext'?auctionList(c,c.round+1):c.auctions)[+value];
  const ship=lotVessel(c,lot);
  if(!ship)return;
  return [key==='lot'&&+value!==a.auction?current:flagship,ship];
 }
 if(!yardTypes(a).includes(value))return;
 return [value===current.type?flagship:current,berth(c,value)];
}
function yardSelection(a,items,stage){
 const c=a.c,v=albumPreview(a),s=stats(v);
 const list=items.map(k=>{
  const offer=berth(c,k),p=hullQuote(c,k),spec=stats(offer);
  return `<article class="yardOffer ${v.type===k?'on':''}">
   <button ${act('yardPick:'+k)} aria-pressed="${v.type===k}">
    ${likeness(offer)}<span><b>${typeName(spec)}</b><small>${spec.role} · ${spec.length} 米</small>${price(p,c)}</span>
   </button>
   ${btn('viewBerth:'+k,'验船','sml','核对船契、配件和报价')}
  </article>`;
 }).join('');
 return `<div class="roomBody yardRoom">
  <section class="scroll" data-scroll="yard-${stage}-${a.yardFamily}">${list}</section>
  <section class="paper stack yardFeatured">
   <div class="hflex between"><h2>${typeName(s)} <small>${s.role} · ${s.length} 米</small></h2>${price(hullQuote(c,v.type),c)}</div>
   <div class="modelBay grow">${previewWindow(a,v,stage===YARD.sail)}${canExhibit(a,v.type)?hullCanvas(a,v,'works'):''}</div>
   <div class="yardFoot">${keyNumbers(s)}${btn('yardContract:'+v.type,'查看船契','primary','查看价格与配件，试航后再决定是否建造')}</div>
  </section>
 </div>`;
}
function regGrid(a,yard=false){
 const c=a.c,stage=yard?yardStage(c):null;
 if(stage===YARD.local)return firstYard(a);
 // A filter left on a distant builder in the gallery must not turn the
 // first four sailboats into an empty yard.
 const filterByYard=stage!==YARD.sail;
 const items=yard?yardTypes(a):TYPES.filter(k=>{
  if(filterByYard&&a.yardFamily>=0&&HULLS[k].trait.family!==a.yardFamily)return false;
  if(a.source&&TRAITS[k].source!==a.source)return false;
  return a.regFilter==='all'||(a.regFilter==='missing'?!knows(c,k):a.regFilter==='owned'?knows(c,k):a.regFilter==='ready'?!blueprint(c,k)||claimable(c,k):c.track===k);
 });
 const grid=yard?'':items.map(k=>{
  const src=TRAITS[k].source,ok=knows(c,k),owned=ok&&albumShip(a,k);
  const info=`<span>${owned?stats(owned).trait.action:ok?TRAITS[k].action:'获取线索'}</span><span class="${ok?'good':''}">${ok?'已入籍':claimable(c,k)?'可领取':SOURCES[src]}</span>`;
  const mark=c.track===k?ico('target',19):claimable(c,k)?ico('renown',20):'';
  return hullCard(k,ok,info,'viewType',mark,owned);
 }).join('');
 return `<div class="hflex between regFilter">
 <div class="hflex gap">
 ${filterByYard?select('yardFamily',[[-1,'全部船厂'],...FAMILIES.map((f,i)=>[i,f])],a.yardFamily):''}
 ${yard?btn('material',bn('船材柜台','steel')):select('source',[['','全部途径'],...Object.entries(SOURCES)],a.source)+select('regFilter',[['all','全部舰种'],['owned','已入籍'],['missing','待收集'],['ready','可建造或领取'],['track','追踪中']],a.regFilter)}
 <span class="sub">${items.length} 型</span>
 </div>
 ${yard?yardSteps(c,stage):c.track?btn('viewType:'+c.track,bn('追踪中 · '+typeName(c.track),'target'),'gold')+'':
 '<p class="sub">已入籍的船可查看和试航，点剪影可查获取线索。</p>'}
 </div>
 ${yard&&stage<YARD.offshore?`<div class="yardNext">${ico('route',20)} ${stage===YARD.sail?'想订轮机船？':'想在大船台订船？'}${yardGoal(c,stage+1)}</div>`:''}
 ${yard&&items.length?yardSelection(a,items,stage):`<div class="scroll grow" data-scroll="album-${a.tab.album}-${a.yardFamily}-${a.regFilter}-${a.source}">
 ${items.length?`<div class="registryGrid">${grid}</div>`:empty('没有符合条件的舰船。试试其他筛选。','glass')+`<div class="center">${btn('resetReg','清除筛选')}</div>`}
 </div>`}`;
}
export function auction(a){
 if(a.page==='market')mountComparisons(a,(...args)=>albumComparison(a,...args));
 const c=a.c,q=c.auctions[a.auction]||c.auctions[0],s=HULLS[q.type];
 const v=lotVessel(c,q),limit=auctionLimit(c,q.type);
 const upcoming=auctionList(c,c.round+1);
 const earmark=(x,round)=>c.purse?.round===round&&c.purse.type===x.type;
 const hold=(x,next=false)=>!earmark(x,c.round+Number(next))&&auctionLimit(c,x.type)?flag('预览'):btn('reserveLot:'+x.index+':'+Number(next),
  earmark(x,c.round+Number(next))?'解除留款':next?'留款':'留款 '+comma(estimate(x)),'sml '+(earmark(x,c.round+Number(next))?'active':''),
  '给这艘船单独预留 '+comma(estimate(x))+' 银铢，自动商队与工坊不会动用。只可选一艘，成交或闭场后自动取消。');
 const competitor=q.bidders.map(b=>`<div class="competitor" ${hint(b.hint)}>${row(b.name,q.known?count(b.limit):'<span class="faint">未知上限</span>')}<small>${b.hint}</small></div>`).join('');
 const rounds=q.turns.map((b,i)=>row(esc(b.who),count(b.value),'bidRow '+(i?'':'first'))).join('');
 return `<div class="roomBody auctionRoom">
  <section class="stack gap">
   <div class="paper pad">
    <div class="eyebrow">LOT　N°　${pad2(c.round+1)}</div>
    <h3>行会拍卖厅</h3>
    <div class="sub mt">每场至多一份典藏船契。第 ${c.auctionEnd} 天结束，剩 ${c.auctionEnd-c.day+1} 天。</div>
   </div>
   ${c.auctions.map((x,i)=>`<button class="lotCard stack ${i===a.auction?'on':''}" ${act('lot:'+i)}>
   <div class="row">${flag(editionOf(HULLS[x.type]).name)}<h3>${typeName(x.type)}</h3></div>${likeness(lotVessel(c,x))}
   <div class="row">${x.sold?flag('成交','good'):auctionLimit(c,x.type)?flag('可验船'):flag('竞价中','gold')}${count(x.current)}</div></button>`).join('')}
   <div class="saleNext">
    <small>下轮预展　·　第 ${c.auctionEnd+1} 天开场</small>
    ${upcoming.map(x=>`<div class="row">${btn('viewNext:'+x.index,bn(typeName(x.type),'eye',15),'ghost sml')+hold(x,true)}</div>`).join('')}
   </div>
  </section>
  <section class="auctionFeature paper stack">
   <div class="auctionName hflex gap"><h2 ${hint(FAMILIES[s.trait.family])}>${nativeType(s)}</h2><span>${s.role} · ${s.length} 米 · ${originOf(v).name}</span>
     ${btn('viewSale:'+q.index,bn('验船','eye'),'sml push','核对实舰配件与船契')}
   </div>
   <div class="modelBay grow">${previewWindow(a,v)}</div>
   <div class="auctionOffer">
    ${saleTag(v)}
    <div class="offerFigures hflex between">
     ${stat('当前最高出价',count(q.current))+stat('持牌人',esc(q.leader))+stat('每次加价',count(q.step))}
    </div>
    <p class="sub">${q.prior?'由'+esc(q.prior)+'再次送拍。':''}${!q.sold&&limit?'想出价？'+limit:'无人跟价即成交，只在落槌时扣款。'+(has(c,'treasury')?'金衡随队，成交返还一成。':'')}</p>
    <div class="actions stretch">${q.sold?btn('manage:'+q.ship,'已成交 · 去船坞','aqua'):
     limit?btn('track:'+q.type,c.track===q.type?'取消追踪':'下次上拍时提醒我','aqua'):
     [1,2,4].map(n=>btn('bid:'+n,(n===1?'跟价 ':n===2?'加两档 ':'加四档 ')+comma(q.current+n*q.step),n===1?'primary':'','需备足银铢',q.current+n*q.step>c.credits)).join('')}</div>
   </div>
  </section>
  <aside class="panel pad stack">
   <div class="scroll grow" data-scroll="bidders-${a.auction}">
    <div class="saleReserve">
    <div class="row"><span>竞拍专款</span>${q.sold?'已交付':hold(q)}</div>
    <small>${c.purse?typeName(c.purse.type)+'预留 '+comma(c.purse.amount)+'，商队和工坊暂不动用。':limit?'':'可保护一笔银铢，供竞拍时使用。'}</small></div>
    ${sideHead('gavel','竞价对手',q.known?flag('情报已知','good'):limit?'':btn('inquire','探听 '+count(1,'lore'),'sml gold','打听所有对手的心理价位',q.sold||!c.lore))}
    ${competitor}
    ${ribbon('出价记录','book')}
    ${rounds||'<span class="sub">还没有人举牌。</span>'}
    ${ribbon('历场成交','lore')}
    ${c.sales.length?c.sales.map(x=>`<div class="pastLot">${row('第 '+x.day+' 天 · '+typeName(x.type),count(x.value))}<small>${esc(x.monogram)}　${esc(x.who)}${x.won?' · 入藏':''}</small></div>`).join(''):'<span class="sub">闭场后可查阅历次买家。</span>'}
   </div>
  </aside>
 </div>`;
}
function museum(a){
 const c=a.c,amount=c.collection.length,next=LIVERIES.find(l=>l.unlock>amount),limit=yardGoal(c,YARD.offshore);
 const names=portNames(c);
 const render=k=>{
  const s=HULLS[k],owned=knows(c,k),done=owned||c.permits.includes(k),can=claimable(c,k);
  const id=PERMITS[k];
  const terms=id==null?'累计入籍 '+AWARDS[k]+' 型　·　赠舰':
   names.has(id)?'投资'+names.get(id)+' · '+PORTS[id].project:
   c.ports[id].built?'已出资 · '+PORTS[id].project:
   c.permits.includes(k)?'造舰许可已归档':owned?'船契已入册':permitRumour(id);
  return `<div class="museumShip hflex gap">
  <button ${act('viewType:'+k)}>${fleetPlate(c,k)}</button>
  <div class="grow"><h3>${typeName(s)} <small>${s.role}</small></h3><small>${terms}</small></div>
  ${done?btn('viewType:'+k,owned?'已入籍':'已许可','sml ghost good'):can?btn('claim:'+k,k in PERMITS?'取许可':'领取','sml primary'):btn('viewType:'+k,'详情','sml')}</div>`;
 };
 return `<div class="roomBody museumRoom">
  <div class="paper stack pad">
   <div class="museumCircle"><div>${emblem(112)}<b>${amount} / ${TYPES.length}</b><span>已登记舰种</span></div></div>
   <div class="mt">${gauge(amount/TYPES.length,'gold')}</div>
   <div class="tint mt">${next?'再收集 '+(next.unlock-amount)+' 种舰船，全舰解锁「'+next.name+'」外观。':'首卷涂装齐备。全舰开放「鲸落星庭」。'}</div>
   <div class="scroll grow mt">${LIVERIES.slice(1).map(l=>row(l.name,amount>=l.unlock?flag('已解锁','good'):flag(l.unlock+' 型'))).join('')}</div>
  </div>
  <section class="panel pad stack">
    ${sideHead('renown','典藏移交')}
    <p class="sub mb">${limit?'想领船？'+limit:'错过旧约的船，在这里也能取得。每种赠舰仅收一次。'}</p>
    <div class="scroll grow">${Object.keys(AWARDS).sort((a,b)=>AWARDS[a]-AWARDS[b]).map(render).join('')}</div>
  </section>
  <section class="panel pad stack">
    ${sideHead('workshop','产业特许')}
    <p class="sub mb">${limit?'先投资也行，大船台开放后再来领许可。':'领取造舰许可证后，在任意港口的船台订造。'}</p>
    <div class="scroll grow">${Object.keys(PERMITS).map(render).join('')}</div>
  </section>
 </div>`;
}
export function album(a){
 const c=a.c,tab=a.tab.album,n=TYPES.filter(k=>claimable(c,k)).length;
 mountComparisons(a,(...args)=>albumComparison(a,...args));
 return `<div class="room">
 ${head('album','入籍 '+c.collection.length+' / '+TYPES.length+' 型　·　实舰 '+c.ships.length+' 艘',tabs('go:album',[['all','万舰志'],['yard','造舰船台'],['museum','典藏馆'+(n?'　'+n:'')]],tab))}
 ${tab==='auction'?auction(a):tab==='museum'?museum(a):regGrid(a,tab==='yard')}
 </div>`;
}
function tacticalPanel(a){
 const c=a.c,k=a.tab.operations==='hunt'?localPrize(c):null;
 const q=k?huntSpec(c,k):PATROLS[a.patrol],h=k&&(c.lastHunt[k]??-9)+3-c.day;
 if(!q)return empty('本港暂无拦截委托。');
 const s=k?HULLS[k]:null;
 return `<article class="paper stack mission">
 <div class="missionImage" style="${applyArt(k?'tide':a.patrol<2?'wake':'gate','center 48%')}">
  <div class="hflex gap">${flag(k?'截击 · 舰籍悬赏':'巡防 · '+['初级','进阶','困难','决战'][a.patrol],'gold')+flag(WEATHER_NAME[q.weather||skyAt(c.day,c.at)])+flag('全舰指挥')}</div>
  <h1>${q.name}</h1><p>${q.tip}</p>
 </div>
 <div class="scroll grow pad" data-scroll="mission-${q.name}">
   <div class="hflex between">${sideHead('target',GOALS[q.goal||'rout'])}${q.limit?flag('限时 '+q.limit+' 秒'):flag('限时 420 秒')}</div>
   ${counts(q.enemies)}
   <div class="enemyLine">${q.enemies.map((t,i)=>`<button ${act('viewType:'+t)} class="${i===0&&k?'hunted':''}">${fleetPlate(c,t)}<small>${typeName(t)}</small></button>`).join('')}</div>
   ${k?`<div class="tint mt">目标为${typeName(s)}，${knows(c,k)?'已经入籍，俘获后可换取赎金与钢材。':'尚未入籍。接舷成功且赢得海战，俘舰将永久加入预备队。'}${h>0?' 下次抵达还需 '+h+' 天。':''}</div>`:
   row('基本报酬',price(q===PATROLS[a.patrol]?{credits:q.reward,steel:q.steel,cores:q.cores}:{},c))}
 </div>
 <div class="actions missionBar">
  <p class="sub grow">港内出击由你指挥全舰。委任船长后，在海上接敌可只操控旗舰。</p>
  ${btn('guide:battle','战术手册')+btn('sortie:'+(k?'hunt:'+k:'patrol:'+a.patrol),bn(k?'截击':'出战','battle',23),'big primary','',h>0)}
 </div></article>`;
}
function expeditions(a){
 const c=a.c,tab=a.tab.operations,prize=tab==='hunt',types=prize?POOLS.prize:POOLS.wild;
 const port=k=>prize?PRIZE_PORTS[k]:NESTS[k].at;
 const near=prize?localPrize(c):knownHere(c)[0];
 const here=types.filter(k=>port(k)===c.at);
 const choose=here.includes(a.survey)?a.survey:near||here[0];
 const names=portNames(c);
 const rank=k=>port(k)===c.at?-1:names.has(port(k))?port(k):PORTS.length;
 const cards=types.slice().sort((k,l)=>rank(k)-rank(l)).map(k=>{
  const id=port(k),local=id===c.at,known=names.has(id);
  const action=local?'survey:'+k:known?'dest:'+id:'viewType:'+k;
  const note=local?'查看本地目标':known?'查海图':'翻看这艘船的传闻';
  return `<button class="rumorLink ${choose===k?'on':''}" ${act(action)} ${hint(note)}>
   ${fleetPlate(c,k)}<div class="grow"><b>${typeName(k)}</b><small class="${local?'good':''}">${names.get(id)||'外港传闻'}</small></div>
   ${knows(c,k)?ico('check',17):c.seen[k]?flag('留记','gold'):ico('next',17)}
  </button>`;
 }).join('');
 return `<div class="panel pad stack">${sideHead(prize?'battle':'glass',prize?'各港旗令':'远洋目击')}<div class="scroll grow" data-scroll="operation-${tab}">${cards}</div></div>`;
}
function exploration(a){
 const c=a.c,here=Object.keys(NESTS).filter(k=>NESTS[k].at===c.at),k=here.includes(a.survey)?a.survey:knownHere(c)[0]||here[0];
 if(!k)return `<div class="paper pad stack center">${empty('这片海上还没听说过野生舰的消息。','compass')+btn('go:chart','查海图','wide')}</div>`;
 const q=NESTS[k],s=HULLS[k],got=knows(c,k),mine=albumShip(a,k),found=c.seen[k],attempts=c.scans[k]||0;
 const need=q.need[0],n=q.need[1],limit=!got&&yardGoal(c,YARD.offshore);
 const search=found&&limit?btn('go:chart',bn('看海图','chart'),'primary push'):btn('explore:'+k,found?'重返标记地点':bn('勘探两天　'+comma(surveyCost(c))+' 银铢','compass'),'primary push');
 return `<div class="paper stack exploration">
  <div class="rumorVisual grow">
   <div class="hugeRing"></div>
   <div class="eyebrow">SIGHTING　·　${pad2(s.index+1)}</div>
   <h2>${q.title}</h2>
   <button ${act('viewType:'+k)}>${fleetPlate(c,k)}</button>
  </div>
  <div class="rumorClue">
   <div class="hflex gap mb"><h3>${typeName(s)}　</h3>${flag(s.role)}${flag(portName(c.at),'good')}<span class="push sub">${got?'已入籍':found?'已标记位置':'勘探　'+attempts+' / 3'}</span></div>
   <p>${q.trace}</p>
   ${limit?`<div class="yardNext">${ico('route',20)}${found?'位置已记下。':'这趟只能记下位置。'}想接船？${limit}</div>`:`<div class="row mt"><span class="sub">建议备货　${nameOf(need)} × ${n}　（船舱与本港私仓合计 ${qty(c.cargo,need)+qty(c.ports[c.at].hold,need)}）</span>${btn('go:market','去市集','sml')}</div>`}
   <div class="actions mt">
    ${btn('viewType:'+k,bn(got?'详细舰型':'获取线索','eye'))}
    ${!got?btn('track:'+k,c.track===k?'取消追踪':'追踪本舰','')+search:mine?btn('manage:'+mine.id,'前往船坞','push aqua'):''}
   </div>
  </div>
 </div>`;
}
function fleetReadiness(a){
 const c=a.c,all=group(c);
 return `<aside class="panel stack pad">
  ${sideHead('fleet','主队整备',flag(c.fleet.length+' 艘'))+counts(all.map(v=>v.type))}
  <div class="scroll grow">${all.map(v=>`<div class="rumorLink">
   ${likeness(v)}<div class="grow"><b class="ellipsis">${esc(v.name)}</b><small>分队 ${v.division}　·　${percent(v.health)}</small>${gauge(v.health,v.health<.4?'low':'')}</div></div>`).join('')}
  </div>
  <div class="tint mt">${a.tab.operations==='survey'?'每处目标最多勘探三次。若缺少物资，可以标记后再回来。':'可在战术暂停中调整队形。胜利后过一天，撤退或败北耗时两天。'}</div>
  <div class="actions stretch mt">${btn('go:dock','调整编队')+btn('service:all','全部修理','aqua','修理主队',all.every(v=>v.health>=1&&!v.strain))}</div>
 </aside>`;
}
export function operations(a){
 const tab=a.tab.operations,patrol=tab==='patrol';
 return `<div class="room">
 ${head('operations',portName(a.c.at)+'　·　'+WEATHER_NAME[skyAt(a.c.day,a.c.at)],tabs('go:operations',[['patrol','海域巡防'],['hunt','截击俘获'],['survey','远洋勘探']],tab))}
 <div class="roomBody operationsRoom">
 ${patrol?`<div class="fleetScenarios stack gap">${PATROLS.map((q,i)=>`<button ${act('patrol:'+i)} class="trial ${i===a.patrol?'active':''}"><span>0${i+1}</span><div>${q.name}<small>${q.enemies.length} 艘　·　${GOALS[q.goal||'rout']}</small></div>${ico('next',19)}</button>`).join('')}</div>`:expeditions(a)}
 ${tab==='survey'?exploration(a):tacticalPanel(a)}
 ${fleetReadiness(a)}
 </div></div>`;
}
export function albumAction(a,key,v,t){
 const c=a.c;
 switch(key){
  case 'yardPick':
   if(a.page==='album'&&a.tab.album==='yard'&&yardTypes(a).includes(v)){a.yardPick=v;a.render()}
   break;
  case 'yardContract':
   if(a.page==='album'&&a.tab.album==='yard'&&yardTypes(a).includes(v))inspectOffer(a,v,'berth');
   break;
  case 'resetReg':a.yardFamily=-1;a.source='';a.regFilter='all';a.render();break;
  case 'reserveLot':a.run(()=>reserveLot(c,+v,!!(+t)));break;
  case 'lot':if(c.auctions[+v]){a.auction=+v;a.render()}break;
  case 'inquire':a.run(()=>inquire(c,a.auction),'已打听对手的出价上限');break;
  case 'bid':a.run(()=>bid(c,a.auction,+v),'',()=>{const q=c.auctions[a.auction];if(!q.sold)a.say(q.leader+' 加价到 '+comma(q.current)+' 银铢');a.render()},'money');break;
  case 'patrol':a.patrol=+v;a.render();break;
  case 'sortie':a.run(()=>sortie(c,v,v==='patrol'?+t:t));break;
  case 'survey':a.survey=v;a.render();break;
  case 'explore':a.run(()=>explore(c,v),'',()=>{if(!c.encounter)a.say('找到新航迹 · 勘探 '+(c.scans[v]||0)+' / 3');a.render()});break;
  default:return false;
 }
 return true;
}
