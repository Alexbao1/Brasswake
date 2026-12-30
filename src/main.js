import {printBoats} from './ui/portraits.js';
import './ui/base.css';
import './ui/walkWatch.css';
import './ui/landing.css';
import './ui/harbor.css';
import './ui/battle.css';
import './ui/dock.css';
import './ui/certificate.css';
import './ui/album.css';
import './ui/watchDeck.css';
import './ui/bazaar.css';
import './ui/localShop.css';
import {previewPage,portPage} from './ui/shopWindow.js';
import './ui/chart.css';
import './ui/routeLetter.css';
import './ui/starBoard.css';
import './ui/coveWatch.css';
import './ui/chronicle.css';
import './ui/novel.css';
import './ui/prologue.css';
import './ui/signalBoard.css';
import './ui/hullCanvas.css';
import './ui/bayBook.css';
import {mountNovel,novelAction,novelFrame,novelKey,novelWheel} from './ui/novel.js';
import {archivePack,quickStory,readQuick} from './ui/archive.js';
import {bellIntro,nextBell,boardBell,bellBanner} from './ui/prologue.js';
import {mountHullCanvas} from './ui/hullCanvas.js';
import {mountGalleryArt} from './ui/album.js';
import {meridianChapter} from './game/meridianChapter.js';
import {tideCareer,startBayPassage} from './game/firstTide.js';
import './ui/modal.css';
import './ui/debrief.css';
import './ui/voyage.css';
import './ui/bridge.css';
import './ui/maritime.css';
import './ui/admiralty.css';
import './ui/offices.css';
import './ui/commandCabin.css';
import './ui/heirlooms.css';
import './ui/journey.css';
import './ui/stationBoard.css';
import './ui/seaWatch.css';
import './ui/companion.css';
import './ui/vesselHover.css';
import './ui/helmHandles.css';
import './ui/helmConsole.css';
import './ui/sight.css';
import {meridian} from './ui/meridianWatch/index.js';
import {releaseKey} from './ui/meridianWatch/controls.js';
import {isDesk} from './ui/meridianWatch/pages.js';
import './ui/meridianWatch/index.css';
import './ui/meridianChart/index.css';
import './ui/meridianBook/index.css';
import './ui/firstSail.css';
import './ui/watchTools.css';

import {stationAction,stationKey} from './ui/stationBoard.js';
import {journeyAction} from './ui/journey.js';
import {relicAction} from './ui/heirlooms.js';
import {watchAction,pennantAction} from './ui/officers.js';
import {signalLine} from './sim/officers.js';
import {Voyage} from './ui/voyage.js';
import {trialBoats} from './game/pilotDrill.js';
import {esc,clamp,mod,PI,timer,percent,comma} from './math.js';
import {PORTS,ITEMS,GOODS} from './game/atlas.js';
import {TYPES,stats} from './game/hulls.js';
import {yardTrial} from './game/yardTrial.js';
import {ship,qty,assigned} from './game/company.js';

import {noticeCoast} from './game/coastJournal.js';
import {startCareer,currentScene,actStory,settle,validateState,sortie,moor} from './game/campaign.js';
import {layover,lighter} from './game/calendar.js';
import {DRILL_BEARINGS} from './game/battleRules.js';
import {drillCommand} from './game/drillCommand.js';
import {SCENARIOS,createBattle,replay,battleReport} from './sim/battle.js';
import {live,active} from './sim/world.js';
import {Orchestra} from './view/audio.js';
import {SeaView} from './view/sea.js';
import {founderPreview} from './game/founder.js';
import {starterPreview,stopStarterPreview} from './view/starterPreview.js';
import {ico,btn,act,applyArt,bn} from './ui/kit.js';
import {home,newVoyage,scenario,readyShip,founderChoice} from './ui/landing.js';
import {pages,Anchorage,atShip,portShell,harbor} from './ui/harbor.js';
import {album,operations,albumAction,albumPreview} from './ui/album.js';
import {dock,showroom,dockAction,trialShip,resetTrial,canExhibit,showHullLead,gallerySample} from './ui/dock.js';
import {market,bazaarAction,updateAmount} from './ui/bazaar.js';
import {routes,shippingAction,draft,dispatchChange} from './ui/shipping.js';
import {works,workshopAction} from './ui/foundry.js';
import {chart,chartAction,mountPortChart,portChartKey} from './ui/chart.js';
import {cutscene,encounter,logbook,finale,chapterAction} from './ui/chronicle.js';
import {Command} from './ui/command.js';
import {dialog} from './ui/modal.js';
import {desktop,preferences,OPTIONS,savePrefs,summary,saveFile,loadFile,removeFile,parseArchive,download,slotName} from './ui/archive.js';
import {chapterDue,markPresented} from './game/story.js';
import storyPack from './story/lowtide.json';
import {DialogFocus} from './ui/dialogFocus.js';

// A CSS custom property cannot reliably hold a multi-megabyte data URL.
const xiaoman=new URL('assets/xiaoman.png',document.baseURI);
document.documentElement.style.setProperty('--xiaoman','url("'+xiaoman.href+'")');
const $=s=>document.querySelector(s);
const all=s=>Array.from(document.querySelectorAll(s));
const modes={home,bell:bellIntro,new:newVoyage,scenario,port:harbor,album,dock,showroom,operations,market,routes,works,chart,log:logbook,cut:cutscene,ending:finale,encounter};
const inPort=p=>pages.some(q=>q[0]===p);
const sea=p=>['port','dock','showroom'].includes(p);
const guideFor=k=>({battle:'battle',market:'economy',works:'economy',album:'collect',operations:'battle',dock:'collect',routes:'routes',showroom:'collect',scenario:'battle'}[k]||'start');
const toDesign=(a,e)=>({x:e.clientX/a.scale,y:e.clientY/a.scale});
const atDay=()=>Date.now()>>>0;
const weatherTypes=['fair','sunset','mist','dusk','squall'];
const full=async()=>{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()};
const basicTabs=()=>({album:'all',dock:'status',market:'spot',works:'make',operations:'patrol',routes:'list',log:'news'});
const noPress=t=>t?.closest?.('input:not([name=orderPage]),select,textarea');
const hintFor=e=>e.target.closest?.('[data-tip]');

