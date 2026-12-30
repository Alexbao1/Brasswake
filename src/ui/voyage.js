import {waterLayer,localGuide} from './worldOverlay.js';
import {baySites} from '../game/world/baySites.js';
import {RoadsteadView} from '../view/roadsteadView.js';
import {supplyAt} from '../game/roadsteadCall.js';
import {islandWatch,replenish} from './roadsteadCall.js';
import {BayMarks} from '../view/bayMarks.js';
import {lightCard,noteWake,lookAtCalf,shoreWork,signTransit} from './coveWatch.js';
import {sightReceiptText} from '../game/paperLog.js';
import {skyRule} from '../game/skyLines.js';
import {enterCross,lastPlate} from '../game/emberLens.js';
import {starBoard,mountStarBoard} from './starBoard.js';
import {clearCabinLight,updateCabinLight} from '../view/cabinLight.js';
import {useFitting,realCabin,sailingView,resumeFitting,forbiddenAtDesk} from './fitting.js';
import {walkEntry,walkHud,updateWalkWatch} from './walkWatch.js';
import {returnToShip,walkKeys,walkAction,walkDrag,stepWalk,onFootView,showDeck} from './walkDeck.js';
import {waterOrbit,clearCrest} from './seaCamera.js';
import {seaDeployment} from '../game/watchDeck.js';
import {gunPress,gunRelease,gunPointer,lowerGuns,mayAim} from './watchAim.js';
import {watchKeys,refreshDeck,drawGalleries,deckAction,presentDeck,trialPlan,commitTrial,drawTrial} from './watchDeck.js';
import {SeaShots} from '../view/seaShots.js';
import {taskPin} from './journey.js';
import {moveWaterFrame,voyageFrame} from '../view/seaFrame.js';
import {warnQuay,drawQuayAlarm} from '../view/quayAlarm.js';
import {bottomWatch} from '../game/world/shoals.js';
import {PI,D,clamp,esc,ease,heading,dist,percent,comma,angle,direction,xy,coords,pickBy} from '../math.js';
import {followingClue,lampPassage,passageWatch} from '../game/lampPassage.js';
import {glimpse} from '../game/coastJournal.js';
import {lights} from '../game/lights.js';
import {SailShadows,outlines} from '../view/sailShadow.js';
import {VesselHover} from './vesselHover.js';
import {chartSightings,sailingTarget,visibleCargo} from '../game/sightings.js';
import {mealSite} from '../game/mealSite.js';
import {bargeSearch,keepDepartureTip} from '../game/bargeRumour.js';
import {sightBarge,requestMeal} from '../game/shoreMeal.js';
import {bargeTip,bargeHail,bargeThanks,bargeLine} from './mealBarge.js';
import {mealBarge} from '../view/mealBarge.js';
import {group,free,weight,capacity} from '../game/company.js';
import {nameOf} from '../game/atlas.js';
import {patrolBoat} from '../game/patrols.js';
import {coursePlate} from './instruments.js';
import {leewayBoard,commandWatch,showWatch} from './leeway.js';
import {orderLaunch} from '../game/pilot.js';
import {setPace,setLever,stepGear} from '../game/cruisePace.js';
import {helmHandles} from './helmHandles.js';
import {HelmConsole} from '../view/helmConsole.js';
import {fitHands,releaseHelm,courseIndex} from './workingHelm.js';
import {helmPlan} from '../game/helmPlan.js';
import {localMark,aimAt,pilotNote,markGlance} from './deckStation.js';
import {openGlass,closeGlass,adjustGlass,shootGlass,glassKeys,glassAim,drawGlass,penAction,pointGlass,rewindGlass,releaseGlass,renderGlass} from './skyGlass.js';
import {sightValues,refreshBench} from './meridianWatch/mechanism.js';
import {grasp,pull,settleDial} from './meridianWatch/controls.js';
import {isDesk,mountPage,sheetReady} from './meridianWatch/pages.js';
import {likeness,printBoats} from './portraits.js';
import {contactLayout,shipFootprint} from './contactLayout.js';
import {engagePatrol} from '../game/campaign.js';
import {dispatch,lowerDetail,withdrawDetail,detailTarget,detailNames} from '../game/seaDetail.js';
import {Convoy,formations,islands,patrolPose,chartObjects,berths,nearby,radius,sailTo,drive,brake,startSalvage,toggleAnchor,holdCourse,stopCourse,changeTack,warpOff,splitDrive} from '../game/voyage.js';
import {hoist,flagState,lowerFlag,cancelFlag,stationAt} from '../game/seaOrders.js';
import {paceWatch,takeHelm} from './cruisePace.js';
import {skyPosition,beginSight} from '../game/reckoning.js';
import {chartOrigin,estimated,relativeMark,rangeOrigin,observedLocally} from '../game/chartPosition.js';
import {sheetOrigin,canDelegate} from '../game/paperLog.js';
import {charted} from '../game/survey.js';
import {fisherSlip,canName,lookingForCrates,unknownFurnace,markSlip,onPencil,letterTarget} from '../game/openingPassage.js';
import {acknowledge,seaEvents} from '../game/lookout.js';
import {approachPier,requestLines,still} from '../game/roadstead.js';
import {scanWeather,setDrillWeather,cloudWarning,weatherReturn} from './rainWatch.js';
import {windStrength,poorVisibility} from '../game/weather.js';
import {followBow} from './bowView.js';
import {shores,bounds,globalPoint,QUAY_EDGE} from '../game/archipelago.js';
import {cargoRaft} from '../view/archipelago.js';
import {ApproachMarks} from '../view/approachMarks.js';
import {DeckWork} from '../view/launchWork.js';
import {lineSignal} from '../view/harbourWorks.js';
import {deckFraming} from './deckWatch.js';
import {Pilothouse} from '../view/pilothouse.js';
import {makePilotDrill} from '../game/pilotDrill.js';
import {drillCard} from './practicePier.js';
import {mooringError} from '../game/roadstead.js';
import {btn,ico,iconBtn,act,keycap,gauge,emblem,pic} from './kit.js';
import {mountPlotter,zoomSheet,manifest,seaMap,passageText} from './seaChart.js';
import {scopeFov,startRange,seaPitch,QUARTER,beginOrbit,orbit,endOrbit,finishClick,recenter,quarterView,dolly} from './freeLook.js';
import {deskMarkup,updateDesk,setGlass,glassZoom,sightThrough,notePaper,writeNote,stampPage,saveNotes} from './watchTools.js';
import {teachNow,guidingToCrates,lessonKeys,runLesson,blockedDuringLesson,lessonLocksHelm} from './firstSail.js';
import {status,wingMessage,changeText,flagCard,sightingCard,modeNames,coastRange} from './seaWatch.js';

const get=id=>document.getElementById(id);
const icon={enemy:'battle',port:'home',cache:'cargo',barge:'cargo'};
const splitKeys={Digit1:'port-down',Digit2:'port-up',Digit3:'starboard-down',Digit4:'starboard-up'};
const turning=['KeyA','KeyD','ArrowLeft','ArrowRight'];
const glancing=['KeyQ','KeyE','ArrowUp','ArrowDown'];
const keys={KeyO:'spy',KeyN:'book',KeyW:'ahead',KeyS:'astern',KeyF:'use',KeyH:'bearing',KeyM:'map',Tab:'fleet',Space:'pause',KeyC:'cycle',
 KeyG:'skill',KeyP:'water',KeyY:'skyline',KeyX:'stop',KeyZ:'anchor',KeyV:'view',KeyR:'sight',KeyB:'lock',KeyK:'tack',KeyJ:'precision',KeyI:'horn',KeyU:'warp',F9:'photo'};

const contactAction=p=>({port:'靠港',cache:'打捞',enemy:'接战',barge:'接驳'}[p.kind]);
function markup(c,full,drill,layout){
 const ships=group(c),plant=c.cruise.fleet[0].drive;
 return `<div id="voyage" class="fill ${drill?'training ':''}${full?'fullPanel':'quietPanel'}">
  <div class="navShade fill"></div>${deskMarkup()}<aside id="firstSail" aria-label="首航练习" hidden></aside>
  <div class="watchTop">
   <div class="navBrand hflex">${emblem(53)}<div><strong id="navRegion">断瓷海</strong>
   <small>${drill?'本港练习':`第 ${c.day} 天　·　${ico('credits',15)} ${comma(c.credits)}`}</small></div>
   ${drill?btn('drill:start','重来','sml ghost','回到交舵点'):taskPin()}</div>
   <div id="passageNote"><div class="hflex gap"><b id="lessonTitle"></b><div id="lessonHide"></div></div>
    <div id="lessonSpeech"></div><div id="lessonAction"></div><div id="passageFacts"></div><div id="pursuit"></div>
   </div>
  </div>
  ${coursePlate()}${leewayBoard(plant==='sail')}<div id="glassDesk"></div><div id="nearLens" hidden></div><output id="leverReadout" hidden></output>
  <div class="watchButtons hflex">${btn('nav:view','俯视','ghost','视角 · V',false,'id="navView"')+btn('nav:pause',ico('pause'),'ghost','暂停航行 · 空格',false,'id="navPause"')+'<span class="timeDial">'+btn('nav:rate:toggle','1×','ghost','自动加速',false,'id="navRate" aria-label="自动加速"')+'</span>'+iconBtn('guide','info','按键表 · F1','ghost')+iconBtn(drill?'nav:drillMenu':'menu','gear','暂停菜单 · Esc','ghost')}${walkEntry()}</div>
  ${walkHud()}
  <button type="button" id="calfCall" data-act="nav:calf" hidden><b></b><span>举镜看看</span></button>
  <div id="contactLabels"></div><div id="wingBubble" role="status" aria-live="polite" hidden></div>
  <i id="lessonLight" aria-hidden="true" hidden></i><div id="navPaused"></div><div id="seaSignal"></div>
  <div class="navFleet">
   <div id="wingCall" role="status" aria-live="polite"></div>
   <div class="hflex gap">${btn('nav:fleet',ico('fleet',23)+'舰队　'+ships.length+keycap('Tab'),'ghost')}<button id="navForm" class="push" ${act('nav:cycle')} data-tip="舰队指令 · C"></button></div>
   <div id="stationNote"></div>
   <button ${act('nav:fleet')} class="navFleetRows" aria-label="${esc(ships.map(v=>v.name).join('、'))} · 舰况和货舱" data-tip="舰队与货舱 · Tab">
    ${ships.slice(0,3).map(v=>`<div data-wing="${v.id}">${likeness(v).replace('<img ','<img style="width:52px;height:30px;object-fit:contain" ')}${full?`<span class="ellipsis">${esc(v.name)}</span>`:''}${gauge(v.health,v.health<.4?'low':'')}${full?`<b>${percent(v.health)}</b>`:''}</div>`).join('')}
    ${full?'':`<span class="navHold">${ico('cargo',16)} <span id="holdTotal">${weight(c.cargo)} / ${capacity(c)}</span></span>`}
   </button>
   ${watchKeys()}
  </div>
  <div class="helmBox pedestal" data-yard="${layout.family}">
   <div class="wheelInfo"><button id="wheelLabel" data-act="guide:helm" data-tip="按键表 · F1">正舵</button><i id="wheelAngle"></i><b id="engineLabel"></b></div>
   <div id="actionAtSea" class="hflex gap"></div>
   <div class="helmBar handleRail mounted" data-plant="${plant}">${helmHandles(plant,false,layout,!!c.cruise.ember)}</div>
  </div>
  <div class="watchStation">
  <button class="sightAt" ${act('nav:sight')} data-tip="${c.cruise.ember?'烬镜 · R':'六分仪 · R'}">${keycap('R')} <span id="navSky"></span></button>
  <button id="watchChart" class="watchMap" ${act('nav:map')} data-tip="${drill?'练习':'群岛海图'} · M">
   <canvas id="navMini" width="432" height="330"></canvas>
   <span id="watchChartKey">${ico('chart',19)} ${drill?'练习':'群岛海图'} ${keycap('M')}</span>
  </button>
 </div></div><div id="navPanel"></div>`;
}

