import {esc,percent} from '../math.js';
import {TACTICS,STANDING,captainOf,CAPTAINS,watchBook,watchAt,inPort,recruit,assignCaptain,setCommand,nextCaptain} from '../game/captains.js';
import {captainLead} from '../game/captainLeads.js';
import {crewLine} from '../game/crewVoices.js';
import {shipmateLine} from '../game/shipmates.js';
import {quaysideTalk} from '../game/quayside.js';
import {RUMORS} from '../game/captainStories.js';
import {resetTrial} from './dock.js';
import {BONDS,availableBonds,covering,smokeTender} from '../game/bonds.js';
import {roster,ship,group} from '../game/company.js';
import {typeName} from '../game/shipNames.js';
import {captainTarget} from '../game/sightings.js';
import {likeness} from './portraits.js';
import {order} from '../sim/battle.js';
import {flagshipId,addressees,secondsLeft,signalLine} from '../sim/officers.js';
import {wingFormName} from './wingPanel.js';
import {signalBoard,boardAction} from './signalBoard.js';
import {contactName,contactRange,battleStatus} from './battleIntel.js';
import {intelLevel} from '../sim/battleIntel.js';
import {active,live,spotted} from '../sim/world.js';
import {battleLink,crewFor} from './bondNotes.js';
import {signalPreview} from './signalPreview.js';
import {lessonPennant} from './navalLesson.js';
import {ico,btn,keycap,act,flag,bn,ribbon,portName,gauge,select} from './kit.js';

import {showStations} from './stationBoard.js';
import {likenessOf} from './marinerArt.js';
const heading=(title,sub)=>`<header class="watchTitle"><h2>${title}</h2>${sub?'<p>'+sub+'</p>':''}</header>`;
const preference={screen:'旗舰近敌',weak:'受损敌舰',near:'近敌',arc:'舷炮射界内'};
const info=p=>`<div class="watchTraits">
 <span>折返<b>${p.leash} 米</b></span><span>避险<b>舰体低于 ${percent(p.withdraw)}</b></span><span>认旗<b>${+p.reply.toFixed(2)} 秒</b></span>
 </div><p class="marinerNote">优先 · ${preference[p.preference]||p.trait}${p.leash>318?'　护卫折返 318 米':''}</p>`;
