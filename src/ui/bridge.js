import {esc,timer,dist,heading,percent,clamp} from '../math.js';
import {bankTurn,deviceSolution,deviceTip,enemyMount,objective,sideName,suggest,openingScreen,battleKnots,logValue} from './tacticalAdvice.js';
import {captainOf} from '../game/captains.js';
import {likenessOf} from './marinerArt.js';
import {likeness,printBoats} from './portraits.js';
import {GOALS} from '../sim/battle.js';
import {active,live,danger,sideOf,sideKey,spotted,reach} from '../sim/world.js';
import {pointWindow} from '../sim/pointGunnery.js';
import {pointTip} from './pointGuns.js';
import {fireCheck,gunWindow,targetFor} from '../sim/guns.js';
import {bankOpening} from '../sim/navalBattery.js';
import {engineLog,updateDials,windRose} from './instruments.js';
import {helmHandles,updateHandles} from './helmHandles.js';
import {helmPlan} from '../game/helmPlan.js';
import {btn,ico,iconBtn,keycap,gauge,pic,emblem} from './kit.js';
import {bridgeAlarm,bridgeCue,escortWatch,helmLabels} from './bridgeOrders.js';
import {firstFight} from './firstFight.js';
import {battleSpeeds,nextSeat,seatName} from './battleCamera.js';
import {rangingHTML} from './battleGunnery.js';
import {firstWatch,lessonStep,lessonSide,lessonCue} from './navalLesson.js';
import {underSail,splitDrive} from '../sim/navalSail.js';
import {commandName,pointOfSail,windAngle,CLOSE_HAUL} from '../game/propulsion.js';
import {gearName,steerage} from '../sim/navalMotion.js';
import {currentGear} from '../sim/navalHelm.js';
import {signalLine} from '../sim/officers.js';
import {wingPanel,updateWing} from './wingPanel.js';
import {intelLevel,located} from '../sim/battleIntel.js';
import {contactName,hullReport,battleStatus,watchRange} from './battleIntel.js';
import {reserveCard,reserveState} from './battleAim.js';

const put=(id,s)=>{
 const node=document.getElementById(id);
 if(node&&node._html!==s){node.innerHTML=s;node._html=s}
};
const key=(command,k,name,tip='',kind='')=>btn('b:'+command,keycap(k)+name,kind,tip);
const seconds=t=>(Math.ceil(t*10)*.1).toFixed(1)+' 秒';
// Match the order resolver, including a focus set in tactical mode. An
// unassigned battery may fire independently of the opposite side.
export function bridgeSolution(w,u,locked,nearest){
 const assigned=locked||live(w,u.focus);
 const manual=w.rules>=13&&!u.fireAtWill;
 const banks=[-1,1].map(side=>{
  const t=assigned?(sideOf(u,assigned)===side?assigned:null):targetFor(w,u,side,true);
  const target=t&&spotted(w,t)?t:null;
  const wait=u[sideKey(side)];
  const window=target?(manual?located(intelLevel(w,target))&&pointWindow(w,u,target):
   gunWindow(w,u,target,side)):null;
  const opening=bankOpening(w,u,side),request=u.unlash?.[sideKey(side)],ordered=!!(request?.target||request?.point);
  return {side,target,wait,opening,ordered,ready:!!window?.ready,count:window?.ready||0,total:window?.total||0};
 });
 const ready=banks.filter(b=>b.ready);
 const mount=deviceSolution(w,u,locked);
 const t=assigned||(mount.hitWindow&&mount.limited&&mount.target)||ready[0]?.target||mount.target||nearest;
 const target=t&&spotted(w,t)?t:null;
 const level=intelLevel(w,target);
 let response='';
 if(level==='identified'){
  const side=sideOf(t,u),err=fireCheck(w,t,u,side);
  const prep=bankOpening(w,t,side);
  response=!err?'敌'+sideName(side)+(prep?'正在备炮':'可还击'):err==='装填中'?'敌'+sideName(side)+'装填中':
   err==='射界外'?'敌舷炮射界外':err==='距离过远'?'敌舷炮射程外':'敌舷炮受阻';
  const special=enemyMount(w,t,u);
  if(special)response+=' · '+special;
 }else if(level==='class')response=hullReport(t,level);
 else if(level==='silhouette')response='炮位未辨明';
 if(located(level))for(const bank of banks)bank.turn=bankTurn(u,target,bank.side);
 const reason=!target?'':manual?(located(level)?pointWindow(w,u,target).error:'只见舰影'):fireCheck(w,u,target);
 const data={target,level,banks,ready,response,assigned:!!assigned,mount,withdraw:!!w.withdrawal,reason:battleStatus(w,reason)};
 data.screen=openingScreen(w,u);
 data.advice=suggest(w,u,data,data.reason);
 return data;
}

