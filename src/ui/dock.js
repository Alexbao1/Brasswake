import {ORIGINS,ORIGIN_KEYS,originOf} from '../game/shipOrigins.js';
import {options as instrumentList,INSTRUMENTS} from '../game/instruments.js';
import {likeness} from './portraits.js';
import {bill,wearRow,inspectOffer,selection,offerTerms,saleTag,paintSample} from './certificate.js';
import {editionOf,edition,stateOf,fouling} from '../game/keel.js';
import {sister,original,berth} from '../game/shipyard.js';
import {sailOrder,SAIL_SLIP} from '../game/yardAccess.js';
import {REELS,supports} from '../game/auxiliary.js';
import {planOf,trial,partAt,swap,invoice,savePlan,fitSpec} from '../game/loadout.js';
import {driveNames,driveOf,canPivot} from '../game/propulsion.js';
import {BROADSIDES,viewBank} from '../game/battery.js';
import {esc,clamp,mod,sum,comma,percent} from '../math.js';
import {HULLS,PAINTS,SLOTS,SLOT_NAMES,FITS,vessel,stats,TYPES} from '../game/hulls.js';
import {LIVERIES,frameOf} from '../game/structure.js';
import {isWorkboat} from '../game/workboat.js';
import {shipSize,responseHint} from '../game/shipSize.js';
import {hullCanvas} from './hullCanvas.js';
import {hullHeritage,nativeType} from '../game/heritage.js';
import {typeName} from '../game/shipNames.js';
import {FAMILIES,SOURCES,TRAITS} from '../game/registry.js';
import {NOTES} from '../game/notes.js';
import {WEATHER_NAME} from '../sim/world.js';
import {nameOf} from '../game/atlas.js';
import {ship,group,capacity,weight,upkeep,assigned,knows,repairPrice,service,fitPrice,checkRefit,refit,shortage,roster,repaint,stamp,blueprint,hullQuote,commission,materials,bulkPrice} from '../game/company.js';
import {PERMITS,claimable,claim,trackHull,auctionList,lotPaper} from '../game/collection.js';
import {quoteRelic,RELICS} from '../game/heirlooms.js';
import {handsSummary} from '../game/deckCrew.js';
import {sailSkill,canFollowSail} from '../game/sailLink.js';
import {turnRadius} from '../game/maneuver.js';
import {mountComparisons,keyNumbers,coastTip,turnTip,stopping} from './shipCompare.js';
import {sectionControl,sectionLegend} from './previewControls.js';
import {showSection,hasSection} from '../view/keelSection.js';
import {ico,btn,iconBtn,emblem,pic,keycap,act,hint,flag,count,bn,hotkeys,ribbon,gauge,stat,row,price,money,pad2,tabs,select,empty,sideHead,closeX} from './kit.js';
import {atShip,portNames,leadPort,hullLead} from './harbor.js';
import {captainOf,watchBook,watchAt} from '../game/captains.js';
import {BONDS} from '../game/bonds.js';
import {shipmateLine} from '../game/shipmates.js';
const colors=k=>'#'+k.toString(16).padStart(6,'0');
import {relicRoom,relicPreview} from './heirlooms.js';
export const dockTabs=[['status','编队'],['fit','改装'],['relics','珍藏'],['looks','外观'],['record','舰历']];
export const displayTitle=(s,category=editionOf(s).name)=>`<div class="eyebrow">N°　${pad2(s.index+1)}　·　${esc(category)}</div><h1>${nativeType(s)} <small>${s.role}</small></h1>`;
const sailNotes={
 swift:'试航那天，引水师把茶壶留在了岸上。船长借一阵横风兜了个圈，回到栈桥时，壶里的茶还烫着。',
 kite:'帆上的两块补丁是同一条旧围裙裁的。缝帆的师傅说，布料再薄，补得对地方也能替你多挡一季风。'
};
const shipNote=s=>s.drive==='sail'&&sailNotes[s.key]||NOTES[s.key];
export const note=s=>`<div class="shipwright">${ribbon('船匠手记','lore')}<p>${shipNote(s)}</p></div>`;
function driveBrief(s){
 const tip=s.drive==='sail'?'逆风要换舷，左右交替斜着走。':
  canPivot(s.drive)?'能倒船，慢速也能靠两侧推力转弯。':'能倒船，停稳了打舵就没用。';
 return `<p class="sub mb" ${hint(s.info)}>${driveNames[s.drive]} · ${responseHint(s)}。${tip} <span style="white-space:nowrap">${keycap('G')} ${s.trait.action}</span></p>`;
}
const one=v=>Number(v.toFixed(1));
export function statGrid(s,old=s){
 s={...s,radius:turnRadius(s),coast:stopping(s)};
 old={...old,radius:turnRadius(old),coast:stopping(old)};
 const sail=s.drive==='sail',fromSail=old.drive==='sail';
 const list=[['hp','船体耐久',' 点'],['armor','舷侧装甲',' 点'],['speed',sail?'标称帆速':'静风航速',' 节'],['turn','回转率','°/秒'],
  ['guns','每侧火炮',' 门'],['bore','弹重',' 磅'],['range','射程',' m'],['arc','半射界','°'],
  ['reload','装填',' 秒'],['cargo','货舱',' 箱'],['wage','日养护',' 银铢'],['sail','风力占比','%'],
  ['radius','转弯半径',' 米'],['coast','半速滑行',' 米'],['kits','抢修',' 次'],['smokes','烟幕',' 罐']];
 return `<div class="shipNumbers">${list.map(([k,title,unit=''])=>{
  const display=(n,pure)=>k==='sail'?(pure?100:Math.round(n*100)):one(n*(k==='speed'?1.943844:1));
  const value=display(s[k],sail),oldValue=display(old[k],fromSail);
  // The sail rating is for a beam reach. Comparing it to a calm-water
  // engine rating as an unconditional speed gain would be misleading.
  const different=sail!==fromSail&&(k==='speed'||k==='sail');
  const delta=different?0:one(value-oldValue),up=['wage','reload','radius','coast'].includes(k)?delta<0:delta>0;
  const titleOld=k==='speed'&&different?(fromSail?'原标称帆速':'原静风航速'):'原值';
  const tip=different||delta?titleOld+' '+oldValue+unit:sail&&k==='speed'?'横风时把帆全部展开，能跑到这个速度。':k==='arc'?'射界是炮口能瞄准的范围。这里显示从正侧方向前或向后各能转多少度。':'';
  const note=k==='radius'?turnTip:k==='coast'?coastTip:'';
  return `<div ${hint([tip,note].filter(Boolean).join('\n'))}><small>${title}</small><strong class="${delta?up?'good':'bad':''}">${value}<i>${unit}</i>${delta?delta>0?' ↑':' ↓':''}</strong></div>`
 }).join('')}</div>`;
}
const seaAction={
 winch:'抛锚后按 F 开始打捞，再按 G，绞盘收索速度翻倍，持续 9 秒。',
 freight:'按 G 抛出浮桶，将追兵引向浮桶 8 秒。敌船贴近时仍会接战。'
};
function battleLink(v,c){
 if(originOf(v).id==='common')return '';
 let note='';
 if(c){
  const lead=c.fleet[0]===v.id;
  if(watchBook(c).manual)note='先在「旗舰与船长」中把僚舰交给船长。';
  else if(lead){
   const escorts=group(c).slice(1).filter(u=>u.faction===v.faction&&watchAt(c,u.id).tactic==='guard');
   note=escorts.length?'同势力护卫　'+escorts.map(u=>'「'+esc(u.name)+'」').join('、'):'主队暂无同势力僚舰担任护卫。';
  }
 }
 return `<details class="shipSpec mt"><summary>战斗联动 · 掩护旗舰冲撞</summary>
 <p>由船长指挥僚舰时，旗舰选定敌舰并按 Shift + E 下达冲撞令。360 米内的同势力护卫须看得见旗舰和目标，读完旗号后分路让出航道，换链弹牵制敌舰。</p>
 <p>改接其他命令或失去目标，护卫换回原来的弹种。</p>
 ${note?'<p class="sailPartners">'+note+'</p>':''}</details>`;
}
function sailFlag(v,c,action){
 const yard=originOf(v);
 if(yard.id==='common')return '';
 const main=c?group(c):[],flagship=main[0],leads=flagship?.id===v.id;
 const peers=main.filter(u=>canFollowSail(v,u));
 const moving=main.some(u=>u.id===v.id)&&canFollowSail(flagship,v);
 const list=peers.map(u=>'「'+esc(u.name)+'」').join('、');
 return ribbon('旗舰技能 · 认旗跟帆','flag',flag('仅航行','gold'))+
  '<p>担任旗舰时发动「'+action+'」，350 米内跟队的同势力、同帆技僚舰看清旗号后跟做。各船须已展帆、风向合适，冷却单独计算。</p>'+
  (c?'<p class="sailPartners">'+(moving?'跟随旗舰「'+esc(flagship.name)+'」时可响应旗令。':
   list?(leads?'可响应的僚舰':'换作旗舰可带动')+'　'+list:'主队暂无其他'+yard.name+'船只会用「'+action+'」。')+'</p>':'');
}
export function traits(s,compact=false,v=null,c=null){
 const t=s.trait,skill=sailSkill(v),sea=seaAction[t.device];
 return `<div class="shipTalent ${compact?'compact':''}">
 ${ribbon('普通技能 · '+t.action,'bolt',keycap('G')+flag('冷却 '+t.cool+' 秒','gold'))}
 ${sea?'<p><b>航行</b>　'+sea+'</p>':''}
 <p>${sea?'<b>战斗</b>　':''}${t.combat}</p>
 ${skill?`<p class="sailPartners">航行和战斗中，先起锚展帆，再按 G。</p>${sailFlag(v,c,t.action)}`:''}
 ${ribbon('航务技能 · '+t.job,'home')}<p>${t.peace}</p>
 ${battleLink(v,c)}</div>`;
}
function deckHands(v,full=false){
 const {total,rows}=handsSummary(v);
 const list=rows.map(r=>`<div class="watchRow" ${hint(r.practice+'\n'+r.effect)}>
  <div class="row"><span>${r.post}　${r.count} 人</span><b>${r.label}　${r.xp} / ${r.cap}</b></div>
  ${gauge(r.xp/r.cap)}
  ${full?`<p>${r.effect}　·　${r.practice}</p>`:''}
 </div>`).join('');
 return `<div class="crewExperience">${ribbon('船员经验','person',flag('全船 '+total+' 人','good'))}
 ${list}${full?'<small>船员随船留任，更换船长保留经验。</small>':btn('dockTab:record','训练与效果','sml ghost gold')}`
 +'</div>';
}
export function hullCard(k,owned,info,action='viewType',mark='',offer=null){
 const s=offer?stats(offer):HULLS[k];
 const locked=!owned&&!offer;
 return `<button ${act(action+':'+k)} class="albumHull ${owned?'ownedHull':locked?'unknownHull':''}" ${hint(locked?'尚未入籍 · 查看获取线索':typeName(s)+' · '+s.role+'\n'+s.trait.combat)}>
  <span class="plateIndex">N° ${pad2(s.index+1)}</span>
  ${mark|| (owned?ico('check',18):'')}
  ${offer?likeness(offer):locked?silhouette(k):pic(k,'',typeName(k))}
  <div class="hflex"><h3>${typeName(s)}</h3><small>${locked?'未入籍':s.role}</small></div>
  <div class="plateFoot">${info}</div></button>`;
}
// The existing local plates carry alpha. Use only that channel. No live
// portrait task, coloured image or preview model exists for a locked entry.
export function silhouette(k){
 if(!TYPES.includes(k))return '';
 // The WebView serves /index.html and /game/brasswake.css from different
 // directories. Keep the alpha plate rooted at the virtual content host.
 return `<span class="shipSilhouette" role="img" aria-label="${typeName(k)}剪影" style="mask-image:url('/game/ships/${k}.webp')"></span>`;
}
const practice=a=>!a.c||a.page==='scenario'||a.page==='showroom'&&a.fromShow==='scenario';
export function canExhibit(a,k,offer=null){
 if(!TYPES.includes(k))return false;
 const c=a.c;
 if(!offer)return practice(a)||knows(c,k);
 const {kind,slot,v}=offer;
 if(!c||v?.type!==k||!v.keel||!Number.isInteger(slot)||slot<0)return false;
 if(kind==='berth')return !blueprint(c,k,slot)&&berth(c,k,slot)?.keel.stamp===v.keel.stamp;
 if(kind!=='sale'&&kind!=='next')return false;
 const q=kind==='sale'?c.auctions[slot]:auctionList(c,c.round+1)[slot];
 return q?.type===k&&(q.paper||lotPaper(c,k,c.round)).stamp===v.keel.stamp;
}
export function albumShip(a,k){
 if(!a.c||!knows(a.c,k))return;
 const focused=ship(a.c,a.focus);
 return focused?.type===k?focused:a.c.ships.find(v=>v.type===k);
}
export function gallerySample(a,k){
 if(!canExhibit(a,k))return null;
 const sample=practice(a)?null:albumShip(a,k);
 return sample?structuredClone(sample):vessel(k,0);
}
// A builder mark is a controlled comparison of one rig. A real sister
// ship, on the other hand, supplies her own machinery, fittings and paint.
function gallerySister(a,id){
 if(a.page!=='showroom'||practice(a)||a.offer||!canExhibit(a,a.demo?.type))return;
 const candidate=ship(a.c,+id);
 if(candidate?.type===a.demo.type)return candidate;
}
function leadCard(c,k){
 const names=portNames(c);
 return `<div class="shipLead">${silhouette(k)}<div>
  ${flag('未入籍')} ${flag(SOURCES[TRAITS[k].source],'gold')}
  <p class="dialogText">${esc(hullLead(c,k,names))}</p>
  <div class="actions">${showcaseAction(c,k,names)}</div>
 </div></div>`;
}
export function showHullLead(a,k){
 const c=a.c;
 if(!c||!TYPES.includes(k))return;
 a.confirm(typeName(k)+' · 获取线索',leadCard(c,k),
   ()=>{if(c===a.c)a.run(()=>trackHull(c,k),c.track===k?'已取消追踪':'已追踪 · '+typeName(k))},
   c.track===k?'取消追踪':'追踪这艘船');
}
function cycleList(a){
 return TYPES.filter(k=>canExhibit(a,k));
}
const finishName=(v,livery)=>isWorkboat({...v,skin:livery.id})?'原木麻帆':livery.name;
export function tintPick(a,showroom=false){
 const v=showroom?a.demo:a.trialShip();
 const n=a.c?.collection.length||0;
 const swatches=PAINTS.map((_,paint)=>previewPaint(v,paint));
 return `<div class="paints">${swatches.map((p,i)=>`<button ${act('tryPaint:'+i)} class="${i===v.paint?'on':''}" ${hint(p.yard?'船厂原漆 · '+p.name:p.name)}>
 <i style="background:${p.fill}">${p.yard?ico('hull',16):''}</i></button>`).join('')}</div>
 <div class="lookCaption">${paintSample(v).name}　·　${finishName(v,LIVERIES[v.skin])}</div>
 <div class="skinStrip">${LIVERIES.map(l=>`<button ${act('trySkin:'+l.id)} class="${l.id===v.skin?'on':''}">
 <i style="--skin:${l.hue?colors(l.hue):'#c7d4ce'}"></i><span>${finishName(v,l)}</span>${l.unlock>n&&!showroom?`<small>集齐 ${l.unlock} 型</small>`:ico('check',16)}</button>`).join('')}</div>`;
}
function previewPaint(v,paint){
 const original=paintSample({...v,paint,skin:0});
 return original.yard||!v.skin?original:paintSample({...v,paint});
}
export function provision(a,v){
 const s=stats(v),c=a.c,price=repairPrice(c,v),i=c.fleet.indexOf(v.id),busy=assigned(c,v.id);
 const joined=i>=0,repairTotal=sum(group(c),u=>repairPrice(c,u));
 return `<div class="vitalRow hflex gap">
  <div class="grow">${row('船体状况',percent(v.health))+gauge(v.health,v.health<.45?'low':'')}</div>
  ${btn('service:'+v.id,price?'修船 '+count(price):'完好','sml',busy?'请先召回这艘船':'修好这艘船',!!busy||!price)}
  </div>${wearRow(v)}
  ${busy?`<div class="tint mt">这艘船正在跑商。${btn('go:routes:list','查看商队','sml ghost gold')}</div>`:`
   <div class="actions mt">
    ${btn('roster:'+v.id+':flag',i===0?'商会旗舰':'设为旗舰','sml',i<0?'同时编入主队':'',i===0)}
    ${btn('roster:'+v.id+(joined?':reserve':':join'),joined?'移入预备队':'编入主队','sml '+(!joined?'aqua':''))}
    ${joined?iconBtn('roster:'+v.id+':up','up','前移一位','sml')+iconBtn('roster:'+v.id+':down','down','后移一位','sml'):''}
   </div>
   <div class="row mt"><span>战斗分队</span><div class="actions">${[1,2,3,4].map(i=>btn('division:'+i,i,'sml '+(v.division===i?'active':''),'开战时跟哪一队')).join('')}</div></div>`}
  <div class="rosterBrief">
   <span ${hint(responseHint(s))}>动力<b>${driveNames[s.drive]}</b></span>
   <span>${s.drive==='sail'?'标称帆速':'静风航速'}<b>${one(s.speed*1.943844)} 节</b></span>
   <span ${hint(turnTip)}>转弯半径<b>${turnRadius(s)} 米</b></span>
   <span>货舱容量<b>${s.cargo} 箱</b></span><span>日养护<b>${s.wage} 银铢</b></span>
   <span ${hint(coastTip)}>半速滑行<b>${stopping(s)} 米</b></span>
  </div>
  ${s.mount?`<div class="tint mt"><strong>${REELS[s.mount].name}</strong>　${keycap('U')}<p class="sub mt">${REELS[s.mount].summary}</p></div>`:''}
  ${traits(s,true,v,c)}
  ${TRAITS[v.type].jobs.includes('smelt')?btn('autoForge','靠港自动用铁矿炼钢　'+(c.autoForge?'开':'关'),'wide sml mt '+(c.autoForge?'aqua':'')):''}
  <div class="actions mt">${btn('rename',bn('改名','lore',16),'sml')+btn('viewType:'+v.type,'查阅舰谱','sml')+btn('trial','单舰试航','sml aqua','用现在的配件打一场演练，不花时间，也不伤船。')}</div>
  ${deckHands(v)}
  <details class="shipSpec mt"><summary>船体与火炮参数</summary>${v.drivetrain==='sail'?driveBrief(s):''}${statGrid(s)}${s.starboard?gunSummary(s):''}</details>`;
}
export function resetTrial(a,v=atShip(a)){
 a.focus=v.id;a.fitSlot=0;a.planIndex=0;a.fullHull=false;a.sightBay=0;
 stage(a,v);
}
function stage(a,v){
 a.plan=planOf(v);a.fitSide=v.starFit!=null&&v.starFit!==v.fit[0]?-1:0;
 a.paintTry=v.paint;a.skinTry=v.skin;a.fitOption=partAt(v,a.fitSlot,a.fitSide);
}
export function trialShip(a){
 const v=atShip(a);
 if(a.tab.dock==='relics')return relicPreview(a,v);
 if(['fit','looks'].includes(a.tab.dock)&&a.plan)return trial(v,{...a.plan,paint:a.paintTry,skin:a.skinTry});
 return v;
}
export function dockComparison(a,key,value,t,j){
 const c=a.c,show=a.page==='showroom';
 const base=show?a.demo:atShip(a),current=show?base:trialShip(a);
 if(!current)return;
 if(key==='manage'&&+value!==base.id){
  const v=ship(c,+value);
  if(v)return [current,v,v.name];
 }
 if(show){
  if(key==='galleryHull'){
   const v=gallerySister(a,value);
   if(v&&v.id!==base.id)return [base,v,v.name];
  }
  if(key==='showOrigin'&&!a.offer&&ORIGIN_KEYS.includes(value)&&originOf(base).id!==value){
   return [base,{...base,faction:value},ORIGINS[value].name];
  }
  if(key==='slip'&&a.offer?.kind==='berth'&&a.offer.slot!==+value&&!blueprint(c,base.type,+value)){
   return [base,berth(c,base.type,+value),['新造','海试','寄售','纯帆'][+value]];
  }
  if(key==='cycleType'&&!a.offer){
   const types=cycleList(a);
   if(types.length>1)return [base,gallerySample(a,types[mod(types.indexOf(base.type)+Number(value),types.length)])];
  }
  return;
 }
 if(key==='relic'&&['pick','swap'].includes(value)&&Object.hasOwn(RELICS,t)){
  const q=base.relics?.includes(t)?quoteRelic(c,base.id,'',t):quoteRelic(c,base.id,t,j);
  if(q?.preview)return [base,q.preview,(q.key?'试装':'拆下')+RELICS[t].name];
 }
 if(a.tab.dock!=='fit')return;
 if(key==='fitWork'||key==='fitOption'){
  const slot=a.fitSlot,id=key==='fitWork'?value==='standard'?'':value:+value;
  const spec=fitPrice(base,slot,id);
  if(!spec)return;
  const next=swap(current,slot,id,slot?0:a.fitSide);
  if(!invoice(current,next)?.changes.length)return;
  return [current,next,spec.name];
 }
 if(key==='equip')return [base,current,'确认改装'];
 if(key==='resetPlan')return [current,base,'撤回改动'];
 if(key==='original')return [current,original(base),'恢复原装'];
 if(key==='loadPlan'&&base.plans?.[a.planIndex])return [current,trial(base,base.plans[a.planIndex]),'配装图'];
}
const gunName=id=>FITS.battery[id][0].split(' · ')[0];
function gunSummary(s,old=s,side=0){
 const value=(k,t,r,unit,small=false)=>{
  const n=one(t[k]),d=one(n-r[k]);
  return `<span class="${!d?'':(small?-d:d)>0?'good':'bad'}">${n}<i>${unit}</i></span>`;
 };
 const row=f=>{
  const t=viewBank(s,f),r=viewBank(old,f);
  return `<div class="bankRow ${side===f||!side?'faceOn':''}"><span>${BROADSIDES[f+1]} · ${gunName(t.barrel)}</span>${value('range',t,r,'m')}${value('arc',t,r,'°')}${value('bore',t,r,'磅')}${value('reload',t,r,'s',true)}</div>`;
 };
 return `<div class="gunSummary"><div class="bankRow keyRow"><span>两侧火炮</span><span>射程</span><span>半射界</span><span>弹重</span><span>装填</span></div>${row(-1)+row(1)}</div>`;
}
const slotNames=[...SLOT_NAMES,'机座','专装'];
const planNames=['远航','迎战','特遣'];
function planText(v,p){
 const parts=SLOTS.map((_,i)=>fitSpec(v,i,p.fit[i])[0]);
 if(p.starFit!=null&&p.starFit!==p.fit[0])parts[0]='左 '+gunName(p.fit[0])+' · 右 '+gunName(p.starFit);
 if(p.mount)parts.push(REELS[p.mount].name);
 if(p.work)parts.push(INSTRUMENTS[p.work].name);
 const look={...v,paint:p.paint,skin:p.skin};
 parts.push(paintSample(look).name+' · '+finishName(look,LIVERIES[p.skin]));
 return parts.join('\n');
}
function instruments(v,plan,s){
 const list=instrumentList(stats({...plan,work:''})),idx=plan.work||'';
 const selected=list.find(q=>q.id===idx);
 return `<div class="fitList stack instruments">${list.map((p,i)=>{
  const {owned}=fitPrice(v,5,p.id);
  return `<button ${act('fitWork:'+(p.id||'standard'))} class="${idx===p.id?'on':''}">
    <div class="hflex gap"><strong>${p.name}</strong>${p.id===(v.work||'')?flag('已装','good'):owned?flag('船上已有'):''}<small class="push">${p.cool} 秒</small></div>
    <small>${p.combat}</small>
    <div class="row coreCost"><span>${i?'占用 '+p.cargo+' 箱':'原装'}</span><span>${i?'专用配件':'保留货舱'}</span></div>
   </button>`;
 }).join('')}</div>
 <div class="coreNote"><div class="hflex between">${keycap('G')}<strong class="grow">普通技能 · ${selected.action}</strong>${flag('货舱 '+s.cargo+' 箱',s.cargo<stats(v).cargo?'gold':'good')}</div>
 <p class="sub">${selected.note}</p></div>
 ${ribbon('航务技能 · '+s.trait.job,'home')}<p class="sub mt">${s.trait.peace}</p>`;
}
function fitting(a,v){
 const slot=a.fitSlot,idx=a.fitOption,side=slot?0:a.fitSide;
 const now=partAt(v,slot,side),kit=slot===4;
 const plan=a.trialShip(),r=invoice(v,plan),s=stats(plan),base=stats(v);
 const nav=`<div class="actions stretch fitSlots">${slotNames.map((n,i)=>i===4&&!supports(s)?'':btn('slot:'+i,n,'sml '+(i===slot?'active ':'')+(i===5?'gold ':'')+(r.changes.includes(i)?'pending':''),i===5?s.trait.action:fitPrice(v,i,partAt(v,i)).name)).join('')}</div>`;
 if(slot===5&&instrumentList(HULLS[v.type]).length>1)return nav+instruments(v,plan,s);
 if(slot===5)return nav+`<div class="coreDisplay">
   ${traits(s,true,plan,a.c)}
   <div class="mt" data-tip="机座空闲时可装侧锚、烟臼或切索艇。">${flag(supports(s)?'可加装机座配件':'专用机座',supports(s)?'good':'gold')}</div>
   ${note(s)}
 </div>`;
 const list=kit?REELS.map(m=>[m.name,m.summary]):FITS[SLOTS[slot]].map((_,i)=>fitSpec(v,slot,i));
 return nav+`${slot?'':`<div class="actions stretch chooseBank">${BROADSIDES.map((n,i)=>btn('fitSide:'+(i-1),n,'sml '+(side===i-1?'active':''))).join('')}</div>`}
 ${slot===1&&v.drivetrain==='sail'?driveBrief(s):''}
 <div class="fitList stack ${slot?'':'fittedGuns'} ${kit?'fittedReels':''}">${list.map(([name,desc],i)=>{
 const owned=fitPrice(v,slot,i).owned;
 const label=slot||v.starFit==null?i===now?'已装':'':i===v.starFit?'右舷':i===v.fit[0]?'左舷':'';
 const on=i===idx&&(slot||side||plan.starFit==null);
 return `<button ${act('fitOption:'+i)} class="${on?'on':''}">${slot?'':`<i class="gunIcon"><img src="assets/batteries.png" alt="" style="left:${i%2*-100}%;top:${i>1?-100:0}%"></i>`}<div><div class="hflex gap"><strong>${name}</strong>${label?flag(label,'good'):owned?flag('船上已有'):''}${kit&&i?`<small class="push">−${REELS[i].cargo} 箱</small>`:''}</div><small>${desc}</small></div></button>`;
 }).join('')}</div>
 ${kit?`<p class="sub">${REELS[idx].notes}</p>`:slot?statGrid(s,base):gunSummary(s,base,side)}
 ${slot&&!kit?'':`<div class="row bankCost"><span>${!slot?'共用备件　·　两舷各自装填':idx?'冷却 '+REELS[idx].cool+' 秒　·　手动':'不占货舱'}</span><span class="${s.cargo<base.cargo?'bad':''}">货舱 ${s.cargo} 箱</span></div>`}`;
}
function fitControls(a,v){
 const p=a.trialShip(),r=invoice(v,p),is=!r.changed,index=a.planIndex;
 const problem=checkRefit(a.c,v,p,r);
 const caption=r.changes.map(i=>slotNames[i]).concat(r.color?['涂装']:[]).join(' · ');
 return `<div class="orderForm">
 <div class="fitConfirm hflex between">${is?'<span class="sub">当前配装</span>':price(r,a.c)}
 ${btn('equip',is?'已安装':r.owned?'换上这套':'买下并装上','sml primary',problem||'一次装好刚选的配件。买过的配件留在这艘船上，以后能免费换回。\n'+planText(v,p),is||!!problem)}</div>
 ${is?'':`<div class="row fitDiff"><small class="${problem?'bad':'gold'}" ${hint(planText(v,p))}>${problem||'待装　'+caption}</small>${btn('resetPlan','撤回改动','sml ghost')}</div>`}
 <div class="planRow hflex gapSm">
  ${select('planIndex',planNames.map((name,i)=>[i,name+(v.plans?.[i]?'':' · 空')]),index)}
  ${btn('loadPlan','预览','sml',v.plans?.[index]?planText(v,v.plans[index]):'还没存过配装图',!v.plans?.[index])+btn('savePlan','存图','sml','把选好的配件和船漆记在图纸上。只存图，不花钱。')+btn('original','原装','sml','看看刚下水时的配件和船漆。')}
 </div></div>`;
}
const hands=v=>Object.entries(v.shipmates||{}).sort(([,a],[,b])=>b.last-a.last||b.trips-a.trips);
function serviceBook(v){
 if(!v.shipmates)return '';
 return ribbon('历任船长','person')+hands(v).map(([key,s])=>`<article class="serviceEntry">
 <div class="hflex gap"><strong>${captainOf(key).name}</strong><small>第 ${s.first} 天随舰出战</small></div>
 <p>${s.trips} 战　${s.wins} 胜　·　回旗 ${s.orders} 次${s.links.length?'　·　'+s.links.map(k=>BONDS[k].name).join('、'):''}</p>
 ${s.trips>=3?`<q>${shipmateLine(key)}</q>`:''}</article>`).join('');
}
const logBook=(v)=>`<div class="shipHistory">
 <div class="hflex gap mb">${stat('接船日','D'+pad2(v.commission))+stat('折算航程',comma(v.miles)+' 海里')+stat('出战',v.battles+' 次')+stat('战果',v.kills+' 艘')}</div>
 ${v.awards.length?`<div class="actions mb">${v.awards.map(s=>flag(ico('renown',14)+esc(s),'gold')).join('')}</div>`:''}
 ${row('船的来历',esc(v.origin))+row('随队收入',count(v.profit))+row('累计造成伤害',comma(v.dmg))}
 ${deckHands(v,true)}
 ${bill(v,true)}
 <div data-tip="到港可修复磨损和战损，原有漆面成色不变">${row('出海磨损',stateOf(v))+row('养护费加成','+'+percent(fouling(v)))}</div>
 ${note(stats(v))}
 ${serviceBook(v)}
 ${ribbon('随舰记录','book')}
 ${v.history.map(o=>`<div class="obit"><span>D${pad2(o.day)}</span><p>${esc(o.msg)}</p></div>`).join('')}
</div>`;
export function dock(a){
 const c=a.c,v=atShip(a),right=a.tab.dock,filter=a.filterDock;
 mountComparisons(a,(...args)=>dockComparison(a,...args));
 const s=stats(right==='fit'?a.trialShip():v);
 const members=group(c),reserves=c.ships.filter(t=>!c.fleet.includes(t.id)&&!assigned(c,t.id)),commute=c.ships.filter(t=>assigned(c,t.id));
 const repairTotal=sum(members,u=>repairPrice(c,u));
 const lineup=(title,list)=>list.length?`<div class="squadLabel">${title}<span>${list.length}</span></div>${list.map(d=>{
  const i=c.fleet.indexOf(d.id);
  return `<button ${act('manage:'+d.id)} data-berth="${d.id}" class="dockCard ${d.id===v.id?'on':''}">
    ${likeness(d)}<div class="grow"><div class="hflex between"><strong class="ellipsis">${esc(d.name)}</strong>${i<0?'':i===0?ico('flag',17):flag(d.division)}</div><small>${typeName(d)} · ${d.keel?.monogram||HULLS[d.type].role}</small>${gauge(d.health,d.health<.38?'low':'')}</div></button>`
 }).join('')}`:'';
 const cards=[['主队',members],['预备队',reserves],['商运中',commute]].map(([t,l],i)=>filter<0||filter===i?lineup(t,l):'').join('');
 const condition=LIVERIES[a.skinTry].unlock>c.collection.length;
 const guns=right==='fit'&&a.fitSlot===0,reel=right==='fit'&&a.fitSlot===4;
 return `<div class="dockRoom fill">
 <aside class="wharfShips panel stack solid">
  <div class="hflex gap between mb"><h3>我的舰队</h3>${select('filterDock',[[-1,'全部 '+c.ships.length+' 艘'],[0,'主队'],[1,'预备队'],[2,'商运中']],filter)}</div>
  <div class="actions mb">${btn('crew:open:'+v.id,bn('旗舰与船长','person',17),'wide aqua','挑旗舰和船长，约好出海后各船怎么行动')}</div>
  <div class="deckManifest scroll grow" data-scroll="manifest">${cards||empty('这里还没有船','ship')}</div>
  <div class="dockCharges">${row('主队　'+c.fleet.length+' / 12','日养护 '+comma(upkeep(c)))+row('已用舱位',weight(c.cargo)+' / '+capacity(c))}
   <div class="actions">${btn('service:all',repairTotal?'修全队 '+count(repairTotal):'主队完好','sml grow','修好主队里所有的船',!repairTotal)+btn('go:album:yard','造舰','sml gold')}</div>
  </div>
 </aside>
 <div class="berthCenter ${guns||reel?'bench':''}"><div class="dockTitle"><div class="eyebrow">HULL　·　${String(v.id).padStart(4,'0')}</div><h1 class="ellipsis">${esc(v.name)}</h1><span>${shipSize(s)} · ${nativeType(v)} · ${s.role} · ${s.length} 米</span></div>
 ${right==='status'&&!a.inspectSection?hullCanvas(a,v,'yard'):''}
 ${right==='fit'?`<div class="benchTools actions center">${reel?btn('gunInspect',a.fullHull?'机件近景':'全舰预览','sml')+btn('flipReel','看另一侧','sml'):guns?btn('gunInspect',a.fullHull?'炮位近景':'全舰预览','sml')+(a.fullHull?'':iconBtn('sight:-1','prev','上一炮位','sml')+iconBtn('sight:1','next','下一炮位','sml')):''}${btn('trial','试航此方案','aqua sml','不花钱，也不耽误行程')}</div>`:''}
 ${cameraKeys(a)}</div>
 <aside class="wharfDetails solid panel stack">
 <div class="hflex gap between mb"><h3>${typeName(s)}</h3>${realBuilder(v,s)}</div>
 ${tabs('dockTab',dockTabs,right)}
 <div class="scroll grow" data-scroll="dock-${right}-${v.id}">
 ${right==='status'?provision(a,v):right==='relics'?relicRoom(a,v):right==='record'?logBook(v):right==='fit'?fitting(a,v):`
  <p class="sub mb">${isWorkboat(a.trialShip())?'给船舷、帆和主旗挑颜色，保留船身的木纹。':'船身、帆和机件会一起换色。试色不会改变船的性能。'}</p>
  ${tintPick(a)}
  <div class="actions mt">${btn('resetPaint','恢复预览','grow')+btn('applyPaint',condition?'尚未解锁':'应用外观','grow primary','',condition)}</div>`}
 </div>${right==='fit'?fitControls(a,v):''}</aside></div>`;
}
function cameraKeys(a){
 const anch=a.anchor,gun=a.page==='dock'&&a.tab.dock==='fit'&&a.fitSlot===0,reel=a.page==='dock'&&a.tab.dock==='fit'&&a.fitSlot===4&&a.fitOption;
 const v=a.page==='dock'?trialShip(a):a.demo;
 const detail=a.page==='dock'&&(a.tab.dock==='relics'||a.tab.dock==='fit'&&[0,4].includes(a.fitSlot));
 const section=detail?'':sectionControl(a,v);
 return `<div class="cameraKeys">${detail?'':sectionLegend(a,v)}<div class="actions center">${iconBtn('camReset','restart','双击复位 · 拖动旋转 · 右键升降 · 滚轮缩放')+iconBtn('orbit','compass','自动环绕',anch.spin?'active':'')+iconBtn('photo','photo','隐藏界面 · F9')+section+btn('actionPreview',bn(gun?'齐射演示':reel?'机件演示':'机构演示','bolt',18),(gun?anch.drill:reel?anch.reel:anch.active)?'active':'',gun?'看看两侧火炮怎么瞄准、轮流开火和退回复位。':reel?'看看甲板上的装置怎样展开和收起。':'看看船上的装置如何运转。')}</div>
 </div>`;
}
export function showcaseAction(c,k,names=c&&portNames(c)){
 if(!c)return '';
 if(claimable(c,k))return btn('claim:'+k,k in PERMITS?'领取造舰许可':'接收赠舰','primary grow');
 if(!blueprint(c,k))return btn('viewBerth:'+k,sailOrder(c,k)?'看纯帆船':edition(HULLS[k])==='line'?'去船台挑船':'看船价和配件','primary grow');
 if(knows(c,k))return btn('go:album:all','返回舰谱','grow');
 const t=TRAITS[k];
 const location=leadPort(k);
 if(t.source==='works'&&(c.ports[location].built||c.permits.includes(k)))return btn('go:album:yard','去船台','grow');
 if(location!=null&&location!==c.at)return names.has(location)?btn('dest:'+location,'查海图','aqua grow'):'';
 switch(t.source){
  case 'yard':return btn('go:album:yard','去船台','grow');
  case 'wild':return btn('go:operations:survey','当地勘探','aqua grow');
  case 'works':return btn('go:works:project','投资港区','aqua grow');
  case 'prize':return btn('go:operations:hunt','前往截击','aqua grow');
  case 'auction':return btn('go:market:auction','查看拍卖','aqua grow');
  default:return btn('go:album:museum','前往典藏馆','grow');
 }
}
function showcaseOffer(a){
 const v=a.demo,s=stats(v),q=v.keel;
 return `<div class="showroom fill">
  <div class="showroomHead hflex gapLg">${iconBtn('back','left','返回 · Esc','round',26)}${displayTitle(s)}
  <div class="signedName">「${esc(v.name)}」　·　${q.monogram}</div></div>
  <aside class="showroomSheet contract stack paper solid">
   ${selection(a)}
   <div class="scroll grow" data-scroll="offer-${q.monogram}">
   ${builder(v,false)}
   ${keyNumbers(s)}
   ${bill(v,true)}
   ${traits(s,true,v,a.c)}
   <details class="shipSpec"><summary>船体与火炮参数</summary>
   ${statGrid(s,stats(vessel(s.key,0)))}
   ${s.starboard?gunSummary(s):''}
   </details>
   <div class="tint mt">${isWorkboat(v)?'往后想加装轮机，带这艘船去船坞就行。':editionOf(s).stock}</div>
   </div>
   ${offerTerms(a)}
  </aside>
  <div class="exhibitTools">${select('previewWeather',[['','港区光照'],...Object.entries(WEATHER_NAME)],a.anchor.weather)}${cameraKeys(a)}</div>
 </div>`;
}
// Shipyard marks on the exhibition card refer to construction, never allegiance.
const marks={
 common:['#efcf91','M7 23h26l-6 7H13z M19 21V7L9 21z M23 11l6 9h-6z',''],
 court:['#f4ce79','M8 15l7 5 5-10 5 10 7-5-4 11H12z M13 30h14','王庭验船那天，军需官戴着白手套，沿着每一道铆缝摸了过去。'],
 league:['#91e0bc','M20 9v21m-6 0h12M8 14h24M11 14l-5 10h10zM29 14l-5 10h10z','联盟的船匠把第一枚银铢压在龙骨下。老账房每年都来问，利息归谁？'],
 forge:['#ffa372','M7 16h26l-7 7h-4v4l5 3H13l5-3v-4H13zM15 8l2 4m7-5-1 5','赤炉的夜班有个规矩。末一锤敲完，得等海湾对岸的回声响过，才准熄炉。'],
 blackflag:['#f5aaa0','M12 31V9q6-3 12 1t9 0l-4 6 3 6q-6 3-11-1t-9 0','黑旗的船匠不署名。拆开舵轮，里面密密麻麻刻的全是绰号。'],
 survey:['#91d9f2','M20 5l3 12 11 3-11 3-3 12-3-12-11-3 11-3z M10 10l2 2m16 16 2 2M10 30l2-2m16-16 2-2','协会给每艘新船留一页空白海图。归港时，船匠最先问的总是那一页。'],
 harbor:['#bfc1ff','M8 25V12h5v13m14 0V12h5v13M13 21q7-13 14 0M7 29q3-3 6 0t7 0 7 0 6 0','港邦的孩子把身高刻在船台柱上。有人从第一道刻痕等到下水，正好够高去拉钟。']
};
function stampOf(id){
 const [color,d]=marks[id];
 return `<svg aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="${color}" stroke-linejoin="round" stroke-linecap="round"><circle cx="20" cy="20" r="19" opacity=".55"/><path stroke-width="1.8" d="${d}"/></svg>`;
}
function realBuilder(v,s){
 const {id,name}=originOf(v);
 return `<span class="realBuilder" ${hint('建造来历 · '+name+'\n舰型系列 · '+FAMILIES[s.trait.family])}>${stampOf(id)}${name}</span>`;
}
function builder(v,browse,arrows=browse){
 const {id,name,trade}=originOf(v),i=ORIGIN_KEYS.indexOf(id);
 const arrow=(d,icon,title)=>iconBtn('showOrigin:'+ORIGIN_KEYS[mod(i+d,ORIGIN_KEYS.length)],icon,title,'round',17);
 return `<div class="yardMark" ${hint(trade||'')}>${stampOf(id)}<div><small>${browse?'建造来历 · 预览':'建造来历'}</small><h3>${name}</h3></div>
 ${arrows?arrow(-1,'prev','上一种来历')+arrow(1,'next','下一种来历'):''}</div>`;
}
function comparisonRig(s,source,sisters){
 if(!source)return '';
 const rig=`<span class="rigLabel">试航配置</span><b class="ellipsis">${esc(source.name)}</b><span>${driveNames[s.drive]}</span>`;
 if(sisters.length===1)return `<div class="galleryRig"><div class="rigName">${rig}</div></div>`;
 const list=sisters.map(v=>`<button ${act('galleryHull:'+v.id)} ${hint('按「'+v.name+'」的实际来历和配件重新预览')} ${v.id===source.id?'aria-current="true"':''}>
  <b class="ellipsis">${esc(v.name)}</b><span>${originOf(v).name}</span><strong>${driveNames[driveOf(v,HULLS[v.type])]}</strong>
 </button>`).join('');
 return `<details class="galleryRig"><summary class="rigName">${rig}<small>换船 ${ico('down',14)}</small></summary>
 <div class="rigList scroll" aria-label="选同型实船作为试航配置">${list}</div></details>`;
}
function compareYards(v,s){
 const o=originOf(v);
 return `<p class="rigNote">只换建造来历，保留动力和配件。</p><div class="yardCompare">
 <div><span>建造来历</span><span>${s.drive==='sail'?'帆速':'航速'} / 节</span><span>货舱</span><span>耐久</span></div>
 ${ORIGIN_KEYS.map(id=>{
   const r=stats({...v,faction:id});
   return `<button ${act('showOrigin:'+id)} aria-pressed="${o.id===id}" ${hint(ORIGINS[id].trade||'')}><span>${stampOf(id)}${ORIGINS[id].name}</span><b>${one(r.speed*1.943844)}</b><b>${r.cargo}</b><b>${r.hp}</b></button>`;
 }).join('')}</div>
 ${o.trade?`<p class="yardTrade">${esc(o.trade)}</p>`:''}
 <details class="shipSpec"><summary>全部参数 · 对照通用船型</summary>${statGrid(s,stats({...v,faction:'common'}))}</details>`;
}
export function showroom(a){
 if(!canExhibit(a,a.demo.type,a.offer))return `<div class="paper lockedGallery">${leadCard(a.c,a.demo.type)}<div class="actions">${btn('back','返回')+btn('track:'+a.demo.type,'追踪','aqua')}</div></div>`;
 mountComparisons(a,(...args)=>dockComparison(a,...args));
 if(a.offer)return showcaseOffer(a);
 const v=a.demo,s=stats(v),c=a.c,k=v.type,n=s.trait;
 const owned=c&&knows(c,k);
 const choices=cycleList(a);
 const names=c&&portNames(c);
 const how=c?(sister(c,k)&&blueprint(c,k)||hullLead(c,k,names)):SOURCES[n.source];
 const id=originOf(v).id,sisters=c?.ships.filter(d=>d.type===k)||[];
 const matches=sisters.filter(d=>originOf(d).id===id);
 const source=sisters.find(d=>d.id===v.id);
 const own=matches.find(d=>d.id===v.id)||matches.find(d=>d.id===a.focus)||matches[0];
 const separate=!!(source&&own&&source.id!==own.id);
 const others=!own&&sisters.length?`<div class="actions mt">${[...new Set(sisters.map(d=>originOf(d).id))].map(key=>btn('showOrigin:'+key,ORIGINS[key].name,'sml','预览已有来历')).join('')}</div>`:'';
 return `<div class="showroom gallery fill">
 <div class="showroomHead hflex gapLg">${iconBtn('back','left','返回 · Esc','round',26)}${displayTitle(s,shipSize(s))}</div>
 <aside class="showroomSheet stack paper solid">
  ${builder(v,true,a.showTab!=='compare')}
  ${tabs('showTab',[['overview','概览'],['compare','比较'],['colors','试色'],['memo','手记']],a.showTab)}
  ${comparisonRig(s,source,sisters)}
  <div class="scroll grow" data-scroll="show-${k}-${a.showTab}">
   ${a.showTab==='colors'?tintPick(a,true):a.showTab==='compare'?compareYards(v,s):a.showTab==='memo'?`
     ${row('设计地',hullHeritage(v)?.coast+' · '+hullHeritage(v)?.port)}<p class="sub">${esc(hullHeritage(v)?.story)}</p>
     ${row("舰型系列",FAMILIES[n.family])}${note(s)}${traits(s,true,v,c)}
     ${ribbon('舰身与舷炮','hull')}${row('全长 / 船宽',s.length+' m　·　'+s.beam+' m')+row('炮廊',s.rows+' 层　双舷各 '+s.guns+' 门')+row('抢修 / 烟幕',s.kits+'　/　'+s.smokes)}
     ${s.info===n.combat?'':`<p class="sub mt">${s.info}</p>`}
     ${own?btn('manage:'+own.id,'查看「'+esc(own.name)+'」','wide aqua mt'):others?'<small>同型实舰</small>'+others:''}`:`
    <div class="yardStory"><small>${id==='common'?'船匠手记':'船厂轶事'}</small><p>${marks[id][2]||shipNote(s)}</p></div>
    <div class="yardStats">${keyNumbers(s)}</div>
    ${traits(s,true,v,c)}
    <div class="yardLead"><small>${editionOf(s).name} · ${separate?'同来历实船':own?'已拥有':others?'仅有其他来历':owned?'舰型已收录 · 暂无实船':'获取途径'}</small>${others||'<p>'+(own?'「'+esc(own.name)+'」 · '+originOf(own).name+' · '+driveNames[stats(own).drive]:esc(how))+'</p>'}
     ${separate?btn('galleryHull:'+own.id,'换看这艘实船','sml mt','改用「'+own.name+'」的实际配装试航'):''}</div>
    ${c&&!sisters.length&&!blueprint(c,k)?`<div class="row mt"><span class="sub">${sailOrder(c,k)?'纯帆船价':'新造参考价'}</span>${price(hullQuote(c,k),c)}</div>`:''}`}
  </div>
  <div class="showAction actions">
   ${c?(own?btn('manage:'+own.id,'船坞','',source?'在船坞查看「'+own.name+'」 · '+driveNames[stats(own).drive]:''):owned?'':btn('track:'+k,c.track===k?'取消追踪':'追踪',c.track===k?'active':''))+showcaseAction(c,k,names):btn('back',a.fromShow==='scenario'?'返回演练':'返回','grow')}
   ${btn('trial','试航','aqua',source?'采用「'+source.name+'」的'+driveNames[s.drive]+'配装 · '+originOf(v).name:'试打一场，不会损伤你自己的船。')}
  </div>
 </aside>
 ${choices.length>1?`<div class="exhibitScroll hflex gap">${iconBtn('cycleType:-1','prev','上一型 · ←','round')}<span>${pad2(choices.indexOf(k)+1)}　/　${choices.length}</span>${iconBtn('cycleType:1','next','下一型 · →','round')}</div>`:''}
 <div class="exhibitTools">${select('previewWeather',[['','港区光照'],...Object.entries(WEATHER_NAME)],a.anchor.weather)}${cameraKeys(a)}</div>
 </div>`;
}
function counterQuote(c,k,ports){
 const price=bulkPrice(c,k);
 if(ports.size<2)return '';
 const offers=Array.from(ports,([at,name])=>({name,price:bulkPrice({at},k)}));
 const best=Math.min(...offers.map(v=>v.price)),low=offers.filter(v=>v.price===best);
 if(low.length===offers.length)return '<p class="sub">图上各港同价。</p>';
 const gap=price===best?'':'，比本港每份便宜 '+comma(price-best)+' 银铢';
 return `<p class="sub">已知港口最低价　${low.map(v=>v.name).join('、')} · ${comma(best)} 银铢${gap}</p>`;
}
export function materialsCard(a){
 const c=a.c,names=portNames(c);
 return `<h2>船材柜台</h2><p class="sub">${names.get(c.at)}现货　·　备齐原料也能在工坊制作。</p>
 ${['steel','cores'].map(k=>`${ribbon(nameOf(k),'workspace',flag('持有 '+c[k]))}
 ${counterQuote(c,k,names)}
 <div class="row"><span>${count(bulkPrice(c,k),'credits',true)} / 份</span><div class="actions" style="margin:0">${[1,3,5,10].map(n=>btn('matBuy:'+k+':'+n,'购 '+n,'sml','合计 '+comma(bulkPrice(c,k)*n)+' 银铢',c.credits<n*bulkPrice(c,k))).join('')}</div></div>`).join('')}
 <div class="actions">${count(c.credits,'credits',true)+btn('go:works','查看工坊')+btn('back','完成','primary')}</div>`;
}
export function welcomeCard(a,v){
 const s=stats(v),inFleet=a.c.fleet.includes(v.id);
 const fresh=a.c.ships.filter(q=>q.type===v.type).length===1;
 return `<div class="welcomeHead center">
 <div class="eyebrow">${realBuilder(v,s)}　·　${a.c.collection.length} / ${TYPES.length}</div>
 <h1>${v.origin==='海事拍卖'?'落槌入藏':fresh?'新船到港':'又一艘新船下水'}　·　${typeName(s)}</h1>
 </div><div class="welcomePic">${likeness(v,true)}</div>
 <div class="hflex center gap">${flag(v.origin,'gold')}<h3>「${esc(v.name)}」</h3>${flag(inFleet?'已编入主队':'预备队待命','good')}</div>
 ${saleTag(v)}<p class="sub mt center">${esc(shipNote(s))}</p>
 <div class="actions stretch">${btn('back','收下舰契')+btn('manage:'+v.id,bn('查看新舰','eye'),'primary')}</div>`;
}