const home=(c,id)=>c.fleet.includes(+id)?+id:c.fleet[1]||c.fleet[0];
const enlistLabel=(p,c)=>watchBook(c).names.includes(p.key)?'已签约':p.ready(c)?p.rare?'可相见':'可签约':'线索';
const holder=(c,key)=>key&&c.fleet.slice(1).find(id=>watchAt(c,id).captain===key);
// Reserve the last characters for the individual keel or number in a family
// of ships. Keep the complete, escaped name in the accessible button text.
function fleetName(name){
 const chars=Array.from(name);
 if(chars.length<=6)return esc(name);
 return `<i class="nameStem">${esc(chars.slice(0,-3).join(''))}</i><i class="nameEnd">${esc(chars.slice(-3).join(''))}</i>`;
}
function shipButton(c,v,id){
 const f=v.id===c.fleet[0],post=watchAt(c,v.id),p=captainOf(post.captain);
 return `<button type="button" class="dutyRow ${v.id===id?'on':''}" ${act('crew:ship:'+v.id)} title="${esc(v.name)}">${f?likeness(v):likenessOf(p)}
 <span><b class="dutyName">${fleetName(v.name)}</b><small>${f?'旗舰':p.name+' · '+v.division+' 队 · '+TACTICS[post.tactic].short}</small></span>${ico('next',17)}</button>`;
}
// A greeting is available on signing. The ship-specific memories still
// require three trips on that particular vessel.
const greeting=key=>crewLine(key,'port');
function staff(a,arg){
 const c=a.c,id=home(c,arg?.id??arg),v=ship(c,id),f=id===c.fleet[0],b=watchBook(c);
 const post=watchAt(c,id),p=captainOf(post.captain),next=nextCaptain(c);
 const remark=p.key&&(v.shipmates?.[p.key]?.trips>=3?shipmateLine(p.key):greeting(p.key));
 const ships=group(c),bonds=availableBonds(ships,s=>watchAt(c,s.id).captain);
 return heading('旗舰与船长',ships.length+' 艘　·　'+b.names.length+' 位签约船长')+
 `<div class="watchColumns grow">
 <aside class="watchList"><div class="scroll grow" data-scroll="staff-crew">${ships.map(u=>shipButton(c,u,id)).join('')}</div>
 ${btn('station:open:'+id,bn('航行阵位','flag',17),'wide')}
 ${btn('crew:book:'+id,bn('船长名册','book',18)+(next?' · 可相见':''),'wide '+(next?'aqua':''))}
 </aside>
 <section class="scroll" data-scroll="staff-${id}">
 <div class="watchStrip"><h3>${esc(v.name)}</h3>${flag(typeName(v),'gold')}
 ${f?flag('旗舰','good'):btn('crew:flag:'+id,bn('设为旗舰','flag',16),'sml push','船长和常令转至原旗舰')}</div>
 ${f?`<div class="captainShipArt">${likeness(v,true)}</div>`:`
 <div class="staffCard">
 ${likenessOf(p,true)}
 <div><div class="watchStrip"><h3>${p.name}</h3>${flag(p.trait,p.rare?'gold':'')}</div>
 ${info(p)}
 ${remark?`<q data-speaker="${esc(p.key)}" data-voice-key="staff-${id}-${esc(p.key)}">${esc(remark)}</q>`:''}
 <div class="actions mt">${btn('crew:book:'+id,'选择船长','aqua')+(p.key?btn('crew:profile:'+p.key+':'+id,'档案','sml')+btn('crew:mate:'+id,'大副代班','sml ghost'):'')}</div>
 </div></div>
 <div class="watchStrip"><b>所属分队</b>${[1,2,3,4].map(n=>btn('crew:division:'+id+':'+n,n+' 队','sml '+(v.division===n?'aqua':''))).join('')}</div>
 ${ribbon('出港常令','flag')}
 <div class="standingChoices">${STANDING.map(k=>btn('crew:duty:'+id+':'+k,bn(TACTICS[k].name,TACTICS[k].icon,17),k===post.tactic?'active':'' )).join('')}</div>`}
 ${b.manual?'<p class="tint">手动指挥 · 常令与协作暂停</p>':''}
 </section></div>
 <footer class="watchFoot">
 ${btn('crew:mode',b.manual?'全舰手动 ⇄':'旗舰委任 ⇄','sml ghost',b.manual?'旗舰委任':'全舰手动')}
 ${btn('crew:bonds',bn('舰队协作 '+bonds.length,'chain',17),'sml')+btn('crew:fit:'+id,'珍藏配件','sml')}
 ${btn('back','完成','primary push')}</footer>`;
}
function book(a,arg){
 const c=a.c,id=home(c,arg.id),rare=arg.kind!=='ordinary',known=watchBook(c).names;
 const list=Object.values(CAPTAINS).filter(p=>p.rare===rare);
 const count=list.filter(p=>known.includes(p.key)).length;
 return heading('船长名册',id===c.fleet[0]?'旗舰':'任职舰　'+esc(ship(c,id).name))+
 `<div class="watchStrip rosterTabs">${btn('crew:catalog:rare','传奇船长',rare?'active':'')+btn('crew:catalog:ordinary','港口船长',rare?'':'active')}
 <span class="push">${rare?'相遇':'签约'}　${count} / ${list.length}</span></div>
 <div class="scroll grow" data-scroll="captains-${rare}"><div class="marinerShelf ${rare?'':'common'}">${list.map(p=>{
  const owner=holder(c,p.key),state=enlistLabel(p,c),available=!known.includes(p.key)&&p.ready(c);
  return `<button class="marinerCard ${available?'waiting':owner?'posted':''}" ${act('crew:profile:'+p.key+':'+id)} aria-label="${p.name} · ${state}">
   ${likenessOf(p,true)}
   <span><b>${p.name}</b><small>${owner?(owner===id?'本舰任职':'在舰')+' · '+p.trait:state+' · '+p.trait}</small></span>
  </button>`;
 }).join('')}</div></div>
 <footer class="watchFoot">${btn('back','返回','push')}</footer>`;
}
const portraitsOf=p=>Object.values(CAPTAINS).filter(q=>q.rare===p.rare);
function portrait(a,{key}){
 const p=captainOf(key),list=portraitsOf(p);
 const index=list.indexOf(p);
 return `<div class="portraitGallery">
 <button ${act('crew:leaf:-1')} aria-label="上一个船长" class="leaf">${ico('prev',30)}</button>
 ${likenessOf(p,true)}
 <button ${act('crew:leaf:1')} aria-label="下一个船长" class="leaf">${ico('next',30)}</button>
 </div>
 <footer class="watchFoot">
 <span class="sub">${index+1} / ${list.length}</span>
 <h2>${p.name}</h2>
 ${btn('crew:inspect','查看档案','sml')+btn('back','返回','sml')}
 </footer>`;
}
// When the reply is acted out, only the words in quotation marks get
// the captain's voice. An action like turning back for a lens cap is silent.
function response(key,answer){
 const ending=esc(answer.ending).replace(/「([^」]+)」/,(_,words)=>
  `<span data-speaker="${esc(key)}" data-voice-key="reply-${key}-${answer.order}">「${words}」</span>`);
 return `<p class="watchReply">你　${answer.answer}</p><p class="watchStory">${ending}</p>`;
}
// One optional question in the existing profile. Keep the player's words
// silent and leave both the standing order and the recruitment answer alone.
function harbourTalk(c,arg,known,past=null){
 const {key}=arg,story=past?shipmateLine(key):greeting(key);
 if(!story)return '';
 const turn=past?String(past.id):'port';
 const chat=known&&inPort(c)&&quaysideTalk(key,!!past);
 const asked=chat&&arg.chat===turn;
 const voice=asked?'':`data-speaker="${esc(key)}" data-voice-key="${past?'mate-'+turn:'captain'}-${esc(key)}"`;
 const start=past?`<q ${voice}>${esc(story)}</q>`:`<p class="watchQuote" ${voice}>「${esc(story)}」</p>`;
 if(!chat)return start;
  return start+btn('crew:chat:'+key+':'+turn,(asked?'你　':'<i></i>')+esc(chat.ask),
   'sml quayQuestion','',false,'aria-expanded="'+!!asked+'"')+
  (asked?`<p class="watchQuote quayAnswer" data-speaker="${esc(key)}" data-voice-key="chat-${key}-${turn}">「${esc(chat.say)}」</p>`:'');
}
function profile(a,arg){
 if(!Object.hasOwn(CAPTAINS,arg?.key))return '';
 const {key}=arg,c=a.c,id=home(c,arg.id),p=captainOf(key),b=watchBook(c),owner=holder(c,key),s=p.story;
 const known=b.names.includes(key),record=b.meetings[key],ready=p.ready(c),answer=record&&s.choices[record.reply];
 const canAssign=id!==c.fleet[0]&&known&&owner!==id;
 const suited=v=>covering(v,key)?BONDS.cover:smokeTender(v,key)?BONDS.smoke:null;
 const seats=known?group(c).slice(1).map(v=>[v.id,v.id+' 号　'+v.name+' · '+(owner===v.id?'在任':suited(v)?.name||typeName(v))]):[];
 if(seats.length&&id===c.fleet[0])seats.unshift([id,'未选僚舰']);
 const pair=canAssign&&suited(ship(c,id));
 const hint=captainLead(c,key);
 const career=c.ships.filter(v=>v.shipmates?.[key]);
 const past=career.find(v=>v.id===id)||career.sort((a,b)=>b.shipmates[key].trips-a.shipmates[key].trips)[0];
 const sailed=past?.shipmates[key];
 const pick=arg.order||answer?.order||watchAt(c,id).tactic;
 const assigned=owner&&ship(c,owner),old=captainOf(watchAt(c,id).captain);
 const fresh=known&&answer&&arg.signed===key;
 const log=s?`<p class="watchStory">${s.scene}</p><p class="watchQuote" ${known?'':`data-speaker="${esc(key)}" data-voice-key="captain-${esc(key)}"`}>「${s.line}」</p>`:'';
 const notes=`<p class="marinerNote">${p.bio}</p>${info(p)}`;
 return `<div class="profileRoom grow"><button type="button" ${act('crew:portrait:'+key)} class="inspectPoster" aria-label="${p.name}全身像">${likenessOf(p,true)}<span>${ico('photo',16)} 全幅</span></button><div class="scroll" data-scroll="bio-${key}-${known}">
 <div class="eyebrow">${p.rare?'传奇船长　/　'+(record?'第 '+record.day+' 天 · '+portName(record.at):'相遇手记'):'港口船长'}</div>
 <div class="watchStrip mt"><h2>${p.name}</h2>${flag(p.trait,'gold')}${flag(assigned?esc(assigned.name)+' · 在任':enlistLabel(p,c),ready?'good':'')}</div>
 ${fresh?response(key,answer):(!s||known)&&!(sailed?.trips>=3)?harbourTalk(c,arg,known):''}
 ${s&&!known?ribbon(s.title,'story'):''}
 ${s&&!ready&&!known?`<p class="watchStory">${RUMORS[key]}</p>
 <div class="leadSlip"><b>${ico('compass',19)}　相遇线索</b><p>${p.need}</p>
 ${hint?.progress?`<small>${hint.progress}</small>`:''}</div>`:''}
 ${s&&ready&&!known?`${log}
 ${s.choices.map((q,n)=>btn('crew:meet:'+key+':'+n,`<span>${q.answer}</span><small>${TACTICS[q.order].short}</small>`,'answerDuty wide')).join('')}`:''}
 ${canAssign?`${ribbon('派往「'+esc(ship(c,id).name)+'」','flag')}
 <div class="standingChoices">${STANDING.map(k=>btn('crew:promise:'+k,TACTICS[k].name,'sml '+(pick===k?'active':''))).join('')}</div>
 ${assigned?`<p class="marinerNote">${old.key?old.name+' → 「'+esc(assigned.name)+'」':'「'+esc(assigned.name)+'」 · 大副代班'}</p>`:''}
 ${pair?`<p class="marinerNote"><b class="gold">${pair.name}</b> · ${pick==='guard'?'护卫已选':'需护卫令'}</p>`:''}`:''}
 ${sailed?`<div class="serviceEntry">
  <strong>${past.id===id?'同舰经历':'曾经掌舵'} · ${esc(past.name)}</strong>
  <p>第 ${sailed.first} 天初次同船　·　${sailed.trips} 战 ${sailed.wins} 胜　·　回旗 ${sailed.orders} 次</p>
  ${sailed.trips>=3?harbourTalk(c,arg,known,past):''}
 </div>`:''}
 ${s&&!known?`<details class="officerLeaf"><summary>船长档案</summary>${notes}</details>`:notes}
 ${s&&known?`<details class="officerLeaf"><summary>初次见面　·　${s.title}</summary>${log}
 <p class="watchReply">你　${answer.answer}</p><p class="watchStory">${answer.ending}</p></details>`:''}
 ${known&&id===c.fleet[0]&&!seats.length?`<p class="tint mt">暂无僚舰</p>`:''}
 </div></div>
 <footer class="watchFoot">${btn('back','返回')}
 ${seats.length?`<label class="berthPicker">任职舰 ${select('crewBerth',seats,id)}</label>`:''}
 ${hint?btn(hint.action||'crew:trace:'+key,bn(hint.title,hint.target?'compass':'next',16),'aqua push'):''}
 ${!known&&!p.rare?btn('crew:meet:'+key,'签约入队','primary push'):canAssign?btn('crew:assign:'+key+':'+pick,assigned?'确认调任':'任命为船长','primary push'):owner===id?flag('现任本舰船长','good'):''}</footer>`;
}
// Label the trigger and the consequence separately. Live receipts and
// personnel still come from battleLink / crewFor, never from this table.
const bondTerms={
 echo:['隔烟传令 · 360 米','共鸣收令舰 · 可中转 1 次 · 礁石阻隔','春分、花火、招潮、潜钟、旋壳、蜂房、飞鳐、鲸歌、负山或回声帆骨'],
 light:['保留灯号 7 秒','引航灯 + 浮灯、苍鹭、陀螺、剪风或花火 · 可同舰','集火失联 · 追击上限 +40 米 · 超界等候'],
 prize:['接舷避射 · 集火除外','鲸钩或负山距可见目标 ≤ 380 米','敌舰舰体 <54% 或水手 <61% 或士气 <51% · 在途炮弹仍有风险'],
 shelter:['重伤归队 · 救护半径 420 米','春分、迁城、砗磲或白鹈 · 舰体 >32%','救护船未避险 · 航路无礁'],
 cover:['护卫 · 接防伤舰','林澄或米拉 + 雨燕、鸢尾、信风、飞鳐、守夜人或阵风','护卫距伤舰 <285 米 · 可见敌舰距伤舰 <210 米、距旗舰 ≤ 353 米'],
 smoke:['护卫 · 每轮抢修至多 1 罐烟幕','朱萤或雷米 + 山岚、守夜人或浓烟发生器','距旗舰 ≤ 155 米 · 无礁 · 可遮挡 420 米内敌舰视线 · 双向遮挡']
};
function bonds(a){
 const w=a.d?.w,c=a.c;
 const fleet=w?[live(w,flagshipId(w)),...addressees(w)].filter(Boolean):group(c);
 const post=w?v=>v.watch:v=>watchAt(c,v.id);
 const links=availableBonds(fleet,v=>post(v)?.captain);
 const receipts=w?.officers?.links||[];
 return heading('舰队协作',w?'暂停':watchBook(c).manual?'全舰手动 · 协作暂停':'')+
 `<div class="scroll grow" data-scroll="bonds"><div class="bondGrid">${Object.entries(BONDS).sort(([a],[b])=>+links.includes(b)-links.includes(a)).map(([key,q])=>{
  const on=links.includes(key),log=receipts.find(v=>v.key===key),info=battleLink(key,w,fleet);
  const [effect,...terms]=bondTerms[key]||[q.pair];
  return `<article data-bond="${key}" class="${on?'lit':''}"><div class="watchStrip">${ico('chain',19)}<h3>${q.name}</h3>${flag(log?'已触发 '+log.count+' 次':on?'已有搭档':'可组合',log||on?'good':'')}</div>
  <b>${esc(crewFor(key,fleet,post))}</b>${effect?`<p>${esc(effect)}</p>`:''}
  <details><summary>搭配条件${info?'与战况':''}</summary>
  ${info?`<small class="bondNow">当前 · ${esc(info.now)}</small>${info.last?`<small class="bondLast">${esc(info.last)}</small>`:''}`:''}
  ${terms.map(text=>'<small>'+esc(text)+'</small>').join('')}</details></article>`;
 }).join('')}</div></div><footer class="watchFoot">${btn('back','返回','push primary')}</footer>`;
}