const paceButtons=marine=>(marine?battleSpeeds:[.25,1,2,4]).map(v=>btn('b:rate:'+v,v===.25?'¼×':v+'×','sml ghost')).join('');
function toolsPanel(d){
 const list=[['spy','O','望远镜']];
 if(d.tools?.campaign??(d.spec?.cruise&&d.w.rules>=10))list.push(['book','N','笔记'],['sight','R',d.a?.c?.cruise?.ember?'烬镜':'六分仪'],['map','M','海图']);
 return `<div id="battleTools"></div>
 <div id="battleToolsTray" role="group" aria-label="舰桥工具" hidden>
  ${list.map(([id,k,label])=>key('tool:'+id,k,label)).join('')}
  ${key('arcs','⇧V','射界')+key('follow','F','回正')}
 </div>`;
}
const fireButton=d=>d.w.rules>=13?key('fire','Q',d.pointAim?'退出瞄准':'瞄准舷炮',d.pointAim?'右键 / Esc':''):
 key('fire','Q','舷炮齐射');
const attackButton=()=>key('attack','E','追击','取消原航点');
const skillButton=()=>key('skill','G','舰技');
const repairButton=()=>key('repair','T','抢修','','bridgeRepair');
const boardButton=()=>key('board','B','接舷','友伤风险','bridgeBoard');
const gunneryButton=()=>key('toggle','C','自动炮击');
function actions(full,marine,canRam,d){
 const card=reserveCard(d.w,d.leader);
 const reserve=card?key('ultimate','J',esc(card.name),'本战一次','reserveAction'):'';
 const ram=canRam?key('ram','⇧E','冲撞','双方受损'):'';
 const smoke=marine?key('smoke','⇧N','烟幕','双向遮挡'):'';
 if(full)return `<div class="battleStrip hflex${reserve?' withReserve':''}">
  ${fireButton(d)+attackButton()+ram+skillButton()+reserve+repairButton()+gunneryButton()+boardButton()+smoke}
 </div>`;
 return `<div class="battleStrip hflex${reserve?' withReserve':''}">
   ${fireButton(d)+skillButton()+reserve}
   ${btn('b:orders',keycap('⇧O')+'舰令'+ico('up',17),'bridgeFold','',false,
    'aria-expanded="false" aria-controls="bridgeOrders"')}
  </div>
  <div id="bridgeOrders" class="bridgeOrders" role="group" aria-label="本舰命令" hidden>
   ${attackButton()+ram+boardButton()+gunneryButton()+smoke}
   <div id="bridgeRepairSeat">${repairButton()}</div>
   <div class="bridgeRates" role="group" aria-label="战斗倍速">${paceButtons(marine)}</div>
  </div>`;
}
export function bridgePlan(w,u){
 return w.rules>=6&&u?helmPlan(u,w.rules>=7?u.s.drive:'screw'):null;
}
function engineOrders(w,u,layout){
 const plant=layout.drive,q=helmLabels(w,u);
 return `<div class="helmBar hflex navalRail handleRail mounted" data-plant="${plant}">
   ${helmHandles(plant,true,layout)}
   <div class="navalBearing"><i aria-hidden="true"></i><span id="navalRudder"></span></div>
   ${key('stop','X',q.stop,'','navalStop')}
  </div>`;
}

