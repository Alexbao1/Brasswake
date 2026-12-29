import {esc,comma,dist} from '../math.js';
import {seaward,titles} from '../game/coastJournal.js';
import {bargeSearch} from '../game/bargeRumour.js';
import {driveOf,helmKeys} from '../game/propulsion.js';
import {canName,unknownFurnace,lookingForCrates} from '../game/openingPassage.js';
import {activeGuide,firstRoute,firstSteps,firstOffer,sellFirst,emptyArrival,bayRun,bayTask} from '../game/journey.js';
import {bayBook,bayRecord,bayKeys,hasEmber} from './bayBook.js';
import {captainOf,watchBook,nextCaptain} from '../game/captains.js';
import {handleFreight} from './cargoHandling.js';
import {currentScene} from '../game/campaign.js';
import {portPaper} from './portChart.js';
import {nameOf} from '../game/atlas.js';
import {radius} from '../game/voyage.js';
import {sailingTarget as targetOf} from '../game/sightings.js';
import {btn,bn,ico,flag,row} from './kit.js';
import {mateOnPaper,openingMemory} from '../game/companion.js';
import {notebook,paperSpeech} from './companion.js';
import {safeToTeach,suggestReentry,learnPhase} from '../game/sailLesson.js';

export function taskPin(){
 return `<button class="journeyPin" data-act="journey:tasks" data-tip="任务与手记 · L" aria-keyshortcuts="L">${ico('quest',18)}任务<kbd>L</kbd></button>`;
}

function taskBoard(a){
 const c=a.c,scene=!bayRun(c)&&a.pack&&currentScene(c,a.pack),bills=c.contracts;
 const story=scene?`<section class="taskRow">${ico('story',21)}<b>主线</b><span>${esc(scene.goal||scene.title)}</span>
 ${!a.nav&&scene.ready?btn('story','继续剧情','sml gold'):''}</section>`:'';
 if(!bills.length)return story;
 const {ports}=portPaper(c);
 const orders=bills.map(o=>{
  const port=ports.find(p=>p.id===o.at)?.name||(o.at===1&&c.cruise?.passage?'双黄旗卸货口':'外港');
  return `<div class="taskBill"><strong>${esc(port)}</strong><span>${esc(nameOf(o.k))}　还差 ${o.left} 箱</span><small>第 ${o.due} 天到期</small></div>`;
 }).join('');
 return story+`<section class="taskRow">${ico('cargo',21)}<b>商约</b><div class="taskBills">${orders}</div>${a.nav?'':btn('go:market:requests','核对商约','sml')}</section>`;
}