function scopeOf(arg){
 return Number.isInteger(arg)?{ship:arg}:arg||{};
}
const showTime=t=>(Math.ceil(10*t-.00001)/10).toFixed(1)+' 秒';
function signals(a,arg){
 if(a.d.w.rules>=12&&a.d.w.officers)return signalBoard(a.d,arg);
 const {w}=a.d,f=live(w,flagshipId(w)),scope=scopeOf(arg),wing=addressees(w);
 const divisions=[...new Set(wing.map(u=>u.division))].sort();
 const eligible=addressees(w,scope);
 const seen=active(w,1).filter(t=>spotted(w,t,0)),focus=seen.find(t=>t.id===(scope.enemy||a.d.targetId))||seen[0];
 const example=!arg&&lessonPennant(a.d,eligible,focus,k=>signalPreview(w,eligible,k,focus?.id).enabled);
 // The battle id routes orders. The hull serial is the number shown back in port.
 const single=scope.ship&&eligible[0],reveal=(scope.ship||scope.division)&&eligible[0];
 const serial=u=>u.serial>0?esc(String(u.serial))+' 号 · ':'';
 const selected=single?
  `<b class="signalRecipient">${serial(single)}${captainOf(single.watch.captain).name}</b><span class="dutyName signalVessel" title="${esc(single.name)}">${fleetName(single.name)}</span>`:
  scope.ship?'无可收令的僚舰':(scope.division?'第 '+scope.division+' 分队':'全部僚舰')+
   ' · <b class="signalRecipientCount">'+eligible.length+' 艘</b>';
 const send=k=>{
  const q=TACTICS[k];
  const {enabled:on,label}=signalPreview(w,eligible,k,focus?.id);
  const guide=example?.order===k&&on?'data-reveal="lessonFlag" autofocus':'';
  return `<button type="button" class="signalChoice" ${act('pennant:send:'+k+':'+(k==='focus'?focus?.id||0:0))} ${guide} ${on?'':'disabled'}>
   ${ico(q.icon,24)}<span><b>${q.name}</b></span>
   <strong>${label}</strong></button>`;
 };
 const status='暂停'+(example?' · '+keycap('回车')+' '+TACTICS[example.order].name:'');
 return heading('分队旗令',status)+
 `<div class="watchStrip signalGroups">${btn('pennant:group:0','全部僚舰',!scope.division&&!scope.ship?'active':'')}
 ${divisions.map(n=>btn('pennant:group:'+n,n+' 队',scope.division===n?'active':'')).join('')}
 <span class="push signalLeader" title="${esc(f.name)}">${ico('flag',16)} 旗舰 · ${serial(f)}${esc(f.name)}</span></div>
 <div class="watchColumns flagDesk grow">
 <aside class="scroll" data-scroll="flagList">
 ${wing.map(u=>{
  const p=u.watch,person=captainOf(p.captain),s=p.pending,form=w.rules>=11&&p.pendingForm;
  return `<button class="dutyRow ${eligible.includes(u)?'on':''}" ${act('pennant:ship:'+u.id)} ${u===single?'aria-current="true"':''} ${u===reveal?'data-reveal="'+(single?'ship':'division')+u.id+'"':''} title="${esc(u.name)} · ${serial(u)}${person.name} · ${u.division} 队">
   ${likenessOf(person)}<span><b class="dutyName">${fleetName(u.name)}<i class="nameEnd">　·　${u.division} 队</i></b>
   <small>${person.name} · ${TACTICS[p.tactic].short} · ${w.rules>=11?wingFormName(p.formation)+' · ':''}${p.station}</small>
   ${s?`<strong>待传达　${TACTICS[s.tactic].short} · ${showTime(secondsLeft(w,s))}</strong>`:gauge(u.hull/u.s.hp,p.falling?'low':'')}
   ${form?`<strong>待传达　${wingFormName(form.form)} · ${showTime(secondsLeft(w,form))}</strong>`:''}
   </span>${ico('next',15)}</button>`;
 }).join('')||'<p class="tint">暂无僚舰</p>'}
 </aside>
 <section class="signalOrders">
 ${ribbon('发给 · '+selected,'flag','预计最迟收到')}
 <div class="scroll grow" data-scroll="pennants">
 ${['guard','strike','rear','resume'].map(send).join('')}
 <div class="targetSet"><span>集火目标</span>${seen.map(t=>{
  const level=intelLevel(w,t),name=contactName(w,t,level);
  return btn('pennant:enemy:'+t.id,esc(level==='identified'?name:name+' · '+contactRange(w,f,t,level)),'sml '+(t===focus?'active':''));
 }).join('')||'<small>暂无目击</small>'}</div>
 ${send('focus')}
  </div></section>
 </div><footer class="watchFoot">${btn('crew:bonds','协作记录 · '+w.officers.links.length,'sml')}${esc(battleStatus(w,signalLine(w)))}
 ${btn('back',keycap('Tab')+' 返回桥楼','push primary')}</footer>`;
}
export const watchViews={stations:showStations,officers:staff,captains:book,profile,portrait,bonds,signals};
export function watchAction(a,verb,x,y){
 const c=a.c,m=a.modal;
 if(verb==='bonds'){a.show('bonds');return}
 if(!c||!inPort(c))return;
 const repaint=()=>{a.storeScroll();a.renderModal()};
 const id=home(c,+x),v=ship(c,id),b=watchBook(c),post=watchAt(c,id);
 switch(verb){
  case 'open':a.show('officers',{id});return;
  case 'ship':m.arg={id};repaint();return;
  case 'mode':a.run(()=>setCommand(c,!b.manual),b.manual?'旗舰委任':'全舰手动');return;
  case 'flag':a.run(()=>roster(c,id,'flag'),v.name+' 已升起旗舰旗帜',()=>{resetTrial(a,v);a.fitReady=true;a.render()});return;
  case 'mate':a.run(()=>assignCaptain(c,id,'',post.tactic,v.division),'大副接手');return;
  case 'duty':case 'division':
   a.run(()=>assignCaptain(c,id,post.captain,verb==='duty'?y:post.tactic,verb==='division'?+y:v.division),'分工已更新');return;
  case 'fit':a.focus=id;a.fitReady=false;a.go('dock','relics');return;
  case 'book':a.show('captains',{id,kind:'rare'});return;
  case 'catalog':m.arg.kind=x;repaint();return;
  case 'profile':if(Object.hasOwn(CAPTAINS,x))a.show('profile',{key:x,id:home(c,+y)});return;
  case 'chat':{
   if(m?.kind!=='profile'||m.arg.key!==x||!b.names.includes(x))return;
   if(y!=='port'&&!(ship(c,+y)?.shipmates?.[x]?.trips>=3))return;
   m.arg.chat=m.arg.chat===y?'':y;repaint();
   if(m.arg.chat)a.focusStack?.box?.querySelector('.quayAnswer')?.scrollIntoView({block:'nearest'});
   return;
  }
  case 'portrait':if(captainOf(x).key)a.show('portrait',{key:x});return;
  case 'leaf':{
   if(m?.kind!=='portrait')return;
   const p=captainOf(m.arg.key),list=portraitsOf(p);
   m.arg.key=list[(list.indexOf(p)+(+x<0?-1:1)+list.length)%list.length].key;
   repaint();return;
  }
  case 'inspect':{
   if(m?.kind!=='portrait')return;
   const k=m.arg.key;
   a.modals.pop();
   if(a.modal?.kind==='profile'&&k!==a.modal.arg.key)a.modal.arg={key:k,id:a.modal.arg.id};
   a.renderModal();return;
  }
  case 'trace':{
   const lead=captainLead(c,x);
   if(lead?.target){
    a.castOff();
    const p=captainTarget(c,lead.target);
    if(p)a.nav.plot(p);
    else a.say('线索已过期');
   }
   return;
  }
  case 'meet':{
   const person=captainOf(x);
   a.run(()=>recruit(c,x,+y),person.name+' 已加入商会',()=>{
    if(m?.kind==='profile'&&person.rare)m.arg.signed=x;
    a.scrolls['bio-'+x+'-true']=0;a.renderModal();
   },'ship');return;
  }
  case 'berth':
   if(m?.kind==='profile'&&c.fleet.slice(1).includes(+x)){
    m.arg.id=+x;delete m.arg.chat;repaint();
    const choice=document.querySelector('.profileRoom .standingChoices');
    if(choice)choice.scrollIntoView({block:'nearest'});
   }
   return;
  case 'promise':m.arg.order=x;repaint();return;
  case 'assign':{
   const number=home(c,m.arg.id),hull=ship(c,number);
   a.run(()=>assignCaptain(c,number,x,y,hull.division),captainOf(x).name+' 登上'+hull.name,()=>{
    while(['captains','profile'].includes(a.modal?.kind))a.modals.pop();
    if(a.modal?.kind!=='officers')a.modals.push({kind:'officers',arg:{id:number}});
    a.render();
   },'order');return;
  }
 }
}
export function pennantAction(a,verb,x,y){
 const m=a.modal,w=a.d?.w;
 if(!w?.officers||m?.kind!=='signals')return;
 if(w.rules>=12)return boardAction(a,verb,x,y,args=>{
  const err=order(w,[flagshipId(w)],'pennant',args);
  if(err)return a.say(battleStatus(w,err),true);
  a.back();a.audio.play('order');a.d.refresh=0;a.persist();
  a.say('已升旗 · '+(x==='device'?'舰技':TACTICS[x].name)+(a.d.paused?' · 待传达':''));
 });
 const scope=scopeOf(m.arg);
 if(verb==='send'){
  const {division=0,ship=0}=scope;
  const err=order(w,[flagshipId(w)],'pennant',{tactic:x,target:+y,division,ship});
  if(err)return a.say(battleStatus(w,err),true);
  a.back();a.audio.play('order');a.d.refresh=0;a.persist();
  a.say('已升旗 · '+TACTICS[x].name+(a.d.paused?' · 待传达':''));return;
 }
 a.storeScroll();
 if(verb==='enemy')m.arg={...scope,enemy:+x};
 if(verb==='group'||verb==='ship')m.arg={enemy:scope.enemy,[verb==='group'?'division':'ship']:+x};
 a.renderModal();
}