function seenCaptain(d){
 const flagship=d.spec?.elite&&live(d.w,d.w.priority);
 return captainOf(flagship&&intelLevel(d.w,flagship)==='identified'?d.spec.elite:'');
}
function bridgeBrand(w,enemy){
 return `${enemy.rare?likenessOf(enemy):emblem(53)}<div class="grow"><strong class="ellipsis">${enemy.rare?esc(enemy.name)+' · ':''}${esc(w.name)}</strong><small id="bridgeGoal"></small></div>`;
}
export function bridgeHUD(d,layout=bridgePlan(d.w,d.leader)){
 const {w}=d,full=!!d.a?.options?.fullHUD,marine=w.rules>=6;
 const view=w.officers?'分队旗令':'战术指挥',enemy=seenCaptain(d);
 return `<div class="bridgeView ${full?'bridgeFull':'bridgeCompact'} fill">
  <div class="navShade fill"></div>
  <div class="watchTop">
   <div class="navBrand hflex ${enemy.rare?'eliteEncounter':''}">${bridgeBrand(w,enemy)}</div>
   <div id="fireSolution"></div>
   ${!d.lessonDismissed&&firstWatch({w})?'<aside id="battleLesson" aria-live="polite" hidden></aside>':''}
  </div>
  <div class="bridgeClock hflex gap">
   ${btn('b:play',ico('play')+'开战'+keycap('空格'),'bridgePlay')}
   <span id="bridgeTime"></span>${layout?'':windRose()}
   ${btn('b:faster:-1','−','paceStep','降低倍率 · [',false,'aria-label="降低倍率"')}
   ${full?paceButtons(marine):'<span id="bridgePace"></span>'}
   ${btn('b:faster:1','+','paceStep','提高倍率 · ]',false,'aria-label="提高倍率"')}
  </div>
  <div class="watchButtons hflex">${key('bridge','Tab',view,'','ghost')+
   key('view','V',seatName(nextSeat(d.mode,d)),'','seatNext')+
   btn('b:toolMenu','工具','toolFold','',false,'aria-controls="battleToolsTray" aria-expanded="false"')+
   iconBtn('b:help','info','按键表 · F1','ghost')+iconBtn('b:menu','gear','战斗菜单 · Esc','ghost')}</div>
  ${toolsPanel(d)}
  ${wingPanel(d)}
  <div class="navFleet combatFleet">
   <div id="bridgeCrew" class="hflex"></div><div id="bridgeTeam"></div>
   ${w.officers?'<div id="signalState"></div>':''}
   <div id="bridgeRescue"></div>
  </div>
  <div class="helmBox${layout?' pedestal':''}"${layout?' data-yard="'+layout.family+'"':''}>
   ${actions(full,marine,w.rules>=10,d)}
   ${marine?(layout?engineOrders(w,d.leader,layout):''):`<div class="helmBar hflex">${key('turn:-25','A','左舵')+key('sail','W','前进')}
    ${engineLog(true)}
    ${key('hold','S','停车')+key('turn:25','D','右舵')}</div>`}
  </div>
  <div class="watchMap"><canvas width="440" height="378" id="miniSea" aria-label="战术小图" data-tip="全图 · ⇧M"></canvas>
  <span id="bridgeNumbers"></span></div>
 </div>`;
}