export function dockAction(a,key,value,t){
 const c=a.c,v=c?atShip(a):null,show=a.page==='showroom',preview=a.anchor;
 const refresh=()=>a.render();
 const closeSection=()=>{
  if(preview?.item?.section)showSection(preview.item,false);
  a.inspectSection='';
 };
 if(show&&['trial','cycleType','galleryHull','showOrigin','showTab','tryPaint','trySkin','photo','hullSection'].includes(key)
  &&!canExhibit(a,a.demo?.type,a.offer))return true;
 switch(key){
  case 'hullSection':{
   const boat=show?a.demo:a.page==='dock'?trialShip(a):a.previewHull;
   if(!hasSection(boat))break;
   if(a.inspectSection===a.page)closeSection();
   else a.inspectSection=a.page;
   refresh();break;
  }
  case 'yardRefit':{
   const boat=ship(c,+value);if(!boat)break;
   a.filterDock=-1;resetTrial(a,boat);a.go('dock','fit');break;
  }
  case 'manage':{
   const vessel=ship(c,+value);if(!vessel)break;
   a.filterDock=-1;resetTrial(a,vessel);
   if(a.page==='dock'&&a.tab.dock==='fit')a.fitOption=vessel.fit[a.fitSlot];
   a.go('dock',a.page==='dock'?a.tab.dock:'status');
   document.querySelector('[data-berth="'+vessel.id+'"]')?.scrollIntoView({block:'nearest'});break;
  }
  case 'dockTab':closeSection();a.tab.dock=value;refresh();break;
  case 'slip':if(show&&a.offer?.kind==='berth')inspectOffer(a,a.demo.type,'berth',+value);break;
  case 'viewBerth':inspectOffer(a,value,'berth');break;
  case 'viewSale':inspectOffer(a,null,'sale',+value);break;
  case 'viewNext':inspectOffer(a,null,'next',+value);break;
  case 'viewType':
   a.exhibit(value);break;
  case 'galleryHull':{
   const item=gallerySister(a,value);
   if(item){a.demo=structuredClone(item);preview.active=false;refresh()}
   break;
  }
  case 'showOrigin':
   if(show&&!a.offer&&ORIGIN_KEYS.includes(value)){a.demo={...a.demo,faction:value};refresh()}
   break;
  case 'showTab':a.showTab=value;refresh();break;
  case 'cycleType':{
   if(!show||a.offer)break;
   const choices=cycleList(a);
   if(choices.length>1)a.exhibit(choices[mod(choices.indexOf(a.demo.type)+Number(value),choices.length)]);
   break;
  }
  case 'trial':if(show||a.page==='dock')a.tryBattle(show?a.demo:a.trialShip());break;
  case 'prevShip':{
   const f=c.fleet,i=f.indexOf(v.id);
   resetTrial(a,ship(c,f[mod(i+Number(value),f.length)]));refresh();break;
  }
  case 'photo':
   preview.photo=!preview.photo;
   if(preview.photo)document.getElementById('notices')?.replaceChildren();
   refresh();break;
  case 'camReset':preview.reset();refresh();break;
  case 'orbit':preview.spin=!preview.spin;refresh();break;
  case 'actionPreview':
   closeSection();
   if(a.page==='dock'&&a.tab.dock==='fit'&&a.fitSlot===0)preview.drill=!preview.drill;
   else if(a.page==='dock'&&a.tab.dock==='fit'&&a.fitSlot===4&&a.fitOption){preview.reel=!preview.reel;preview.reelStart=preview.t}
   else preview.active=!preview.active;
   refresh();break;
  case 'slot':closeSection();a.fitSlot=+value;a.fitOption=partAt(a.plan,a.fitSlot,a.fitSide);preview.reelStart=preview.t;refresh();break;
  case 'flipReel':a.reelSide=-(a.reelSide||1);preview.faceBattery(a.reelSide);refresh();break;
  case 'fitSide':a.fitSide=+value;a.fitOption=partAt(a.plan,0,a.fitSide);preview.faceBattery(a.fitSide||1);refresh();break;
  case 'gunInspect':a.fullHull=!a.fullHull;refresh();break;
  case 'sight':a.sightBay+=Number(value);refresh();break;
  case 'fitWork':{
   const id=value==='standard'?'':value;
   if(a.fitSlot!==5||!fitPrice(v,5,id))return;
   a.fitOption=id;a.plan=planOf(swap(a.plan,5,id));
   refresh();break;
  }
  case 'fitOption':
   a.fitOption=+value;a.plan=planOf(swap(a.plan,a.fitSlot,a.fitOption,a.fitSlot?0:a.fitSide));
   preview.reelStart=preview.t;refresh();break;
  case 'savePlan':{
   const index=a.planIndex,old=v.plans?.[index],p=a.trialShip();
   const store=()=>a.run(()=>savePlan(v,index,p),'已保存「'+planNames[index]+'」配装图');
   if(old)a.confirm('覆盖「'+planNames[index]+'」配装图',`<p class="dialogText">只改这张图纸，不会动船上的配件。</p><div class="tint mt">${planText(v,p).split('\n').join('　·　')}</div>`,store,'覆盖');
   else store();
   break;
  }
  case 'loadPlan':stage(a,v.plans[a.planIndex]);refresh();break;
  case 'original':stage(a,original(v));refresh();break;
  case 'resetPlan':stage(a,v);refresh();break;
  case 'equip':
   a.run(()=>refit(c,v,a.trialShip()),'配件已装好');break;
  case 'tryPaint':{
   const paint=+value;
   if(show&&a.offer||!Number.isInteger(paint)||!PAINTS[paint])break;
   const factory=previewPaint(show?a.demo:v,paint).yard;
   if(show)a.demo={...a.demo,paint,skin:factory?0:a.demo.skin};
   else {a.paintTry=paint;if(factory)a.skinTry=0}
   refresh();break;
  }
  case 'trySkin':if(show){if(a.offer)break;a.demo={...a.demo,skin:+value}}else a.skinTry=+value;refresh();break;
  case 'resetPaint':a.paintTry=v.paint;a.skinTry=v.skin;refresh();break;
  case 'applyPaint':a.run(()=>repaint(c,v,a.paintTry,a.skinTry),'已换好外观');break;
  case 'rename':a.rename=v.name;a.show('rename');break;
  case 'named':
   if(!a.rename.trim())return a.say('请输入舰名',true);
   a.run(()=>{const n=a.rename.trim().slice(0,14);if(v.name!==n)stamp(c,v,'「'+v.name+'」更名为「'+n+'」');v.name=n},'已更新舰名',()=>a.back());break;
  case 'service':
   a.run(()=>service(c,value==='all'?c.fleet:[+value]),'船修好了');break;
  case 'roster':a.run(()=>roster(c,+value,t),'已调整编队');break;
  case 'division':a.run(()=>{v.division=+value},'已编入第 '+value+' 分队');break;
  case 'autoForge':a.run(()=>{c.autoForge=!c.autoForge});break;
  case 'orderHull':{
   const k=value,offer=a.offer;
   if(offer?.kind!=='berth'||offer.v?.type!==k)return a.say('请先去船台验船。',true);
   const {slot,v}=offer,seal=v.keel.stamp,err=blueprint(c,k,slot);
   if(err)return a.say(err,true);
   const p=hullQuote(c,k,slot),s=stats(v),short=shortage(c,p),build=slot===0||slot===SAIL_SLIP;
   a.confirm((build?'建造':'买下')+'「'+typeName(s)+'」',`<div class="shipOrder hflex gapLg">${likeness(v,true)}<div class="grow"><h3>${s.role}</h3><p class="sub mt mb">${esc(v.name)+' · '+v.keel.monogram}</p>${price(p,c)}</div></div>
     ${short?`<div class="tint mt bad">还缺 ${short}　${btn('material','采购船材','sml')}</div>`:'<div class="sub mt">船造好就能接走。主队满了，新船会留在预备队。</div>'}`,
     ()=>a.run(()=>commission(c,k,slot,seal),'',()=>{a.offer=null;a.go('album','yard')}),short?'物资不足':build?'确认建造':'确认接收',!!short);break;
  }
  case 'material':a.show('materials');break;
  case 'matBuy':a.run(()=>materials(c,value,+t),'已采购 '+t+' 份'+nameOf(value),null,'money');break;
  case 'claim':if(a.modal?.kind==='confirm')a.back();a.run(()=>claim(c,value),value in PERMITS?'已获造舰许可':'');break;
  case 'track':a.run(()=>trackHull(c,value),c.track===value?'已取消追踪':'已追踪 · '+typeName(value));break;
  default:return false;
 }
 return true;
}
