import {typeName} from '../game/shipNames.js';
import {esc,clamp,comma,sum,percent,timer,roman} from '../math.js';
import {HULLS,stats} from '../game/hulls.js';
import {deliveryBook,lengthText} from '../game/pilotBook.js';
import {PORTS,nameOf} from '../game/atlas.js';
import {has,qty,weight,capacity,worth,knows,MAX_FLEET} from '../game/company.js';
import {read} from '../game/story.js';
import {actStory,currentScene,sortie} from '../game/campaign.js';
import {NESTS,adopt} from '../game/collection.js';
import {YARD,yardGoal} from '../game/yardAccess.js';
import {evade} from '../game/calendar.js';
import {ico,btn,iconBtn,emblem,pic,keycap,act,hint,flag,count,bn,hotkeys,ribbon,gauge,stat,row,price,portName,money,pad2,tabs,select,empty,sideHead,applyArt,badge} from './kit.js';
import {head,chapterName} from './harbor.js';
import {speaker,historyLines,novelStage,readingOverlay} from './novel.js';

const option=(actId,i,title,tip='',fight=false,off=false)=>`<button class="answer" ${act(actId)} ${off?'disabled':''}>
 <i>${i+1}</i><div class="grow"><span>${fight?ico('battle',20):''}${esc(title)}</span>${tip?`<small>${esc(tip)}</small>`:''}</div>${ico('next',21)}
 </button>`;