function fullCrew(d,all){
 const team=document.getElementById('bridgeTeam'),ships=all.slice(0,4);
 const key=ships.map(v=>v.id).join(',');
 // Hold on to the actual thumbnails as hit points change. Reusing a
 // portrait avoids re-decoding the entire row after every hit.
 if(team._fleet!==key){
  team._fleet=key;
  const plate=v=>underSail(d.w,v)?likeness(v).replace('class="shipPic ','class="shipPic fleetPortrait '):pic(v.type,'fleetPortrait');
  team.innerHTML=`<div class="navFleetRows">${ships.map(v=>`<div>${plate(v)}<span class="ellipsis">${esc(v.name)}</span>${gauge(danger(v))}<b></b></div>`).join('')}</div>`;
  team._rows=Array.from(team.firstElementChild.children,row=>({bar:row.querySelector('i'),text:row.querySelector('b')}));
  if(d.paused&&d.view?.material&&team.querySelector('[data-print]'))printBoats(d.view);
 }
 ships.forEach((v,i)=>{
  const row=team._rows[i],hp=clamp(danger(v));
  if(row.hp===hp)return;
  row.hp=hp;row.bar.style.width=hp*100+'%';row.text.textContent=percent(hp);
 });
}
function crewSummary(all,u,alarm){
 const watch=escortWatch(all,u);
 const health=percent(clamp(danger(u)));
 const condition=alarm.ongoing?'抢修中 · '+Math.ceil(u.repair)+' 秒':alarm.reason||'舰体';
 const alert=watch.first?`<div class="bridgeDistress">${ico('flag',15)}<span class="ellipsis">${esc(watch.first.name)}</span>${watch.count>1?'等 '+watch.count+' 舰':''}遇险</div>`:'';
 return `<div class="bridgeHealth${alarm.reason&&!alarm.ongoing?' bad':''}">${condition}${gauge(danger(u),alarm.reason?'low':'')}<b>${health}</b></div>${alert}`;
}

function setLabel(node,html){
 if(node._label!==html){node.innerHTML=html;node._label=html}
}

