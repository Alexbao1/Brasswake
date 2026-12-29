import {esc,clamp,percent,comma} from '../math.js';
import {HULLS,TYPES,PAINTS,FITS,SLOTS,stats} from '../game/hulls.js';
import {workPaint} from '../game/workboat.js';
import {FAMILIES,TRAITS,SOURCES} from '../game/registry.js';
import {bankTurn,deviceSolution,sideName} from './tacticalAdvice.js';
import {fireCheck} from '../sim/guns.js';
import {DRILL_BEARINGS,practiceSpec} from '../game/battleRules.js';
import {details,milling} from '../game/keel.js';
import {shipSize} from '../game/shipSize.js';
import {typeName} from '../game/shipNames.js';
import {keyNumbers,mountComparisons} from './shipCompare.js';
import {previewWindow} from './previewControls.js';
import {PORTS} from '../game/atlas.js';
import {SCENARIOS,GOALS,createBattle} from '../sim/battle.js';
import {FORMS,WEATHER_NAME,sideOf} from '../sim/world.js';
import {ico,emblem,btn,bn,iconBtn,keycap,pic,hint,act,count,sideHead,buttonLine,flag,hotkeys,stat,sep,select,applyArt,options} from './kit.js';
import {desktop,summary} from './archive.js';
import {FOUNDERS,KEELS,STARTER_FITS,founderPreview} from '../game/founder.js';
import {likeness,printBoats} from './portraits.js';

const PAGES=['hull','keel','colors','parts'];
const starterNames={
 kite:['青鸟','晨雾','邮差','逐浪','海风笔记'],
 freight:['满仓','麦穗','稻香','南风记','长街灯火'],
 winch:['拉锚','夜钓','拾星','寻铃','风浪留声'],
 swift:['追风','飞鱼','剪浪','小弦月','浪花来信']
};
function startDraft(a){
 const d=a.founder??={};
 d.seed??=Date.now()>>>0;d.parts??=[];d.page??='hull';
 return d;
}
export function founderChoice(a,field,value){
 if(a.page!=='new')return;
 const d=startDraft(a),key=+value;
 const pressed=a.screen?.querySelector('button:focus')?.dataset.act;
 if(field==='lead'&&a.free&&FOUNDERS.includes(value))a.startType=value;
 else if(field==='startMode'){
  if(value!=='free'&&value!=='story')return;
  if(a.free)d.freeHull=a.startType;
  a.free=value==='free';
  a.startType=a.free&&FOUNDERS.includes(d.freeHull)?d.freeHull:'freight';
 }
 else if(field==='page'&&PAGES.includes(value)){
  d.page=value;a.inspectSection=value==='keel'?'new':'';
 }
 else if(field==='tune'&&KEELS.includes(key))d.tune=key;
 else if(field==='flag'&&Number.isInteger(key)&&details[key])d.flag=key;
 else if(field==='paint'&&Number.isInteger(key)&&PAINTS[key])d.paint=key;
 else if(field==='part'&&Number.isInteger(key)&&STARTER_FITS[key]){
  d.parts=d.parts.includes(key)?d.parts.filter(i=>i!==key):[...d.parts,key];
 }else if(field==='name'){
  const list=starterNames[a.startType];
  a.name=list[(list.indexOf(a.name?.trim()||list[0])+1)%list.length];
 }else return;
 a.render();
 if(pressed)[...a.screen.querySelectorAll('button[data-act]')].find(el=>el.dataset.act===pressed)?.focus({preventScroll:true});
}

// First trip into 3D. Keep the last menu behind a light glass cover while
// the local sky and ship materials are being prepared.
export function readyShip(mode){
 const card=document.createElement('div');
 card.className='launchCurtain solid fill';
 card.setAttribute('role','status');card.setAttribute('aria-live','polite');
 const title={choose:'看看船',battle:'舰队就位',resume:'翻开航海日志',sail:'扬帆起航'}[mode];
 const hint=mode==='battle'?'射界是炮口能瞄准的范围。':mode==='resume'?'正在接着上次的航程。':'';
 card.innerHTML=`<div class="launchCard paper">
  <div class="loadingRose">${emblem(86)}</div><h2>${title}</h2>
  ${hint?'<b>准备海图与舰船</b><small>'+hint+'</small>':''}
 </div>`;
 return card;
}