const blocked=(r,x)=>x?.requires==='box'&&!r.flags.box;
const recollections={burial:'白鲸湾 · 海葬那天',bill:'白鲸湾 · 海葬后第三天',invoice:'白鲸湾 · 海葬后第三天',silver:'赤炉港 · 船台'};
export function cutscene(a){
 const c=a.c,r=c.story,p=a.pack,x=currentScene(c,p);
 if(!x?.ready||blocked(r,x))return '';
 const l=x.line,done=x.finalLine,i=clamp(r.index,0,x.lines.length-1);
 const who=speaker(p,x.id,i,l.who),hasFace=Number.isInteger(who?.portrait);
 const place=x.place||recollections[x.id]||portName(c.at)+'　·　第 '+c.day+' 天';
 const questions=x.choices;
 const hintFor=q=>{
  if(x.id==='invoice'&&q.go==='dock')
   return p.nodes.dock.where.includes(c.at)?'':'靠泊赤炉港后去船台找白昼。';
  if(x.id==='silver'&&q.effects?.some(e=>e.kind==='ship'&&e.type==='dawn')){
   const award=knows(c,'dawn')?'同型舰已入籍，改领 2 只机芯和 7 份钢材。':
    c.fleet.length>=MAX_FLEET?'主队已满，白昼编入预备队。':'白昼加入主队。';
   return award+(q.hint||'');
  }
  return q.hint;
 };
 const {overlay,controls,mode}=novelStage(a,x);
 const face=who?.companion?'<div class="vnMate" aria-hidden="true"></div>':hasFace?'<div class="vnPortrait">'+badge(who.portrait,218)+'</div>':'';
 return `<section class="chapterStage solid fill vnStage" data-mode="${mode}">
  <div class="sceneBg" style="${applyArt(x.art||'funeral')}"></div>
  <div class="fill storyGrade"></div>${face}
  <header class="bookTop row">
   <div><div class="eyebrow">${esc(p.title)}　/　${chapterName(x.chapter??0)}</div><h2>${esc(x.title)}</h2></div>
   <div class="hflex gap">${btn('skipScene','跳过剧情','ghost','略过本次演出')+iconBtn('menu','gear','菜单 · Esc')}</div>
  </header>
  ${done?'':'<button class="advanceText" data-act="read:1" aria-label="继续阅读"></button>'}
  <div class="dialogue ${done?'questionTime':''}">
   <div class="spoken"><div class="grow">
    <div class="characterName"><b>${esc(who?.name||place)}</b><span>${esc(who?.role||'')}</span></div>
    <p${who?` data-speaker="${esc(l.who)}" data-voice-key="cut-${esc(r.at)}-${i}"`:''}>${esc(l.text)}</p>
   </div></div>
   ${done?`<div class="answers scroll">${questions.map((q,i)=>option('answer:'+q.order,i,q.label,hintFor(q),!!q.battle)).join('')}</div>`:''}
   <div class="bookControls">${controls}</div>
  </div>
  ${overlay}
 </section>`;
}
export function finale(a){
 const c=a.c,r=c.story,end=a.pack.endings[r.ending];
 return `<div class="fill solid curtainCall">
 <div class="sceneBg" style="${applyArt('dawn')}"></div>
 <div class="closingGrade fill"></div>
 <section>
  ${emblem(88)}
  <div class="eyebrow">${esc(a.pack.title)}　·　${a.pack.id==='meridian-v1'?'第一章终':'尾声'}</div>
  <h1>${esc(end.title)}</h1>
  <p>${esc(end.summary)}</p>
  <div class="hflex gapLg mt mb between">
   ${stat('历时',c.day+' 天')+stat(a.pack.id==='meridian-v1'?'剧情':'旧约',r.history.length+' 幕')+stat('物证',r.clues.length+' 件')+stat('来信',r.letters.length+' 封')}
  </div>
  <div class="actions mt">${btn('go:log:letters','读来信')+btn('go:log:story','回顾航程')+btn('go:port','继续自由航海','primary')}</div>
 </section></div>`;
}
function titleOf(c,pack){
 return c.story.done?pack.endings[c.story.ending].title:pack.nodes[c.story.at].title;
}
const openingRecaps={
 burial:'你在白鲸湾送别了把你带大的姐姐林见潮。',
 bill:'海葬后三天，贺砚送来一份当天签的契约。经办人署的是姐姐的名字。',
 invoice:'契约上的军舰叫白昼。你要带一枚银铢，渡海去赤炉港船台交割。',
 dock:'船台上有个陌生女人应了姐姐的名字。她还不知道姐姐已经去世。',
 silver:'迟雁说，她和姐姐曾轮流潜水，寻找白昼上的点名筒。'
};
function logStory(a){
 const p=a.pack,c=a.c,r=c.story,q=currentScene(c,p);
 if(!r)return empty('自由航海没有旧约。在「航海日志」可回查舰队的经历。','story');
 const locked=blocked(r,q),meridian=p.id==='meridian-v1';
 const i=clamp(a.memory==null||a.memory<0?r.history.length-1:a.memory,0,r.history.length-1),entry=r.history[i];
 const links=r.history.map((h,index)=>`<button class="historyLink ${i===index?'on':''}" ${act('mem:'+index)}>
    <small>${chapterName(p.nodes[h.id].chapter)}　·　D${h.day}</small>
    <b>${esc(p.nodes[h.id].title)}</b>
   </button>`).reverse().join('')||empty('完成一幕之后可以在这里重读。','book');
 const art=entry?p.nodes[entry.id].art:locked?'funeral':q?.art;
 return `<div class="roomBody memoirRoom">
  <section class="panel stack pad">
   ${sideHead('book','过往章节',flag(r.history.length+' 幕'))}
   <div class="scroll grow" data-scroll="storylist">${links}</div>
  </section>
  <article class="paper stack">
   <div class="memoirHead" style="${applyArt(art||'funeral')}"><div class="eyebrow">${esc(p.title)}</div><h2>${esc(entry?p.nodes[entry.id].title:'剧情记录')}</h2></div>
   <div class="scroll grow memoirText" data-scroll="memory-${i}">
    ${entry?`<p>${esc((p.id==='lowtide-v1'&&openingRecaps[entry.id])||p.nodes[entry.id].goal||p.nodes[entry.id].title)}</p>
    <details class="mt"><summary>重读原文</summary>`+historyLines(p,entry).map(({name,text})=>`<p>${name?`<b>${esc(name)}　</b>`:''}${esc(text)}</p>`).join('')+'</details>':`<p>还没有写下的章节。${q?.ready&&!locked?'可继续当前的对话。':''}</p>`}
   </div>
  </article>
  <aside class="panel stack pad">
   ${sideHead('story',r.done?(meridian?'第一章终':'旧约已了'):'当前章节')}
   <h3>${esc(locked?'等待起货':titleOf(c,p))}</h3>
   <p class="sub mb mt">${esc(r.done?p.endings[r.ending].summary:locked?'取回货箱后再靠港。':q.goal)}</p>
   ${locked?'':btn('story',r.done?(meridian?'重读章末':'重读尾声'):q.ready?'继续阅读':'在海图上标记','primary')}
   ${ribbon('已收录的物证','glass',flag(r.clues.length+' 件'))}
   <div class="scroll grow" data-scroll="clues">
   ${r.clues.slice().reverse().map(k=>`<div class="clue"><b>${esc(p.clues[k][0])}</b><p class="sub">${esc(p.clues[k][1])}</p></div>`).join('')||'<p class="sub">搜集的物证与细节将在这里留档。</p>'}
   </div>
  </aside>
 </div>`;
}
function letters(a){
 const {c,pack:p}=a,r=c.story;
 const keys=r.letters.slice().reverse();
 if(!keys.length)return `<div class="paper grow stack center">${empty('信箱还是空的。远航途中别忘了来看看。','book')}</div>`;
 const chosen=keys.includes(a.letter)?a.letter:keys[0],entry=p.letters[chosen];
 return `<div class="roomBody postRoom">
 <div class="panel pad stack">
  ${sideHead('book','未焚的信',flag(keys.length+' 封'))}
  <div class="scroll grow">
   ${keys.map(k=>`<button class="historyLink ${chosen===k?'on':''}" ${act('letter:'+k)}><small>${esc(p.letters[k][1])}</small><b>${esc(p.letters[k][0])}</b></button>`).join('')}
  </div>
 </div>
 <article class="letterPage stack">
  <div class="scroll grow" data-scroll="letter-${chosen}"><h2>${esc(entry[0])}</h2><div>${esc(entry[1])}</div><p>${esc(entry[2])}</p></div>
 </article></div>`;
}
function ledger(a){
 const c=a.c;
 return `<div class="roomBody financeRoom">
  <section class="paper pad stack">
  ${sideHead('credits','收支明细',flag('最近 '+c.ledger.length+' 笔'))}
  <div class="ledgerHead"><span>航海日</span><span>类别</span><span>事项</span><span>金额</span><span>余额</span></div>
  <div class="scroll grow" data-scroll="credits">${c.ledger.map(x=>`<div class="ledgerRow"><small>D${x.day}</small><span>${flag(esc(x.kind))}</span><div>${esc(x.what)}</div><span>${money(x.delta)}</span><span>${comma(x.post)}</span></div>`).join('')||empty('还没有收支记录。','credits')}</div>
  </section>
  <aside class="panel pad stack">
    ${sideHead('trade2','商会账本')}
    <div class="scroll grow">
    ${row('银铢余额',count(c.credits))+row('随船存货成本',count(worth(c.cargo)))+row('在库货物成本',count(sum(c.ports,p=>worth(p.hold))))+row('现货与商约已实现毛利',money(c.tradeProfit))}
    ${ribbon('各项累计净收支','credits')}
    ${Object.entries(c.report).map(([k,v])=>row(esc(k),money(v))).join('')}
    <div class="tint mt">商队按实收实付入账 · 库存按成本计</div>
    </div>
  </aside>
 </div>`;
}
function companyLog(a){
 const c=a.c,battles=a.tab.log==='battles';
 // Older campaigns wrote the continuation caption into the general ledger.
 const silent=new Set();
 if(!battles)for(const h of c.story?.history||[]){
  const node=a.pack?.nodes[h.id];
  if(node?.choices.some(q=>q.silent&&q.label===h.answer))silent.add(node.title+'\n'+h.answer);
 }
 const records=battles?c.memories:c.log.filter(x=>(!a.logFilter||a.logFilter===x.category)&&
  !(x.category==='旧约'&&silent.has(x.title+'\n'+x.text)));
 const log=battles?records.map((x,i)=>`<button ${act('historyBattle:'+i)} class="battleMemory">
   <div class="hflex gap"><small>D${x.day}</small>${flag(x.won?'凯旋':'撤回',x.won?'good':'bad')}<b>${esc(x.name)}</b><small>${timer(x.time)}</small>
   <span class="push">${esc(x.reason)}</span>${ico('next',16)}</div></button>`).join(''):records.map(x=>`<div class="observation">
  <small>D${x.day}</small><div>${flag(esc(x.category),x.category==='发现'?'gold':'')}</div>
  <div><b>${esc(x.title)}</b><p>${esc(x.text)}</p></div></div>`).join('');
 const options=[...new Set(c.log.map(x=>x.category))].map(k=>[k,k]);
 return `<div class="roomBody logRoom">
 <aside class="panel pad stack">
  <div class="logBrand">${emblem(93)}<h3>${esc(c.company)}</h3></div>
  <div class="scroll grow">
   ${row('航海日','D'+c.day)+row('商会折算航程',comma(c.miles)+' 海里')+row('到过的港口',c.visited.length+' / '+PORTS.length)+row('发现的舰型',c.collection.length+' 型')+row('胜利场次',c.victories)+row('拍卖成交',c.bidsWon+' 艘')+row('商约履行',c.ordersDone+' 单')+row('工坊制造',c.batches+' 批')+row('商队实交 / 航次',(c.freightTrips??c.autoTrips)+' / '+c.autoTrips)}
  </div>
 </aside>
 <section class="paper stack pad">
 ${sideHead(battles?'battle':'book',battles?'海战记录':'航海日志',battles?flag('保留最近 16 场'):select('logFilter',[['','全部事件'],...options],a.logFilter))}
 <div class="scroll grow" data-scroll="log-${a.tab.log}-${a.logFilter}">${log||empty('航海记还在等待你的冒险。','book')}</div>
 </section></div>`;
}
function pilotRecord(a){
 const c=a.c,b=deliveryBook(c),signed=Object.keys(b.ports).length;
 const ports=PORTS.map((p,i)=>{
  const r=b.ports[i],name=r&&(c.ships.find(q=>q.id===r.flag)?.name||r.name);
  return `<div class="portEndorsement ${r?'signed':''}">
   <div class="inkSeal">${ico(['home','workshop','trade','glass','compass','ship','flag','fleet'][i],36)}<small>${pad2(i+1)}</small></div>
   <div><h3>${p.name}</h3>${r?`<p>D${r.day} · ${esc(name)}</p><small>稳靠 ${r.count} 次 · 最小偏差 ${r.offset.toFixed(1)} 米</small>`:
    `<p>${p.epithet}</p><small>载货带缆，全程无碰撞</small>`}</div>
  </div>`;
 }).join('');
 return `<div class="roomBody logRoom">
 <aside class="panel pad stack">
  ${sideHead('compass','引水簿',flag(signed+' / 8',signed===8?'gold':''))}
  <div class="scroll grow">
   ${row('跨港航次',b.trips)+row('实航里程',lengthText(b.metres))+row('亲自掌舵',lengthText(b.hand))+
    row('无碰撞航次',b.clear)+row('双缆靠泊',b.berths)+row('累计减免',money(b.paid))}
   <div class="pilotRules" data-tip="跨港抵达时有货即可计入，途中捞的货也算。各港记录首次签章的旗舰和最小靠泊偏差。">跨港载货 · 先付全额航费</div>
   ${row('双缆靠泊','返 13%')+row('双缆且无碰撞','返 24%')}
   <div class="pilotRules" data-tip="带缆返 13%，无碰撞带缆返 24%，两者不叠加。全程无碰撞且亲自掌舵满七成航程另返 6%，外锚地接驳也适用。">无碰撞且手动掌舵 ≥ 70% 航程　另返 6%（含接驳）</div>
  </div></aside>
 <section class="paper stack pad">
 ${sideHead('book','八港签章',signed===8?flag('八港通航','gold'):flag('无碰撞 · 载货 · 双缆'))}
 <div class="stampPages scroll grow" data-scroll="pilot-record">${ports}</div>
 </section></div>`;
}
export function logbook(a){
 const c=a.c,r=c.story,t=a.tab.log;
 const list=[['news','航海日志'],['pilots','引水簿'],['ledger','账本'],['battles','战报']];
 if(r)list.unshift(['story',a.pack.id==='meridian-v1'?'剧情记录':'旧约与物证'],['letters','来信　'+r.letters.length]);
 return `<div class="room">
 ${head('log','第 '+c.day+' 天',tabs('go:log',list,t))}
 ${t==='story'&&r?logStory(a):t==='letters'&&r?letters(a):t==='ledger'?ledger(a):t==='pilots'?pilotRecord(a):companyLog(a)}
 </div>`;
}
function eventPlan(c,e){
 switch(e.kind){
  case 'intercept':
   return {art:'wake',words:'黑旗船队在航道中央横过身子，炮门一扇扇打开。对方要你为身后的船交一笔买路钱。',list:[
    ['sortie:intercept','展开战列，迎上去。','获胜后本航段会得到一段时间的巡防保护。',true],
    ['evade:pay','付钱买路，照原定日期靠港。','花费 '+comma(e.bid)+' 银铢。',false,c.credits<e.bid],
    ['evade:dodge','熄掉桅灯，绕远海。','耽误两天，追加开销 '+comma(Math.min(c.credits,Math.round(e.bid*.22)))+' 银铢。']
   ]};
  case 'wreck':
   return {art:'funeral',words:'断桅上系着一顶厨师帽，迎着风一上一下。礁石上的水手打手势，告诉你沉船的轮机还挂在浅滩。',list:[
    ['evade:rescue','放下小艇，带水手回家。','耗时一天。酬金 680 银铢，声望与见闻各 +2。'],
    ['evade:salvage','把铁架拖上来。','耗时一天。回收 '+(has(c,'salvage')?6:3)+' 钢材、1 机芯。']
   ]};
  case 'courier':
   return {art:'office',words:'驿船的邮差丢了半边桨。他说，挂号信都要送往拍卖厅，封蜡里夹着四位大买家的底价。',list:[
    ['evade:mail','替他跑完最后一段。','耗时一天，收取 '+comma(has(c,'airMail')?1660:774)+' 银铢。'],
    ['evade:listen','别拆信。听他说说行里的人。','本轮两件拍品的竞价上限公开，见闻 +1。']
   ]};
  case 'beacon':
   return {art:'gate',words:'引航灯倒在了水里，一位守灯人费劲地划着小艇，想把火苗顶到浪尖以上。',list:[
    ['evade:repair','用密木重搭灯架。','消耗随船密木 3 箱，酬金 1,110 银铢，声望 +2，保护航线 36 天。',false,qty(c.cargo,'wood')<3],
    ['evade:rescue','陪他值一夜班。','耗时一天，声望 +1，保护航线 16 天。']
   ]};
  case 'wild':{
   const z=NESTS[e.type],s=HULLS[e.type],[k,n]=z.need,v=qty(c.cargo,k)+qty(c.ports[c.at].hold,k),cost=Math.round(s.price*.288);
   const limit=yardGoal(c,YARD.offshore);
   if(limit)return {art:'dawn',title:z.title,words:z.find,list:[
    ['adopt:wait','先把位置记下来。',limit+'大船台开放后，重返这里免勘探费。']
   ]};
   return {art:'dawn',title:z.title,words:z.find,list:[
    ['adopt:supplies',z.method+'。',nameOf(k)+' ×'+n+'　·　现有 '+v+' 箱。',false,v<n],
    ['adopt:pay',z.offer+'。','需要 '+comma(cost)+' 银铢。',false,c.credits<cost],
    ['adopt:wait','在海图留下记号，我会再来。','从本港「海事 → 远洋勘探」重返这里，免勘探费。']
   ]};
  }
 }
}
export function encounter(a){
 const c=a.c,e=c.encounter,p=eventPlan(c,e);
 if(!['intercept','wild'].includes(e.kind))p.list.push(['evade:ignore','继续原来的航程。']);
 return `<div class="fill incident solid">
  <div class="sceneBg" style="${applyArt(p.art)}"></div>
  <div class="incidentShade fill"></div>
  <div class="incidentUtilities actions">${iconBtn('guide','info','船长手册')+iconBtn('menu','gear','菜单')}</div>
  <div class="paper stack incidentSheet">
   <div class="eyebrow">OFFSHORE　·　第 ${c.day} 天　${portName(c.at)}</div>
   <h1>${esc(p.title||e.title)}</h1><p>${esc(p.words)}</p>
   ${e.enemy?`<div class="enemyLine">${e.enemy.map(k=>`<div>${pic(k)}<small>${typeName(k)}</small></div>`).join('')}</div>`:''}
   <div class="scroll">${p.list.map(([v,t,q,f,d],i)=>option(v,i,t,q,f,d)).join('')}</div>
   <div class="row mt">${count(c.credits,'credits',true)}<span>主队 ${c.fleet.length} 艘</span></div>
  </div>
  ${e.kind==='wild'?`<div class="foundHull">${pic(e.type)}<h1>${typeName(e.type)}</h1><p>${HULLS[e.type].role}　·　${HULLS[e.type].trait.action}</p></div>`:''}
 </div>`;
}
export function chapterAction(a,k,v){
 const c=a.c,r=c?.story;
 if((k==='read'||k==='answer')&&readingOverlay(a))return true;
 switch(k){
  case 'story':{
   if(!r){a.go('log','news');break}
   const s=currentScene(c,a.pack);
   if(r.done)a.go('ending');
   else if(blocked(r,s))a.say('取回货箱后再靠港。');
   else if(s.ready)a.go('cut');
   else {a.to=s.where[0];a.go('chart')}
   break;
  }
  case 'read':{
   const q=currentScene(c,a.pack);
   if(!q?.ready||blocked(r,q))break;
   if(q.finalLine&&+v>0){if(q.choices.length===1&&+v===1)chapterAction(a,'answer',q.choices[0].order);break}
   read(a.pack,r,c.at,+v);a.persist();a.render();break;
  }
  case 'answer':{
   const s=currentScene(c,a.pack),choice=s?.choices.find(q=>q.order===+v);
   if(!choice||!s.ready||!s.finalLine||blocked(r,s))break;
   const clues=r.clues.length,mail=r.letters.length;
   const action=()=>a.run(()=>actStory(c,a.pack,+v),'',()=>{
    if(r.clues.length>clues)a.say('物证入册 · '+a.pack.clues[r.clues.at(-1)][0]);
    if(r.letters.length>mail)a.say('新信件 · '+a.pack.letters[r.letters.at(-1)][0]);
    if(choice.sail){a.castOff();return}
    if(r.done){a.go('ending');a.audio.play('win');return}
    const next=currentScene(c,a.pack);
    if(next.ready&&!blocked(r,next))a.go('cut');
    else if(blocked(r,next))a.go('port');
    else {a.to=next.where[0];a.go('port');a.say(next.goal)}
   });
   if(choice.battle)a.confirm(choice.battle.name||'准备海战',`<p class="dialogText">${esc(choice.hint||choice.battle.tip||'即将与敌军接战。')}</p><p class="mt sub">主队 ${c.fleet.length} 艘　·　来敌 ${choice.battle.enemies.length} 艘。也可以暂离故事，在船坞整备。</p>`,action,'进入海战');
   else action();
   break;
  }
  case 'mem':a.memory=+v;a.render();break;
  case 'letter':a.letter=v;a.render();break;
  case 'evade':case 'adopt':{
   const old=c.credits;
   a.run(()=>k==='evade'?evade(c,v):adopt(c,v),'',()=>{
    a.go('port');
    if(c.credits!==old)a.say('银铢 '+(c.credits>old?'+':'')+comma(c.credits-old));
    if(a.afterSail)a.arrival();
   });break;
  }
  default:return false;
 }
 return true;
}