class Brasswake{
 constructor(){
  this.meridian=meridian;
  this.page='home';this.modals=[];this.ahead=[];this.pack=storyPack;this.c=null;this.d=null;
  this.now=performance.now();this.frame=$('#frame');this.screen=$('#screen');this.water=$('#water');
  this.focusStack=new DialogFocus(this.screen,$('#modal'));
  this.options=preferences();this.audio=new Orchestra(this.options);this.anchor=new Anchorage(this);
  this.company='潮汐商会';this.startType='freight';this.name='';this.free=false;
  this.exercise=structuredClone(SCENARIOS[0]);this.side='friends';this.selectFamily=-1;this.customizing=false;
  this.scrolls={};this.sinceSave=0;this.warning=false;this.nextTick=0;
  this.screen.addEventListener('scroll',()=>printBoats(this.view),true);
  this.settings();this.resize();this.listen();this.render();
  $('#load').hidden=true;
  this.frameLoop=this.frameLoop.bind(this);
  requestAnimationFrame(this.frameLoop);
 }
 get modal(){return this.modals.at(-1)}
 get actualBattle(){return this.d&&!!this.c?.battle}
 get activeSea(){return sea(this.page)||!!this.nav||this.page==='battle'}
 settings(){
  savePrefs(this.options);this.audio.update(this.options);
  this.frame.classList.toggle('reduce',this.options.reduced);
  this.view?.qualityMode(this.options.quality);
  if(this.d)this.d.arcs=this.options.arc;
 }
 async prepareView(mode,enter){
  if(this.preparing)return;
  this.preparing=true;
  const card=readyShip(mode);
  this.frame.append(card);
  try{
   // Hand the cover to the compositor before creating the WebGL context.
   await new Promise(done=>document.hidden?setTimeout(done,0):requestAnimationFrame(()=>setTimeout(done,0)));
   this.ensureView();
   const sky=await this.view.ocean.skyReady;
   if(!sky)this.say('星表或环境光读取失败 · Content',true);
   if(card.querySelector('b'))card.querySelector('b').textContent=mode==='choose'?'船到了':'正在准备航程';
   await new Promise(done=>document.hidden?setTimeout(done,0):requestAnimationFrame(()=>setTimeout(done,0)));
   enter();
  }catch(error){this.lost(error)}
  finally{card.remove();this.preparing=false;this.now=performance.now()}
 }
 ensureView(){
  if(!this.view){
   this.view=new SeaView(this.water,this.options.quality);
   this.water.addEventListener('webglcontextlost',e=>{
    e.preventDefault();this.suspend();this.say('图形设备中断',true,'system');
   });
   this.water.addEventListener('webglcontextrestored',()=>this.say('画面已恢复'));
  }
 }
 leaveStarter(){
  if(!this.previewHull)return;
  stopStarterPreview(this.view);this.view.resize();
  this.previewHull=null;this.previewHost=null;this.previewKey='';this.anchor.tag='';
 }
 mountStarter(){
  const d=this.founder;
  this.previewHost=this.screen.querySelector('[data-starter-view]');
  if(!this.previewHost){this.leaveStarter();return}
  if(this.page!=='new'){
   const item=albumPreview(this);
   if(!item){this.leaveStarter();return}
   this.ensureView();
   this.previewHull=item;this.previewKey='';
   starterPreview(this.view,this.previewHost,item,this.now*.001,0);
   return;
  }
  if(!d){this.leaveStarter();return}
  const key=JSON.stringify([d.seed,this.startType,this.name,d.parts,d.tune,d.paint,d.flag,this.free]);
  if(key!==this.previewKey){
   this.previewHull=founderPreview(d.seed,{...d,lead:this.startType,name:this.name},this.free).flagship;
   this.previewKey=key;
  }
  starterPreview(this.view,this.previewHost,this.previewHull,this.now*.001,0);
 }
 reset(c){
  this.leaveStarter();this.leaveSea();this.clearSessionNotices();
  this.pack=archivePack(c,storyPack);this.preWatch=null;
  this.c=c;this.scrolls={};this.modals=[];this.ahead=[];this.afterSail=false;
  this.anchor.photo=false;this.anchor.weather='';this.anchor.reset();this.anchor.tag='';
  this.tab=basicTabs();this.to=c.at===1?0:1;
  this.focus=c.fleet[0];this.filterDock=-1;this.restDays=1;
  this.yardFamily=-1;this.source='';this.regFilter='all';this.auction=0;this.survey='';this.patrol=0;
  this.item='grain';this.amount=10;this.buy=true;this.storage=false;this.sortBy='list';this.sailStyle='normal';
  this.routeDraft=null;this.selectedRoute=0;this.showTab='overview';
  this.logFilter='';this.letter='';this.memory=-1;
  this.atPort();resetTrial(this);
 }
 atPort(){
  const c=this.c;
  this.work=PORTS[c.at].makers[0];this.batch=1;
  this.autoWork=c.ports[c.at].automation;this.autoBatch=c.ports[c.at].batch||1;
  this.routeDraft=null;this.tab.routes='list';this.survey='';
 }
 resize(){
  const sc=this.scale=Math.min(innerWidth/1536,innerHeight/876);
  this.W=innerWidth/sc;this.H=innerHeight/sc;
  Object.assign(this.frame.style,{width:this.W+'px',height:this.H+'px',transform:'scale('+sc+')'});
  this.frame.style.setProperty('--sH',this.H+'px');
  this.frame.style.setProperty('--sW',this.W+'px');
  this.view?.resize();this.d?.hud.resize();this.nav?.resize();
 }
 storeScroll(){
  for(const el of all('[data-scroll]'))this.scrolls[el.dataset.scroll]=el.scrollTop;
 }
 restoreScroll(){
  for(const el of all('[data-scroll]'))if(this.scrolls[el.dataset.scroll])el.scrollTop=this.scrolls[el.dataset.scroll];
 }
 // In-world messages describe the active career. A warning about the
 // renderer or storage must remain visible even when the player leaves it.
 clearSessionNotices(){
  for(const el of all('#notices > :not([data-system])'))el.remove();
 }
 say(message,fail=false,scope='session'){
  if(!message||!fail&&(this.nav?.photo||this.anchor?.photo))return;
  const notice=document.createElement('div');
  if(scope==='system')notice.dataset.system='';
  if(fail){notice.className='fail';this.audio.play('error')}
  if(this.page==='market'&&!fail){
   for(const n of all('#notices .tradeReceipt'))n.remove();
   notice.classList.add('tradeReceipt');
  }
  notice.innerHTML=ico(fail?'info':'check',19)+esc(message);$('#notices').appendChild(notice);
  while($('#notices').children.length>3)$('#notices').firstChild.remove();
  setTimeout(()=>notice.classList.add('fade'),fail?3340:2390);setTimeout(()=>notice.remove(),fail?3680:2730);
 }
 lost(e){
  console.error(e);
  const webgl=/webgl/i.test(String(e.message||e));
  this.say(webgl?'WebGL 2 初始化失败':e.message||'本次操作失败',true);
 }
 wash(){
  if(this.options.reduced||this.preparing)return;
  const el=$('#wash');el.className='';void el.offsetWidth;el.className='start';
 }
 trialShip(){return trialShip(this)}
 signalLine(w){return signalLine(w)}
 scene(){
  if(this.audioPage!==this.page){this.audio.stopSpeech();this.audioPage=this.page}
  this.audio.scene(this.page==='bell'?'bell':this.page==='battle'?'battle':this.page==='ocean'?'ocean':
   ['cut','ending'].includes(this.page)?'story':inPort(this.page)||this.page==='showroom'?'port':'home');
 }
 render(){
  this.clearTip();this.storeScroll();this.scene();
  if(this.nav)this.nav.render();
  else if(this.page!=='battle'){
   if(sea(this.page)){this.ensureView();this.anchor.setup()}
   if(this.page!=='new')this.water.style.visibility=sea(this.page)?'visible':'hidden';
   let html='';
   if(!(sea(this.page)&&this.anchor.photo)){
    const content=modes[this.page](this);
    html=inPort(this.page)?portShell(this,content):content;
   }
   this.screen.innerHTML=html;
   if(this.page==='cut')mountNovel(this);
   if(this.page==='showroom')mountGalleryArt(this);
   if(this.page==='dock'||this.page==='works'||this.page==='album')mountHullCanvas(this);
   if(previewPage(this.page,this.tab?.[this.page]))this.mountStarter();
   else if(this.previewHull)this.leaveStarter();
   if(this.page==='chart')mountPortChart(this);
   this.lastArt=this.page==='cut'?currentScene(this.c,this.pack)?.art:null;
  }
  this.renderModal();
  if(this.page==='cut'&&this.c?.story){
   const r=this.c.story,first=!r.reading;
   r.reading=true;
   if(markPresented(this.c,this.pack)||first)this.persist();
  }
  if(!this.modal&&inPort(this.page)&&chapterDue(this.c,this.pack)){
   // Let the triggering transaction finish first. Its arrival slip, new
   // ship, market receipt or other pending choice gets the first turn.
   const c=this.c;
   queueMicrotask(()=>{
    if(this.c===c&&!this.modal&&inPort(this.page)&&!this.d&&!this.nav&&
       !document.querySelector('dialog[open]')&&chapterDue(c,this.pack))this.go('cut');
   });
  }
 }
 renderModal(){
  this.clearTip();
  this.focusStack.render(this.modal,this.modal?dialog(this):'',this.page,()=>this.restoreScroll());
  if(this.d)this.d.refresh=0;
  if(!this.d||this.d.finished&&this.modal?.kind==='report')printBoats(this.view);
 }
 go(page,tab){
  this.storeScroll();
  page=portPage(page,tab);
  if(!modes[page])return;
  if(page==='new'&&!this.view)return this.prepareView('choose',()=>this.go('new'));
  if(this.previewHull&&(page!==this.page||!previewPage(page,tab||this.tab?.[page])))this.leaveStarter();
  if(this.nav&&this.c?.cruise?.underway&&inPort(page))return this.say('尚未靠港');
  this.leaveSea();
  if(inPort(page)&&!this.c)return this.go('home');
  if(this.c?.encounter&&inPort(page))page='encounter';
  if(sea(page))this.ensureView();
  const prev=this.page;
  if(prev==='cut'&&page!=='cut'&&this.c?.story?.reading){delete this.c.story.reading;this.persist()}
  if(prev==='market'&&page!==prev)for(const n of all('#notices .tradeReceipt'))n.remove();
  this.modals=[];this.anchor.photo=false;this.anchor.drag=null;
  if(this.page==='showroom'&&page!=='showroom')this.anchor.weather='';
  if(page==='port'&&this.c&&!this.c.fleet.includes(this.focus))resetTrial(this,ship(this.c,this.c.fleet[0]));
  if(page==='dock'&&(!this.fitReady||prev!=='dock'&&!this.returnToBench)){resetTrial(this);this.fitReady=true}
  if(tab)this.tab[page]=tab;
  if(page==='routes'&&this.tab.routes==='new'){
   if(!this.routeDraft||prev!=='routes'&&(!this.routeDraft.id||!this.c.routes.some(q=>q.id===this.routeDraft.id)))draft(this);
  }
  if(page==='routes'&&this.tab.routes==='list')this.routeDraft=null;
  if(page==='album'&&tab==='yard'&&prev!=='album')this.yardFamily=-1;
  this.page=page;this.render();
  if(prev!==page&&['home','cut','ending','port','encounter'].includes(page))this.wash();
 }
 exhibit(k,offer=null){
  if(!TYPES.includes(k))return;
  if(!canExhibit(this,k,offer))return showHullLead(this,k);
  if(this.page!=='showroom'){this.fromShow=this.page;this.showTab='overview'}
  this.offer=offer;this.demo=offer?.v||gallerySample(this,k);this.go('showroom');
 }
 show(kind,arg){
  // The underlying signal board already froze the clock and took a checkpoint.
  // Inspecting its read-only log must not rotate the on-disk backup again.
  const inspect=kind==='bonds'&&this.modal?.kind==='signals';
  this.storeScroll();this.modals.push({kind,arg});
  if(this.nav){this.nav.resetInput();this.persist()}
  if(this.d&&!inspect){this.d.resetInput();if(!this.d.finished&&this.actualBattle)this.persist()}
  this.renderModal();
 }
 confirm(title,body,action,label='确定',off=false,danger=false){
  this.show('confirm',{title,body,action,label,off,danger});
 }
 clearTip(){this.tipEl=null;$('#helpbubble').classList.remove('on')}
 tooltip(e){
  const o=hintFor(e),info=o?.dataset.tip;
  if(!info||e.buttons){if(this.tipEl)this.clearTip();return}
  const el=$('#helpbubble');
  if(this.tipEl!==o){this.tipEl=o;el.textContent=info;el.classList.add('on')}
  let x=e.clientX/this.scale+18,y=e.clientY/this.scale+22;
  if(x+el.offsetWidth>this.W-10)x-=el.offsetWidth+33;
  if(y+el.offsetHeight>this.H-10)y-=el.offsetHeight+45;
  el.style.left=Math.max(8,x)+'px';el.style.top=Math.max(8,y)+'px';
 }
 back(){
  this.audio.play('back',.62);
  if(this.modal){
   const k=this.modal.kind;
   if(k==='report')return this.dismissReport();
   this.storeScroll();this.modals.pop();
   if(this.modal||this.page==='battle')this.renderModal();
   else this.render();
   return;
  }
  if(this.nav?.panel==='cross')return this.nav.returnFromCross();
  if(this.d?.tools?.cross)return this.d.tools.navAction('close');
  if(this.d?.cancelPointAim?.()||this.nav?.cancelPointAim?.())return;
  if(this.nav){
   if(this.nav.foot)this.nav.action('backHelm');
   else if(this.nav.scope)this.nav.action('spy');
   else if(this.nav.instrument)this.nav.action('foldGlass');
   else if(this.nav.focusMark)this.nav.releaseMark();
   else if(this.nav.openDeck&&!this.nav.panel)this.nav.action('battery');
   else if(this.nav.photo)this.nav.action('photo');
   else if(this.nav.waterWatch&&!this.nav.panel)this.nav.action('water');
   else if(this.nav.drill&&this.nav.conclusion)this.go('port');
   else if(this.nav.drill&&(!this.nav.panel||this.nav.panel==='drill'))this.nav.action('drillMenu');
   else if(this.nav.panel)this.nav.toggle('');
   else this.show('menu');
   return;
  }
  if(this.d){
   if(this.d.tools?.active)return this.d.tools.close();
   if(this.d.photo)return this.d.command(['photo']);
   if(this.d.wingForms){this.d.wingForms=false;this.d.updatePanel();return}
   if(this.d.forms){this.d.forms=false;this.d.refresh=0;return}
   this.show('menu');return;
  }
  if(sea(this.page)&&this.anchor.photo){this.anchor.photo=false;this.render();return}
  if(this.page==='bell'){this.preWatch=null;return this.go('new')}
  if(this.page==='cut'&&tideCareer(this.c)&&!this.c.cruise){this.show('menu');return}
  if(this.page==='showroom')this.go(this.fromShow||'port');
  else if(this.page==='scenario'&&this.customizing){this.customizing=false;this.render()}
  else if(['scenario','new'].includes(this.page))this.go('home');
  else if(this.page==='home')return;
  else if(this.page==='port'||this.page==='encounter')this.show('menu');
  else this.go('port');
 }
 checkpoint(){
  const d=this.d;
  if(!d||!this.actualBattle||d.finished||d.w.outcome)return;
  this.c.battle.record={at:d.w.tick,commands:structuredClone(d.w.commands),selection:d.selection.slice(),
   target:d.targetId,bridge:d.bridge,...(d.opening?{opening:{...d.opening}}:{}),tacticalIds:d.tacticalIds?.slice(),rate:d.rate,view:d.wide?[d.wide.c.x,d.wide.c.z,d.view.yaw,d.wide.pitch,d.wide.d]:[d.view.center.x,d.view.center.z,d.view.yaw,d.view.pitch,d.distance]};
 }
 persist(){
  if(!this.c)return true;
  // Berthing drills hold a separate copy owned only by Voyage. Keep
  // the real autosave byte-for-byte intact, even on window close.
  if(this.nav?.drill){this.sinceSave=0;return true}
  this.checkpoint();
  const ok=saveFile(this.c);
  if(!ok&&!this.warning){
   this.warning=true;this.say('自动存档失败',true,'system');
  }
  this.sinceSave=0;return ok;
 }
 run(action,message='',then=null,cue='go'){
  const c=this.c,n=c?.ships.length;
  if(!c)return;
  const err=action(c);
  if(err){this.say(err,true);return false}
  if(__DEV__)validateState(c,this.pack);
  this.persist();
  if(message)this.say(message);
  if(c.battle&&!this.d){this.launch(c.battle.spec);return true}
  if(c.encounter){this.go('encounter');return true}
  const added=c.ships.slice(n);
  this.audio.play(added.length?'ship':cue,added.length?.93:.62);
  if(then)then();
  else this.render();
  for(const v of added)this.show('welcome',v);
  return true;
 }
 leaveSea(){
  if(!this.nav)return;
  this.nav.destroy();this.nav=null;
 }
 castOff(to,drill=false,watch=null){
  this.ensureView();this.leaveSea();this.modals=[];
  this.anchor.photo=false;this.anchor.drag=null;this.anchor.tag='';this.anchor.port=-1;
  this.page='ocean';this.water.style.visibility='visible';this.graphicsError=false;
  if(!drill&&this.c.story)delete this.c.story.reading;
  this.nav=new Voyage(this,drill);
  if(!drill)startBayPassage(this.c);
  if(watch)this.nav.takeWatch(watch);
  this.render();
  if(to!=null){this.nav.n.style=this.sailStyle;this.nav.plot('p'+to)}
  this.persist();if(!watch)this.wash();this.now=performance.now();
 }
 land(to){
  const from=this.c.at,joined=this.c.firstRun?.ship;
  const err=moor(this.c,to);
  if(err){this.say(err,true);return}
  this.afterSail=from!==to;
  if(this.afterSail)noticeCoast(this.c);
  const landing=this.afterSail&&this.c.voyage?.pilotage;
  this.audio.play('wave',landing?.tied ? .66 : 1);
  if(landing?.tied)this.audio.play(landing.signed?'seal':'tied');
  this.atPort();this.to=this.afterSail?from:to===1?0:1;this.storage=false;this.buy=false;
  const k=Object.keys(this.c.cargo)[0];
  if(k){this.item=k;this.amount=qty(this.c.cargo,k)}else{this.buy=true;this.amount=10}
  this.persist();
  this.go(this.c.encounter?'encounter':'port');
  if(this.afterSail&&!this.c.encounter)this.arrival();
  if(!joined&&this.c.firstRun?.ship){
   const boat=this.c.ships.find(v=>v.id===this.c.firstRun.ship);
   this.say('湾岸打捞队的梅芙开着「'+boat.name+'」来了。下趟她跟咱们一起走。');
  }
 }
 arrival(){
  this.afterSail=false;
  if(this.c.voyage)this.show('arrival',this.c.voyage);
 }
 begin(){
  if(!this.view)return this.prepareView('sail',()=>this.begin());
  const options={emberKit:true,company:this.company,name:this.name,lead:this.free?this.startType:'freight',pack:this.free?null:meridianChapter,bonus:this.free,founder:this.founder||{},seed:this.founder?.seed??atDay()};
  if(!this.free){
   this.leaveStarter();this.leaveSea();this.c=null;this.trialPage=null;
   this.preWatch={options,line:0};this.go('bell');return;
  }
  const c=startCareer(options);
  this.founder=null;this.ensureView();this.reset(c);this.audio.play('ship');
  this.castOff();
 }
 closeBell(bell=null){
  if(!this.preWatch)return;
  const {options}=this.preWatch;
  this.preWatch=null;
  this.d?.destroy();this.d=null;this.screen.innerHTML='';
  this.founder=null;this.anchor.tag='';this.anchor.port=-1;
  this.reset(startCareer({...options,bell}));
  this.go('cut');
 }
 load(c,previous=false){
  if(!this.view)return this.prepareView('resume',()=>this.load(c,previous));
  if(this.d){this.d.destroy();this.d=null}
  this.reset(c);
  if(c.battle)this.launch(c.battle.spec);
  else if(c.encounter)this.go('encounter');
  else if(c.story?.reading&&currentScene(c,this.pack)?.ready&&!c.cruise?.underway)this.go('cut');
  else if(tideCareer(c)&&!c.cruise&&!c.story.flags.charter)this.go('cut');
  else if(c.cruise?.underway||!c.cruise)this.castOff();
  else this.go('port');
  const recovered=c.cruise?.coastRecovered;
  if(recovered)delete c.cruise.coastRecovered;
  this.persist();
  if(previous)this.say('主档异常，已读入上一份有效备份');
  if(recovered)this.say('海岸已更新 · 旧航线已清除');
 }
 checkLoad(c){
  const action=()=>this.load(c);
  if(this.c||summary(0)&&this.page!=='home')this.confirm('读取航海档案','<p class="dialogText">载入「'+esc(c.company)+'」第 '+c.day+' 天 · 替换自动档</p>',action,'读取');
  else action();
 }
 tryBattle(v){
  if(!v)return;
  if(this.page==='showroom'&&!canExhibit(this,v.type,this.offer))return showHullLead(this,v.type);
  this.trialPage=this.page;
  this.launch(drillCommand(yardTrial(v,this.anchor.weather,this.page==='showroom'&&!this.offer)));
 }
 launch(spec){
  if(!this.view)return this.prepareView('battle',()=>this.launch(spec));
  const watch=spec.cruise&&this.nav&&!this.c?.battle?.record?this.nav.leaveWatch():null;
  this.leaveSea();this.modals=[];
  if(this.d)this.d.destroy();
  this.anchor.photo=false;this.anchor.tag='';this.anchor.port=-1;
  this.page='battle';this.clearTip();this.water.style.visibility='visible';
  this.focusStack.render(null,'',this.page);this.clearSessionNotices();this.scene();this.audio.play('bell',.74);
  const save=this.c?.battle?.record;
  const w=save?replay(spec,save.commands,save.at):createBattle(spec);
  const d=this.d=new Command(this,spec,w);
  if(this.preWatch&&d.w.bell){boardBell(d);bellBanner(this)}
  if(watch)d.takeWatch(watch);
  if(save){
   if(Array.isArray(save.selection))d.select(save.selection);
   if(w.officers)d.alignCaptain();
   d.targetId=save.target||0;
   const o=save.opening;
   d.opening=(w.officers||w.marine)&&o&&[o.x,o.z,o.distance].every(Number.isFinite)&&Math.abs(o.x)<3000&&Math.abs(o.z)<3000?o:null;
   if(Array.isArray(save.tacticalIds))d.tacticalIds=save.tacticalIds.slice(0,24);
   if([.25,.5,1,2,4].includes(save.rate))d.rate=save.rate;
   if(Array.isArray(save.view)&&save.view.length===5&&save.view.every(Number.isFinite)){
    const [x,z,yaw,pitch,distance]=save.view;
    d.view.center.set(x,4,z);d.view.pitch=pitch;d.view.yaw=yaw;d.distance=d.view.distance=distance;
   }
   d.lastEffect=w.event;d.hud.last=w.event;d.refresh=0;
  }
  // A previous screen's frame error must not freeze a new or resumed battle.
  this.graphicsError=false;
  if(!watch)this.wash();this.now=performance.now();
 }
 battleEnd(result){
  const d=this.d,c=this.c;
  if(this.preWatch&&d?.w.bell){
   this.audio.play('bell',.66);
   d.afterImpact(()=>{if(this.d===d)this.closeBell(result.bell)});return;
  }
  this.afterList=[];
  let report={...result,name:d.w.name};
  if(this.actualBattle){
   const n=c.ships.length;
   const error=settle(c,result,d.w);
   if(error){
    if(c.battle)this.launch(c.battle.spec);
    else this.title();
    this.say(error,true);return;
   }
   this.persist();
   report=c.reportBattle;this.afterList=c.ships.slice(n);
  }
  this.audio.play(result.won?'win':'loss');
  this.screen.innerHTML='';
  d.afterImpact(()=>this.show('report',report));
 }
 dismissReport(v){
  if(!this.c||this.modal.arg.income==null)return this.exitPractice();
  const spoils=this.modal.arg.spoils,watch=this.c.cruise?.underway?this.d.leaveWatch():null;
  this.d.destroy();this.d=null;this.modals=[];
  if(this.c.cruise?.underway){
   this.castOff(null,false,watch);
   if(v==='home')this.nav.plot('p'+this.c.at);
   else if(spoils)this.say('发现帆布箱');
  }else if(v==='story')chapterAction(this,'story');
  else this.go(v==='dock'?'dock':'port');
  for(const z of this.afterList)this.show('welcome',z);
  this.afterSail=false;
 }
 exitPractice(){
  if(this.preWatch&&this.d?.w.bell){this.closeBell();return}
  const from=this.trialPage||'scenario';this.trialPage=null;
  this.d?.destroy();this.d=null;
  this.returnToBench=from==='dock';this.go(from);this.returnToBench=false;
 }
 title(){
  this.clearSessionNotices();this.persist();
  this.d?.destroy();this.d=null;this.trialPage=null;
  this.c=null;this.pack=storyPack;this.preWatch=null;this.customizing=false;this.go('home');
 }
 suspend(){
  this.audio.stopSpeech();
  if(this.nav){this.nav.resetInput();this.nav.paused=true;this.persist()}
  if(this.d){
   this.d.paused=true;this.d.resetInput();this.d.refresh=0;
   if(this.actualBattle)this.persist();
  }
  this.anchor.drag=null;
 }