export function home(a){
 const resume=summary(0),valid=resume&&!resume.corrupt;
 const main=(actId,ic,title,sub,highlight=false)=>`<button class="menuLine ${highlight?'keyed':''}" ${act(actId)}>${ico(ic,26)}<span>${title}<small>${sub}</small></span>${ico('next',20)}</button>`;
 const anim=Array.from({length:31},(_,i)=>`<i style="--x:${i*43%97}%;--y:${i*11%52}%;--t:${7+i%11}s;--d:-${i*5%16}s;--r:${1+i%3}px"></i>`).join('');
 return `<div class="splashPage fill solid">
  <div class="chartEdge fill" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <div class="sceneBg" style="${applyArt('tide','58% center')}"></div><div class="titleVeil fill"></div>
  <div class="embers fill">${anim}</div>
  <div class="menuContent">
   <div class="titleBrand">
    <div class="hflex gap center"><i></i>${emblem(74)}<i></i></div>
    <h1>烬<span>潮</span></h1><div>BRASSWAKE</div>
   </div>
   <div class="menuItems">
   ${valid?main('load:0','compass','继续航程',esc(resume.company)+'　·　第 '+resume.day+' 天　·　'+resume.at,true):!resume?main('quick','compass','断钟夜','从序章开始',true):''}
   ${main('new','ship','新的航程','选船、取名',!!resume&&!valid)}
   ${main('scenario','battle','海战演练','舰队战役　／　自定海战')}
   ${main('archive','book','航海存档','读档与备份')}
   </div>
  </div>
  <div class="splashLower hflex">
   ${btn('options',bn('设置','gear'),'ghost')+btn('guide',bn('船长手册','info'),'ghost')+(desktop?btn('quit',bn('退出游戏','power'),'ghost'):'')}
   <span class="push">断瓷海　 ·　烬潮后一百年　　<i></i>　　BRASSWAKE　1.10.0</span>
  </div>
  <div class="splashUpper hflex gap">
   ${iconBtn('sound',a.options.mute?'silent':'sound',a.options.mute?'打开声音':'静音','round')+iconBtn('fullscreen','expand','切换全屏 · F11','round')}
  </div>
 </div>`;
}
function sectionTop(title,en,tip){
 return `<header class="sectionTop flex gapLg">${iconBtn('back','left','返回 · Esc','round',25)}
 <div><span class="eyebrow">${en}</span><h1>${title}</h1></div>${tip?`<p class="faint">${tip}</p>`:''}
 <div class="push hflex gap">${iconBtn('guide','info','船长手册','ghost')+iconBtn('options','gear','设置','ghost')}</div></header>`;
}
const longestStarter=Math.max(...FOUNDERS.map(k=>HULLS[k].length));
const roles={
 kite:{job:'护航',feel:'转向平稳'},
 freight:{job:'货运',feel:'货舱大'},
 winch:{job:'打捞',feel:'绞盘起货'},
 swift:{job:'探路',feel:'转弯快'}
};
const longTitle=name=>Array.from(name).length>4;
const hex=num=>'#'+num.toString(16).padStart(6,'0');
const option=(action,current,html,attrs='')=>
 `<button type="button" ${act(action)} aria-pressed="${current}" ${attrs}>${html}</button>`;