export class Voyage{
 constructor(a,drill=false){
  this.drill=drill;this.conclusion=false;
  this.a=a;this.c=drill?makePilotDrill(a.c,drill):a.c;this.view=a.view;this.keys=new Set();
  this.convoy=new Convoy(this.c);this.convoy.drill=!!this.drill;this.n=this.convoy.n;this.lead=this.convoy.lead;
  this.panel=this.n.report?'report':'';this.paused=this.n.approach?.time===this.n.time;this.photo=false;this.rate=1;
  this.zoom=startRange(this.convoy.info[0].length);this.sweep=QUARTER;this.raise=0;
  this.lampHint=this.n.lightHint??null;this.lightBook=this.lampHint!=null;
  this.look=0;this.tilt=-.092;this.method='course';this.sheet=0;
  this.refresh=0;this.timer=0;this.contacts=[];this.rafts=new Map();this.marks=new Map();this.clock=3.7;
  this.canvas=get('overlay');this.ctx=this.canvas.getContext('2d');this.resize();
  const v=this.view;
  v.clearAll();v.landscape(false,0,islands,true);
  v.sailingSky(skyPosition(this.n,this.lead),this.convoy.weather,this.convoy.cloud);v.wind=this.convoy.wind;this.aft=this.lead.h+PI;
  v.yaw=this.aft+this.sweep;v.pitch=seaPitch(this.zoom);v.distance=this.zoom;
  const forward=xy(this.lead,14);
  v.center.set(forward.x+Math.cos(v.yaw)*7,4,forward.z+Math.sin(v.yaw)*7);
  v.canvas.style.cursor='crosshair';
  this.friends=group(this.c).map((ship,i)=>v.setShip({...ship,...this.n.fleet[i]},i?2:0));
  this.mode=sailingView(this);
  this.layout=helmPlan(this.friends[0].v,this.lead.drive);
  this.console=new HelmConsole(v,this.friends[0],this.layout);v.helmConsole=true;
  this.enemies=new Map();this.shadows=new SailShadows(v.scene);
  for(const p of chartObjects(this.c))if(p.kind==='cache'){
   const m=cargoRaft(v.material,p);v.islands.add(m);this.rafts.set(p.id,m);
  }
  this.bayMarks=new BayMarks(v,baySites);
  this.islandPorts=new RoadsteadView(v);
  this.seaShots=new SeaShots(v);
  this.deck=new DeckWork(v);this.approachBuoys=new ApproachMarks(v);
  v.pilothouse=new Pilothouse(v);
  this.observe();this.reported=this.n.lastImpact;
  this.vesselHover=new VesselHover(this);

 }
 leaveWatch(){
  if(this.railReturn)return this.railReturn;
  const {view:v,lead:l,mode}=this,low=mode!=='chart';
  return {mode,look:this.gaze??this.look,tilt:this.elevation??this.tilt,
   sweep:low?this.sweep:angle(v.yaw-l.h-PI),raise:this.raise,
   range:this.zoom,focusHeight:v.center.y,distance:low?this.zoom:v.distance,pitch:low?seaPitch(this.zoom,this.raise):v.pitch,
   phase:v.eye?.mode==='foot'?+low:v.cameraPhase,station:v.eye?.mode==='foot'?mode:v.helmCamera?.station,...(!low?coords(l,v.center):{})};
 }
 takeWatch(q){
  if(!q||!['chart','pilot','bow'].includes(q.mode))return;
  const {lead:l,view:v}=this;
  this.mode=this.n.viewMode=sailingView(this,q.mode);this.look=q.look??0;this.tilt=q.tilt??-.093;
  this.gaze=this.look;this.elevation=this.tilt;
  this.zoom=clamp(q.range||q.distance||this.zoom,40,2490);this.manualZoom=true;
  this.sweep=q.sweep??QUARTER;this.raise=q.raise??0;this.aft=l.h+PI;
  v.yaw=this.aft+this.sweep;v.pitch=q.pitch??seaPitch(this.zoom,this.raise);
  v.distance=q.distance||this.zoom;
  const focus=xy(l,q.f??14,q.r??0);
  v.center.set(focus.x,q.focusHeight??4,focus.z);
 }
 observe(){
  this.sightings=chartSightings(this.c,this.drill?[berths[this.c.at]]:chartObjects(this.c));
  this.bargeInSight=!this.drill&&sightBarge(this.n,this.sightings.fog);
  if(this.bargeInSight)this.sightings.visible.push({...mealSite,inSight:true});
  this.objects=this.sightings.visible.filter(p=>p.kind!=='port'||canName(this.c,p.key));this.intel=this.sightings.intel;
 }
 shoreCall(){
  const {a,c,n,lead,convoy:v}=this;
  if(this.drill||this.photo||n.job||n.report||n.anchor!=='up'||v.contact||v.obstructed||
     this.instrument||this.clock<this.talkUntil||get('notices')?.children.length)return;
  if(this.bargeInSight&&dist(lead,mealSite)<1100&&!n.mess?.packed&&!n.mess?.hailed){
   Object.assign(n.mess??={},{seen:true,hailed:true});
   this.rate=Math.min(this.rate,4);
   a.audio.play('bell',.42);a.say(bargeHail(c));a.persist();
  }else if(this.departurePage){
   this.departurePage=false;
   if(!n.mess?.packed&&!this.bargeInSight)a.say(bargeTip(c));
  }
 }
 destroy(){
  releaseGlass(this);
  this.crossOff?.();this.crossOff=null;
  saveNotes(this);
  this.view.ocean?.useEmberLens?.(false);this.islandPorts?.dispose();this.bayMarks?.dispose();clearCabinLight(this.view);
  this.vesselHover?.dispose();this.shadows.dispose();
  this.a.audio.machinery(null);this.seaShots.dispose();this.deck.dispose();this.approachBuoys.dispose();
  this.console?.dispose();this.view.helmConsole=false;
  this.view.pilothouse?.dispose();this.view.pilothouse=null;
  this.resetInput();this.view.canvas.style.cursor='';this.view.eye=null;this.view.quayShip=null;
  this.view.clearAll();this.ctx.setTransform(1,0,0,1,0,0);this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
 }
 resize(){
  const r=Math.min(2,devicePixelRatio||1);
  this.canvas.width=Math.round(innerWidth*r);this.canvas.height=Math.round(innerHeight*r);
  this.ctx.setTransform(r*this.a.scale,0,0,r*this.a.scale,0,0);
  this.refresh=0;
 }
 resetInput(){this.instrument?.held?.clear();this.pendingPoint=null;releaseHelm(this);this.keys.clear();this.strafeOn=false;this.turn=0;this.timer=0;this.drag=null}
 render(){
  if(this.instrument&&!this.instrument.polar)closeGlass(this);
  this.crossOff?.();this.crossOff=null;
  this.a.screen.innerHTML=markup(this.c,this.a.options.fullHUD,this.drill,this.layout);this.marks.clear();fitHands(this);this.renderPanel();
  if(this.instrument?.polar)renderGlass(this);
  this.frame(0);
 }
 joinShip(ship){
  // The tender has already been added to the physical log. Preserve the
  // existing view, the accumulated wake, weather, time and estimated fix.
  this.convoy=new Convoy(this.c);this.lead=this.n.fleet[0];
  this.friends.push(this.view.setShip({...ship,...this.n.fleet.at(-1)},2));
  this.observe();this.render();
 }
 // Keep paper tools on this voyage screen only. A new observation moves
 // the estimated origin, never the marks drawn on the sheet.
 chartDraft(){
  const {c,n}=this,d=this.paperDraft;
  const target=JSON.stringify([c.at,c.trips,n.route,n.mark?.x,n.mark?.z,
   n.passage?.pin?.x,n.passage?.pin?.z,unknownFurnace(c),this.lampHint,
   // Returning to a blank course after the first lift can otherwise
   // resurrect the map tab opened back at the departure anchorage.
   !!(n.passage&&(n.collected?.includes(0)||n.cacheRest?.[0]||n.respite?.[0]))]);
  if(!d||d.leg!==n||d.target!==target){
   this.paperDraft={leg:n,target,ink:null,foot:null};
  }
  return this.paperDraft;
 }
 returnFromCross(marked=false){
  if(this.panel!=='cross')return;
  this.resetInput();this.panel='map';this.letter=false;this.lightBook=false;this.mealSketch=false;this.method='course';
  if(marked){
   // A manually placed divider would override the freshly pencilled origin.
   this.chartDraft().foot=null;this.sheet=0;this.a.persist();
  }
  this.renderPanel();
 }
 openMeridian(which,index){
  if(!sheetReady(this)||this.n.report||this.a.modal)return;
  if(this.instrument)closeGlass(this);
  if(this.panel)this.toggle('');
  if(this.scope)setGlass(this);
  if(which==='legacy'){this.panel='map';this.letter=false;this.renderPanel();return}
  if(isDesk(which)){this.toggle(which);return}
  if(which==='plate'||which==='sight'||which==='coast'){
   lowerGuns(this);openGlass(this,false,which,index);
  }
 }
 steerSheet(end,start){
  if(this.awayStep||this.drill||lessonLocksHelm(this)){
   this.a.say(this.awayStep?'离舵中':'暂不可保向');return false;
  }
  if(dist(start,end)<5){this.a.say('尺距过短');return false}
  const course=direction(start,end);
  if(!holdCourse(this.n,course))return false;
  this.recordPoint(end);
  this.a.say('保向 '+heading(course));return true;
 }
 renderPanel(){
  this.crossOff?.();this.crossOff=null;
  if(this.n.report&&!this.scope?.report)this.panel='report';
  if(this.panel){lowerGuns(this);this.releaseMark();if(this.instrument)closeGlass(this)}
  const {panel,c,mode}=this;
  const draft=panel==='map'?this.chartDraft():null;
  if(draft)draft.letter=!!this.letter;
  const sketch=!!(draft&&this.mealSketch&&!this.lightBook&&!this.letter&&this.method==='course'&&bargeSearch(c));
  this.divider=draft&&!this.letter?draft.foot:null;
  get('navPanel').innerHTML=panel==='cross'?starBoard(this.n):panel==='map'?seaMap(c,this.method,estimated(this.n),this.lightBook,this.lampHint,this.letter,this.divider,sketch):panel==='fleet'?manifest(c):
   panel==='transit'?lightCard(this):panel==='book'?notePaper(this):panel==='flags'?flagCard(c):panel==='report'?sightingCard(c):panel==='drill'?drillCard(this):'';
  if(isDesk(panel))this.crossOff=mountPage(this,get('navPanel'),panel,()=>this.toggle(''),(a,b)=>this.steerSheet(a,b));
  if(panel==='map'){
   const map=get('navMap');
   mountPlotter(map,c,this.goal(),estimated(this.n),this.sheet,p=>this.select(p),d=>this.action('zoom',d),this.lightBook?this.lampHint:null,this.letter,this.divider,
    p=>{draft.foot=p;this.renderPanel()},draft.ink,p=>{draft.ink=p},sketch);
  }
  if(panel==='cross'){
   const leg=this.n;
   this.crossOff=mountStarBoard(get('navPanel'),leg,skyRule,{
    close:()=>this.returnFromCross(),
    mark:(point,plate)=>{
     if(this.panel!=='cross'||this.n!==leg||this.c.cruise!==leg||!enterCross(leg,point,plate))return false;
     this.returnFromCross(true);return true;
    }
   });
  }
  if(panel==='book')writeNote(this);
  if(!panel||panel==='fleet')printBoats(this.view);
  const hud=get('voyage');hud.hidden=this.photo;
  hud.classList.toggle('cabinHelm',realCabin(this)&&mode==='pilot');hud.dataset.mode=mode;
  this.view.canvas.style.cursor=mode==='chart'?'crosshair':'grab';
  this.refresh=0;
 }
 toggle(kind){
  if(this.panel==='book')saveNotes(this);
  this.resetInput();this.panel=this.panel===kind?'':kind;
  if(this.panel!=='drill')this.tryBoats=false;
  this.letter=this.panel==='map'&&this.opensLog();
  this.renderPanel();
 }
 keydown(e){
  const k=e.code;
  if(isDesk(this.panel)){
   if(!e.repeat&&(k==='Escape'||k==='KeyM'))this.toggle('');
   return;
  }
  if(this.panel==='cross'){
   e.preventDefault();if(!e.repeat&&(k==='KeyM'||k==='Escape'))this.returnFromCross();
   return;
  }
  if(walkKeys(this,e))return;
  if(this.panel==='transit'){if(e.code==='Space'||e.code==='KeyM'){e.preventDefault();this.toggle('')}return}
  if((e.ctrlKey||e.metaKey||e.altKey)&&(k==='KeyI'||k==='KeyU'))return;
  if(this.instrument&&glassKeys(this,e))return;
  if(lessonKeys(this,e))return;
  if(turning.includes(k)||keys[k]||glancing.includes(k))e.preventDefault();
  if(e.repeat)return;
  if(this.awayStep&&!this.panel&&(['Comma','Period'].includes(k)||turning.includes(k)))return;
  if(!this.panel&&!this.n.report&&['Comma','Period'].includes(k)&&this.n.hold!=null){
   e.preventDefault();
   takeHelm(this);
   this.n.tack=0;this.n.hold=angle(this.n.hold+(k==='Period'?1:-1)*(e.shiftKey?5:1)*D);
   this.rate=1;this.refresh=0;this.a.audio.play('order',.33);return;
  }
  if(this.panel==='drill'){
   if(k==='Space'&&!this.conclusion)this.action('drillResume');
   else if(k==='KeyM')this.action('drillMenu');
   return;
  }
  if(this.n.report){
   if(k==='KeyO'){this.action('spy');return}
   if(this.scope?.report)return;
   if(k==='Space')this.action('report','resume');
   else if(k==='KeyC')this.action('report','flag');
   else if(k==='KeyM')this.action('report','chart');
   return;
  }
  if(this.panel){
   if(this.letter&&this.panel==='map'){
    if(['Equal','Minus','NumpadAdd','NumpadSubtract','Digit0'].includes(k)){
     e.preventDefault();get('navMap')?.logZoom?.(k==='Digit0'?'fit':k==='Equal'||k==='NumpadAdd'?'in':'out');return;
    }
    const nudge={ArrowUp:'n+',ArrowDown:'n-',ArrowRight:'e+',ArrowLeft:'e-'}[k];
    if(nudge){this.action('nudge',nudge,e);return}
    if(k==='Enter'||k==='NumpadEnter'){e.preventDefault();this.action('ink');return}
   }
   if(k==='KeyR'&&this.panel==='map'){this.toggle('');this.action(e.shiftKey?'crewSight':'sight');return}
   if(k==='KeyM'||k==='Tab'||k==='KeyC'||k==='KeyN')this.action(keys[k]);
   return;
  }
  if(k==='ShiftLeft'||k==='ShiftRight'){this.keys.add(k);return}
  if(k==='KeyU'&&e.shiftKey){this.action('launch');return}
  if(k==='KeyQ'&&e.shiftKey){this.action('volley');return}
  if(k==='KeyG'&&e.shiftKey){this.action('guide');return}
  if(k==='KeyR'&&e.shiftKey){this.action('crewSight');return}
  if(splitKeys[k]&&['paddle','twin'].includes(this.lead.drive)){
   e.preventDefault();this.action('shaft',splitKeys[k]);return;
  }
  if((this.focusMark||this.weatherPeek)&&glancing.includes(k))this.releaseMark();
  if(turning.includes(k)){
   if(e.shiftKey&&this.lead.drive==='vector'||this.lead.warp>0)stopCourse(this.n);
   takeHelm(this);this.paused=false;this.keys.add(k);this.timer=0;
  }else if(glancing.includes(k)&&(this.mode!=='chart'||k==='KeyQ'||k==='KeyE'))this.keys.add(k);
  else if(k==='ArrowUp'||k==='ArrowDown')this.action(k==='ArrowUp'?'ahead':'astern');
  else if(keys[k])this.action(keys[k]);
 }
 wheel(d,shift=false){
  if(this.foot)return;
  if(this.panel)return;
  if(this.instrument){this.turnGlass(-Math.sign(d),shift);return}
  if(this.scope){glassZoom(this,d);return}
  if(this.awayStep||realCabin(this)&&this.mode==='pilot'&&d<0)return;
  this.releaseMark();dolly(this,d);
 }
 down(e){
  if(this.foot){
   if(e.button===0)this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:this.foot.yaw,pitch:this.foot.pitch};
   return;
  }
  if(this.panel||![0,1,2].includes(e.button)||this.view.cameraMoving)return;
  if(this.instrument?.polar){grasp(this,e);return}
  if(gunPress(this,e,trialPlan))return;
  if(this.instrument){this.drag={x:e.clientX,y:e.clientY,glass:true};return}
  if(this.scope&&e.button===2){setGlass(this);return}
  this.releaseMark();beginOrbit(this,e);
 }
 seaPoint(pos,right){
  if(this.foot||this.awayStep||this.drill||lessonLocksHelm(this)||this.n.report||this.n.job||this.a.modal||this.scope||this.instrument)return;
  if(!pos)return;
  const inside=islands.find(b=>b.port!=null&&dist(pos,b)<b.r);
  if(inside){this.interact(berths[inside.port]);return}
  const obj=pickBy(this.contacts,q=>dist(pos,q));
  if(obj&&dist(pos,obj)<(obj.kind==='port'?44:36))this.interact(obj);
  else if(right)this.plot(pos);
  else this.bearingTo(pos,true);
 }
 move(e){
  gunPointer(this,e);
  if(this.foot){walkDrag(this,e);return}
  if(!this.drag)return;
  if(this.drag.glass){
   if(this.instrument?.polar){pull(this,e);return}
   if(this.instrument?.inspect){
    pointGlass(this,(e.clientX-this.drag.x)/this.a.scale,(e.clientY-this.drag.y)/this.a.scale,e.shiftKey);
    this.drag.x=e.clientX;this.drag.y=e.clientY;return;
   }
   const inc=Math.trunc((this.drag.y-e.clientY)/(12*this.a.scale));
   if(inc){this.drag.y-=inc*12*this.a.scale;this.turnGlass(inc,e.shiftKey)}
   return;
  }
  orbit(this,e);
 }
 up(e){
  if(this.foot){this.drag=null;return}
  if(this.instrument?.polar&&this.drag){settleDial(this);return}
  if(!gunRelease(this,e,commitTrial))endOrbit(this,e);
 }
 cancelPointAim(){return lowerGuns(this)}
 releaseMark(){
  if(this.weatherPeek){this.weatherPeek=null;this.look=0;this.tilt=-.092}
  if(this.focusMark){this.look=0;this.tilt=this.mode==='pilot'?-.093:-.141;this.focusMark=null}
 }
 resetView(){
  if(this.gunAim)return;
  if(this.foot){this.foot.turn(this.foot.near?0:this.foot.course,-.155);return}
  if(this.instrument)return;this.releaseMark();recenter(this);
 }
 useFitting(key){useFitting(this,key)}
 changeView(mode,remember=true){
  mode=sailingView(this,mode);
  this.releaseMark();releaseHelm(this);this.drag=null;
  this.mode=mode;this.look=0;this.tilt=mode==='pilot'?-.093:-.141;
  if(remember)this.n.viewMode=mode;
  this.renderPanel();
  const el=get('voyage');
  if(!this.photo&&el){
   el.classList.remove('viewShift');void el.offsetWidth;el.classList.add('viewShift');
  }
 }
 select(point){
  if(this.method==='course')this.bearingTo(point);
  else if(this.method==='pilot'&&point.kind!=='port')this.a.say('未选港口',true);
  else this.plot(point,this.method==='pilot');
 }
 turnGlass(step,shift){
  if(this.instrument)adjustGlass(this,step*(shift?(this.instrument.fix?5:.2):1));
 }
 action(key,param,event,detailIndex){
  if(isDesk(this.panel)){
   if(key==='close'||key==='map')this.toggle('');
   return;
  }
  if(this.panel==='cross'){
   if(key==='map'||key==='close')this.returnFromCross();
   return;
  }
  // An intersection sheet is part of the chart, also when opened on foot.
  if(walkAction(this,key)||forbiddenAtDesk(this,key))return;
  if(key==='cross'){
   if(!this.n.report&&lastPlate(this.n)&&(this.panel==='map'||this.instrument?.plate))this.toggle('cross');
   return;
  }
  if(key==='calf'){lookAtCalf(this);return}
  if(key==='transit'){signTransit(this,param);return}
  if(key==='shorework'){shoreWork(this,param);return}
  if(this.panel==='transit'&&key!=='close')return;
  if(['ahead','astern','port','starboard','stop','tack','setHeading','trimCourse','sheet','lock','anchor','lever','drive','pace','shaft','launch','warp','rate'].includes(key))takeHelm(this);
  const {n,a,c}=this;
  if(n.report){
   if(key==='spy'){
    // Only the bearing already on the report is shared. No tracking, new intel or course order.
    const target=this.objects?.find(p=>p.key==='e'+n.report.id&&p.inSight!==false);
    setGlass(this,target?angle(direction(this.lead,target)-this.lead.h):0);
    return;
   }
   if(this.scope?.report){if(key==='lens')glassZoom(this,param==='more'?-120:120);return}
   if(key!=='report')return;
  }
  if(key==='mentor'){runLesson(this,param);return}
  if(this.scope&&key!=='spy'&&key!=='lens'&&!['horn','pause'].includes(key))setGlass(this);
  if(key==='lens'){glassZoom(this,param==='more'?-120:120);return}
  if(key==='spy'&&!this.instrument){setGlass(this);return}
  if(key==='stamp'&&this.panel==='book'){stampPage(this);return}
  if(key==='book'&&!this.instrument){this.toggle('book');return}
  if(key==='sight'&&event?.shiftKey)key='crewSight';
  if(!(key==='sight'&&sheetReady(this))&&blockedDuringLesson(this,key,param))return;
  if(this.instrument&&!['sight','lookGlass','nextGlass','adoptGlass','trimGlass','glassPen','foldGlass','pause','horn'].includes(key)){
   if(key==='rate'){a.say('观测中');return}
   closeGlass(this);
  }
  if(this.drill){
   if(this.conclusion)return;
   if(['map','precision','guide','drillMenu'].includes(key)){
    this.toggle('drill');return;
   }
   if(key==='drillResume'){this.paused=false;this.toggle('');return}
   if(key==='weatherDrill'&&this.panel==='drill'){setDrillWeather(this,param);return}
   if(key==='hourDrill'&&this.panel==='drill'){
    n.practiceShift=(n.practiceShift||0)+375;
    this.paused=true;this.toggle('');this.changeView('bow');
    return;
   }
   if(key==='nightDrill'&&this.panel==='drill'){
    // Change only the exercise's almanac. Alarms, collision checks and
    // the owner's clock do not advance when the trainee changes the light.
    const night=skyPosition(n,this.lead).night;
    n.practiceShift=((night?9:21)-7.5)*375-n.time;
    this.paused=true;this.toggle('');this.changeView('bow');
    a.audio.play('bell',.36);
    return;
   }
  }
  switch(key){
   case 'pause':this.paused=!this.paused;this.resetInput();break;

   case 'water':case 'sheet':case 'markCourse':case 'trimCourse':
    if(key==='trimCourse'&&!n.path.length)n.tack=0;
    commandWatch(this,key,param,event);break;
   case 'pace':{
    if(!this.waterWatch||this.panel||!setPace(n,Number(param)))break;
    this.rate=1;this.paused=false;this.refresh=0;showWatch(this);
    a.audio.play(this.lead.drive==='living'?'order':'telegraph',.52);break;
   }
   case 'skyline':scanWeather(this);break;
   case 'setHeading':{
    const h=Number(param);
    if(!Number.isFinite(h)||n.job||n.report)break;
    if(holdCourse(n,h)){
     this.rate=1;a.audio.play('order',.52);
     a.say('保向 '+heading(h));a.persist();
    }
    break;
   }
   case 'lever':{
    if(!setLever(n,Number(param))){a.say(n.anchor!=='up'?'未起锚':'非手操');break}
    this.paused=false;this.rate=1;this.refresh=0;
    a.audio.play(this.lead.drive==='sail'?'canvas':'telegraph');break;
   }
   case 'telegraph':{
    const gear=Number(param);if(!Number.isInteger(gear)||gear< -1||gear>3)break;
    const error=drive(n,gear);this.rate=1;this.paused=false;
    if(error)a.say(error,true);else a.audio.play(this.lead.drive==='sail'?'canvas':'telegraph');break;
   }
   case 'shaft':{
    const [side,move]=(param||'').split('-');
    const err=splitDrive(n,side,move==='up'?1:move==='down'?-1:0);
    if(err){a.say(err,true);break}
    this.rate=1;this.paused=false;a.audio.play('telegraph');break;
   }
   case 'photo':
    this.photo=!this.photo;if(this.photo)get('notices')?.replaceChildren();
    this.renderPanel();break;
   case 'atlas':if(this.panel==='map')this.openMeridian('atlas');break;
   case 'map':case 'fleet':
    if(key==='map'&&sheetReady(this)&&this.panel!=='map')this.openMeridian('atlas');
    else this.toggle(key);
    break;
   case 'bargeMap':{
    const note=bargeSearch(c);
    if(!note||this.drill||this.convoy.contact||this.convoy.threat)break;
    this.resetInput();this.panel='map';
    this.letter=false;this.lightBook=false;this.method='course';this.mealSketch=true;
    // Stay on the whole chart until near the passage. Any enlarged sheet
    // is centred on the same rounded estimate that appears on the chart.
    this.sheet=dist(sheetOrigin(n),note.center)<15000?1:0;
    this.renderPanel();break;
   }
   case 'forgetBarge':this.mealSketch=false;this.renderPanel();break;
   case 'remeasure':if(this.panel==='map'){this.toggle('');openGlass(this)}break;
   case 'close':this.toggle('');break;
   case 'ports':this.letter=false;this.lightBook=false;this.renderPanel();break;
   case 'letter':this.openLetter();break;
   case 'nudge':if(this.letter)get('navMap')?.nudge?.(param,event?.shiftKey);break;
   case 'ink':{
    if(!this.letter||this.panel!=='map'||this.drill)break;
    const slip=markSlip(n,param==='invoice'?get('navMap')?.invoicePin:get('navMap')?._ink);
    if(!slip){a.say('未落笔');break}
    if(n.job){a.say('装货中');break}
    if(unknownFurnace(c)&&n.home===0)n.passage.pin=slip.pin;
    this.lampHint=null;delete n.lightHint;this.lightBook=false;
    this.rate=1;this.bearingTo(slip.pin);break;
   }
   case 'method':this.method=param;this.renderPanel();break;
   case 'clearHint':this.lampHint=null;delete n.lightHint;this.refresh=0;break;
   case 'lightHint':
    if(this.lightBook&&lights[+param]){
     this.lampHint=this.lampHint===+param?null:+param;n.lightHint=this.lampHint;this.sheet=0;this.renderPanel();
    }
    break;
   case 'lights':
    if(this.method==='pilot')this.method='course';
    this.lightBook=!this.lightBook;n.lightHint=this.lightBook?this.lampHint:null;this.renderPanel();break;
   case 'zoom':{
    const next=zoomSheet(this.sheet,param);
    if(next!==this.sheet){this.sheet=next;this.renderPanel()}
    break;
   }
   case 'plot':this.plot(param);break;
   case 'pilot':this.plot(param,true);break;
   case 'precision':{
    const goal=this.goal(),near=this.closest();
    const landed=near?.kind==='port'&&n.anchor==='down'&&still(n);
    const target=landed?near:goal?.kind==='port'?goal:!goal&&near?.kind==='port'?near:null;
    if(target&&dist(this.lead,target)<2100)this.plot(target,true);
    else{this.lightBook=false;this.method='pilot';this.toggle('map')}
    break;
   }
   case 'bearingTo':this.bearingTo(param);break;
   case 'lock':{
    if(n.hold!=null){n.tack=0;n.hold=null;a.say('你来掌舵')}
    else{
     const slip=n.anchor==='down'&&!this.drill&&fisherSlip(c);
     if(!holdCourse(n,slip?slip.course:this.lead.h))break;
     if(slip){this.rate=1;a.audio.play('order',.52);a.persist()}
     else a.say('保向 '+heading(n.hold));
    }
    break;
   }
   case 'tack':{
    const err=changeTack(this.convoy);if(err){a.say(err,true);break}
    this.paused=false;this.rate=1;this.resetInput();
    a.audio.play('order',.6);a.say(this.lead.drive==='sail'&&Math.abs(this.lead.speed)<1.4?'压住前帆，船头转向 '+heading(n.hold):'换舷 '+heading(n.hold));
    break;
   }
   case 'ahead':case 'astern':{
    const confirmReef=this.reefPrompt&&key==='astern'&&n.gear===2&&this.lead.drive==='sail';
    const err=drive(n,stepGear(n,key==='ahead'?1:-1));this.paused=false;this.rate=1;this.refresh=0;
    if(!err)this.reefReceipt=!!confirmReef&&n.gear===1;
    if(err)a.say(err,true);else a.audio.play(this.lead.drive==='sail'?'canvas':'telegraph');break;
   }
   case 'stop':this.paused=false;this.rate=1;this.refresh=0;brake(n);a.audio.play(this.lead.drive==='sail'?'canvas':'telegraph');break;
   case 'horn':a.audio.play('horn');break;
   case 'launch':{
    const err=orderLaunch(this.convoy);
    if(err){a.say(err,true);break}
    this.rate=1;this.paused=false;this.resetInput();this.refresh=0;
    a.say(n.launch?'艏缆拖带':'小艇已收回');
    a.audio.play('lines');a.persist();break;
   }
   case 'warp':{
    this.rate=1;
    const err=warpOff(n,this.convoy.info[0]);
    if(err){a.say(err,true);break}
    this.paused=false;this.resetInput();
    const pulling=this.lead.warp>0;
    a.audio.play('lines',pulling?.79:.47);
    a.say(pulling?'桨艇拖带 · 32 秒':'拖缆已收回');
    a.persist();break;
   }
   case 'anchor':{
    const err=toggleAnchor(n);
    if(err){a.say(err,true);break}
    this.paused=false;this.rate=1;a.audio.play(n.fleet[0].drive==='living'?'order':n.anchor==='weigh'?'weigh':'chain');a.persist();break;
   }
   case 'view':{
    this.changeView(this.mode==='chart'?'pilot':this.mode==='pilot'&&!realCabin(this)?'bow':'chart');
    if(!this.photo)a.audio.play('order',.33);
    break;
   }
   case 'sight':{
    if(this.instrument)shootGlass(this);else openGlass(this);
    break;
   }
   case 'lookGlass':rewindGlass(this);break;
   case 'glassPen':penAction(this,param,event?.shiftKey);break;
   case 'nextGlass':if(this.instrument&&!this.instrument.shot)openGlass(this,true);break;
   case 'trimGlass':this.turnGlass(param==='up'?1:-1,event?.shiftKey);break;
   case 'adoptGlass':{
    const q=this.instrument;
    if(!q?.slip)break;
    const course=angle(q.slip.course+q.trim);
    const applied=!n.path.length&&!n.approach&&!n.job&&holdCourse(n,course);
    closeGlass(this);
    if(applied){
     if(q.slip.fisher&&this.c.firstRun?.lesson==='sight')get('notices')?.replaceChildren();
     else a.say('保向 '+heading(course)+(q.slip.tack?' · 逆风':''));
     a.audio.play('order',.68);a.persist();
    }
    break;
   }
   case 'foldGlass':closeGlass(this);break;
   case 'crewSight':{
    if(n.job){a.say('甲板忙');break}
    const err=beginSight(this.convoy);if(err){a.say(err,true);break}
    this.releaseMark();this.rate=1;this.paused=false;
    a.audio.play('order');break;
   }
   case 'starboard':case 'port':if(this.lead.warp>0)stopCourse(n);this.paused=false;this.rate=1;this.timer=1;this.turn=key==='port'?-1:1;break;
   case 'supply':{
    if(!this.panel&&!this.foot&&!this.drill&&!this.closest())replenish(this,param);
    break;
   }
   case 'use':{
    if(n.job)break;
    const q=this.closest(),goal=this.goal(),auto=n.path.length>0;
    const call=!q&&!auto&&!this.drill&&supplyAt(n);
    if(call){replenish(this,call.id);break}
    // A premature F is a question, never a change of helm. In particular
    // don't cancel an active pilot or dock again as we pass our home buoy.
    if(q&&(q.kind==='enemy'||!auto||q.key===n.going))this.interact(q);
    else if(goal?.kind==='port'||goal?.kind==='cache'){
     const origin=rangeOrigin(n,goal,this.sightings?.fog);
     const gap=Math.ceil(dist(origin,goal)-radius(goal));
     const how=goal.kind==='port'?'进港':'打捞';
     a.say(gap>0?(origin===n.plot?'图距约 ':'还差 ')+(gap>=1000?(gap/1000).toFixed(1)+' 千米':gap+' 米'):auto?'领航中':how+' · 未停稳');
    }else if(goal?.kind==='enemy')a.say('不在接战范围');
    else if(goal?.kind==='trace')a.say('未抵达');
    else a.say('附近无目标');
    break;
   }
   case 'bearing':{
    const p=this.closest();
    if(p?.kind==='enemy')this.interact(p);
    else if(this.focusMark)this.releaseMark();
    else if(!n.sight){
     const mark=localMark(this);
     if(!mark){a.say('未见货箱或泊位');break}
     if(this.mode==='chart')this.changeView('bow');
     this.focusMark=mark.key;this.rate=1;
    }
    break;
   }
   case 'report':{
    acknowledge(n);this.panel='';this.rate=1;
    if(param==='manual'||param==='chart')stopCourse(n);
    this.paused=false;
    if(param==='chart')this.panel='map';
    if(param==='flag')this.panel='flags';
    this.renderPanel();a.persist();break;
   }
   case 'tender':this.land(+param);break;
   case 'abort':{
    if(!n.job)break;
    const {kind}=n.job;
    n.job=null;delete n.detail;a.persist();
    a.say(kind==='barge'?'已取消接驳':kind==='lift'?'已中止打捞':'系缆中止 · 锚泊');break;
   }
   case 'contact':this.interact(this.objects.find(q=>q.key===param));break;
   case 'skill':case 'patch':case 'volley':case 'battery':
    return deckAction(this,key,param);
   case 'guide':{
    if(n.approach?.stage==='helm'){a.say('手动靠泊中');break}
    const goal=this.goal();
    if(lookingForCrates(c)&&!goal){
     a.say('老许的口信 · L');break;
    }
    if(unknownFurnace(c)&&(!goal||goal.pencil)){
     this.openLetter();break;
    }
    if(goal&&!(goal.beacon!=null&&n.anchor==='down'&&dist(this.lead,goal)<50))this.plot(goal);
    else{this.method='auto';this.toggle('map')}
    break;
   }
   case 'light':n.lessonLight=n.lessonLight===false;a.persist();break;
   case 'skip':n.guide=false;a.persist();a.say('已收起提示');break;
   case 'rate':{
    if(param!=='toggle')return;
    const on=a.options.autoCruise=a.options.autoCruise===false;
    a.settings();this.refresh=0;a.say(on?'直航时自动加速':'保持常速');break;
   }
   case 'dispatch':{
    const error=dispatch(c,param,Number(detailIndex??0),poorVisibility(this.convoy.weather));
    if(error){a.say(error,true);break}
    this.toggle('');this.rate=1;this.paused=false;this.refresh=0;
    a.audio.play(n.job?'oars':'order');a.persist();break;
   }
   case 'withdraw':withdrawDetail(n);this.toggle('');this.refresh=0;a.persist();break;
   case 'flags':this.toggle('flags');break;
   case 'cycle':case 'lower':{
    if(n.detail){
     if(n.detail.go!=null){this.toggle('flags');break}
     const error=lowerDetail(n);
     if(error){if(this.panel)this.toggle('');else a.say(error);break}
     this.toggle('');this.rate=1;this.paused=false;this.refresh=0;
     a.audio.play('bell',.65);a.persist();break;
    }
    const f=flagState(n);
    if(!f){this.toggle('flags');break}
    if(!f.execute&&key==='cycle'){
     if(this.panel)this.toggle('');
     else a.say('回旗 '+f.ready+'/'+f.total+' · '+Math.ceil(f.left)+' 秒');
     break;
    }
    const problem=lowerFlag(n);
    if(problem){a.say(problem,true);break}
    this.paused=false;this.rate=1;this.toggle('');a.audio.play('bell',.65);
    a.say(n.anchor==='down'?'已落旗 · 锚泊':'落旗 · '+formations[n.form]);a.persist();break;
   }
   case 'recall':cancelFlag(n);this.toggle('');a.persist();break;
   case 'form':{
    const err=hoist(c,param,poorVisibility(this.convoy.weather));
    if(err){a.say(err,true);break}
    this.toggle('');this.paused=false;this.rate=1;a.audio.play('order');
    if(c.firstRun?.crew!=='hoist')a.say('已升'+formations[param]+'旗 · 等待僚舰回旗');a.persist();break;
   }
  }
  this.refresh=0;
 }
 // The M key, map label and first-watch cue all use the page the
 // player actually left open. Do not allocate a draft just to draw a label.
 opensLog(){
  return !this.drill&&!!((this.paperDraft&&this.chartDraft().letter)??this.showLetter());
 }
 showLetter(){
  return !this.drill&&unknownFurnace(this.c)&&!this.lightBook&&!this.n.approach&&
   !this.n.passage.pin&&!!(this.n.collected.includes(0)||this.n.cacheRest?.[0]||this.n.respite[0]);
 }
 openLetter(){
  if(this.drill)return;
  this.resetInput();this.panel='map';this.letter=true;this.renderPanel();
 }
 covered(key){
  if(!key||canName(this.c,key))return false;
  if(key==='p1'&&!this.c.tide)this.openLetter();
  else if(/^p\d+$/.test(key))this.a.say('港口未辨认');
  else if(key==='c0'||key==='shoal0')this.a.say('方位不明');
  else this.a.say('未见黑旗');
  return true;
 }
 goal(){
  const n=this.n,find=k=>canName(this.c,k)?sailingTarget(this.c,k,this.sightings):null;
  if(followingClue(this))return null;
  const p=find(n.route);
  if(p)return p;
  if(n.mark)return onPencil(n,n.mark)?letterTarget(n):{...n.mark,name:'海图标记'};
  if(this.c.tide){
   if(!n.guide||this.c.tide.paid)return null;
   return this.c.tide.lifted?berths[0]:find('c0')||null;
  }
  if(n.passage){
   if(!n.guide||n.receipt)return null;
   const cargo=find('c0');
   if(cargo&&free(this.c)>0&&dist(this.lead,cargo)<900)return cargo;
   const patrol=this.objects.find(p=>p.key==='e0'&&p.kind==='enemy');
   if(patrol&&!n.lessonUsed&&dist(this.lead,patrol)<1040)return patrol;
   if(unknownFurnace(this.c))return letterTarget(n);
  }
  if(!n.guide||n.receipt||this.c.at===1)return null;
  if(this.c.at===0&&!this.c.trips){
   if(find('c0')&&free(this.c)>0&&dist(this.lead,berths[0])<766&&!n.respite[0])return find('c0');
   if(find('e0')&&!n.lessonUsed&&dist(this.lead,berths[0])<2600)return find('e0');
  }
  return berths[1];
 }
 closest(){
  const p=this.goal();
  const danger=this.objects.find(q=>q.kind==='enemy'&&dist(this.lead,q)<=radius(q));
  if(danger)return danger;
  if(p?.kind&&p.kind!=='trace'&&dist(this.lead,p)<=radius(p))return p;
  return nearby(this.c,this.objects);
 }
 recordPoint(point){
  this.paperDraft=null;
  this.n.route=point.key||'';this.n.mark=point.key?null:{x:clamp(point.x,bounds.left,bounds.right),z:clamp(point.z,bounds.top,bounds.bottom)};
  if(this.n.approach&&this.n.route!=='p'+this.n.approach.port)this.n.approach=null;
  this.paused=false;
  if(this.panel)this.toggle('');
  this.a.audio.play('order');this.a.persist();this.refresh=0;
 }
 bearingTo(point,visual=false){
  if(this.covered(typeof point==='string'?point:point?.key))return;
  if(typeof point==='string')point=sailingTarget(this.c,point,this.sightings);
  if(!point)return;
  if(point.kind==='port'&&dist(this.lead,point)<=12){
   brake(this.n);this.recordPoint(point);this.a.say('已到外锚地');return;
  }
  const from=this.panel==='map'&&!visual?(this.divider||sheetOrigin(this.n)):chartOrigin(this.n);
  if(!visual&&dist(from,point)<5){
   this.a.say('尺距过短');return;
  }
  const course=direction(visual?this.lead:from,point);
  if(visual&&from!==this.lead)point={x:from.x+point.x-this.lead.x,z:from.z+point.z-this.lead.z};
  if(!holdCourse(this.n,course))return;
  this.recordPoint(point);
  this.a.say('保向 '+heading(course));
 }
 plot(point,precision=false){
  if(this.drill)return;
  if(this.covered(typeof point==='string'?point:point?.key))return;
  if(typeof point==='string')point=sailingTarget(this.c,point,this.sightings);
  if(point&&onPencil(this.n,point)&&unknownFurnace(this.c)){this.bearingTo(point);return}
  if(point){
   const near=observedLocally(this.n,point,this.sightings?.fog);
   if(estimated(this.n)&&!canDelegate(this.n,near)){
    this.a.say(this.n.plot?.battleAt!=null?'战后船位未校准':'船位不明');return;
   }
   if(this.n.passage&&!point.kind&&point.beacon==null&&!charted(this.n.survey,point)){
    this.a.say('未测绘海域');return;
   }
  }
  if(!point){this.a.say('目标已离开视野');return}
  const anchored=this.n.anchor==='down';
  if(!sailTo(this.n,point,precision)){this.a.say(this.n.job?'甲板作业中':'航道受阻或锚机未停',true);return}
  if(anchored&&this.n.anchor==='weigh')this.a.audio.play(this.lead.drive==='living'?'order':'weigh');
  this.recordPoint(point);
 }
 land(id){
  if(!this.drill)return this.a.land(id);
  const err=mooringError(this.c,id);
  if(err)return this.a.say(err,true);
  this.conclusion=true;this.paused=true;this.a.audio.play(this.n.lines?'go':'wave');
  this.toggle('drill');
 }
 interact(p){
  if(!p||this.drill&&p.key!=='p'+this.c.at)return;
  const {a,n,c}=this;
  if(dist(this.lead,p)>radius(p))return this.plot(p);
  if(p.kind==='enemy')return a.run(s=>engagePatrol(s,p.id,false));
  if(n.anchor==='drop'||n.anchor==='weigh')return;
  if(p.kind==='barge'){
   if(n.mess?.packed)return a.say(bargeLine(c));
   const error=requestMeal(c);
   if(error)return a.say(error,true);
   this.rate=1;this.paused=false;this.refresh=0;
   a.audio.play('oars',.68);a.persist();return;
  }
  if(p.kind==='port'&&(!approachPier(c,p.id,this.convoy.info[0]).tie||n.lines))return this.land(p.id);
  if(p.kind==='cache'&&detailTarget(c)?.id===p.id){
   if(n.fleet.length>1){this.toggle('flags');return}
  }
  const err=p.kind==='port'?requestLines(c,p.id):startSalvage(c,p.id,0);
  if(err){a.say(err,true);return}
  this.rate=1;this.paused=false;a.audio.play(p.kind==='port'?'lines':n.job?.label==='人力划艇'?'oars':'weigh',.81);a.persist();
 }
 finished(work){
  const {a,c,n}=this;
  if(work.kind==='abort'){
   if(work.barge){a.say('接驳失败',true);return}
   a.say(work.lifting?'打捞中断':'系缆失败',true);return;
  }
  if(work.kind==='lines'){this.land(work.id);return}
  if(work.kind==='barge'){
   this.mealSketch=false;
   if(n.going===mealSite.key)brake(n);
   this.refresh=0;a.audio.play('seal',.62);a.persist();a.say(bargeThanks(c));return;
  }
  const p=this.objects.find(q=>q.key==='c'+work.id);
  if(!p||!work.count)return;
  if(n.route===p.key||n.route==='shoal'+p.id)n.route='';
  if(n.going===p.key||n.going==='shoal'+p.id)brake(n);
  const m=this.rafts.get(p.id);if(m)m.visible=p.spoils?!!n.floats?.[p.id]:!n.collected.includes(p.id);
  this.marks.get(p.key)?.remove();this.marks.delete(p.key);
  this.observe();
  changeText('holdTotal',weight(c.cargo)+' / '+capacity(c));
  const left=(p.spoils?n.floats?.[p.id]?.left:n.cacheRest?.[p.id])||0;
  this.refresh=0;a.audio.play('go');
  const first=c.firstRun;
  if(first?.crew==='away'&&first.lesson!=='skip')first.lesson='done';
  a.persist();
  if(!p.id&&c.tide?.lifted&&!c.tide.paid&&!left){a.say('小满　「这本是我爹的！等等，油布里还夹着幅画。」');return}
  a.say('捞起'+nameOf(p.k)+' '+work.count+' 箱。'+(left?'水上还剩 '+left+' 箱':free(c)?'还能装 '+free(c)+' 箱。':'船舱满了。'));
 }
 readCompass(){
  const n=this.n;
  if(!followingClue(this)||n.anchor!=='up'){
   this.lampLeg=null;return;
  }
  const cue=lampPassage(n,this.lampHint,estimated(n));
  const {state,prompt}=passageWatch(n,cue,this.lampHint,this.lampLeg);
  this.lampLeg=state;
  const v=this.convoy;
  if(!prompt||this.rate<=1||n.report||n.job||v.contact||v.alert||v.bank||v.hail||v.weatherNotice||v.observed||v.discovery)return;
  takeHelm(this);this.refresh=0;
  this.a.say(prompt+'　·　已恢复常速');this.a.audio.play('bell',.36);
 }
 frame(dt){
  const {a,n,lead:l,view:v,convoy}=this;
  saveNotes(this,dt);
  if(a.modal&&dt){a.audio.machinery(null,null,false,true);return}
  resumeFitting(this,!!n.report);
  finishClick(this,dt);
  if(a.nav&&a.nav!==this)return;
  const held=(k,k2)=>+(this.keys.has(k)||this.keys.has(k2));
  const steering=this.foot||this.awayStep||lessonLocksHelm(this)?0:held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')||this.hand?.value||(this.timer>0?this.turn:0);
  const idle=this.paused||!!n.report||!!this.panel||!!this.instrument?.shot||!!(this.instrument?.ash&&!this.instrument.polar),seaFrom=n.time;
  let localTravel=0;
  if(this.gunAim&&!mayAim(this))lowerGuns(this);
  if(this.foot||this.awayStep)takeHelm(this);else if(this.gunAim)this.rate=1;else paceWatch(this,idle?0:dt,steering);
  if(!idle&&dt>0){
   this.timer-=dt;
   this.strafeOn=l.drive==='vector'&&n.anchor==='up'&&!!held('ShiftLeft','ShiftRight');
   convoy.side=this.strafeOn?steering:0;
   if(convoy.side&&(n.hold!=null||n.path.length||l.warp))stopCourse(n);
   const previousAnchor=n.anchor;
   const startX=l.x,startZ=l.z;
   convoy.advance(dt,this.rate,convoy.side?0:steering);
   localTravel=Math.hypot(l.x-startX-convoy.shiftX,l.z-startZ-convoy.shiftZ);
   moveWaterFrame(v,this.friends,convoy.shiftX,convoy.shiftZ);
   if(!this.drill&&keepDepartureTip(this.c)){
    this.departurePage=!n.mess?.packed;
    a.persist();
   }
   glimpse(this);
   if(this.awayStep&&(convoy.forced!=null||n.report||convoy.handover||convoy.threat||convoy.contact||
    convoy.obstructed||n.lastImpact!==this.reported||convoy.alert&&convoy.call?.urgent))resumeFitting(this,true);
   if(this.foot&&(convoy.forced!=null||n.report||convoy.handover||convoy.threat||convoy.contact||
    convoy.obstructed||n.lastImpact!==this.reported||convoy.alert&&convoy.call?.urgent))returnToShip(this);
   if(this.lampHint!=null||this.lampLeg)this.readCompass();
   if(n.anchor!==previousAnchor&&(n.anchor==='weigh'||n.anchor==='drop'))a.audio.play(n.fleet[0].drive==='living'?'order':n.anchor==='weigh'?'weigh':'chain');
   if(convoy.alert){
    convoy.alert=false;this.refresh=0;
    const call=convoy.call;
    if(!n.report&&call&&(call.urgent||this.clock>=(this.talkUntil||0))){
     this.talk=call;this.talkUntil=this.clock+(call.ask?7.5:5);
     if(call.urgent){this.rate=1;a.audio.play('hail',.66)}
    }
   }
   if(this.drill&&dist(l,berths[this.c.at])>840){
    this.paused=true;this.conclusion=true;this.toggle('drill');
   }
   if(convoy.forced!=null&&!this.drill){
    const contact=convoy.forced;convoy.forced=null;this.rate=1;
    if(a.run(c=>engagePatrol(c,contact,false)))return;
   }
   if(n.report){
    if(this.scope)setGlass(this);
    closeGlass(this);this.releaseMark();this.rate=1;this.resetInput();this.renderPanel();
    a.audio.play('bell');a.persist();
   }
   if(convoy.handover){
    closeGlass(this);this.releaseMark();
    convoy.handover=false;this.rate=1;this.resetInput();this.paused=true;
    this.refresh=0;this.manualZoom=false;
    a.audio.play('bell',.73);a.persist();
   }
   // A lookout warning starts a fresh real-time quiet interval.
   if(convoy.slow||convoy.threat)takeHelm(this);
   if(convoy.action){
    const result=convoy.action;convoy.action=null;this.finished(result);
    if(a.nav!==this)return;
   }
   islandWatch(this);
   if(convoy.newLight){
    const lamp=convoy.newLight;convoy.newLight=null;
    if(n.lightHint===lamp.number)delete n.lightHint;
    if(!this.drill&&!n.report){
     const count=Object.keys(n.survey.lights).length;
     a.say((count===lights.length?'最后一盏！灯塔簿已集齐 · ':'望见了')+lamp.name+'　'+count+' / '+lights.length);
     a.audio.play('seal',.6);a.persist();
    }
   }
   if(convoy.foundRoad){
    convoy.foundRoad=false;this.rate=1;this.refresh=0;a.persist();
    if(!n.report){a.say('发现赤炉港');a.audio.play('seal',.58)}
   }
   if(convoy.discovery){
    const found=convoy.discovery;convoy.discovery=null;
    if(n.passage&&found.id===0){
     this.rate=1;
     if(!n.path.length&&!n.passage.pin){n.route='c0';n.mark=null}
     a.persist();
    }
    if(!this.drill&&!n.report){
     const teaching=found.id===0&&n.passage&&guidingToCrates(this);
     if(!teaching)a.say(n.passage&&found.id===0&&!observedLocally(n,found,this.sightings.fog)?
      '僚船发现货箱':'发现'+found.name);
     a.audio.play('bell',.47);
    }
   }
   if(convoy.observed){
    this.refresh=0;convoy.observed=false;
    const fix=n.lastFix;
    a.say(sightReceiptText(n)||(lights[fix.light]?.name||'天体观测')+' · 已校位，偏差 '+Math.round(fix.error)+' 米');
    a.audio.play('go',.42);
   }
   if(convoy.hail){
    const duplicate=convoy.landCall?.text===convoy.hail&&convoy.landCall.key==='c0'&&guidingToCrates(this);
    if(!n.report&&!duplicate){a.say(convoy.hail);a.audio.play('bell',.47)}
    this.refresh=0;convoy.hail=null;convoy.landCall=null;
   }
   if(convoy.forecast){
    convoy.forecast=null;this.rate=1;this.refresh=0;
    if(!n.report&&convoy.cloud){
     a.say(cloudWarning(convoy.cloud,l));a.audio.play('hail',.65);
    }
   }
   if(convoy.weatherNotice){
    if(convoy.weatherNotice!=='set')this.rate=1;
    if(!n.report)a.say('瞭望手报告 · '+seaEvents[convoy.weatherNotice].name);
    this.refresh=0;convoy.weatherNotice=null;
   }
   if(n.lastImpact!==this.reported){
    this.reported=n.lastImpact;this.refresh=0;
    const hit=n.lastImpact;
    if(hit.kind==='触碰码头'){
     const point=n.fleet[hit.i]||l;
     const port=berths.reduce((p,q)=>dist(point,q)<dist(point,p)?q:p).id;
     if(warnQuay(this,port,point,hit.force)){
      this.rate=1;a.audio.play('collision',hit.force>=2?1:.62);
      const i=hit.i||1;
      if(n.fleet[i]&&dist(l,n.fleet[i])<470){
       this.talk={i,at:n.time,urgent:true,move:'quay',self:!!hit.i,side:'码头边'};
       this.talkUntil=this.clock+3.8;
      }
      a.say('小满　'+(hit.i?'他们碰着码头了！咱们先收住。':hit.force>=2?'都站稳！我下去看看漏水没。':'嘶……刚刷的漆！先收住船。'),true);
     }
    }else{
     a.audio.play('collision');a.say(hit.kind+' · 检查船况',true);
    }
   }
  }
  if(this.instrument&&((!this.instrument.ash&&(bottomWatch(convoy)||convoy.bank||convoy.suction>.047))||
    convoy.obstructed||convoy.contact||
    this.talk?.urgent&&this.clock<this.talkUntil&&!idle)){
   closeGlass(this);this.rate=1;
   if(!n.report)a.say(n.ember?'前方有险，收起烬镜！':'先看前面！收起六分仪。');
  }
  const back=weatherReturn(this);
  if(back){this.rate=1;this.refresh=0;a.say(back)}
  if(this.weatherPeek&&this.weatherPeek.id!==convoy.cloud?.id)this.releaseMark();
  sightThrough(this,dt);
  refreshBench(this);
  const glass=glassAim(this,dt);
  stepWalk(this,dt);
  const low=!!this.foot||!!this.instrument?.polar||this.mode!=='chart',sky=skyPosition(n,l,convoy.cloud);
  if(this.instrument?.polar)sightValues(this,this.instrument,sky);
  const nearView=low&&this.focusMark&&localMark(this);
  if(this.focusMark&&this.focusMark!==nearView?.key)this.releaseMark();
  const inspecting=!!(nearView&&this.focusMark);
  const glance=inspecting?aimAt(this,nearView):null;
  let clearance=0;
  // Conversation windows and pointer interaction keep human time.
  this.clock+=idle?0:dt;
  let distance=Infinity;
  for(const p of berths)distance=Math.min(distance,dist(p,l));
  const front=convoy.cloud;
  if(front)front.wind=convoy.wind;
  if(this.foot)onFootView(this);
  else if(low){
   this.look=angle(this.look+dt*(held('KeyE')-held('KeyQ'))*1.28/(this.scope?.power||1));
   this.tilt=clamp(this.tilt+dt*(held('ArrowUp')-held('ArrowDown'))*.91/(this.scope?.power||1),-.65,1.06);
   const observing=!!glass||!!this.scope||!!(this.weatherPeek&&front?.range>0);
   const weatherLook=this.weatherPeek&&front?.range>0?angle(front.bearing-l.h):this.weatherPeek?0:null;
   const aim=glass?.angle??glance?.angle??weatherLook??this.look;
   const pitch=glass?.tilt??glance?.tilt??this.tilt;
   this.gaze=this.gaze==null?aim:this.gaze+angle(aim-this.gaze)*(1-Math.exp(-dt*7.3));
   this.elevation=ease(this.elevation??pitch,pitch,7.3,dt);
   this.workingView=0;
   v.eye={ship:this.friends[0],mode:this.mode,look:this.gaze,tilt:this.elevation,observing,instrument:!!glass,inspect:inspecting,fov:this.scope?scopeFov(this.scope.power):undefined};
   v.center.set(l.x,convoy.info[0].deck+5,l.z);v.distance=16;v.pitch=.06;v.yaw=l.h+PI+this.gaze;
  }else{
   const jump=!!v.eye;
   v.eye=null;this.gaze=null;this.elevation=null;
   this.aft=followBow(jump?null:this.aft,l.h,dt,convoy.rate||1);
   const pan=held('KeyE')-held('KeyQ');
   v.yaw=quarterView(this,dt,pan);
   // Keep the guide flags and the flagship in view at handover, then
   // narrow the frame as she approaches. A wheel input always takes over.
   const hand=n.approach?.stage==='helm'&&!this.manualZoom;
   const land=hand&&shores[n.approach.port];
   const aim=land&&globalPoint(land,0,land.r+QUAY_EDGE);
   const gap=hand?dist(aim,l):Infinity;
   const framing=gap<645;
   const danger=n.report||convoy.contact||convoy.threat||convoy.obstructed;
   const work=!this.manualZoom&&!danger&&n.job?deckFraming(n,convoy.info,a.W/a.H):null;
   const zoom=work?work.distance:framing?clamp(328+gap*1.53,395,1010):this.zoom;
   const show=jump?!!work:ease(this.workingView||0,work?1:0,3.6,dt);
   this.workingView=show<.01?0:+show;
   const close=this.workingView>0;
   const orbit=waterOrbit(zoom,this.raise,convoy.info[0].length);
   v.distance=jump||framing&&this.paused&&!close?orbit.distance:ease(v.distance,orbit.distance,close?3.65:10,dt);
   const desired=orbit.pitch+this.workingView*.15;
   v.pitch=jump?desired:ease(v.pitch,desired,14,dt);
   const ahead=work||(framing?{x:l.x+(aim.x-l.x)*.44,z:l.z+(aim.z-l.z)*.44}:xy(l,(14+Math.min(l.speed,18))*(1-orbit.t)));
   const snap=jump||framing&&this.paused&&!close||convoy.rate>=16||!close&&dist(ahead,v.center)>v.distance*.14;
   const follow=snap?1:1-Math.exp(-(close?3.75:6)*dt);
   v.center.x+=(ahead.x+Math.cos(v.yaw)*v.distance*.011-v.center.x)*follow;
   v.center.z+=(ahead.z+Math.sin(v.yaw)*v.distance*.011-v.center.z)*follow;
   clearance=Math.max(orbit.t,v.pitch<.10?1:0);
  }
  sky.sailTime=n.time;sky.sailDay=this.c.day||1;sky.sailRate=convoy.rate||1;
  v.wind=convoy.wind;v.windSpeed=windStrength(convoy);v.sailingSky(sky,convoy.weather,front);
  const frame=voyageFrame(v,n,seaFrom,localTravel);
  if(!low){
   if(clearance)v.surfaceAt(frame.elapsed);
   clearCrest(v,clearance,dt);
  }
  a.audio.machinery(l,convoy.info[0],low,idle||!!n.report,{
   night:!!sky.night,port:1-clamp((distance-215)/610),windSpeed:v.windSpeed,weather:convoy.weather,
   bank:front,listenerHeading:v.yaw-PI,skyFlash:!a.options.reduced?v.ocean.bank:null
  });
  this.observe();
  if(dt>0&&!idle)this.shoreCall();
  this.contacts=this.objects.filter(p=>dist(l,p)<(low?2190:v.distance*1.38+100)&&
   (p.kind!=='cache'||visibleCargo(n,p,this.sightings.fog)));
  this.updateModels(frame.elapsed);
  v.quayShip=lineSignal(n,convoy.info);
  this.deck.update(n,convoy.info,frame.elapsed);
  this.approachBuoys.update(n.approach,frame.elapsed);
  this.bayMarks?.update(n,frame.elapsed,frame.delta);
  this.islandPorts?.update(n,frame.elapsed,frame.delta,this.convoy.weather);
  this.console.update(a.W,a.H,this.instrument?.polar||realCabin(this)&&this.mode==='pilot'?0:v.cameraPhase,
   !!this.foot||!!this.awayStep||this.photo||!!this.scope||!!this.instrument?.polar,frame.elapsed);
  const ask=this.convoy.call;
  v.requestingPace=ask?.ask&&ask.until>n.time&&n.anchor==='up'?ask.i:0;
  v.ocean.bank.reducedMotion=!!a.options.reduced;
  v.ocean.bank.anchor?.set(l.x,l.z);
  v.windCues=!a.options.reduced&&!this.instrument&&!this.scope&&!idle;
  updateCabinLight(v,this.friends[0],n.cabinLit??true,this.deckFocus||'',frame.elapsed,sky.night);
  presentDeck(this,frame.delta);
  v.render(frame.elapsed,frame.delta,frame);
  noteWake(this);
  showDeck(this,get('voyage'),updateWalkWatch);
  if(this.foot){this.ctx.clearRect(0,0,a.W,a.H);return}
  if(this.instrument?.polar){
   this.ctx.clearRect(0,0,a.W,a.H);
   this.vesselHover.hide();drawGlass(this);return;
  }
  updateDesk(this);
  this.vesselHover.update();
  this.ctx.clearRect(0,0,a.W,a.H);
  if(this.photo)return;
  if(!low&&!n.job&&!v.cameraMoving)this.drawCourse();
  drawGalleries(this);
  if(this.gunAim)drawTrial(this);
  if(glass)drawGlass(this);
  if(inspecting)markGlance(this,nearView);
  this.refresh-=dt;
  const refresh=this.refresh<=0;
  if(refresh){teachNow(this);status(this);courseIndex(this);pilotNote(this,coastRange);showWatch(this);teachNow(this);refreshDeck(this);this.refresh=.12}
  get('contactLabels').hidden=!!v.cameraMoving;
  if(!low&&!v.cameraMoving)this.labels(refresh);
  else this.placeCall();
  drawQuayAlarm(this);
 }
 updateModels(t=this.n.time){
  const {n,view:v}=this;
  if(this.bargeInSight&&!this.barge){
   this.barge=mealBarge(v.material);v.islands.add(this.barge);
  }
  if(this.barge){
   const m=this.barge;
   m.visible=this.bargeInSight;
   if(m.visible){
    const {x,z,h}=mealSite,sea=v.surfaceAt(t);
    const pose=sea?.ride(this.bargeRide??={},x,z,h,30,11);
    m.position.set(x,pose?.y??0,z);
    m.rotation.set(pose?.roll??0,-h,pose?.pitch??0,'YXZ');
    m.userData.update?.(t);
   }
  }
  for(const [i,ship] of this.friends.entries()){
   const p=n.fleet[i];
   const depth=p.drive==='living'?0:i?+p.anchored:n.anchor==='down'?1:n.anchor==='drop'?1-n.chain/2.4:
    n.anchor==='weigh'?clamp(n.chain/3.2):0;
   // One clock for the deck winch and its launch. This is render state
   // only. All other hulls (and cancelled jobs) return to their idle pose.
   ship.v.water=i?null:this.convoy.current;
   const rig=this.convoy.info[i],remaining=(i?n.sailSignals?.find(q=>q.id===p.id):n.deck)?.active;
   ship.sailAction=remaining>0&&rig.drive==='sail'&&['kite','swift'].includes(rig.trait.device)?{key:rig.trait.device,remaining}:null;
   ship.v.payOff=i===0?this.convoy.lastOrder?.foreBack||0:0;
   ship.v.deployment=seaDeployment(this.convoy,i);
   ship.v.effect=remaining??0;
   ship.deckHaul=n.job?.kind==='lift'&&n.job.worker===i?n.job:null;
   ship.passage=n.passage;
   Object.assign(ship.v,p,{anchor:depth>0,anchorDepth:depth,telegraph:p.gear,health:this.convoy.vessels[i].health});
  }
  for(const [id,m] of this.rafts){
   m.visible=this.contacts.some(p=>p.kind==='cache'&&p.id===id);
   if(!m.visible)continue;
   const raft=n.floats?.[id];
   if(raft){m.position.x=raft.x;m.position.z=raft.z}
   // DeckWork samples vertical position and both slopes before attaching
   // any tow or sling. Only the free yaw is independent of the swell.
   m.rotation.y=Math.sin(t*.45+id)*.24;
  }
  const visible=new Set();
  for(const p of this.contacts){
   if(p.kind!=='enemy')continue;
   visible.add(p.id);
   const tier=p.intel.tier;
   let ships=this.enemies.get(p.id);
   if(ships&&(ships[0]?.tier??3)!==tier){this.dropContact(p.id);ships=null}
   if(!ships){
    ships=tier<3?outlines(p,tier).map(size=>this.shadows.create(size,tier)):
     p.types.map((type,i)=>v.setShip({...patrolBoat(p,i),team:1,...patrolPose(p,i)},2));
    this.enemies.set(p.id,ships);
   }
   ships.forEach((s,i)=>{
    const pose=tier===1?p:patrolPose(p,i);
    if(s.v)Object.assign(s.v,pose);
    else this.shadows.locate(s,pose,t);
   });
  }
  for(const id of this.enemies.keys())if(!visible.has(id))this.dropContact(id);
 }
 dropContact(id){
  for(const s of this.enemies.get(id))if(s.v)this.view.clearShip(s.v.id);
  else this.shadows.drop(s);
  this.enemies.delete(id);
 }
 project(p,y=1){
  const t=this.view.screen(p.x,y,p.z);
  return {x:t.x/this.a.scale,y:t.y/this.a.scale,visible:t.visible};
 }
 drawCourse(){
  const {ctx:g,n,a,lead:l}=this,water=waterLayer(this.view.camera,a.W,a.H);
  if(!water)return;
  const lead=water.point(l);
  const goal=this.goal(),target=goal&&relativeMark(n,goal,this.sightings.fog);
  const inPort=n.approach?.stage==='helm';
  const visible=target&&observedLocally(n,goal,this.sightings.fog);
  // Holding a compass bearing cannot steer onto a float. Mark the visible
  // float itself, keeping one course line instead of two competing routes.
  const cargo=!n.path.length&&!inPort&&visible&&goal.kind==='cache';
  const points=n.path.length?n.path:!cargo&&!inPort&&visible&&dist(target,l)>(goal.kind?radius(goal):25)?[target]:[];
  if(cargo&&dist(target,l)>radius(goal)){
   const q=water.point(target,3);
   if(q){
    const size=clamp(14+3800/Math.max(1,dist(target,l)),17,45);
    g.save();g.translate(q.x,q.y);g.lineWidth=2.4;g.strokeStyle='#ffe3a0';
    g.shadowColor='#182639';g.shadowBlur=3;
    for(const center of [0,PI]){
     g.beginPath();g.arc(0,0,size,center-.57,center+.57);g.stroke();
    }
    g.restore();
   }
  }
  if(a.options.fullHUD&&!n.path.length&&n.hold!=null&&!this.review&&this.c.firstRun?.lesson!=='wind'){
   const heading=water.point(xy(l,this.zoom*.21,0,n.hold));
   g.save();g.strokeStyle='#95e8dd';g.lineWidth=2;
   localGuide(g,lead,heading,92);g.restore();
  }
  const editing=this.panel==='flags';
  if(n.anchor!=='down'&&(editing||n.signal||this.convoy.formation.out)){
   g.save();g.lineWidth=1.7;g.setLineDash([4,5]);g.strokeStyle='#8be3da98';
   for(let i=1;i<n.fleet.length;i++){
    const station=stationAt(n,i),ship=n.fleet[i];
    if(!editing&&!n.signal&&ship.id!==this.convoy.formation.laggard)continue;
    const slot=water.point(station),actual=water.point(ship);
    if(!slot||!actual||!editing&&dist(station,ship)<24)continue;
    g.beginPath();g.arc(slot.x,slot.y,9,0,Math.PI*2);g.stroke();
    localGuide(g,actual,slot,editing?244:96,72);
   }
   g.restore();
  }
  if(inPort&&!n.path.length)for(const land of shores)if(dist(berths[land.port],l)<750){
   const offset=land.r+QUAY_EDGE+this.friends[0].beam*.5+5;
   const p=water.point(globalPoint(land,-40,offset)),q=water.point(globalPoint(land,40,offset));
   g.save();g.strokeStyle='#ffe7a1';g.lineWidth=3;
   localGuide(g,p,q,260);g.restore();
  }
  if(n.path.length){
   g.save();g.strokeStyle='#ffe0a9';g.lineWidth=2;
   g.shadowColor='#15293c';g.shadowBlur=4;
   const q=water.point(points[0]);
   localGuide(g,lead,q,110,36);
   if(q){g.beginPath();g.arc(q.x,q.y,13+Math.sin(this.clock*3)*2,0,PI*2);g.stroke()}
   g.restore();
  }
  // Gold chevron off the bow keeps the controlled vessel unambiguous, even in close turns.
  const bow=water.point(xy(l,this.friends[0].length*.5+11));
  if(lead&&bow){
   g.save();g.translate(bow.x,bow.y);g.rotate(Math.atan2(bow.y-lead.y,bow.x-lead.x));
   g.beginPath();g.moveTo(-7,-9);g.lineTo(6,0);g.lineTo(-7,9);g.lineTo(-2,0);g.closePath();
   g.fillStyle='#ffde91';g.strokeStyle='#112634';g.lineWidth=1.8;g.stroke();g.fill();g.restore();
  }
  if(points.length){
   const t=water.point(points[0]);
   if(!t||t.x<88||t.x>a.W-88||t.y<81||t.y>a.H-125){
    const {dx,dy}=water.bearing(points[0]);
    if(Math.hypot(dx,dy)<1e-6)return;
    const f=Math.min((a.W*.5-136)/Math.abs(dx),(a.H*.5-169)/Math.abs(dy));
    g.save();g.translate(a.W*.5+dx*f,a.H*.5+dy*f);g.rotate(Math.atan2(dy,dx));
    g.fillStyle='#ffd88b';g.strokeStyle='#193144';g.lineWidth=2;
    g.beginPath();g.moveTo(15,0);g.lineTo(-9,10);g.lineTo(-4,0);g.lineTo(-9,-10);g.closePath();g.fill();g.stroke();g.restore();
   }
  }
 }
 placeCall(blocked,at){
  const {talk:r,n,clock,a}=this;
  const bubble=get('wingBubble');
  // The bubble uses real seconds, while a fast-forwarded escort can
  // already be back on station. Release only the obsolete request.
  const lag=r&&!r.urgent&&(r.move==='astern'||r.move==='upwind');
  const latest=this.convoy.call;
  let stale=false;
  if(lag){
   const wing=n.fleet[r.i],gap=wing?dist(this.convoy.station(r.i),wing):0;
   if(this.lagCall!==r){this.lagCall=r;this.lagPeak=gap}
   this.lagPeak=Math.max(this.lagPeak,gap);
   stale=gap<=43||latest?.move==='caught'&&latest.i===r.i&&latest.at>=r.at||
    r.cause==='pace'&&(this.lagPeak-gap>=2||this.paceRun?.active&&this.paceRun.i===r.i);
   if(stale)this.talkUntil=0;
  }
  if(!r||stale||clock>=this.talkUntil||n.anchor!=='up'||n.report){
   if(!bubble.hidden)bubble.hidden=true;
   changeText('wingCall','');this.talk=null;return;
  }
  const text=wingMessage(this,r);
  if(blocked&&at?.visible&&at.x>12&&at.x<a.W-12&&at.y>10&&at.y<a.H-10){
   if(bubble._text!==text){
    bubble.hidden=false;bubble.innerHTML=text;bubble._text=text;
    bubble.classList.toggle('danger',!!r.urgent);
    bubble._size={w:bubble.offsetWidth,h:bubble.offsetHeight};
   }
   const point=contactLayout({x:at.x,above:at.y-at.dy-19,below:at.y+at.dy+19,...bubble._size},a.W,a.H,blocked);
   if(point){
    bubble.hidden=false;bubble.classList.toggle('flipped',point.flipped);
    bubble.style.setProperty('--tip',point.tip+'px');
    bubble.style.transform='translate('+point.left+'px,'+point.top+'px)';
    blocked.push(point.box);changeText('wingCall','');return;
   }
  }
  // Off screen, masked by the binnacle, or on deck. Keep the same
  // sentence in the roster margin. Neither place captures a mouse click.
  bubble.hidden=true;changeText('wingCall',text);
 }
 labels(refresh){
  const {a}=this,used=new Set(),goal=this.goal(),pins=[];
  for(const p of this.contacts){
   if(this.n.job&&p.kind!=='enemy')continue;
   const port=p.kind==='port',obj=port?shores[p.id].quay:p;
   const q=this.project(obj,port?19:17);
   if(!q.visible||q.x<25||q.x>a.W-25||q.y<4||q.y>a.H-12)continue;
   used.add(p.key);
   let label=this.marks.get(p.key);
   if(!label){
    label=document.createElement('button');
    label.dataset.act='nav:contact:'+p.key;
    label.className='seaLabel '+p.kind;
    this.marks.set(p.key,label);get('contactLabels').appendChild(label);
   }
   const caption=p.name+(p.intel?.tier===3?' · '+p.types.length+' 艘':'');
   if(label._caption!==caption){
    label.innerHTML=ico(icon[p.kind],19)+esc(caption);label._caption=caption;
    label.dataset.tip=passageText(this.c,p)+' · '+contactAction(p);
    label._size=null;label.hidden=false;
   }
   const chosen=goal?.key===p.key;
   pins.push({label,chosen,x:q.x,above:q.y-(port?1:33),below:this.project(obj).y+34,
    order:chosen?-1:dist(this.lead,p)});
  }
  const hulls=this.n.fleet.map((v,i)=>{
   const mid=this.project(v,5);
   if(!mid.visible)return null;
   return shipFootprint(mid,this.project(xy(v,this.friends[i].length*.5),5));
  });
  // Only during the introduction. A working boat's own pennant identifies
  // her colours, not her allegiance or whether she answered the signal.
  const lesson=this.c.firstRun;
  if(this.teaching&&lesson?.ship&&['post','place','hoist','reply'].includes(lesson.crew)){
   const q=hulls[this.c.fleet.indexOf(lesson.ship)];
   if(q&&q.x>0&&q.x<a.W&&q.y>0&&q.y<a.H){
    const code='firstMate';used.add(code);
    let label=this.marks.get(code);
    if(!label){
     label=document.createElement('span');label.className='seaLabel allyIntro';
     this.marks.set(code,label);get('contactLabels').appendChild(label);
    }
    const name=this.c.ships.find(b=>b.id===lesson.ship).name;
    const answer=lesson.crew==='reply'?(flagState(this.n)?.execute?' · 已回旗':' · 看旗中'):' · 友船';
    const line=name+' · 梅芙'+answer;
    if(line!==label.textContent){label.textContent=line;label._size=null;label.hidden=false}
    pins.push({label,x:q.x,above:q.above,below:q.below,order:-2});
   }
  }
  for(const [k,label] of this.marks)if(!used.has(k)){label.remove();this.marks.delete(k)}
  // Read the real, scaled panels after status() has populated the guidance,
  // approach and action areas. Batch reads and cache between status updates.
  if(refresh||!this.hudBoxes){
   const fixed='.watchTop,.coursePlate,#waterWatch,.windRose,.watchButtons,#navPaused:not(:empty),.navFleet,.watchStation,.chartLog,#seaSignal,.helmBox,#firstSail:not([hidden])';
   this.hudBoxes=Array.from(get('voyage').querySelectorAll(fixed),el=>{
    const b=el.getBoundingClientRect(),s=a.scale;
    return {left:b.left/s,top:b.top/s,right:b.right/s,bottom:b.bottom/s+9};
   });
  }
  for(const {label} of pins)if(!label._size||(refresh&&!label.hidden)){
   label._size={w:label.offsetWidth,h:label.offsetHeight};
  }
  const blocked=this.hudBoxes.slice();let speaker=null;
  for(const [i,q] of hulls.entries()){
   if(!q)continue;
   if(this.talk?.i===i)speaker={...q,visible:true};
   blocked.push(q.box);
  }
  this.placeCall(blocked,speaker);
  for(const pin of pins.sort((a,b)=>a.order-b.order)){
   const label=pin.label,place=contactLayout({...pin,...label._size},a.W,a.H,blocked);
   const hidden=place===null;
   if(label.hidden!==hidden)label.hidden=hidden;
   if(hidden)continue;
   blocked.push(place.box);
   label.classList.toggle('chosen',pin.chosen);
   label.classList.toggle('flipped',place.flipped);
   label.style.setProperty('--tip',place.tip+'px');
   label.style.transform='translate('+place.left+'px,'+place.top+'px)';
  }
 }
}