 click(action,e={}){
  if(this.preparing)return;
  const [key,v,t,j]=action.split(':'),c=this.c;
  this.clearTip();
  if(key==='vn'){
   if(this.page!=='cut'||this.modal||!c?.story)return;
   if(novelAction(this,key,v,t,j))return;
   if(v==='qsave'){
    const ok=quickStory(c);
    this.say(ok?'已快存':'快速存档失败',!ok);
   }else if(v==='qload'){
    const previous=readQuick(this.pack);
    if(!previous){this.say('暂无快存');return}
    this.confirm('回到书签处','读取「'+esc(previous.company)+'」的剧情书签',()=>this.load(previous),'读取');
   }
   return;
  }
  if(key==='bellNext'){nextBell(this);return}
  if(key==='bellSkip'&&this.preWatch){this.closeBell();return}
  if(key==='b'){this.d?.command([v,t,j],e);return}
  if(key!=='back'&&key!=='read')this.audio.play('click',.71);
  switch(key){
   case 'berthFocus':if(this.page==='port'&&!this.modal)this.anchor.toggleBerth();return;
   case 'nav':
    if(this.d?.tools?.active)this.d.tools.navAction(v,t,e);
    else this.nav?.action(v,t,e,j);
    break;
   case 'crew':watchAction(this,v,t,j);break;
   case 'station':stationAction(this,v,t);break;
   case 'relic':relicAction(this,v,t,j);break;
   case 'pennant':pennantAction(this,v,t,j);break;
   case 'skipScene':
    if(this.page==='cut'&&c?.story&&!this.modal){
     if(tideCareer(c)&&!c.cruise&&!c.story.flags.charter){
      // Only cross silent narration. Never select either testimony for the player.
      for(let i=0;i<3;i++){
       const s=currentScene(c,this.pack),opt=s?.choices?.[0];
       if(!s?.ready||s.choices.length!==1||!opt.silent||opt.battle)break;
       c.story.index=s.lines.length-1;
       const err=actStory(c,this.pack,opt.order);if(err){this.say(err,true);return}
       if(opt.sail){this.castOff();return}
      }
      this.render();return;
     }
     markPresented(c,this.pack);this.persist();this.go('port');
    }
    break;
   case 'journey':
    if(v==='relearn'&&this.nav&&!this.nav.drill&&c?.firstRun&&!c.battle){
     if(this.modal)this.back();
     this.nav.action('mentor','again');
    }else journeyAction(this,v,t);
    break;
   case 'drill':
    if(v==='leave'&&this.nav?.drill)this.go('port');
    else if(v==='boats'&&this.nav?.drill&&this.nav.panel==='drill'){
     this.nav.tryBoats=!this.nav.tryBoats;this.nav.renderPanel();
    }else if(c&&!c.battle&&!c.encounter&&!c.cruise?.underway&&(!this.nav||this.nav.drill)){
     if(v==='start')this.castOff(null,this.nav?.drill||true);
     else if(v==='choose'&&this.nav?.tryBoats&&this.nav.panel==='drill'&&(t==='own'||Object.hasOwn(trialBoats,t)))
      this.castOff(null,t==='own'?true:t);
    }
    break;
   case 'castOff':this.castOff();break;
   case 'quick':
    if(!summary(0)){this.founder=null;this.company='潮汐商会';this.name='';this.free=false;this.startType='freight';this.begin()}
    else this.go('new');
    break;
   case 'quit':if(desktop)window.chrome.webview.postMessage('quit');break;
   case 'new':this.go('new');break;
   case 'scenario':this.go('scenario');break;
   case 'back':this.back();break;
   case 'go':this.go(v,t);break;
   case 'founder':founderChoice(this,v,t);break;
   case 'lead':case 'startMode':founderChoice(this,key,v);break;
   case 'start':{
    const old=summary(0);
    if(old)this.confirm('签署新的契约','<p class="dialogText">替换自动档'+(old.corrupt?'':' · '+esc(old.company)+' 第 '+old.day+' 天')+'</p><div class="mt">'+btn('archive','备份旧档','sml')+'</div>',()=>this.begin(),'启航');
    else this.begin();
    break;
   }
   case 'pickScenario':
    this.exercise=structuredClone(SCENARIOS[+v]);this.render();break;
   case 'fromScenario':case 'customize':{
    const original=this.exercise;
    this.exercise={...structuredClone(SCENARIOS.at(-1)),...original,id:'custom',name:'自定海战',
     goal:original.goal||'rout',wind:Math.round((original.wind||0)/(PI*.5))*1.571,tip:''};
    this.customizing=true;this.side='friends';this.render();break;
   }
   case 'dropShip':this.exercise[v].splice(+t,1);this.render();break;
   case 'emptyTeam':this.exercise[v]=[];this.render();break;
   case 'addTo':this.side=v;this.render();break;
   case 'squad':
    if(this.exercise[this.side].length>=12){this.say('每方上限 12 艘',true);break}
    this.exercise[this.side].push(v);this.render();break;
   case 'swapDrill':{
    const c=this.exercise;
    if(c.id==='training'){[c.friends[0],c.enemies[0]]=[c.enemies[0],c.friends[0]];this.render()}
    break;
   }
   case 'drillCommand':this.drillManual=!this.drillManual;this.render();break;
   case 'practice':this.trialPage=null;this.launch(drillCommand(this.exercise,this.drillManual));break;
   case 'menu':this.show('menu');break;
   case 'guide':this.show('guide',v||guideFor(this.page));break;
   case 'readGuide':this.modal.arg=v;this.renderModal();break;
   case 'options':this.show('options');break;
   case 'sound':this.options.mute=!this.options.mute;this.settings();this.audio.unlock();this.render();break;
   case 'toggle':
    this.options[v]=!this.options[v];
    if(this.d&&v==='tips')this.d.showTip=this.options.tips;
    if(this.d&&v==='fullHUD'){this.d.layout();this.d.updatePanel()}
    this.settings();this.render();break;
   case 'defaultOptions':this.options={...OPTIONS};this.settings();
    if(this.d){this.d.showTip=this.options.tips;this.d.layout();this.d.updatePanel()}
    this.render();break;
   case 'fullscreen':full().catch(()=>this.say('全屏切换失败',true));break;
   case 'confirm':{
    const m=this.modal;
    if(m?.kind!=='confirm'||m.arg.off)break;
    this.modals.pop();this.renderModal();m.arg.action();break;
   }
   case 'archive':this.show('archive');break;
   case 'save':{
    const i=+v;
    const write=()=>{
     this.checkpoint();
     if(saveFile(this.c,i)){this.renderModal();this.say(slotName(i)+' 已保存')}
     else this.say('存档写入失败',true,'system');
    };
    if(summary(i))this.confirm('覆盖'+slotName(i),'已有存档将被替换。',write,'覆盖',false,true);
    else write();
    break;
   }
   case 'load':{
    const state=loadFile(+v,this.pack);
    const previous=!!summary(+v)?.previous;
    if(+v===0&&this.page==='home')this.load(state,previous);
    else this.confirm('读取'+slotName(+v),'<p class="dialogText">将恢复「'+esc(state.company)+'」第 '+state.day+' 天 · 更新自动档</p>',()=>this.load(state,previous),'读取');
    break;
   }
   case 'delete':{
    const i=+v;
    if(i)this.confirm('删除'+slotName(i),'删除后无法恢复',()=>{removeFile(i);this.renderModal();this.say('存档已删除')},'删除',false,true);
    break;
   }
   case 'export':this.checkpoint();download(v==='current'?c:loadFile(+v,this.pack));break;
   case 'import':$('#restore').click();break;
   case 'wait':this.restDays=1;this.show('wait');break;
   case 'portInfo':this.show('portInfo');break;
   case 'portServices':this.show('portServices');break;
   case 'rest':this.restDays=+v;this.renderModal();break;
   case 'layover':case 'lighter':{
    const before=c.credits,day=c.day,trips=c.autoTrips,made=c.batches;
    this.run(()=>key==='layover'?layover(c,this.restDays):lighter(c),'',()=>{
     this.back();
     const income=c.credits-before;
     this.say('经过 '+(c.day-day)+' 天　·　银铢 '+(income>=0?'+':'')+comma(income)+(trips<c.autoTrips?'　商运 '+(c.autoTrips-trips)+' 趟':'')+(made<c.batches?'　完工 '+(c.batches-made)+' 批':''));
    },'wave');break;
   }
   case 'practiceReport':{
    if(this.d&&!this.actualBattle&&!this.d.finished){
     const w=this.d.w;
     this.show('oldReport',{...battleReport(w),name:w.name,preview:true,reason:'演练中'});
    }
    break;
   }
   case 'debrief':if(this.modal?.arg?.debrief?.version===1)this.show('debrief',this.modal.arg);break;
    case 'historyBattle':this.show('oldReport',c.memories[+v]);break;
   case 'returnPort':this.dismissReport(v);break;
   case 'leavePractice':this.exitPractice();break;
   case 'restart':this.launch(this.d.spec);break;
   case 'retreat':{
    const moving=this.d.w.rules>=6,cancel=moving&&this.d.w.withdrawal;
    const note=moving?cancel?'恢复作战':'脱离后撤退 · +2 天':'失利 · 救援拖回 · +2 天';
    this.confirm(cancel?'取消撤离':'下令撤离','<p class="dialogText">'+note+'</p>',()=>{
     this.modals=[];this.renderModal();this.d.command(['retreat']);
    },cancel?'取消撤离':moving?'升起撤离旗':'撤退',false,!cancel);break;
   }
   case 'mainMenu':this.title();break;
   default:{
    const handled=[dockAction,albumAction,bazaarAction,shippingAction,workshopAction,chartAction,chapterAction].some(fn=>fn(this,key,v,t,j));
    if(!handled)throw new Error('此处无法操作 · '+key);
   }
  }
 }
 change(id,value,e){
  if(id.startsWith('exercise-'))this.exercise[id.slice(9)]=id.endsWith('wind')?Number(value):value;
  else if(id.startsWith('route:')){dispatchChange(this,id.slice(6),value);return}
  else switch(id){
   case 'drillFlag':case 'drillEnemy':
    if(this.exercise.id==='training'&&TYPES.includes(value))this.exercise[id==='drillFlag'?'friends':'enemies'][0]=value;
    break;
   case 'drillAngle':if(this.exercise.id==='training'&&DRILL_BEARINGS.some(([k])=>k===value))this.exercise.bearing=value;break;
   case 'crewBerth':watchAction(this,'berth',value);return;
   case 'quality':this.options.quality=+value;this.settings();break;
   case 'selectFamily':case 'planIndex':case 'filterDock':case 'yardFamily':case 'autoWork':case 'autoBatch':this[id]=+value;break;
   case 'source':case 'regFilter':case 'logFilter':this[id]=value;break;
   case 'targetPort':this.to=+value;break;
   case 'previewWeather':this.anchor.weather=value;break;
   default:return;
  }
  this.render();
 }
 input(id,value,e){
  if(id.startsWith('opts:')){
   const key=id.slice(5),amount=Number(value),readout=percent(amount);
   this.options[key]=amount;this.settings();
   $('#num-'+key).textContent=readout;
   e.target.setAttribute('aria-valuetext',readout);
   e.target.style.setProperty('--setting',String(amount));
  }else if(id==='amount'){
   this.amount=clamp(Math.trunc(Number(value)||0),0,99999);updateAmount(this);
  }else if(['company','name','rename','fund'].includes(id))this[id]=value;
 }
 keydown(e){
  if(this.preparing)return;
  const k=e.code;
  if(desktop&&k==='F11'){e.preventDefault();if(!e.repeat)this.click('fullscreen');return}
  if(e.isComposing||e.altKey&&k==='F4'||e.target?.closest?.('.freightWatch'))return;
  if(!this.modal&&(isDesk(this.nav?.panel)||isDesk(this.d?.tools?.desk?.panel))){
   if(!noPress(e.target))e.preventDefault();
   if(!e.repeat&&(k==='Escape'||k==='KeyM')&&!noPress(e.target))this.back();
   return;
  }
  if(!this.modal&&(this.nav?.panel==='cross'||this.d?.tools?.cross)){
   // The desk handles its own keys. Also guard against focus loss outside the sheet.
   e.preventDefault();if(!e.repeat&&(k==='Escape'||k==='KeyM'))this.back();
   return;
  }
  if(!this.modal&&this.page==='cut'&&novelKey(this,e))return;
  if(!this.modal&&this.page==='bell'&&['Space','Enter','ArrowRight'].includes(k)&&!e.target?.closest?.('button')){
   e.preventDefault();if(!e.repeat)nextBell(this);return;
  }
  if(this.modal?.kind==='stations'&&stationKey(this,e))return;
  if(this.modal&&this.focusStack.navigate(e,this.modal.kind))return;
  if(noPress(e.target)){
   if(k==='Escape'&&this.d?.tools?.active&&e.target.id==='shipNotebook'){
    e.preventDefault();this.d.tools.close();return;
   }
   if(k==='Escape'&&this.nav?.panel==='book'&&e.target.id==='shipNotebook'){
    e.preventDefault();this.nav.toggle('');return;
   }
   if(k==='Enter'&&['rename','fund'].includes(this.modal?.kind)){e.preventDefault();this.click(this.modal.kind==='rename'?'named':'funded')}
   if(k==='Escape'){e.target.blur();$('#modal [role=dialog]')?.focus({preventScroll:true});e.preventDefault()}
   return;
  }
  if(e.ctrlKey||e.metaKey){
   if(this.d&&!this.modal)this.d.keydown(e);
   return;
  }
  if(k==='KeyL'&&!e.repeat&&(this.nav||this.page==='port')&&(!this.modal||this.modal.kind==='journey')){
   e.preventDefault();if(this.nav?.drill)this.nav.action('drillMenu');else if(this.modal)this.back();else this.show('journey',{book:true});return;
  }
  if(k==='F1'){e.preventDefault();if(this.modal?.kind!=='guide')this.click('guide');else this.back();return}
  if(k==='Escape'){e.preventDefault();if(!e.repeat){
    if(!this.modal&&this.nav?.foot)this.nav.keys.add('Escape');
    this.back()
   }return}
  if(this.modal){
   if(this.modal.kind==='portrait'&&(k==='ArrowLeft'||k==='ArrowRight')){
    e.preventDefault();if(!e.repeat)this.click('crew:leaf:'+(k==='ArrowLeft'?-1:1));return;
   }
   if(k==='Tab'&&this.modal.kind==='signals'){e.preventDefault();if(!e.repeat)this.back();return}
   if(k==='Space'&&this.d&&!e.target.closest?.('button,summary'))e.preventDefault();
   return;
  }
  if(this.d){this.d.keydown(e);return}
  if(this.nav){this.nav.keydown(e);return}
  if(this.page==='chart'&&portChartKey(this,e))return;
  if(e.repeat)return;
  if(this.page==='port'&&k==='KeyM'){e.preventDefault();this.go('chart');return}
  if(k==='F9'&&sea(this.page)){e.preventDefault();this.click('photo');return}
  if(this.anchor.photo)return;
  if(this.page==='cut'){
   const x=currentScene(this.c,this.pack);
   if(['Enter','Space','ArrowRight'].includes(k)){
    e.preventDefault();
    if(!x.finalLine||x.choices.length===1)this.click('read:1');
   }
   if(k==='ArrowLeft'){e.preventDefault();this.click('read:-1')}
   if(x.finalLine&&/^Digit[1-9]$/.test(k)){
    const ans=x.choices[+k.at(-1)-1];if(ans)this.click('answer:'+ans.order);
   }
   return;
  }
  if(this.page==='encounter'&&/^Digit[1-9]$/.test(k)){all('.answer')[+k.at(-1)-1]?.click();return}
  if(['showroom','port'].includes(this.page)&&['ArrowLeft','ArrowRight'].includes(k)){
   this.click((this.page==='port'?'prevShip':'cycleType')+':'+(k==='ArrowLeft'?-1:1));return;
  }
  if(this.page==='port'&&k==='KeyW'){e.preventDefault();this.castOff();return}
  if(inPort(this.page)){
   if(k==='KeyN'){this.click('wait');return}
   if(/^Digit[1-9]$/.test(k)){this.go(pages[+k.at(-1)-1][0]);return}
  }
 }
 listen(){
  const on=(s,kind,fn,options)=>s.addEventListener(kind,e=>{try{fn(e)}catch(error){this.lost(error)}},options);
  on(window,'resize',()=>this.resize());
  on(window,'blur',()=>{releaseKey(this.nav??this.d?.tools?.desk);this.suspend()});
  on(window,'pagehide',()=>this.persist());
  on(document,'visibilitychange',()=>{
   this.now=performance.now();if(document.hidden)this.suspend();this.audio.update(this.options);
  });
  on(document,'fullscreenchange',()=>{this.resize();if(this.modal?.kind==='options')this.renderModal()});
  on(document,'contextmenu',e=>{if(!noPress(e.target))e.preventDefault()});
  on(window,'keydown',e=>{this.audio.unlock();this.keydown(e)});
  on(window,'keyup',e=>{
   this.d?.pressed.delete(e.code);this.nav?.keys.delete(e.code);
   releaseKey(this.nav??this.d?.tools?.desk,e.code);
  });
  on(document,'pointerdown',e=>{
   this.audio.unlock();this.clearTip();
   if(this.modal)return;
   if(e.target.id==='miniSea'&&this.d&&!this.d.tools?.active){e.preventDefault();this.d.mini(e);return}
   if(e.target!==this.water||!this.activeSea)return;
   const p=toDesign(this,e);
   if(e.isTrusted)this.water.setPointerCapture(e.pointerId);
   e.preventDefault();
   if(this.nav)this.nav.down(e);
   else if(this.d)this.d.down(e,p);
   else this.anchor.pointerDown(e,p);
  });
  on(document,'pointermove',e=>{
   this.tooltip(e);
   if(this.modal)return;
   if(this.d)this.d.inspectAux=!!e.target.closest?.('[data-act="b:aux"]');
   if(this.d){
    this.d.inspectSkill=!!e.target.closest?.('[data-act="b:skill"]');
    this.d.inspectUltimate=!!e.target.closest?.('[data-act="b:ultimate"]');
   }
   if(e.target!==this.water)return;
   if(this.nav)this.nav.move(e);
   else if(this.d)this.d.move(e,toDesign(this,e));
   else if(sea(this.page))this.anchor.pointerMove(e,toDesign(this,e));
  });
  on(document,'pointerup',e=>{
   if(this.water.hasPointerCapture(e.pointerId))this.water.releasePointerCapture(e.pointerId);
   if(this.modal)return;
   if(this.nav)this.nav.up(e);
   else if(this.d&&(this.d.drag||this.d.tools?.active))this.d.up(e,toDesign(this,e));
   else if(this.anchor.drag)this.anchor.pointerUp();
  });
  on(this.water,'pointerleave',()=>{if(this.nav)this.nav.gunCursor=null});
  on(this.water,'pointercancel',()=>{if(this.d)this.d.resetInput();this.nav?.resetInput();this.anchor.drag=null});
  on(this.water,'dblclick',e=>{if(this.nav)this.nav.resetView();else if(sea(this.page)&&!this.modal)this.anchor.reset()});
  on(document,'wheel',e=>{if(this.page==='cut'&&!this.modal&&novelWheel(this,e))e.stopPropagation()},{passive:false,capture:true});
  on(this.water,'wheel',e=>{
   if(!this.activeSea||this.modal)return;e.preventDefault();
   const d=e.deltaY*(e.deltaMode===1?18:1);
   if(this.nav)this.nav.wheel(d,e.shiftKey);else if(this.d?.tools?.active)this.d.tools.wheel(d,e.shiftKey);else if(this.d)this.d.wheel(d);else this.anchor.wheel(d);
  },{passive:false});
  on(document,'click',e=>{
   const el=e.target.closest?.('[data-act]');
   if(el&&!el.disabled&&(this.modal?!!el.closest('#modal'):true)){this.click(el.dataset.act,e);return}
   if(e.target.classList?.contains('modalBg')&&this.modal&&this.modal.kind!=='report')this.back();
  });
  on(document,'input',e=>{const t=e.target;if(t.dataset?.input)this.input(t.dataset.input,t.value,e)});
  on(document,'change',e=>{const t=e.target;if(t.dataset?.change)this.change(t.dataset.change,t.value,e)});
  $('#restore').addEventListener('change',async e=>{
   try{
    const file=e.target.files[0];if(!file)return;
    if(file.size>6000000)throw new Error('文件太大，无法导入');
    const c=parseArchive(await file.text(),this.pack);
    this.confirm('导入档案','<p class="dialogText">载入「'+esc(c.company)+'」第 '+c.day+' 天 · 替换自动档</p>',()=>this.load(c),'导入');
   }catch(err){this.lost(err)}
   finally{e.target.value=''}
  });
 }
 frameLoop(now){
  requestAnimationFrame(this.frameLoop);
  const dt=clamp((now-this.now)*.001,0,.118);this.now=now;
  if(document.hidden||this.graphicsError)return;
  try{
   if(this.previewHull&&previewPage(this.page,this.tab?.[this.page])){
    if(!this.modal)starterPreview(this.view,this.previewHost,this.previewHull,now*.001,dt);
    return;
   }
   if(this.page==='cut'&&!this.modal)novelFrame(this,dt);
   if(!this.activeSea)return;
   if(this.nav){
    this.nav.frame(dt);
    if(this.nav&&!this.modal&&(this.sinceSave+=dt)>=5)this.persist();
   }else if(this.d){
    this.d.frame(dt);
    if(this.preWatch)bellBanner(this);
    if(this.actualBattle&&!this.d.finished&&!this.modal){
     this.sinceSave+=dt;
     if(this.sinceSave>=8)this.persist();
    }
   }else if(!this.modal||this.nextTick++%4===0)this.anchor.frame(dt);
   this.frames=(this.frames||0)+1;
  }catch(err){this.graphicsError=true;this.lost(err)}
 }
}
const game=new Brasswake();
if(desktop)window.brasswakeClosing=()=>game.persist();
if(__DEV__)window.__brass=game;