function pennant(which,paint){
 const paths=['M3 4 45 7 31 15 45 23 3 25Z','M3 4 45 14 3 25Z','M3 4 49 14 21 14 48 20 3 22Z','M3 4 30 5 30 24 3 25Z'];
 return `<svg width="48" height="28" viewBox="0 0 53 30" fill="none" aria-hidden="true">
  <path stroke="#e5be76" stroke-width="2.4" d="M3 1v28"/>
  <path stroke="#f7daa1" stroke-width="1.5" fill="${hex(paint.flag)}" d="${paths[which]}"/>
  <path fill="#ffe4a5" d="m13 10 4 4-4 4-4-4z"/>
 </svg>`;
}
function papers(a,o){
 const {flagship:v,funds}=o,s=stats(v),career=!!a.free;
 return `<section class="paper charterSheet" aria-label="首航契约">
  <div class="charterBody">
   <div class="charterHeading"><h2>首航船契</h2>${pennant(v.keel.flag,workPaint(v))}</div>
   <div class="startCards" role="group" aria-label="选择玩法">
    ${option('startMode:story',!career,'<span><b>淹没的子午线</b><small>主线故事</small></span>',`style="${applyArt('clockfall')}"`)}
    ${option('startMode:free',career,'<span><b>自由航海</b><small>无主线</small></span>',`style="${applyArt('wake')}"`)}
   </div>
   <div class="newField"><label for="companyName">商会名</label><input id="companyName" data-input="company" maxlength="14" type="text" placeholder="潮汐商会" value="${esc(a.company)}"></div>
   <div class="newField"><label for="captainName">船名</label><input id="captainName" data-input="name" maxlength="14" type="text" placeholder="${s.first}" value="${esc(a.name)}">${iconBtn('founder:name','restart','换个船名','round')}</div>
   <div class="starterSpec">
    <div><strong>${typeName(s)}</strong><span>${shipSize(s)} · ${s.length} 米 · 纯帆</span></div>
    ${keyNumbers(s)}
    <div class="starterFitReadout">${career?'货物按箱计量，每箱占一个舱位。':'白鲸湾造　·　左右舷各三门炮'}</div>
   </div>
   <div class="departurePurse" aria-live="polite"><span>出港余款</span>${count(funds.credits)+count(funds.steel,'steel')+count(funds.cores,'cores')}</div>
  </div>
  <div class="charterActions">${btn('start',bn(career?'启航':'开启序章','compass',21),'primary big')}</div>
 </section>`;
}
// The portrait studio works one hull at a time. Keep the whole row in
// colour, even when a print fails or the renderer isn't available yet.
function starterProfile(boat){
 const p=workPaint(boat);
 const rig={
  kite:'M48 12Q71 16 84 42L48 39Z M45 17L16 43L45 38Z M86 24L106 45L86 41Z',
  freight:'M35 12H65L63 25H33Z M31 28H66L64 42H28Z M77 21H97V32H75Z M74 34H98V44H72Z',
  winch:'M39 12L69 22L63 42L39 38Z M35 22L14 42L35 39Z',
  swift:'M54 8Q82 19 102 43L54 38Z M50 12L12 41L50 37Z'
 }[boat.type];
 const mast={kite:47,freight:49,winch:38,swift:53}[boat.type];
 return `<svg class="starterProfile" viewBox="0 0 120 68" aria-hidden="true">
  <path stroke="#e0ac6b" stroke-width="2" d="M${mast} 48V4${boat.type==='freight'||boat.type==='kite'?'M85 48V17':''}"/>
  <path fill="${hex(p.flag)}" d="M${mast} 4l18 3-18 3Z"/>
  <path fill="${hex(p.canvas)}" stroke="#ffeac2" stroke-linejoin="round" d="${rig}"/>
  ${boat.type==='winch'?'<path d="M76 47V21L107 30V41q0 5-4 1M76 42L101 29" fill="none" stroke="#e7b778" stroke-width="2.5"/>':''}
  <path fill="${hex(p.hull)}" stroke="#e2ac6c" d="M5 45Q61 53 114 44L104 57Q64 64 19 58Z"/>
  <path stroke="${hex(p.trim)}" stroke-width="4" fill="none" d="M14 49Q59 56 108 49"/>
  <path stroke="#ffd89b" stroke-width="2" stroke-dasharray="4 6" d="M23 51H98"/>
  <path stroke="#86d6d3" stroke-width="2" d="M14 62h91M29 66h43"/>
 </svg>`;
}
function groupStarterPrints(row){
 if(!row)return;
 const prints=[...row.querySelectorAll('.hullPrint img')];
 if(prints.length!==FOUNDERS.length)return;
 const ready=()=>{
  if(!prints.every(img=>!img.hasAttribute('data-print')&&img.complete&&img.naturalWidth>0&&!img.src.startsWith('data:image/svg')))return;
  row.classList.add('printsReady');
  row.removeEventListener('load',ready,true);
 };
 row.addEventListener('load',ready,true);
 ready();
}
function shipChoices(s,d,o,free){
 const page=PAGES.includes(d.page)?d.page:'hull',q=o.flagship.keel;
 const paint=workPaint(o.flagship);
 const tabs=[
  ['hull','船体',typeName(s)],['keel','龙骨',milling[q.tune].name],['colors','船漆与旗',paint.name],['parts','加装',d.parts.length?d.parts.length+' 件':'原装']
 ].map(([key,title,value])=>option('founder:page:'+key,page===key,`<b>${title}</b><span>${value}</span>`)).join('');
 let choices;
 if(page==='hull'){
  choices=!free?`<div class="birthCard">
   <span><small>西南帆贸诸湾　　·　　白鲸湾</small><b>驮鲸型</b>
    <p>潮水退到最下面一级台阶，它还接得到码头的货。</p>
   </span>
   ${btn('founder:page:colors','挑船漆与旗','sml')}
  </div>`:FOUNDERS.map(k=>{
   // Show the same paint, pennant, rig and optional fittings as the
   // signed fleet. A catalogue plate can have a different propulsion plant.
   const boat=s.key===k?o.flagship:founderPreview(d.seed,{...d,lead:k}).flagship;
   const type=HULLS[k],size=shipSize(type),{job,feel}=roles[k];
   // Model thumbnails are cropped to fit. A common metre scale below
   // each print makes length comparable even with very different mast heights.
   const scale=(type.length/longestStarter*100).toFixed(3)+'%';
   return option('lead:'+k,s.key===k,
    `<span class="hullPrint" style="--loa:${scale}">${starterProfile(boat)}${likeness(boat)}<small>${type.length} 米</small></span>
     <span class="hullTags"><b>${typeName(type)}</b><small>${size} · ${job}</small><strong>${feel}</strong></span>`);
  }).join('');
 }else if(page==='keel'){
  choices=KEELS.map(key=>option('founder:tune:'+key,q.tune===key,
   `<b>${milling[key].name}</b><small>${milling[key].spec}</small>`)).join('');
 }else if(page==='colors'){
  const swatches=PAINTS.map((_,paint)=>workPaint({...o.flagship,paint}));
  choices=`<div class="swatches" role="group" aria-label="船漆">${swatches.map((p,i)=>option('founder:paint:'+i,i===q.paint,
   `<i style="--wood:${hex(p.hull)};--trim:${hex(p.trim)};--cloth:${hex(p.canvas)};--goldBand:${hex(p.stripe)}"></i>`,
   `aria-label="${p.name}" ${hint(p.name)}`)).join('')}</div>
   <div class="pennants" role="group" aria-label="船旗">${details.map((name,i)=>option('founder:flag:'+i,i===q.flag,pennant(i,paint)+'<span>'+name+'</span>')).join('')}</div>`;
 }else{
  choices=STARTER_FITS.map(({name,slot,index,note},key)=>{
   const price=FITS[SLOTS[slot]][index];
   return option('founder:part:'+key,d.parts.includes(key),
    `<b>${name}</b><small>${note.replace('，迎风仍要换舷','')}</small><span>${count(price[2])}${count(price[3],'steel')}</span>`);
  }).join('');
 }
 return `<div class="startBench">
  <div class="charterTabs" role="group" aria-label="调整旗舰">${tabs}</div>
  <div class="shipOptions edit-${page}" role="group" aria-label="可选方案">${choices}</div>
 </div>`;
}
function updateDrawing(a){
 if(typeof requestAnimationFrame!=='function'||!a.screen)return;
 // The page html is inserted synchronously after newVoyage returns.
 // Bind before the first input event, even if WebGL has not painted yet.
 queueMicrotask(()=>{
  if(a.page!=='new'||a.preparing)return;
  groupStarterPrints(a.screen.querySelector('.shipOptions.edit-hull'));
  const input=a.screen.querySelector('#captainName');
  if(!input)return;
  input.oninput=()=>{
   const title=input.value.trim()||input.placeholder;
   const caption=a.screen.querySelector('.founderName');
   if(!caption)return;
   caption.textContent=title;
   caption.parentElement.classList.toggle('long',longTitle(title));
  };
 });
 requestAnimationFrame(()=>{
  if(a.page!=='new'||a.preparing)return;
  // Only the four hull selectors use prints.
  if(!a.view&&a.ensureView){
   try{a.ensureView();printBoats(a.view)}
   catch(err){a.lost(err)}
  }
 });
}
export function founderComparison(a,v,key,field,id){
 const d=a.founder,options={...d,lead:a.startType,name:a.name};
 let title='';
 if(key==='lead'&&FOUNDERS.includes(field)&&field!==v.type)options.lead=field;
 else if(key==='founder'&&field==='tune'&&KEELS.includes(+id)&&+id!==v.keel.tune){
  options.tune=+id;title=milling[id].name;
 }else if(key==='founder'&&field==='part'&&STARTER_FITS[id]){
  const remove=d.parts.includes(+id);
  options.parts=remove?d.parts.filter(i=>i!==+id):[...d.parts,+id];
  title=(remove?'拆下':'加装')+STARTER_FITS[id].name;
 }else return;
 return [v,founderPreview(d.seed,options,a.free).flagship,title];
}
export function newVoyage(a){
 if(!a.free)a.startType='freight';
 const d=startDraft(a),o=founderPreview(d.seed,{...d,lead:a.startType,name:a.name},a.free);
 const v=o.flagship;
 mountComparisons(a,(...args)=>founderComparison(a,v,...args));
 updateDrawing(a);
 return `<div class="pageBase solid fill creation">
  ${sectionTop('新的航程','白鲸湾','')}
  <div class="creationInner">
   ${papers(a,o)}
   <section class="starterChoice">
    <div class="starterArt">
     <div class="candidateName${longTitle(v.name)?' long':''}">
      <h2 class="founderName">${esc(v.name)}</h2>
     </div>
     ${previewWindow(a,v,true)}
    </div>
    ${shipChoices(HULLS[v.type],d,o,a.free)}
   </section>
  </div>
 </div>`;
}
export function counts(types){
 return `<div class="combatStrength"><span>${ico('ship',17)} ${types.length} 艘</span><span>${ico('hull',17)} ${comma(types.reduce((a,k)=>a+HULLS[k].hp,0))} 舰体</span><span>${ico('rifle',17)} ${types.reduce((a,k)=>a+HULLS[k].guns,0)} 单舷炮位</span></div>`;
}
function teamList(side,types,editable=false){
 return `<section class="enlist">
  <h3 class="flex gap">${ico('flag',19)} ${side==='friends'?'我方舰队':'对方舰队'}${editable?btn('emptyTeam:'+side,'清空','ghost sml push'):''}</h3>
  ${counts(types)}
  <div class="enlistRow scroll">${types.map((k,i)=>`<button class="enlistShip" ${act(editable?'dropShip:'+side+':'+i:'viewType:'+k)} ${hint(HULLS[k].role+' · '+TRAITS[k].action+(editable?'\n点击移出舰队':''))}>${pic(k,'',typeName(k))}<small>${typeName(k)}</small>${editable?ico('x',13):''}</button>`).join('')||'<p class="faint">从舰谱里挑一艘船</p>'}</div>
 </section>`;
}
// Preview a disposable real deployment. Nothing is launched or added to saves.
function compareFlagships(c){
 const w=createBattle(practiceSpec(c)),own=w.ships[0],enemy=w.ships[c.friends.length];
 const choices=TYPES.map(k=>[k,typeName(k)+' · '+TRAITS[k].action]);
 const card=(u,t)=>{
  const id=u.team?'drillEnemy':'drillFlag',side=sideOf(u,t),error=fireCheck(w,u,t),g=deviceSolution(w,u,t);
  const q=error==='射界外'?bankTurn(u,t)+'炮口就能对上':error||'可齐射';
  return `<div class="drillCard">
   <label class="drillPick">${u.team?'敌方':'我方'}旗舰 ${select(id,choices,u.type)}</label>
   <div class="drillStats"><span>Q ${sideName(side)}炮</span><b class="${!error?'good':''}">${esc(q)}</b>
    <span>G ${esc(g.name)}${g.limited?' ±'+g.angle+'°':''}</span><b class="${g.ready?'good':''}">${esc(g.status)}</b></div>
  </div>`;
 };
 return `<div class="briefingRow drillCards">${card(own,enemy)+card(enemy,own)}</div>`;
}
export function scenario(a){
 const c=a.exercise,custom=c.id==='custom',f=a.side;
 const original=SCENARIOS.find(s=>s.id===c.id);
 const command=btn('drillCommand',ico('flag',18)+(a.drillManual?'全舰手动':'旗舰委任')+' ⇄','drillCommand ghost',
  a.drillManual?'切回旗舰委任，让船长照管僚舰':'你掌旗舰，僚舰听令行动。点击换成全舰手动');
 const button=btn('practice',bn('进入海战','battle',23),'primary big',a.drillManual?'空格暂停，给各船指路':'你掌旗舰。进攻、护航和布阵都能在舰桥下令',!(c.friends.length&&c.enemies.length));
 if(custom&&a.customizing){
  const chooseShips=TYPES.filter(t=>a.selectFamily<0||TRAITS[t].family===a.selectFamily);
  return `<div class="fill solid pageBase prepPage">
    <div class="sceneBg" style="${applyArt('wake')}"></div><div class="shadeBase fill"></div>
    ${sectionTop('自定海战','ADMIRALTY　·　FREE PLAY','双方各选 1 至 12 艘船。点右边的船就能把它移出舰队，第一艘是旗舰。')}
    <div class="freePrep">
     <section class="panel pad stack">
      <div class="hflex gap mb"><h3>试航船册</h3>${select('selectFamily',[[-1,'全部 '+TYPES.length+' 型'],...FAMILIES.map((p,i)=>[i,p])],a.selectFamily,'push')}
      ${btn('addTo:friends','加入我方',f==='friends'?'aqua':'')+btn('addTo:enemies','加入对方',f==='enemies'?'gold':'')}</div>
      <div class="pickerGrid scroll" data-scroll="picker">${chooseShips.map(k=>`<button class="pickerShip" ${act('squad:'+k)} ${hint(HULLS[k].role+'　'+TRAITS[k].action+'\n'+TRAITS[k].combat)}>${pic(k,'',typeName(k))}<b>${typeName(k)}</b><small>${HULLS[k].role}</small></button>`).join('')}</div>
     </section>
     <section class="panel stack pad">
      <div class="scroll grow">${teamList('friends',c.friends,true)+teamList('enemies',c.enemies,true)}
       <div class="formGrid mt">
        <label>海域${select('exercise-setup',[['meeting','外洋'],['cross','交错'],['reef','岛链'],['trafalgar','双列破阵'],['escort','狭道']],c.setup)}</label>
        <label>海况${select('exercise-weather',Object.entries(WEATHER_NAME),c.weather)}</label>
        <label>目标${select('exercise-goal',Object.entries(GOALS),c.goal)}</label>
        <label>初始队形${select('exercise-form',Object.entries(FORMS),c.form||'wake')}</label>
        <label>风向${select('exercise-wind',[[0,'向东'],[1.571,'向南'],[3.142,'向西'],[-1.571,'向北']],c.wind)}</label>
        <label>敌方战法${select('exercise-ai',[['cadet','初习'],['normal','机动'],['line','坚持纵列'],['raider','集中攻旗']],c.ai||'normal')}</label>
       </div></div>
       <div class="actions end mt">${command+btn('back','返回演练')+button}</div>
     </section>
    </div></div>`;
 }
 return `<div class="fill pageBase prepPage solid">
   <div class="sceneBg" style="${applyArt('wake')}"></div><div class="shadeBase fill"></div>
   ${sectionTop('海战演练','WAR　ROOM','放心试船。演练不会损伤你的船，也不消耗物资。')}
   <div class="scenarioInner">
    <aside class="fleetScenarios stack gap">${SCENARIOS.map((k,i)=>`<button ${act('pickScenario:'+i)} class="trial ${c.id===k.id?'active':''}"><span>0${i+1}</span><div>${k.name}<small>${k.tag}</small></div>${ico('next',19)}</button>`).join('')}</aside>
    <article class="scenarioPanel paper stack">
     <div class="trialArt" style="${applyArt(['wake','tide','aether','wake','tide','wake'][SCENARIOS.findIndex(k=>k.id===c.id)],'55% 44%')}">
      <div class="hflex gap"><div class="eyebrow">TACTICAL　BRIEFING</div>${flag(WEATHER_NAME[c.weather],'gold')}${command}</div>
      <h1>${c.name}</h1><p>${c.tip}</p>
     </div>
     <div class="grow stack pad">
      <div class="briefingRow grow">${teamList('friends',c.friends)+teamList('enemies',c.enemies)}</div>
      ${c.id==='training'?compareFlagships(c):''}
      <div class="actions trialStart">
       ${c.id==='training'?`<label class="drillPick grow">相距 320 米 ${select('drillAngle',DRILL_BEARINGS,c.bearing||'bow')}</label>
       ${btn('swapDrill','互换旗舰','ghost')}`:`<span class="grow sub">${ico('target',21)}　${GOALS[c.goal||'rout']}　·　可随时暂停下令</span>`}
       ${custom?btn('customize','选择舰船与战场','aqua big'):btn('fromScenario','调整双方船队','ghost')+(c.id==='training'?'':btn('guide:battle','指挥手册'))}
       ${button}
      </div>
     </div>
    </article>
   </div>
  </div>`;
}
