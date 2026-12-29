import {D,dist,esc,angle,heading,direction,clamp} from '../math.js';
import {berths} from '../game/archipelago.js';
import {supplyCue} from './roadsteadCall.js';
import {liveBerth,transitDial} from './berthDial.js';
import {leadTransit} from '../game/leadingLine.js';
import {formationUse,formations,flagState,stationAt} from '../game/seaOrders.js';
import {detailNames} from '../game/seaDetail.js';
import {flagOrders} from './flagBox.js';
import {lampPassage,followingClue} from '../game/lampPassage.js';
import {inSight,lights} from '../game/lights.js';
import {skyPosition} from '../game/reckoning.js';
import {skyIsClear} from '../game/almanac.js';
import {cloudReport} from './rainWatch.js';
import {poorVisibility} from '../game/weather.js';
import {passingRemark} from '../game/coastJournal.js';
import {regionAt} from '../game/world/coasts.js';
import {bayButton} from './coveWatch.js';
import {firstWatch} from './firstWatch.js';
import {canName,lookingForCrates,unknownFurnace} from '../game/openingPassage.js';
import {estimated,rangeOrigin,dueSight,plotRadius,recentBattle,observedLocally} from '../game/chartPosition.js';
import {targetOf} from '../game/pilotage.js';
import {seaEvents} from '../game/lookout.js';
import {anchorName,approachPier,still,liftingTeam,liftTime} from '../game/roadstead.js';
import {readContact} from '../game/sightings.js';
import {commandName,pointOfSail,windAngle,driveNames,helmKeys} from '../game/propulsion.js';
import {bottomWatch} from '../game/world/shoals.js';
import {pilotage} from '../game/sailing.js';
import {tackCourse} from '../game/pilot.js';
import {coastRun} from '../game/maneuver.js';
import {group,weight,free} from '../game/company.js';
import {captainOf,watchAt} from '../game/captains.js';
import {firstLesson} from '../game/battleRules.js';
import {updateDials} from './instruments.js';
import {updateHandles} from './helmHandles.js';
import {paceName} from './leeway.js';
import {shipSize} from '../game/shipSize.js';
import {typeName} from '../game/shipNames.js';
import {btn,act,keycap,ico,iconBtn,flag} from './kit.js';
import {legInfo} from '../game/routes.js';
import {distance,passageText,frame,drawWatch,contactMotion} from './seaChart.js';
import {approachPanel} from './approach.js';
import {likenessOf} from './marinerArt.js';
import {lookoutLine} from '../game/lookoutCalls.js';
import {paceMatch,drawMatch} from './paceRun.js';
import {wingLine} from '../game/wingCalls.js';
import {mateAtSea} from '../game/companion.js';
import {clearanceAt} from '../game/shiphandling.js';
import {cueLine,pointControl} from './lessonLight.js';
import {aside} from './companion.js';
import {gearAt,liftTools,liftVerbs,workStep} from './deckWatch.js';
import {bargeLine} from './mealBarge.js';
import {mealReach} from '../game/mealSite.js';