export function portMeeting(c){
 const keys=[c.reportBattle?.meeting,c.at===1?'ember':'',nextCaptain(c)?.key];
 return keys.map(captainOf).find(p=>p.rare&&p.ready(c)&&!watchBook(c).names.includes(p.key));
}
// This opens the captain profile. No meeting or hire has happened yet.
const captainLabel=p=>p.key==='ember'?'船长'+p.name:p.name;
const captainIntro=p=>p.key==='ember'?'赤炉港熄炉那年，是阿玛拉把小麦运了回来。':'船长故事　「'+p.story.title+'」';
export function harborCourse(c){
 if(bayRun(c)&&!c.story.done){
  if(c.story.at!=='t_bill'||c.tide.paid&&c.at===0)return null;
  if(c.cruise?.guide===false)return null;
  const [title,note]=bayTask(c);
  return {key:'journey:tasks',mate:'warm',title,note};
 }
 const offer=firstOffer(c),p=portMeeting(c);
 if(c.contracts.some(o=>o.at===c.at))return {key:'go:market:requests',icon:'quest',title:'核对到港商约',note:'先留足交付数量，再处理余货。'};
 if(activeGuide(c)){
  if(offer)return {key:'journey:quote',mate:'happy',title:'问问麦粮的价钱',note:'还有 '+offer.n+' 箱能卖。先听听他们怎么说？'};
  const empty=emptyArrival(c);
  if(empty==='recover')return {key:'journey:open',mate:'warm',title:'回白鲸湾捞货',note:'船舱空着呢。港外那批箱子还在，回去看看？'};
  if(empty)return {key:'loadCargo',mate:'warm',title:'装点货再走',note:'这趟没带货来。看看回程能捎些什么？'};
  if(c.at===1)return {key:'go:market:spot',mate:'warm',title:'去市集',note:'我去码头那边问价。要一起去吗？'};
  const k=firstRoute(c);
  if(k==='c0')return {key:'castOff',mate:'warm',title:'出海找货箱',note:'港外那几只箱子还在。咱们去看看？'};
  if(k==='e0')return {key:'journey:open',mate:'calm',title:'商量怎么过盐滩',note:'有人说看见了黑旗。咱们先挑条路吧。'};
  return {key:'journey:open',mate:'warm',title:'去赤炉港',note:unknownFurnace(c)?'去赤炉港的货单，我夹进航次日志了。':'我来找领航员，还是你自己开？'};
 }
 if(p)return {key:'journey:meet:'+p.key,icon:'person',title:'见'+captainLabel(p),note:captainIntro(p)};
 return null;
}
export function arrivalChoices(a,p){
 if(bayRun(a.c))return '';
 const c=a.c,offer=firstOffer(c),meet=portMeeting(c),empty=emptyArrival(c);
 if(!activeGuide(c)||p.to!==1||c.contracts.some(o=>o.at===p.to))return '';
 return `<div class="arrivalLesson">
 <div class="hflex gap">${ico('compass',24)}<b>首航已靠岸</b>${flag('第 '+c.day+' 天','gold')}</div>
 ${paperSpeech(empty?mateOnPaper(c):{id:'unload',mood:'happy',text:offer?(c.cruise?.coastBook?.last==='forge'?'码头卸货的柳婶问，咱们这 '+offer.n+' 箱麦子怎么卖。':'有人来问这 '+offer.n+' 箱麦子的价了。你打算卖吗？'):'可算踩着实地了！你先去哪儿？'})}
 ${p.benefits?.length?`<p class="sub">${p.benefits.map(x=>esc(x)).join('　')}</p>`:''}
 <div class="actions">${btn('back','进入港湾')+(empty?btn('loadCargo','看看回程货'):btn('go:market:spot','去市集卖货'))+(empty==='recover'?btn('journey:open','回去捞货','primary'):offer?btn('journey:quote',bn('查看麦粮报价','trade'),'primary'):
  meet?btn('journey:meet:'+meet.key,'见'+captainLabel(meet),'primary'):btn('journey:open','首航记录','primary'))}</div></div>`;
}
function canSketch(a){
 const v=a.nav;
 return !!(v&&!v.drill&&!v.convoy?.contact&&!v.convoy?.threat&&bargeSearch(a.c));
}
function coastPages(a){
 const c=a.c,{region,detail}=seaward(c,a.nav?.convoy?.weather);
 const pages=[...(c.cruise?.coastNotes||[])].reverse();
 const here=c.cruise?.underway?'在海上':'在码头';
 return `<header class="mateHeading"><h2>沿岸见闻</h2>${btn('journey:chat',bn('找小满','person',17),'sml')}</header>
 <div class="scroll shorePages" data-scroll="coast-notes">
 <section><small>${here}　·　${esc(region.name)}海区</small><p>${esc(detail)}</p></section>
 ${pages.length?pages.map((p,i)=>`<article><b>${esc(titles[p.key]||'航海杂记')}</b><small>第 ${p.day} 天</small>
 ${i?`<p>${esc(p.text)}</p>`:paperSpeech({id:'shore-'+p.key,text:p.text,mood:'calm'})}
 ${p.key==='bargeTip'&&canSketch(a)?btn('journey:barge',`<svg width="32" height="24" viewBox="0 0 32 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M2 5L11 2L21 5L30 2L29 19L21 22L11 19L2 22Z M11 2L10 19M21 5V22"/><path stroke-dasharray="3 2" d="M5 17Q17 18 16 11T26 8"/><circle cx="25" cy="8" r="3.5"/></svg>摊开草图`,'sml mt aqua'):''}</article>`).join(''):
 paperSpeech({id:'shore-blank',mood:'warm',text:'这几页先空着。要是在路上瞧见什么稀奇的，我就记在这儿。'})}
 </div><div class="actions">${btn('back',a.nav?'回到海面':'返回港湾','primary')}</div>`;
}
function practiceLink({nav:v,c}){
 if(!v||v.drill||v.review||!['away','done'].includes(c.firstRun?.crew))return '';
 const next=suggestReentry(c);
 if(!next||c.cruise.signal)return '';
 // main closes the book, and mentor:again stows the panel and scope
 // before checking safety. Preview that state without touching the helm.
 if(!safeToTeach({n:c.cruise,convoy:v.convoy||{},photo:v.photo,waterWatch:v.waterWatch,a:{modal:null}}))return '';
 const label={letter:'再练一遍',wind:'继续学换舷',cruise:'继续学操船',lift:'继续学打捞',review:'再练迎风'}[next];
 return label?btn('journey:relearn',bn(label,'restart',17),'sml aqua'):'';
}
function bayCard(a){
 const c=a.c,n=c.cruise,t=c.tide,book=!!a.modal?.arg?.book;
 const intro=!t.paid&&!c.story.done&&c.story.at!=='t_bill';
 const atPort=!a.nav&&!n?.underway;
 const story=atPort&&!c.story.done&&(intro||t.paid&&c.at===0);
 const [title,note]=intro?['和小满见面','在港内继续剧情。']:bayTask(c);
 const toggle=!t.paid&&n&&!intro&&(book||activeGuide(c))?btn('journey:toggle',activeGuide(c)?'关闭提示':'恢复提示','ghost'):'';
 const action=story?btn('story','继续剧情','primary'):atPort&&!t.paid?btn('castOff','掌舵出海','primary'):'';
 return `<header class="mateHeading"><h2>${book?'任务':'和小满聊聊'}</h2>
 <div class="hflex gap">${book?practiceLink(a):''}${btn('journey:coast','沿岸见闻','sml')}${btn('journey:book',book?'找小满':'任务','sml')}</div></header>
 <div class="scroll" data-scroll="${book?'bay-tasks':'mate-conversation'}">
 ${book?`<section class="bayTask"><h3>${esc(title)}</h3><p>${esc(note)}</p></section>
 ${intro?'':bayRecord(t)+bayBook(c)}${taskBoard(a)}${intro?'':bayKeys(a)}`:notebook(a,note)}
 </div><div class="actions">${toggle}${btn('back',a.nav?'回到海面':'返回港湾',action?'':'primary')}${action}</div>`;
}
export function journeyCard(a){
 if(a.modal?.arg?.coast)return coastPages(a);
 if(bayRun(a.c))return bayCard(a);
 const c=a.c,n=c.cruise,receipt=n?.receipt,offer=firstOffer(c),guide=activeGuide(c);
 const rows=firstSteps(c),q=portMeeting(c),goal=a.nav?.goal?.()?.key;
 const next=['c0','e0','p1'].includes(goal)?goal:firstRoute(c);
 const atEnd=!n?.underway&&c.at===1,empty=emptyArrival(c);
 const stuck=!!n?.underway&&!!(n.job||n.report||n.approach);
 const index=receipt?5:atEnd?4:next==='e0'?2:!rows[0][2]?0:next==='c0'?1:3;
 const book=!!a.modal?.arg?.book;
 const relearn=book?practiceLink(a):'';
 const labels={e0:'盐滩',c0:'漂流货箱',p1:'赤炉港'};
 const key=Object.hasOwn(labels,next)?next:firstRoute(c);
 const nearby=a.nav&&targetOf(c,key),ready=nearby&&dist(a.nav.lead,nearby)<=radius(nearby);
 const cue=a.nav?.lessonCue;
 const step=n?.report?'查看瞭望报告':n?.job?'等甲板上的活儿干完':n?.underway&&n.approach?'先把船靠稳':!guide?'':
  empty==='recover'?'可以请人领航，回来后再卖货':empty?'下回带货到赤炉港，卖给市集或交订单':
  atEnd?offer?'先看看麦粮的报价':'去市集卖货或交订单':!a.nav?'点「掌舵出海」，再起锚':cue?(cue.key?cue.key+'　':'')+cue.label:rows[index]?.[0];
 const hidden=!canName(c,key);
 const paper=!!a.nav&&(a.nav.review||learnPhase(c)==='wind');
 const hold=book&&n?.underway&&n.hold!=null&&!receipt&&!stuck&&hidden&&(lookingForCrates(c)||key==='p1'&&n.passage?.pin);
 const power=hold&&helmKeys(driveOf(c.ships.find(s=>s.id===c.fleet[0]))).more;
 const underwayTip=hold&&(n.anchor==='down'&&!n.gear?'Z 起锚，锚收好后按 W '+power+'。保向只管方向。':
  n.anchor==='weigh'?'等锚收好。'+(!n.gear?'再按 W '+power+'。':''):
  n.gear>0?'保向只管方向，海流会把船带偏。'+(key==='p1'?'按 M 打开海图，在航次日志里核对船位。':'留意海面上的货箱。'):'');
 const currentTip=stuck?step:paper?'先练纸船。A / D 转纸船，K 换舷。真船还在原处。':!n?'在港湾点「掌舵出海」。':underwayTip;
 const action=receipt||stuck||paper?'':!n?btn('castOff','掌舵出海','primary'):hidden?btn('journey:read',lookingForCrates(c)?(hasEmber(a)?'烬镜观测':'六分仪校位'):'航次日志',lookingForCrates(c)?'ghost':'primary'):empty==='recover'?btn('journey:plot:c0','领航至白鲸湾外的货箱','primary'):empty?btn('loadCargo','看看回程货','primary'):atEnd?offer?btn('journey:quote','查看麦粮报价','primary'):btn('go:market:spot','去市集','primary'):
  ready?'':btn('journey:plot:'+key,'领航至'+labels[key],'primary');
 return `<header class="mateHeading"><h2>${book?'任务':'和小满聊聊'}</h2>
 <div class="hflex gap">${relearn}${btn('journey:coast','沿岸见闻','sml')}${btn('journey:book',bn(book?'找小满':'任务',book?'person':'book',18),'sml')}</div></header>
 <div class="scroll" data-scroll="${book?'first-route':'mate-conversation'}">
 ${book?`${taskBoard(a)}
 ${receipt?'<details class="firstHistory"><summary>首航手记　·　已成交</summary>':'<h3 class="taskHeading">首航手记</h3>'}
 <ol class="routeSteps">${rows.map(([title,tip,done],i)=>`<li class="${done?'complete':index===i?'here':''}">
 <b>${done?ico('check',19):i+1}</b>${done||index===i?`<div><strong>${title}</strong><small>${esc(index===i&&currentTip||tip)}</small></div>`:`<details><summary>${title}</summary><small>${esc(tip)}</small></details>`}</li>`).join('')}</ol>${receipt?'</details>':''}${bayKeys(a)}
 ${q&&!a.nav?btn('journey:meet:'+q.key,bn('靠港相见 · '+captainLabel(q),'person'),'wide aqua'):''}`:notebook(a,step)}
 </div>
 <div class="actions">${!receipt&&n&&(book||guide)?btn('journey:toggle',guide?'关闭提示':'恢复提示','ghost'):''}
 ${btn('back',a.nav?'回到海面':'返回港湾',action&&!lookingForCrates(c)?'':'primary')}
 ${!receipt&&!stuck&&!atEnd&&key==='e0'&&!unknownFurnace(c)?btn('journey:plot:p1','绕行至赤炉港'):''}${action}</div>`;
}
export function saleCard(a,offer){
 if(!offer)return `<h2>本次没有可售的打捞麦粮</h2><div class="actions">${btn('back','返回','primary')}</div>`;
 const c=a.c;
 return `<h2>赤炉港 · 麦粮报价</h2>
 ${paperSpeech({id:'quote',mood:'warm',text:'他们肯全收。船长，这价钱成吗？'+(offer.reserved?'订单那 '+offer.reserved+' 箱我另留了。':'')})}
 <div class="firstReceipt">${row('本次卖出','麦粮 × '+offer.n)}${row('货物账面成本',comma(offer.book)+' 银铢')}
 ${row('预计实收','+'+comma(offer.value)+' 银铢','good')}${row('成交后余额',comma(c.credits+offer.value)+' 银铢')}</div>
 <p class="sub">航费已另结</p>
 <div class="actions">${btn('back','暂不出售')+btn('go:market:spot','市集改量')+btn('journey:sell','确认卖出 '+offer.n+' 箱','primary')}</div>`;
}
export function receiptCard(a){
 if(bayRun(a.c))return bayRecord(a.c.tide)+btn('back','返回港湾');
 const c=a.c,r=c.cruise.receipt,q=portMeeting(c);
 return `<h2>第一笔货款已到账</h2>
 ${paperSpeech(mateOnPaper(c))}
 <div class="tint mt"><p>第 ${r.day} 天　·　赤炉港　·　${r.source==='contract'?'商约交货':'现货'}　${nameOf(r.item)} × ${r.n}</p><h2 class="gold">+ ${comma(r.value)} 银铢</h2></div>
 ${q?`<div class="hflex gap mt">${ico('person',18)} ${esc(captainIntro(q))}</div>`:''}
 <div class="actions">${btn('back','进入港湾')+btn('journey:open','找小满')+(openingMemory(c)?btn('story','说起海葬那天'):'')+(q?btn('journey:meet:'+q.key,'见'+q.name,'primary'):btn('go:dock','整备船队','primary'))}</div>`;
}
export function journeyAction(a,verb,key){
 const c=a.c,n=c?.cruise;
 if(!c||c.battle||c.encounter)return;
 if(bayRun(c)&&(['quote','sell','read','plot'].includes(verb)||verb==='toggle'&&c.tide.paid))return;
 if(verb==='barge'){
  if(!a.modal?.arg?.coast||!canSketch(a)||!n.coastNotes?.some(p=>p.key==='bargeTip'))return;
  a.back();a.nav.action('bargeMap');return;
 }
 if(verb==='tasks'){a.show('journey',{book:true});return}
 if(verb==='open'){a.show('journey');return}
 if((verb==='coast'||verb==='chat')&&a.modal?.kind==='journey'){
  a.modal.arg={coast:verb==='coast'};a.renderModal();return;
 }
 if(verb==='book'&&a.modal?.kind==='journey'){
  a.modal.arg={book:!a.modal.arg?.book};a.renderModal();return;
 }
 if(verb==='ask'&&a.modal?.kind==='journey'){
  a.modal.arg={topic:key||''};a.renderModal();return;
 }
 if(verb==='toggle'&&n){
  // Only an explicit opt-in from the logbook may restore a dismissed guide.
  if(n.receipt||(!n.guide&&(a.modal?.kind!=='journey'||!a.modal.arg?.book)))return;
  n.guide=!n.guide;
  a.persist();a.back();a.say(n.guide?'已恢复首航提示':'已收起提示 · 按 L 可恢复');return;
 }
 if(verb==='read'){
  if(n?.underway&&(n.job||n.report||n.approach))return;
  if(!a.nav)a.castOff();else a.back();
  if(lookingForCrates(c))a.nav.action('sight');
  else if(unknownFurnace(c))a.nav.openLetter();
  return;
 }
 if(verb==='plot'&&['c0','e0','p1'].includes(key)){
  if(n?.underway&&(n.job||n.report||n.approach))return;
  if(!a.nav)a.castOff();
  else a.back();
  const q=targetOf(c,key);
  if(!q)return a.say('该目标已经离开，打开海图选择航向');
  if(dist(a.nav.lead,q)>radius(q))a.nav.plot(q);
  else {a.nav.n.route=key;a.nav.refresh=0;a.persist()}
  return;
 }
 if(verb==='quote'){
  const offer=firstOffer(c);
  if(!offer)return a.say('请查看当前货舱',true);
  a.show('firstSale',offer);return;
 }
 if(verb==='sell'&&a.modal?.kind==='firstSale'){
  const offer=a.modal.arg;
  handleFreight(a,[{key:'grain',n:offer.n,from:'ship',to:'market'}],()=>sellFirst(c,offer),'',()=>{
   a.modals=[];a.render();a.show('receipt');
  });return;
 }
 if(verb==='meet'&&!a.nav&&captainOf(key).rare){
  const id=c.fleet[1]||c.fleet[0];
  a.modals=[];a.show('profile',{key,id});return;
 }
}