function shipOrders(d,root,u,alarm,cue,g,boardable,reserve){
 const find=k=>root.querySelector('[data-act="b:'+k+'"]');
 const full=root.classList.contains('bridgeFull'),open=!full&&d.ordersOpen;
 const fire=find('fire'),skill=find('skill'),repair=find('repair'),toggle=find('toggle'),board=find('board');
 const attack=find('attack');
 const smoke=find('smoke');
 if(smoke){
  smoke.disabled=!u.smokes;
  smoke.classList.toggle('primary',cue.key==='N');
  setLabel(smoke,keycap('⇧N')+'烟幕 '+u.smokes);
 }
 attack.classList.toggle('active',!!u.attack&&!u.board&&!u.charge);
 find('ram')?.classList.toggle('active',!!u.charge);
 board.classList.toggle('active',!!u.board);
 board.classList.toggle('primary',cue.key==='B');
 board.hidden=full&&!boardable&&!u.board;
 toggle.classList.toggle('active',u.fireAtWill);
 toggle.setAttribute('aria-pressed',String(!!u.fireAtWill));
 setLabel(toggle,keycap('C')+(u.fireAtWill?'自动炮击':'手动炮击'));
 fire.classList.toggle('primary',cue.key==='Q');
 const preparing=!!u.unlash&&u.unlash.port.at>d.w.tick&&u.unlash.star.at>d.w.tick;
 const free=d.w.rules>=13;
 if(free)fire.setAttribute('aria-pressed',String(!!d.pointAim));
 setLabel(fire,keycap('Q')+(free?d.pointAim?'退出瞄准':'瞄准舷炮':preparing?'齐射预令':'舷炮齐射'));
 if(free&&d.pointAim)fire.dataset.tip='右键 / Esc';
 else if(d.w.rules===12)fire.dataset.tip='左键 开火 · 右键 选舰';
 else delete fire.dataset.tip;
 const risk=g.risk?'误伤风险 · '+g.risk.name:'';
 skill.dataset.tip=[risk,deviceTip(u,d.w),u.s.trait.cool?'冷却 '+u.s.trait.cool+' 秒':''].filter(Boolean).join(' · ')||g.name;
 skill.classList.toggle('danger',!!g.risk);
 skill.classList.toggle('primary',cue.key==='G'&&!g.risk);
 setLabel(skill,keycap('G')+esc(g.name));
 const ace=find('ultimate');
 if(ace&&reserve){
  ace.disabled=reserve.used;
  ace.classList.toggle('danger',!!reserve.risk);
  ace.classList.toggle('waiting',!!reserve.error);
  ace.dataset.tip=reserve.tip;
  setLabel(ace,keycap('J')+(reserve.used?'已用':esc(reserve.card.name)));
 }
 repair.disabled=!alarm.available;
 repair.classList.toggle('danger',!!alarm.reason&&alarm.available);
 setLabel(repair,keycap('T')+(alarm.ongoing?'抢修中':u.kits?'抢修 '+u.kits:'抢修已用尽'));
 if(full)return;

 const tray=root.querySelector('#bridgeOrders'),button=find('orders');
 tray.hidden=!open;
 button.setAttribute('aria-expanded',String(!!open));
 button.classList.toggle('active',!!open);
 button.classList.toggle('primary',!open&&(cue.key==='B'||cue.key==='N'));
 setLabel(button,keycap('⇧O')+(open?'收起':'舰令')+ico(open?'down':'up',17));
 // There is one T button. During an emergency it moves to the ship panel,
 // outside the collapsed controls, without shifting the Q / G hit areas.
 const seat=root.querySelector('#bridgeRepairSeat'),rescue=root.querySelector('#bridgeRescue');
 const host=alarm.reason&&!alarm.ongoing?rescue:seat;
 if(repair.parentElement!==host)host.append(repair);
 seat.hidden=host!==seat;
 rescue.hidden=host!==rescue;
}
export function bridgeUpdate(d){
 const {w,paused}=d,root=document.querySelector('.bridgeView');
 if(!root)return;
 root.style.display=d.photo?'none':'';if(d.photo)return;
 const u=d.leader,all=active(w,0),foes=active(w,1).filter(t=>spotted(w,t));
 const goal=GOALS[w.goal],bay=w.bayRun&&!w.withdrawal?firstFight(w,u,d.target,d.pointAim):null;
 const remaining=w.goal==='survive'?w.limit-w.time:w.time;
 put('bridgeTime',timer(remaining));
 if(d.spec?.elite){
  const enemy=seenCaptain(d),brand=root.querySelector('.navBrand');
  if(brand.classList.contains('eliteEncounter')!==!!enemy.rare){
   brand.classList.toggle('eliteEncounter',!!enemy.rare);brand.innerHTML=bridgeBrand(w,enemy);
  }
 }
 put('bridgeGoal',esc(bay?bay.goal:objective(w)||goal)+(paused?' · 暂停':''));
 put('bridgeNumbers',`<b class="good">我方 ${all.length}</b>　<b class="bad">目击 ${foes.length}</b>`);
 const play=root.querySelector('[data-act="b:play"]');
 const label=paused?(w.tick?'继续':'开战'):'暂停';
 setLabel(play,ico(paused?'play':'pause',17)+label+keycap('空格'));
 play.setAttribute('aria-label',label+' · 空格');
 put('bridgePace',d.rate+'×');
 for(const rate of battleSpeeds)root.querySelector('[data-act="b:rate:'+rate+'"]')?.classList.toggle('active',d.rate===rate);
 root.querySelector('[data-act="b:faster:-1"]').disabled=d.rate<=.25;
 root.querySelector('[data-act="b:faster:1"]').disabled=d.rate>=4;
 setLabel(root.querySelector('[data-act="b:view"]'),keycap('V')+seatName(nextSeat(d.mode,d)));
 root.querySelector('#battleToolsTray').hidden=!d.toolMenu;
 updateWing(d,root);
 root.querySelector('[data-act="b:toolMenu"]').setAttribute('aria-expanded',String(!!d.toolMenu));
 root.querySelector('[data-act="b:arcs"]').setAttribute('aria-pressed',String(!!d.arcs));
 const signalState=root.querySelector('#signalState');
 const voice=d.hud?.voice;
 if(signalState&&w.officers){
  // On-screen receipts belong to the speaker. The watch card normally
  // keeps its current count and only spells out an off-screen reply.
  const report=voice?.kind==='signal'&&voice.brief;
  const line=report?report.text:battleStatus(w,w.rules>=7?signalLine(w,true):d.a.signalLine?.(w)||'无在途旗令');
  if(signalState.textContent!==line)signalState.textContent=line;
 }
 if(!u)return;
 const full=root.classList.contains('bridgeFull');
 const solution=bridgeSolution(w,u,d.target,d.nearest);
 if(voice?.kind!=='signal')solution.brief=voice?.brief;
 const {target:t,level,banks,response,assigned,mount:g}=solution;
 d.sighting=level==='identified'?t.id:0;
 const alarm=bridgeAlarm(u,w),normal=bridgeCue({paused,tick:w.tick,device:u.device,goal:w.goal},solution,alarm);
 const cue=bay&&normal.tone!=='warning'&&!alarm.reason?
  {...normal,text:bay.text,inline:false}:lessonCue(d,solution,normal,alarm);
 const step=d.pointAim?null:lessonStep(d,solution,cue,alarm);
 if(step||d.lessonAction)lessonSide(root,step,d);
 d.lessonAction=step?.action;
 const onscreen=!step&&(cue.tone==='warning'||!cue.inline&&(d.showTip!==false||cue.key==='B'));
 play.classList.toggle('bridgeStart',paused&&cue.key==='play');
 const reserve=reserveState(d);
 shipOrders(d,root,u,alarm,step||cue,g,solution.advice.key==='B',reserve);

 const caption=cue.tone==='warning'?ico('shield',19):ico('compass',19);
 const inspect=d.inspectUltimate&&reserve;
 const oldKeys=w.rules===12&&paused&&!step&&w.bell&&w.tick===0;
 const summary=cue.tone==='warning'?cue.text:inspect?'':d.pointAim?
  banks.some(b=>b.ordered)?'落点已定 · 待射':pointTip:
  oldKeys?'左键 开火 · 右键 选舰':onscreen?cue.text:'';
 const extra=inspect&&[reserve.limit,reserve.warning].filter(Boolean).join(' · ');
 put('fireSolution',`<div class="hflex gap">${ico('target',20)}<b class="ellipsis">${t?esc(contactName(w,t,level)):assigned?'目标丢失':'搜索敌舰'}</b>
  <small class="push">${t?watchRange(w,u,t,level):''}</small>${assigned?iconBtn('b:clear','x','解除锁定','ghost',15):''}</div>
  <div class="banks">${banks.map(b=>`<div class="${b.ready?'ready':''}">${sideName(b.side)} <strong>${b.opening?(b.ordered?'待射 ':'备炮 ')+seconds(b.opening):b.wait>.021?seconds(b.wait):d.pointAim?Math.round(reach(u,b.side))+' 米':b.ready?b.count+'/'+b.total+' 门':b.turn||'已装填'}</strong></div>`).join('')}</div>
  ${rangingHTML(w,u,w.rules>=13?null:t,d.frames?.time)}
  ${inspect?`<div class="mountState ${reserve.risk?'bad':!reserve.error?'good':''}"><div>J ${esc(reserve.card.name)} <strong>${esc(reserve.status)}</strong></div>
   ${extra?`<small>${esc(extra)}</small>`:''}</div>`:
   `<div class="mountState ${g.risk?'bad':g.ready?'good':''}"><div>G ${esc(g.name)} <strong>${esc(g.status)}</strong></div>
   ${reserve?.strip?`<small class="strikeRisk">J · ${esc(reserve.warning)}</small>`:g.detail?`<small>${esc(battleStatus(w,g.detail))}${g.hitWindow&&g.target!==t?' · '+esc(contactName(w,g.target)):''}</small>`:''}</div>`}
  ${t&&response?`<div class="returnFire">${esc(response)}</div>`:''}
  ${summary?`<div class="bridgeCue${cue.tone==='warning'?' bad':''}">${caption}<span>${esc(summary)}</span></div>`:''}`);
 put('bridgeCrew',ico('flag',19)+'<b class="ellipsis">'+esc(u.name)+'</b><span class="push">'+heading(u.h)+'</span>');
 const knots=battleKnots(w,u);
 updateDials(u.h,w.wind,Math.abs(knots),underSail(w,u));
 const card=root.querySelector('.windRose svg');
 if(card)card.style.transform='rotate('+(Math.PI/2-d.view.yaw)+'rad)';
 put('combatSpeed',logValue(knots));
 if(w.rules>=6)driveReadout(w,root,u);
 else put('combatMode',u.hold?'停车':u.path.length?'航点 '+u.path.length:u.auto||u.attack?esc(u.intent?.slice(0,7)||(u.attack?'自动追击':'自由交战')):'手动操舵');
 if(full)fullCrew(d,all);
 else put('bridgeTeam',crewSummary(all,u,alarm));
}