export const modeNames={chart:'俯视',pilot:'驾驶台',bow:'船首'};
const formatTime=n=>String(Math.floor(n)).padStart(2,'0');
const hour=s=>formatTime(s.clock)+':'+formatTime((s.clock%1)*60);
const sides=(h,center)=>{
 const q=angle(h-center),r=Math.abs(q)/D;
 return (r<3?'正前':r>177?'正后':(q>0?'右':'左')+'舷 '+Math.round(r)+'°');
};
// Retain a cue through camera changes and overlays. Once the player
// moves on, only the alert itself can recur without its tutorial.
function lessonOnce(v,line){
 const n=v.n;
 if(v.panel||v.instrument||v.photo||v.a.modal||v.paused||n.report){
  return line&&v.currentLesson===line.id?line:null;
 }
 if(!line?.cue||line.forced){
  if(!line)v.currentLesson=null;
  return line;
 }
 if(v.currentLesson===line.id)return line;
 v.currentLesson=null;
 if(!Array.isArray(n.seenCues))n.seenCues=[];
 if(n.seenCues.includes(line.id))return line.mood==='urgent'?{...line,cue:null}:null;
 n.seenCues.push(line.id);
 v.currentLesson=line.id;
 return line;
}
export function changeText(id,s){
 const el=document.getElementById(id);
 if(el&&el._content!==s){el.innerHTML=s;el._content=s}
}
const pennant=(form)=>`<i class="seaPennant ${form}"></i>`;
export function flagCard(c){
 const n=c.cruise,signal=flagState(n);
 const choices=Object.entries(formations).map(([form,name])=>`<button ${act('nav:form:'+form)} data-tip="${formationUse[form]}" ${!n.underway||c.battle||n.detail||n.form===form||signal?.form===form||n.fleet.length<2?'disabled':''}>
  ${pennant(form)}<b>${name}</b>
  <em>${form===n.form?'执行中':form===signal?.form?'已升旗':'升旗'}</em></button>`).join('');
 const orders=flagOrders(c,choices);
 return frame('舰队指令','flag',`${orders.body}
  <footer><span class="flagHint">${signal?'回旗 '+signal.ready+'/'+signal.total+' · 暂停':orders.status}</span>
  ${signal?btn('nav:recall','撤回旗号'):orders.recall}${btn('nav:close','继续掌舵','primary')}</footer>`,'signallingCard');
}
export function lookoutMotion(brief){
 const text=contactMotion(brief);
 if(!text)return '';
 const turn={closing:90,away:-90,port:180,starboard:0}[brief.motion];
 return `<span class="lookoutMotion" data-motion="${brief.motion}"><svg width="22" height="20" viewBox="0 0 22 20" aria-hidden="true">
  <g transform="rotate(${turn} 11 10)" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
   <path d="M4 5l5 5-5 5" opacity=".55"/><path d="M12 4l6 6-6 6"/></g></svg>${text}</span>`;
}
export function sightingCard(c){
 const n=c.cruise,r=n.report,p=targetOf(c,'e'+r.id);
 if(!p)return '';
 const brief=readContact(c,p);
 const v=group(c)[r.ship],captain=captainOf(r.ship?watchAt(c,v.id).captain:'');
 const source=r.ship?esc(v.name)+' · '+captain.name:'旗舰瞭望手';
 const o=n.fleet[0],visible=brief.tier>0,a=visible?direction(o,p):null,near=visible&&dist(o,p)<=352;
 const motion=lookoutMotion(brief);
 const words=lookoutLine(captain.key,{tier:brief.tier,isolated:r.isolated,near,anchor:n.anchor,auto:n.path.length,
  grain:c.cargo.grain?.q,seed:c.day+r.id});
 const warning=r.isolated?'僚舰中炮！':
  near?'再靠近即交战。'+(brief.tier===3?brief.signal:''):motion&&brief.tier<3?'':brief.signal;
 return `<div class="navCurtain solid watchAlert"><section class="deckPanel sightingCard">
  <header class="hflex gap">${ico('glass',28)}<h2>${r.isolated?'掉队告急':'瞭望报告'}</h2><span class="push">1× · 暂停</span></header>
  <div class="reportBody">${visible?`<div class="reportRose" style="--bearing:${angle(a-o.h)}rad;--ship:0rad"><b>艏</b><i></i><em></em></div>`:''}
  <div class="reportFacts"><h2>${esc(brief.title)}${brief.tier===3?'　·　'+p.types.length+' 艘':''}</h2>
   ${visible?`<b>${sides(a,o.h)}　约 ${Math.max(10,Math.round(dist(o,p)/(brief.tier===3?10:100))*(brief.tier===3?10:100))} 米</b>`:''}
   <div class="reportVoice">${captain.key?likenessOf(captain):`<i class="marinerFace reliefFace">${ico('glass',26)}</i>`}
    <div><small>${source}${motion}</small><p data-lookout="${captain.key||'wing'}">${esc(words)}</p></div>
   </div></div></div>
  <div class="scoutStudy"><b>${brief.tier===3&&brief.origin?esc(brief.origin)+' · ':''}${esc(brief.detail||'船可能已驶离目击处')}</b>${warning?`<p>${esc(warning)}</p>`:''}</div>
  <footer>${btn('nav:spy',keycap('O')+' 看一眼','aqua','举起望远镜，收镜后回到报告')}${btn('nav:report:manual','接管舵轮','', '解除领航，保留现在的动力设置，自行掉头或迎击')}
   ${btn('nav:report:flag','发旗号')}${btn('nav:report:chart','改道')}
   ${btn('nav:report:resume',keycap('空格')+'继续航行','primary')}</footer></section></div>`;
}
function dockReading(v,p){
 const hull=v.convoy.info[0],q=approachPier(v.c,p.id,hull);
 if(!q.near&&q.distance>570)return '';
 const t=leadTransit(v.n,v.lead,hull.beam);
 const image=t?transitDial(t,q.gap):liveBerth(v,q,coastRange(v,true));
 return `<div class="dockReading ${q.safe?'ready':''}">${image}</div>`;
}
// Predict only how far neutral will carry the hull. Where to turn and
// when to let go the anchor remain navigation decisions.
export function coastRange(v,timed=false){
 const p=v.lead,hull=v.convoy.info[0];
 const {distance,seconds}=coastRun(hull,p.speed,p.shaft);
 const metres=Math.round(distance);
 return timed?{metres,seconds}:metres;
}
function pilotHint(v,place){
 const {n,lead:l}=v,q=approachPier(v.c,place.id,v.convoy.info[0]);
 if(n.anchor==='drop'||n.anchor==='weigh')return anchorName(n);
 if(n.anchor==='down')return q.anchored?(q.safe?'已就位':'外锚地'):'待停稳';
 if(q.safe)return Math.abs(l.speed)<=1.65?l.drive==='living'?'可以停住':'可抛锚':'减速';
 const passed=q.x*(q.side==='左舷'?1:-1)>40;
 if(passed&&q.gap<36&&q.along<.49)return '已过黄旗';
 if(Math.abs(q.x)<coastRange(v)+33&&Math.abs(l.speed)>1.6)return '减速';
 return '';
}
// A bridge-to-bridge call never steals the helm. The danger, the other
// captain's decision and any question remain together by the roster.
export function wingMessage(v,r){
 const {convoy:c,n}=v;
 if(!r||n.anchor!=='up')return '';
 const ship=c.vessels[r.i];
 const name=captainOf(watchAt(v.c,ship.id).captain).name;
 // A call's gap is a snapshot of along-track lag. Only the fleet
 // strip should display the live distance to a formation station.
 const where=r.move==='caught'?'已归队':r.side||(r.move==='upwind'?'迎风':'落后');
 return `<b>${esc(ship.name)} <i>· ${esc(name)}</i>　${esc(where)}</b><span>${esc(wingLine(v,r))}</span>`;
}
// The lookout can see beyond the cropped helm view. Use only the current
// sighting, never the chart sketch or the coordinates of a past sighting.
export function bargeApproach(v,busy=false){
 if(busy||!v.bargeInSight||v.drill||v.photo||v.panel||v.instrument||v.weatherPeek||v.waterWatch)return '';
 const {n,lead,convoy}=v;
 if(n.mess?.packed||n.job||n.report||n.approach||n.sight||n.anchor==='drop'||n.anchor==='weigh'||
    convoy.contact||convoy.threat||convoy.obstructed||convoy.bank||convoy.suction>.047||
    n.lastImpact&&n.time-n.lastImpact.at<8||lead.warp||v.c?.encounter||v.c?.battle)return '';
 const p=v.objects?.find(o=>o.key==='b0'&&o.kind==='barge');
 if(!p||p.inSight===false||dist(lead,p)<=mealReach||n.path?.length&&n.going===p.key)return '';
 const sector=(Math.round(angle(direction(lead,p)-lead.h)/(Math.PI/4))+8)%8;
 const side=['正前','右前','右舷','右后','正后','左后','左舷','左前'][sector];
 const arrow=`<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" stroke="#8bdcd1" fill="#103037"/><path d="M12 3L19 18L12 15L5 18Z" transform="rotate(${sector*45} 12 12)" fill="#acfff0"/></svg>`;
 return btn('nav:contact:b0',arrow+side+' · 接近青白棚','',n.path?.length?'改为领航至饭驳':'领航至饭驳');
}
export function mealCue(v,near){
 const {n,c,convoy}=v;
 if(n.job?.kind==='barge'){
  const {total,elapsed}=n.job;
  const stage=n.report||convoy.contact?'接驳':workStep(n.job);
  return {title:'缺口饭驳',note:'',actions:`<div class="operation">${stage}<progress max="${total}" value="${elapsed}"></progress>${Math.ceil(total-elapsed)} 秒</div>`+btn('nav:abort','中止')};
 }
 if(near?.kind!=='barge'||n.job||n.report||convoy.contact||n.approach||n.anchor==='weigh')return null;
 const down=n.anchor==='down',packed=n.mess?.packed;
 if(packed&&!down)return null;
 const title=near.name;
 if(packed){
  const saving=n.underway&&c.fleet?.length&&legInfo(c,c.at,c.at===0?1:0,c.fleet,n.style)?.provisions;
  const receipt=flag(saving>0?'伙食 −'+saving:'半天伙食','good');
  return {title:title+' '+receipt,note:'船家说：“'+bargeLine(c)+'”',actions:''};
 }
 if(down&&still(n))return {title,note:'',actions:btn('nav:contact:'+near.key,keycap('F')+'接驳','primary big','下次靠进别的港，少付半天伙食费。本航段限一次。')};
 const fast=Math.abs(n.fleet[0].speed)>1.65;
 return {title,note:down?'等船停稳':n.anchor==='drop'?anchorName(n):fast?'减速至 3.2 节':n.fleet[0].drive==='living'?'Z 原地待命':'Z 抛锚',actions:''};
}
export function status(v){
 const {lead:l,n,c,convoy}=v,goal=v.goal(),near=v.closest(),auto=n.path.length>0;
 const u=changeText,place=berths.reduce((a,b)=>dist(l,a)<dist(l,b)?a:b);
 const living=l.drive==='living',sail=l.drive==='sail',fine=!n.split&&Number.isFinite(n.cruiseMark);
 const trim=fine?(sail?'展帆':n.cruiseMark<0?'倒车':paceName(l.drive))+' '+Math.abs(n.cruiseMark)+'%':commandName(l.drive,n.gear);
 const low=v.mode!=='chart',seeking=followingClue(v);
 const first=n.guide&&!n.receipt&&!c.trips&&!seeking;
 const s=skyPosition(n,l),clock=hour(s),speed=(l.speed-(l.warpSpeed||0))*1.943844;
 const sig=flagState(n),wing=convoy.formation;
 const chain=n.anchor==='weigh'||n.anchor==='drop';
 const down=n.anchor==='down',stopped=down&&still(n);
 const dim=poorVisibility(convoy.weather);
 const from=rangeOrigin(n,goal,dim),reckoned=from===n.plot;
 const course=goal&&direction(from,goal);
 u('navRegion',v.drill?'精靠练习':dist(l,place)<1600&&canName(c,place.key)?place.name+'近海':convoy.weather?{set:'急流海域',fog:'雾中航行',wind:'暴雨中'}[convoy.weather]:regionAt(l).name+'海区');
 updateDials(l.h,convoy.wind,Math.abs(speed),!!convoy.sailSpeed);

 u('knots',speed.toFixed(1));
 u('driveMode',v.paused?'已暂停':n.split?'分车':l.warp?'桨艇拖船':(down||chain)&&living?anchorName(n):down?'锚泊':chain?'锚机作业':(auto?'领航 · ':'')+trim);
 const rate=v.rate===1?1:Math.min(v.rate,convoy.rate||1);
 u('navRate',rate+'×');
 const dial=document.getElementById('navRate');
 if(dial?.setAttribute){
  const enabled=v.a.options?.autoCruise!==false;
  dial.setAttribute('aria-pressed',String(enabled));
  dial.dataset.tip=enabled?'长直航才加速 · 环视不减速 · 点一下保持常速':'保持常速 · 点一下开启自动加速';
  dial.classList?.toggle('offshore',(convoy.chartScale||1)>1.02);
 }
 u('navPause',ico(v.paused?'play':'pause'));
 u('navView',keycap('V')+modeNames[v.mode]);
 u('navForm',ico('flag',16)+'舰队指令'+keycap('C'));
 const formButton=document.getElementById('navForm');
 if(formButton)formButton.hidden=n.fleet.length<2;
 const stationText=(down||chain)&&n.fleet.length>1?'起航后列队':wing.out?wing.out+' 艘离队 · 最远 '+Math.round(wing.worst)+' 米':wing.worst>43?'离阵位最远 '+Math.round(wing.worst)+' 米':n.fleet.length>1?'全队在位':'独航';
 u('navPaused',v.paused?btn('nav:pause',ico('play')+'航行暂停　'+keycap('空格')+'继续','primary big'):'');
 const paused=down||chain;
 const hull=convoy.info[0],handles=document.querySelector('#voyage .handleRail');
 const steeringInput=+(v.keys?.has('KeyD')||v.keys?.has('ArrowRight')||false)-+(v.keys?.has('KeyA')||v.keys?.has('ArrowLeft')||false)||
  v.hand?.value||(v.timer>0?v.turn:0);
 updateHandles(handles,l,n.gear,l.drive,hull,v.strafeOn,steeringInput,n.time);
 // The neutral-to-full arc is -36° to +72°. Leave the actual shaft
 // pointer alone while moving only the small order dot.
 if(fine)handles?.querySelector('.powerFace .requestedPin')?.setAttribute('transform',
  'rotate('+Math.round(sail?-72+144*n.cruiseMark/100:-36+n.cruiseMark*(n.cruiseMark<0?1.2:1.08))+')');
 if(handles&&(l.drive==='twin'||l.drive==='paddle'))for(const side of ['port','starboard']){
  const el=handles.querySelector('[data-shaft="'+side+'"]');
  if(!el)continue;
  const gear=n.split?.[side]??n.gear;
  const value=(side==='port'?'左 ':'右 ')+(fine?n.cruiseMark+'%':commandName(l.drive,gear));
  if(el.textContent!==value)el.textContent=value;
  el.parentElement.classList.toggle('engaged',!!n.split);
 }
 u('wheelLabel',esc(convoy.vessels[0].name)+' · '+shipSize(hull)+' · '+esc(typeName(hull)));
 const windState=pointOfSail(l.h,convoy.wind);
 const motion=l.warp?'拖离 · '+Math.ceil(l.warp)+' 秒':sail?(l.towing?'小艇帮拖':'纯帆 · '+windState):
  Math.abs(l.pivot)>.04?'差动回转 '+Math.round(Math.abs(l.pivot)*100)+'%':l.drive==='vector'?'矢量推进':l.drive==='living'?'鳍尾推进':driveNames[l.drive]+' · '+(Math.abs(l.shaft||0)<.08?'停转':l.shaft<0?'反转':'正转');
 u('engineLabel',chain?anchorName(n)+' '+Math.ceil(n.chain)+' 秒':down?anchorName(n):n.split?'分车':motion);
 // Current heading is on the compass. Show the requested heading while
 // the ship still has to turn, particularly after weighing anchor.
 const pending=n.hold!=null&&Math.abs(angle(n.hold-l.h))>=3*D;
 const courseButton=document.getElementById('navHeading');
 if(courseButton&&courseButton.getAttribute?.('aria-pressed')!==String(n.hold!=null))courseButton.setAttribute?.('aria-pressed',String(n.hold!=null));
 const held=pending?(down?'待转 ':'舵手转向 ')+heading(n.hold):'舵手保向';
 u('chartLog',clock+'　'+(dim?'云雾遮天':s.masked?(s.night?'月亮进云了':'云挡着太阳'):s.night?'夜航':s.clock<9?'早晨':s.clock<12?'上午':s.clock<14?'正午':s.clock<17?'下午':'傍晚')+'　'+((down||chain)&&living?anchorName(n):chain?n.anchor==='drop'?'抛锚中':'起锚中':down?(pending?held:'锚泊'):convoy.weather==='fog'?'雾中':auto?'领航':n.hold!=null?held:'手舵'));
 const tower=n.sight?lights[n.sightingLight]:inSight(n,dim);
 u('navSky',n.ember?'烬镜　'+n.ember.left+' / 3':n.sight>0?(tower?'望塔 ':'观测 ')+Math.ceil(n.sight)+' 秒':n.plot.battleAt==null&&n.lastFix&&n.time-n.lastFix.at<85?
  '船位已校正':tower?'量'+tower.name:!skyIsClear(s,convoy.weather)?dim?'找灯校位':s.masked?'等云过去':'等天体升高':
  dueSight(n)?'校位 · 约差 '+plotRadius(n)+' 米':s.night?(skyIsClear(s,convoy.weather,true)?'看北辰测位':'看月亮测位'):'看太阳测位');
 const {stop,more}=helmKeys(l.drive);
 const anchorTip=living?(down?'收鳍，继续游。':'慢到 3.2 节，让它摆鳍抵住水流。'):chain?'等锚机停稳':down?(n.lines?'解缆起锚':'起锚')+'时可先按 W '+more:stop+'后等船慢到 3.2 节，再抛锚';
 const logTab=!!v.opensLog?.(),caption=v.drill?'练习说明':logTab?'航次日志':'群岛海图';
 const mapButton=document.getElementById('watchChart');
 if(mapButton&&mapButton._tab!==caption){
  u('watchChartKey',ico('chart',19)+' '+caption+' '+keycap('M'));
  mapButton.dataset.tip='打开'+caption+' · M';mapButton._tab=caption;
 }
 let title=auto?'自动领航':n.hold!=null?'罗经保向 '+heading(n.hold):'手动掌舵';
 let note='';
 let actions='',detail='',lift='';
 const pilot=n.approach?.stage==='pilot',manual=n.approach?.stage==='helm'&&dist(l,berths[n.approach.port])<700;
 const home=near?.kind==='port'&&near.id===c.at;
 const leaving=home&&(seeking||goal&&goal.key!==near.key||!goal&&first&&lookingForCrates(c));
 const atLight=goal?.beacon!=null&&stopped&&dist(l,goal)<50;
 const lesson=near?.kind==='enemy'&&firstLesson(c,near.id);
 if(goal){
  title=n.hold!=null?'罗经保向 '+heading(n.hold):(auto?'领航至 ':'前往 ')+goal.name;
  note=goal.kind?passageText(c,goal):'自选航点';
 }
 if(auto)note=goal?.kind==='trace'?(goal.beacon!=null?'灯塔外海':goal.lastId!=null?'最后目击处':'传闻海域'):'';
 else if(atLight){title='已抵达'+goal.name;note=''}
 else if(first&&goal?.key==='e0')note='黑旗出没';
 else if(goal?.kind==='port'||goal?.pencil)note='';
 const island=supplyCue(v,near),meal=island||mealCue(v,near);
 if(meal){
  ({title,note,actions}=meal);
 }else if(n.job){
  const j=n.job,loading=j.kind==='lift';
  const mode=loading&&(v.deck?.mode||gearAt(n,convoy.info,j.id,j.worker,j.label));
  title=loading?esc(convoy.vessels[j.worker].name)+' · '+liftTools[mode]:'水手正在带缆';
  const stage=workStep(j,mode);
  note='';
  actions=`<div class="operation">${stage}<progress max="${j.total}" value="${j.elapsed}"></progress>${Math.ceil(j.total-j.elapsed)} 秒</div>`+btn('nav:abort','中止');
 }else if(near?.kind==='enemy'){
  title=near.name+' · '+distance(l,near);
  note=lesson?'看清哪一舷能开炮，再按 Shift + Q。':'接近交战距离';
  actions=btn('nav:contact:'+near.key,keycap('F')+'按航向接战','danger big');
  if(near.intel?.tier===3&&(v.summaryId!==near.key||n.time>v.summaryTime+.65)){
   v.summaryId=near.key;v.summaryTime=n.time;v.summary=approachPanel(c,near);
  }
  detail=near.intel?.tier===3?v.summary:'<div class="stopDistance">'+esc(near.intel?.detail||'还看不清船型')+'</div>';
 }else if(near?.kind==='cache'&&(!auto||near.key===n.going)){
  const team=liftingTeam(c,near);
  title=near.name+' · '+distance(l,near);
  note=stopped?'':down?'等船停稳':auto?'领航减速中':living?'待命 ≤ 3.2 节':'抛锚 ≤ 3.2 节';
  if(stopped){
   if(n.detail){
    note=n.detail.go==null?'已升旗':n.detail.kind==='lift'?convoy.vessels[n.detail.worker].name+' 正在靠近':'先撤回航行令';
    actions=btn('nav:flags','查看指令','sml');
   }else if(free(c)&&n.fleet.length>1){
    actions=btn('nav:contact:'+near.key,keycap('F')+'点名打捞','primary big');
   }else if(free(c)){
    lift=gearAt(n,convoy.info,near.id,team.worker,team.kind);
    detail='<div class="stopDistance">'+esc(team.name)+' · '+liftTools[lift]+' · 约 '+Math.ceil(liftTime(c,near.id,team))+' 秒</div>';
    actions=btn('nav:contact:'+near.key,keycap('F')+liftVerbs[lift],'primary big');
   }else note='船舱已满，先到港口卸货。';
  }
 }else if(near?.kind==='port'&&!leaving&&!auto){
  const q=approachPier(c,near.id,convoy.info[0]);
  title=near.name+' · 外锚地';
  note=stopped?(q.tie&&weight(c.cargo)?'带缆减免航费':''):down?'等船停稳':living?'待命 ≤ 3.2 节':'抛锚 ≤ 3.2 节';
  if(stopped){
   if(!q.tie&&near.id!==n.home&&weight(c.cargo))note='带缆减免 '+(n.impacts?13:24)+'% 航费。';
   actions=btn('nav:contact:'+near.key,keycap('F')+(q.tie?'带缆靠泊':'接驳进港'),'primary big');
   if(q.tie)actions+=btn('nav:tender:'+near.id,'只接驳');
  }
 }
 if(!meal&&!n.job&&near?.kind!=='enemy'&&!chain){
  if(!auto&&!manual&&!atLight&&goal&&goal.kind!=='barge'&&!goal.pencil&&near?.key!==goal.key&&(!recentBattle(n)||observedLocally(n,goal,v.sightings.fog)))actions+=btn('nav:guide',keycap('Shift G')+'领航至'+goal.name,actions||down?'':'primary');
  if(auto)actions+=btn('nav:stop',keycap('X')+stop);
  if(home&&!auto&&stopped&&!actions.includes('nav:contact:'))actions+=btn('nav:contact:'+near.key,keycap('F')+'回港');
 }
 if(!c.tide&&first&&goal?.key==='e0'&&!auto&&!n.job)actions+=unknownFurnace(c)?btn('nav:letter','航次日志'):btn('nav:plot:p1','绕行赤炉港');
 const offerLog=!island&&unknownFurnace(c)&&!n.job&&!auto&&!manual&&!chain&&!near&&(!goal&&!lookingForCrates(c)||goal?.pencil&&down);
 const plotFirst=offerLog&&down&&!n.passage.pin;
 const anchorButton=btn('nav:anchor',keycap('Z')+(chain?anchorName(n):living?down?n.lines?'解缆起游':'继续游':'原地待命':down?n.lines?'解缆起锚':'起锚':'抛锚'),down&&!island?.actions&&!plotFirst&&!auto&&(!near||near.kind==='port'&&near.id===c.at&&(seeking||goal&&near.key!==goal.key))?'primary':'',anchorTip,chain);
 if(!n.job&&(paused||meal||!auto&&(!n.gear||Math.abs(l.speed)<2||near&&!leaving)))actions+=anchorButton;
 if(!paused&&!auto&&!n.job&&(!meal||!down)&&near?.kind!=='enemy'&&!actions.includes('nav:stop'))actions+=btn('nav:stop',keycap('X')+stop);
 if(meal&&auto&&!n.job&&!down)actions+=btn('nav:stop',keycap('X')+stop);
 if(!actions)actions=anchorButton;
 const local=near?.kind==='port'&&!leaving;
 if(!n.job&&near?.kind!=='enemy'){
  if(pilot){
   title='进港引航 · '+berths[n.approach.port].name;
   note='双灯标 · 420 米交舵';
  }else if(manual&&dist(l,place)<700){
   title=v.paused?'引航交舵 · '+place.name:'手动靠泊 · '+place.name;
   note=v.paused?'':pilotHint(v,place);
  }
  if(!v.drill&&!pilot&&local&&stopped&&!approachPier(c,near.id,convoy.info[0]).safe){
   actions=btn('nav:pilot:'+near.key,keycap('J')+'引航至灯标','','舵手带到进港门，最后一段自行掌舵')+actions;
  }
 }
 if(chain&&near?.kind!=='enemy')note=anchorName(n)+'　'+Math.ceil(n.chain)+' 秒'+(n.gear?' · '+trim:'');
 if(auto&&convoy.sailSpeed&&!n.job&&!near&&!chain&&n.path[0]?.gate==='tack'){
  note='◇　逆风换舷';
 }
 if(!meal&&!auto&&convoy.sailSpeed&&!n.job&&!paused&&!local&&!manual&&near?.kind!=='enemy'){
  const close=Math.abs(windAngle(l.h,convoy.wind))<49*D;
  const tack=heading(tackCourse(convoy));
  if(n.gear>0&&close){
   note=l.towing?'桨艇曳引':(sail?'逆风失速':'后队逆风')+'　'+tack;
   if(!l.towing)actions=btn('nav:tack',keycap('K')+'换舷','','下达新的罗经航向，船队按舵效转弯。')+actions;
  }
 }
 const stalled=sail&&!auto&&!n.job&&!down&&!chain&&!l.towing&&!l.warp&&!n.launch&&
  Math.abs(l.speed)<1.45&&Math.abs(windAngle(l.h,convoy.wind))<40*D;
 const last=n.lastImpact,bottom=bottomWatch(convoy);
 if(bottom){
  title=bottom.title;note=bottom.hint;
  detail=bottom.depth==null?'':'<small>水深 '+bottom.depth.toFixed(1)+' 米　吃水 '+bottom.draft.toFixed(1)+' 米</small>';
 }else if(last&&n.time-last.at<8){title=esc(last.kind);note='减速 · 检查船况'}
 else if(convoy.suction>.047){title='近距离并航';note='减速分离'}
 else if(convoy.obstructed){title='前方受阻';note=sail?'X 收帆　≤ 0.8 节　U 拖离':'S 倒车'}
 else if(convoy.bank&&!auto&&!n.job&&!down){
   title=convoy.bank.side+'有'+convoy.bank.kind+'！';
   note=convoy.bank.backing?'W 前进':
    convoy.bank.side==='左前方'?'D　右转 →':convoy.bank.side==='右前方'?'← 左转　A':'A / D 避让';
  }
 else if(stalled){
  const pressing=convoy.lastOrder?.foreBack||0;
  title=pressing?'前帆反压 · 船头向'+(pressing<0?'左':'右'):'顶风 · 船舵吃不上力';
  note=!n.gear?'W 展一档帆，再按住 A 或 D':pressing?'帆重新鼓起来就松舵':'按住 A 或 D 压前帆，或按 K 换舷';
 }else if(convoy.weather&&!chain&&!n.job&&!near)note=seaEvents[convoy.weather].text;
 if(!bottom&&!low&&!auto&&!n.job&&!leaving&&(goal?.key===place.key||local||manual)&&dist(l,place)<625)detail=dockReading(v,place)||detail;
 if(!auto&&!n.job&&near?.kind!=='enemy'&&!down&&Math.abs(l.speed)>1.8&&!manual&&
   (!n.gear||convoy.bank||goal&&dist(l,goal)<370)){
  detail+='<div class="stopDistance">'+stop+' · 滑行约 '+coastRange(v)+' 米</div>';
 }
 const offerTow=sail&&!auto&&n.anchor==='up'&&!n.job&&!n.gear&&!l.warp&&Math.abs(l.speed)<=2.5&&near?.kind!=='enemy'&&pilotage(convoy,0);
 if(n.launch||offerTow)actions=btn('nav:launch',keycap('Shift U')+(n.launch?'松开拖缆':'船头帮拖'),n.launch?'primary':'','小艇向前拉 · 操舵转向 · X 松缆')+actions;
 const rescue=!n.launch&&(!!l.warp||(!auto&&!n.job&&n.anchor==='up'&&!n.gear&&Math.abs(l.speed)<=.42&&near?.kind!=='enemy'&&(clearanceAt(l)<=235||bottom&&bottom.stage!=='ahead')));
 if(rescue){
  actions=btn('nav:warp',keycap('U')+(l.warp?'收缆停拖':'放艇拖离'),l.warp?'primary':'',bottom?'小艇会把船往深水拉':'桨艇往后拉船，打舵或换挡就会松开')+actions;
  if(l.warp){
   title='桨艇正在拖船';
   note=bottom?'往深水拖带中':'船尾拖带中';
  }
 }
 const hail=v.talk&&v.clock<v.talkUntil&&n.anchor==='up';
 const squall=!stalled&&!bottom&&!n.job&&!n.report&&!v.instrument&&!convoy.bank&&!convoy.contact&&!convoy.obstructed&&
   !(last&&n.time-last.at<8)&&convoy.suction<=.047&&(!near||v.drill)&&cloudReport(v);
 if(squall){
  const rain=squall.kind==='wind';
  const mark=rain?'M5 12a4 4 0 0 1 0-8 6 6 0 0 1 11 2 3 3 0 0 1 2 6H5 M7 15l-3 5m9-5-3 5m9-5-3 5':'M2 5h12m3 0h5M5 10h17M2 15h7m3 0h7M4 20h18';
  title=`<svg class="ico" aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="${mark}"/></svg> ${squall.title}`;
  note=squall.text;
  detail=squall.routes?`<small class="weatherBearings"><b>↖ 约 ${squall.routes[0]}</b><b>约 ${squall.routes[1]} ↗</b></small>`:`<small>${squall.detail}</small>`;
  actions=btn('nav:skyline',keycap('Y')+(v.weatherPeek?'回到原视角':'看天'),'','转向云底看清雨脚，船舵仍由你控制')+actions;
 }
 const urgent=!!(stalled||bottom||v.drill||squall||convoy.obstructed||convoy.bank||convoy.suction>.047||last&&n.time-last.at<8||
   convoy.weather&&!chain&&!n.job&&!near||convoy.contact||near?.kind==='enemy'&&!lesson);
 const range=goal?dist(from,goal):Infinity;
 if(hail&&!urgent&&!n.job&&!near&&!v.talk.gap&&v.talk.move!=='caught')note='僚舰正在避让。';
 const showClue=seeking&&!urgent&&!hail&&!sig&&!n.job&&!chain&&!l.warp&&(!near||home);
 if(showClue){
  const clue=lampPassage(n,v.lampHint,estimated(n));
  title='找灯 · '+lights[v.lampHint].tale;
  note=down?(clue.pinched?'逆风 · 一挡曳引':''):clue.note;
  detail=`<small>${clue.meter}</small><small>保向 ${heading(n.hold)}</small>`;
 }
 const overdue=!n.ember&&!meal&&!urgent&&!showClue&&!hail&&!sig&&!near&&dueSight(n);
 if(overdue){
  title=recentBattle(n)?'战后核对船位':'再量一次船位';
  note=convoy.weather==='fog'&&!tower?'雾中 · 无参照':'推算误差约 '+plotRadius(n)+' 米';
 }
 // A request from the console is still available after dismissing help.
 // A previously open greeting must not replace the dismissed card.
 if(v.helmGreeting&&(!n.guide&&!v.helmGreeting.requestedWhileHidden||v.clock>=v.helmGreeting.until))v.helmGreeting=null;
 const intro=v.helmGreeting&&(v.helmGreeting.forced||!auto&&down)&&!n.job&&!urgent&&!hail&&!v.instrument;
 const guide=!meal&&first&&!overdue&&!urgent&&!showClue&&!hail&&!sig&&firstWatch(v,goal,near,logTab);
 if(guide&&!v.instrument&&!intro){
  title=guide.title;
  if(guide.detail)detail=`<small>${guide.detail}</small>`;
 }
 const remark=passingRemark(v,(n.guide!==false||!!n.receipt)&&!intro&&!urgent&&!hail&&!sig&&!chain&&!near&&!overdue&&!showClue&&!n.job&&!n.approach&&!v.instrument&&!v.photo&&!v.panel&&!n.report&&!v.paused&&n.anchor==='up'&&(!guide||['log','retake','passage'].includes(guide.q.id)));
 if(remark)title='小满的见闻';
 const candidate=v.instrument||meal?null:intro?v.helmGreeting:remark|| (guide?guide.q:first&&!overdue&&(near?.kind!=='cache'||free(c))?mateAtSea(c,{target:goal?.key,near:near?.key,auto,still:stopped,anchor:n.anchor,sail,
  headwind:convoy.sailSpeed&&Math.abs(windAngle(l.h,convoy.wind))<49*D,
  range,rate:v.rate,lift:liftVerbs[lift],turn:goal?angle(course-l.h)/D:0,
  tie:near?.key==='p1'&&stopped&&approachPier(c,1,hull).tie,
  coast:goal?.key==='c0'&&!auto&&range<300?coastRange(v):0,urgent:urgent||hail||!!sig}):null);
 const q=v.teaching||bottom?null:lessonOnce(v,candidate);
 const match=paceMatch(v,!urgent&&!near&&!auto&&!q&&!overdue&&!showClue&&!(hail&&v.talk.urgent));
 const invite=match&&!match.active&&!v.waterWatch;
 u('stationNote',invite?'<span id="paceGap"></span>':(n.fleet.length>1?formations[n.form]+' · ':'')+stationText);
 if(invite)u('paceGap','最远离位 '+Math.round(wing.worst)+' 米');
 drawMatch(v,match);
 v.lessonCue=q?.cue;
 const card=document.getElementById('passageNote');
 if(card){
  const quiet=(!first&&!q&&!note&&!detail&&!goal&&!convoy.contact&&!convoy.bank&&!hail);
  card.classList.toggle('idleHelm',quiet&&title==='手动掌舵');
  card.classList.toggle('holdOnly',quiet&&n.hold!=null&&title==='罗经保向 '+heading(n.hold));
 }
 u('lessonTitle',title);
 u('lessonHide',showClue?iconBtn('nav:clearHint','x','收起传闻，保留当前航向','ghost',18):first?iconBtn('nav:skip','x','收起首航提示 · L 打开手记','ghost',18):'');
 u('lessonSpeech',q?aside(q):note?`<span>${note}</span>`:'');
 u('lessonAction',q?cueLine(q,n.lessonLight!==false):'');
 const seen=observedLocally(n,goal,dim);
 const displayCourse=!bottom&&goal&&!squall&&!overdue&&!atLight&&!manual&&!local&&near?.key!==goal.key&&range>8&&(seen||auto||!estimated(n)&&!goal.pencil);
 u('passageFacts',(displayCourse&&!(low&&!reckoned&&goal.kind==='cache')?
  `<small>${seen?'目视 ':'图上方位 '}${heading(course)}　${distance(from,goal)}${n.hold!=null?'　'+goal.name:''}</small>`:'')+detail);
 if(convoy.bank&&!auto&&!n.job&&!convoy.obstructed&&!down){
  u('pursuit',convoy.bank.side+' '+convoy.bank.metres+' 米有'+convoy.bank.kind+' · 1×');
 }else if(convoy.contact&&(!n.job||n.job.kind==='barge')&&v.intel?.get('e'+convoy.contact.id)?.tier){
  const {ship,nearest,closing,cap}=convoy.contact;
  const name=ship?esc(convoy.vessels[ship].name):'旗舰';
  const brief=v.intel.get('e'+convoy.contact.id);
  const change=contactMotion(brief)||(closing>1?'间距缩小':closing< -1?'间距拉开':'间距稳定');
  const faint=(brief?.tier||0)<2;
  const report=name+(faint?'距帆影约 '+Math.round(nearest/100)*100:'距敌 '+Math.round(nearest))+' 米 · '+change+' · 上限 '+cap+'×';
  u('pursuit',report);
 }else u('pursuit','');
 // Ordinary fog still allows a close visual sighting. Keep the existing
 // weather call, helm commands and target intact when offering the detour.
 const busy=near||rescue||chain||hail||sig||showClue||overdue||guide||candidate||q||match||
  squall&&squall.kind!=='fog'||convoy.weather&&convoy.weather!=='fog';
 // The ring points at a single live control. A reader who deliberately
 // switched back to the island sheet keeps that choice and the direct log key.
 if(offerLog&&!(logTab&&q?.id==='paper'&&q.cue?.target==='map'))
  actions=btn('nav:letter','航次日志',plotFirst?'primary':'')+actions;
 u('actionAtSea',actions+(!urgent&&!auto&&c.tide?bayButton(v):'')+bargeApproach(v,busy));
 pointControl(v,q);
 const task=n.detail,wait=task?Math.max(0,task.at+task.delay-n.time):0;
 u('seaSignal',task?(task.go==null?
  btn('nav:lower',detailNames[task.kind]+(wait?' · 等回旗 '+Math.ceil(wait)+' 秒':' · 已回旗　C 落旗'),wait?'':'primary','',!!wait)+btn('nav:withdraw','撤回','sml'):
  btn('nav:flags',detailNames[task.kind]+' · 查看指令','sml')):sig?btn('nav:lower',pennant(sig.form)+formations[sig.form]+' · '+(sig.execute?'全队回旗　C 落旗':'回旗 '+sig.ready+'/'+sig.total+'　'+Math.ceil(sig.left)+' 秒'),sig.execute?'primary':'','落旗后按新阵位行动',!sig.execute)+btn('nav:recall','撤回','sml'):'');
 drawWatch(document.getElementById('navMini'),v);
}