function driveReadout(w,root,u){
 const gear=currentGear(w,u),flow=steerage(u,u.s),wheel=u.wheel||0;
 const side=wheel<0?'左':'右',degrees=Math.round(35*Math.abs(wheel));
 const steering=degrees?side+'舵 '+degrees+'°':'正舵';
 const mode=w.withdrawal?.auto?'撤离':u.charge?'冲撞':u.board?'接舷':u.auto||u.attack?'追击':u.path.length?'领航':'';
 const sail=underSail(w,u),split=splitDrive(w,u);
 const override=u.effect>0&&(sail?(['kite','swift'].includes(u.device)&&u.s.trait.action):
  ({kite:'锁舵冲程',bastion:'撞角锁舵',auger:'螺旋突进',clipper:'满帆',gyro:'飞轮回旋',swift:'明轮右旋',
   ray:'水翼滑翔',crab:'横桨侧移',dock:'船坞抛锚',citadel:'浮堡下桩'})[u.device]);
 const order=w.rules>=7?commandName(u.s.drive,gear):gearName(gear);
 const point=sail&&pointOfSail(u.h,w.wind).replace('顶风失速','顶风').replace('帆将失风','近顶风');
 const label=sail?order+'·'+point:!gear&&Math.abs(u.speed)>.1?'余速滑行':u.speed>.1&&gear<0?order+'制动':order;
 put('combatMode',override?override+' '+Math.ceil(u.effect)+'s':mode?mode+' · '+order:label);
 const pivot=split&&Math.abs(u.pivot)>.06;
 const jib=sail&&gear>0&&u.canvas>0&&Math.abs(windAngle(u.h,w.wind))<CLOSE_HAUL&&Math.abs(u.speed)<u.s.speed*.45;
 const response=pivot?'双侧推转':split&&!gear&&Math.abs(u.speed)<2.1?'可原地转':
  jib&&degrees?'借前帆':flow<.04?'舵不响应':flow<.35?'转向慢':'';
 put('navalRudder',steering+(response?' · '+response:''));
 const rail=root.querySelector('.navalRail');
 // A transfer remounts the instruments. During a watch only change the
 // readouts, so a held rudder button retains its pointer capture.
 const plant=w.rules>=7?u.s.drive:'screw';
 if(rail._driveLabels!==plant){
  rail._driveLabels=plant;
  const q=helmLabels(w,u);
  for(const [act,k,label] of [['gear:1','W',q.more],['gear:-1','S',q.less],['stop','X',q.stop]]){
   const el=rail.querySelector('[data-act="b:'+act+'"]');
   setLabel(el,keycap(k)+label);delete el.dataset.tip;
  }
  for(const el of rail.querySelectorAll('[data-act^="b:rudder:"]'))delete el.dataset.tip;
 }
 // The mounted wheel follows actual blade travel in updateHandles.
 rail.style.setProperty('--swing',(wheel*41).toFixed(1)+'%');
 rail.classList.toggle('navalWeak',flow<.35&&!pivot);
 rail.classList.toggle('navalCanvas',sail);
 rail.classList.toggle('navalAstern',gear<0);
 rail.querySelector('.navalStop').classList.toggle('active',!gear&&!mode);
 for(const side of [-1,1])rail.querySelector('[data-act="b:rudder:'+side+'"]').classList.toggle('active',u.helm===side);
}
