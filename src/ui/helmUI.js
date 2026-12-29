import {payOut as caught} from '../game/whaler.js';
import {loadedSide} from '../game/dispatch.js';
import {REELS} from '../game/auxiliary.js';
import {bankTurn,deviceSolution,deviceTip,weaponsTip,enemyMount,battleKnots,logValue,objective} from './tacticalAdvice.js';
import {intelLevel,located} from '../sim/battleIntel.js';
import {watchNote,watchJournal,publicMessage,watchRange} from './battleIntel.js';
import {chartFrame,watchPlot} from './battleFrame.js';
import {canBrake,wound} from '../game/flywheel.js';
import {canFold} from '../game/biometry.js';
import {D,TAU,PI,angle,lerp,dist,pad,heading,timer,clamp,percent,cardinal,comma} from '../math.js';
import {TYPES,HULLS,stats} from '../game/hulls.js';
import {typeName} from '../game/shipNames.js';
import {likeness} from './portraits.js';
import {bargeTime} from '../game/ordnance.js';
import {GOALS} from '../sim/battle.js';
import {withdrawalLine} from '../sim/navalWithdrawal.js';
import {underSail} from '../sim/navalSail.js';
import {commandName,helmKeys} from '../game/propulsion.js';
import {bankOpening} from '../sim/navalBattery.js';
import {active,live,unit,spotted,danger,AMMO,FORMS,sideOf,reload,reach,inArc,canBoard,rangeToHull,PARTS,WEATHER_NAME} from '../sim/world.js';
import {DEVICE_REACH,checkDevice,patient} from '../sim/devices.js';
import {gunWindow} from '../sim/guns.js';
import {pointWindow} from '../sim/pointGunnery.js';
import {pointTip} from './pointGuns.js';
import {ico,btn,iconBtn,bn,keycap,pic,row,hint,flag,gauge,act,emblem,stat,sideHead,ribbon,hotkeys,sep,pad2} from './kit.js';
import {rangingHTML} from './battleGunnery.js';
import {reserveCard,reserveState} from './battleAim.js';
import {esc} from '../math.js';
export const B=(a,s,cls='',tip='',off=false)=>btn('b:'+a,s,cls,tip,off);
const I=(a,ic,tip,active=false)=>iconBtn('b:'+a,ic,tip,active?'active':'');
const speedBtns=w=>w.rules>=6?[.25,.5,1,2,4]:[.25,1,2,4];
export function warHUD(d){
 const {w,selection}=d;
 return `<div class="fightHud fill">
 <header class="warHeader">
  <div class="battleName hflex gap">
   ${emblem(57)}
   <div><h3>${esc(w.name)}</h3><small id="battleGoal"></small></div>
  </div>
  <div class="battleTime hflex gap">
   <div class="hflex gapSm" id="weather"></div>
   <span class="battleClock"></span>
   <div class="controls hflex gapSm ${w.rules>=6?'navalRates':''}">${I('play','play','开始或暂停 · 空格')+speedBtns(w).map(n=>B('rate:'+n,n+'×','speedBtn','时间倍率'+(n===.5?' · 0':''))).join('')}</div>
  </div>
  <div class="battleUtils actions">
   ${B('bridge','掌舵','sml','返回旗舰 · Tab')+I('m','chart','全图 · Shift + M，再按一次返回。方向和当前镜头一致。')+I('photo','photo','电影镜头 · F9')+I('help','info','指挥手册 · F1')+I('menu','gear','战斗菜单 · Esc')}
  </div>
 </header>
 <div class="pauseBanner"></div>
 <aside class="battleWing stack"><div class="formationSelect hflex">
  ${B('all','全舰','sml','选择全部作战舰艇 · Ctrl+A')+[1,2,3,4].map(i=>B('group:'+i,i,'sml','选择第 '+i+' 分队　·　Ctrl + '+i+' 重新编组')).join('')}
 </div><div class="battleList stack scroll" data-scroll="battle">
 ${w.ships.filter(u=>u.team===0).map(u=>`<button class="unitRow" id="unit-${u.id}" ${act('b:select:'+u.id)} ${hint(typeName(u)+' · '+u.s.role+'\n单击选中，按住 Shift 加选，双击跟随。')}>
  <div class="flagNum"></div>${underSail(w,u)?likeness(u):pic(u.type)}<div class="unitInfo"></div></button>`).join('')}
 </div></aside>
 <section class="targetBox"></section>
 <aside class="infoBrief"></aside>
 <section class="miniBox"><canvas class="interactive" id="miniSea" width="440" height="378" data-tip="图面和镜头同向。左击移镜，右击设航点。Shift + M 看全图，F 跟随所选舰。"></canvas><div class="miniCount"></div></section>
 <div class="warRadio"></div>
 <section class="orderDeck"></section>
 <div class="starHelp">${I('tip','info','显示或收起战术提示')+I('arcs','target','显示或隐藏射界 · V')+I('follow','eye','跟随所选舰 · F')}</div>
 </div>`;
}
function tinyBar(f,k){return gauge(f,f<.31?'low':k||'')}
function unitLabel(w,u){
 const health=danger(u);
 const flagEls=[u.repair>0?'抢修':u.fire>0?'起火':'',u.snare>0?'缠网':'',u.cool<=0?'◆':''].filter(Boolean);
 const follow=u.guide&&live(w,u.guide)?.serial;
 const order=u.disabled?'撤离战线':u.path.length?'待循航点 '+u.path.length:
  u.hold?(w.rules>=7?commandName(u.s.drive,0):'停车'):u.guide?(follow>0?'跟随 '+follow+' 号舰':'跟随领舰'):u.intent||'待命';
 return `<div class="hflex between"><strong>${esc(u.name)}</strong><small class="${health<.3?'bad':''}">${u.disabled?'瘫痪':percent(health)}</small></div>
 ${tinyBar(health)}
 <div class="hflex between unitOrders"><span class="ellipsis">${esc(order)}</span><span class="${u.fire>0?'bad':'warm'}">${flagEls.join(' ')}</span></div>`;
}
function orderSlot(id,ic,label='',key='',active=false,tip='',off=false,cls=''){
 return B(id,ico(ic,21)+`<span>${label}</span>`+(key?keycap(key):''),'orderSlot '+(active?'active ':'')+cls,tip,off);
}
function batteryCard(u){
 return `<div class="batteryCard">
  <div class="unitName flex gap"><div><h3>${esc(u.name)}</h3><small>${esc(typeName(u))} · ${u.s.role}</small></div></div>
  <div id="batteryDetail"><div class="hflex between rollUnit"><span></span>—<span></span></div>
   ${['左','右'].map(side=>`<div class="coolRow">${side}舷 ${gauge(0)}<span></span></div>`).join('')}</div>
 </div>`;
}
export function drawOrders(d){
 const {w,selection}=d,u=d.leader,deck=document.querySelector('.orderDeck');
 if(!deck)return;
 if(!u){deck.innerHTML=`<p class="waitSelect" data-tip="单击友舰或框选多艘">${ico('fleet',19)} 未选舰船　${keycap('Ctrl + A')} 全选</p>`;return}
 const title=u.s.trait;
 const reserve=reserveCard(w,u);
 const drive=w.rules>=7?u.s.drive:'screw',keys=helmKeys(drive);
 const mixed=w.rules>=7&&selection.some(id=>live(w,id)?.s.drive!==drive);
 const sail=underSail(w,u)&&!mixed;
 const sailing=sail||mixed&&selection.some(id=>underSail(w,live(w,id)));
 const stop=mixed||w.rules<7?'驻停':keys.stop;
 const neutral=mixed?'各舰停止推进，船身仍会滑行。':w.rules>=7?keys.neutral:'停船。';
 const f=d.form;
 const options=Object.entries(FORMS).map(([k,v])=>B('form:'+k,v,k===f?'active sml':'sml','以所选第一艘为领舰，按'+v+'编组')).join('');
 deck.innerHTML=`
 <div class="battleTools hflex">
  <span class="selectedBadge">${ico('fleet',17)} 已选 ${selection.length}</span>
  <div class="warTools hflex">
   ${B('forms',bn(FORMS[f],'formation',17)+ico('up',13),'sml '+(d.forms?'active':''),'展开阵型菜单')}
   ${B('space:'+((d.spacing===1)?1.31:d.spacing>1?.86:1),d.spacing===1?'标准间隔':d.spacing>1?'疏开':'紧凑','sml','切换舰间距离，优先应用于新指令')}
   ${B('hold',bn(stop,'home',16),'sml '+(u.hold?'active':''),neutral+'保留射击权 · H')}
   ${B('sail',sailing?'前进':'直航','sml',sailing?'沿船头前进，帆船逆风时会左右交替斜着走（换舷） · Shift + R':'沿当前舰首继续航行 · Shift + R')}
   ${w.rules>=10?B('ram','冲撞','sml '+(u.charge?'active':''),'单选一艘己舰，点敌舰后按 Shift + E 全速拦撞。双方都有损伤。'):''}
   ${[.35,.68,1].map((x,i)=>B('speed:'+x,mixed?['低速','中速','全速'][i]:commandName(drive,i+1),'sml '+(u.throttle===x?'active':''),mixed?'按各舰自身动力调整，实际航速会有差别':sail?'设定展帆量，实速受风向影响':'下令'+commandName(drive,i+1)+'，船身需要时间变速')).join('')}
  </div>
  <div class="hflex push gapSm">
   ${B('officer','装置托管','sml '+(u.autoOrders?'active':''),'允许副官决定是否使用专属装置、烟幕和抢修')}
   ${B('auto',bn('自主接敌','compass',17),'sml '+(u.auto?'active':''),'让所选各舰自行选择目标、转向和开火。能随时接管 · '+(w.rules>=6?'Y':'Z'))}
  </div>
  ${d.forms?`<div class="formFloater paper">${options}</div>`:''}
 </div>
 <div class="deckLower">
  ${batteryCard(u)}
  <div class="ammoGrid">
   ${Object.entries(AMMO).map(([k,ammo],i)=>orderSlot('ammo:'+k,k==='grape'?'rifle':k,ammo.name,'',u.ammo===k,ammo.text+'\n射程 '+Math.round(ammo.reach*u.s.range)+(u.s.starboard?' / '+Math.round(ammo.reach*u.s.starboard.range):'')+' 米')).join('')}
  </div>
  <div class="ordGrid">
   ${w.rules>=13?orderSlot('fire','target',d.pointAim?'退出瞄准':'瞄准','Q',d.pointAim,pointTip):
     orderSlot('fire','target','齐射','Q',false,'对指定目标手动开火，受射界、射程和装填限制。')}
   ${orderSlot('toggle','flag',u.fireAtWill?'自由开火':'停火','',!u.fireAtWill,'切换自动炮手。也可停火等待近距离手动齐射。')}
   ${orderSlot('attack','battle','追击','E',!!u.attack&&!u.board&&!u.charge,'追击会取消航点并脱离跟随。左键点敌舰只集火，保留航线。')}
   ${orderSlot('board','chain','接舷','B',!!u.board,'追上目标，用霰弹削弱船员并靠舷登船。其他舰请留意停火。')}
  </div>
  <div class="ordGrid supportGrid ${u.mount||reserve?'doubleCast':''}${reserve?' withReserve':''}${u.mount&&reserve?' tripleCast':''}">
   ${orderSlot('smoke','smoke','烟幕 '+u.smokes,w.rules>=6?'⇧N':'X',false,'沿舰尾释放烟幕，双方均会受到影响。',!u.smokes&&!selection.slice(1).some(id=>unit(w,id).smokes))}
   ${orderSlot('repair','repair','抢修 '+u.kits,'T',u.repair>0,'立即灭火解缆，后续持续修复舱段和船体。',!u.kits&&!selection.slice(1).some(id=>unit(w,id).kits))}
   ${B('skill',ico('bolt',20)+`<div class="grow"><b>${title.action}</b><small id="castTime"></small></div>`+keycap('G'),'castButton',deviceTip(u,w)+'\n冷却 '+title.cool+' 秒。多选时尝试依次发动。')}
   ${reserve?B('ultimate',`<div class="grow"><b>${esc(reserve.name)}</b><small id="aceTime"></small></div>`+keycap('J'),'castButton reserveAction','本战一次。'+reserve.hint):''}
   ${u.mount?B('aux',`<div class="grow"><b>${REELS[u.mount].badge}</b><small id="auxTime"></small></div>`+keycap('U'),'castButton auxButton',REELS[u.mount].notes+'\n冷却 '+REELS[u.mount].cool+' 秒。机件需手动操作。'):''}
  </div>
 </div>
 <div class="ordHint">${hotkeys(d.pointAim?{'左键':'向圈内开炮','右键 / Esc':'退出瞄准','拖动':'环视','滚轮':'缩放','空格':'暂停'}:
  {'左键':'选舰 / 指定敌舰','右键':'航行 / 指定集火','Shift':'追加航点','WASD':'平移','中键':'旋转','滚轮':'缩放','空格':'暂停'})}</div>`;
}
// Apply only changed values. A layout or a new selection replaces these
// DOM nodes, and with them the previous text. No cache lives on a ship.
function html(node,value){
 if(node._panelHTML===value)return;
 node.innerHTML=value;node._panelHTML=value;
}
function text(node,value){
 const v=String(value),first=node.firstChild;
 if(first?.nodeType===3){if(first.data!==v)first.data=v}
 else if(v||first)node.textContent=v;
}
function cooldown(row,t,u,key,w){
 const side=key==='port'?-1:1,prep=bankOpening(w,u,side);
 const n=u[key],loaded=!prep&&n<.05,lit=!prep&&loadedSide(u,side);
 const label=t+(lit?'焰':'舷')+' ';
 if(row.firstChild.data!==label)row.firstChild.data=label;
 const bar=row.firstElementChild,status=row.lastElementChild,q=u.unlash?.[key];
 const fill=prep?clamp(w.tick/q.at):1-clamp(n/reload(u,side));
 if(bar._fill!==fill){bar.firstElementChild.style.width=fill*100+'%';bar._fill=fill}
 bar.classList.toggle('gold',!loaded);
 status.classList.toggle('good',loaded);
 text(status,prep?(q.target||q.point?'待射':'备炮')+' '+prep.toFixed(1)+'s':loaded?lit?'热 '+Math.ceil(u.hot):'就绪':n.toFixed(1)+'s');
}
function batteryDetail(box,u,w){
 const [roll,port,star]=box.children;
 text(roll.firstElementChild,heading(u.h));
 const speed=logValue(battleKnots(w,u))+' 节';
 if(roll.childNodes[1].data!==speed)roll.childNodes[1].data=speed;
 text(roll.lastElementChild,Math.round(reach(u,-1))+(u.s.starboard?' / '+Math.round(reach(u,1)):'')+' m');
 cooldown(port,'左',u,'port',w);
 cooldown(star,'右',u,'star',w);
}
function updateFocus(d,u){
 const w=d.w,t=d.target,c=document.querySelector('.targetBox');
 if(!t||!spotted(w,t)||!u){html(c,'');return}
 const closeButton=c.querySelector('[data-act="b:clear"]');
 if(closeButton&&closeButton.matches(':active')&&c.firstElementChild.dataset.level===intelLevel(w,t))return;
 html(c,focusContent(w,u,t,d.frames?.time));
}
export function focusContent(w,u,t,time){
 const level=intelLevel(w,t),note=watchNote(w,t,u,level);
 if(!note||!u||!t?.team||t.disabled)return '';
 const side=sideOf(u,t),window=w.rules>=13?(located(level)?pointWindow(w,u,t):{error:'只见舰影'}):gunWindow(w,u,t,side),err=window.error;
 const prep=bankOpening(w,u,side);
 const text=err==='射界外'&&located(level)?bankTurn(u,t)+'入射界':publicMessage(w,err)||
  (prep?w.rules>=13?'可预定落点':'可预令 · '+prep.toFixed(1)+' 秒后校射':window.ready+'/'+window.total+' 门可射');
 const g=deviceSolution(w,u,t),threat=enemyMount(w,t,u);
 const known=level==='identified',imminent=known&&canBoard(t);
 const subject=known?typeName(t)+' · '+t.s.role:note.order;
 return `<div class="panel" data-level="${level}">
 <div class="row"><span class="tag bad">${note.tag}</span>${I('clear','x','取消目标')}</div>
 <div class="targetName hflex"><div class="grow"><h3>${esc(note.title)}</h3><small>${esc(subject)}</small></div>${located(level)?pic(t.type):ico('eye',26)}</div>
 ${row(watchRange(w,u,t,level),note.hull)}
 <div class="targetFiring">${row('Q '+(located(level)?side<0?'左舷':'右舷':'舷炮'),esc(text),err?'':'good')}
 ${rangingHTML(w,u,w.rules>=13?null:t,time)}
 ${g.offensive||g.support||g.action?row('G '+esc(g.name),esc(g.status),g.risk?'bad':g.ready?'good':''):''}
 ${threat?`<small class="bad">${esc(threat)}</small>`:''}
 ${known?`<small class="${imminent?'good':'faint'}" data-tip="霰弹可削减船员与士气。接舷时留意友舰停火。">${imminent?keycap('B')+' 接舷 · 友舰慎射':ico('chain',15)+' 接舷未就绪'}</small>`:''}</div>
 </div>`;
}
export function updateHUD(d){
 const {w,a,selection}=d,root=document.querySelector('.fightHud');
 if(!root)return;
 const display=d.photo?'none':'';
 if(root.style.display!==display)root.style.display=display;
 if(d.photo)return;
 const u=d.leader,$=s=>root.querySelector(s);
 const first=active(w,0).length,enemy=active(w,1).filter(t=>spotted(w,t)).length;
 text($('#battleGoal'),withdrawalLine(w)||objective(w)||GOALS[w.goal]);
 const clock=timer(w.goal==='survive'?w.limit-w.time:w.time);
 text($('.battleClock'),clock);
 html($('#weather'),`<span style="transform:rotate(${w.wind+PI-d.view.yaw}rad)">${ico('up',24)}</span><div>${WEATHER_NAME[w.weather]}<small>吹向${cardinal(w.wind)}</small></div>`);
 html($('.controls .iconOnly'),ico(d.paused?'play':'pause',21));
 $('.controls .iconOnly').classList.toggle('active',d.paused);
 const speeds=speedBtns(w);
 root.querySelectorAll('.speedBtn').forEach((el,i)=>el.classList.toggle('active',speeds[i]===d.rate));
 html($('.pauseBanner'),d.paused?`<span>${ico('pause',18)} 战术暂停　${keycap('空格')} 继续　${keycap('Tab')} 掌舵</span>`:'');
 html($('.miniCount'),`<span class="good">我方 ${first}</span><i></i><span class="bad">目击 ${enemy}</span>`);
 for(const q of w.ships.filter(v=>!v.team)){
  const r=$('#unit-'+q.id);
  html(r.querySelector('.unitInfo'),unitLabel(w,q));
  text(r.querySelector('.flagNum'),q.division);r.classList.toggle('on',selection.includes(q.id));r.classList.toggle('lead',selection[0]===q.id);
  if(r.disabled!==q.disabled)r.disabled=q.disabled;
 }
 const str=selection.join()+'|'+[u?.auto,u?.attack,u?.charge?.target,u?.fireAtWill,u?.autoOrders,u?.hold,u?.board,u?.throttle,u?.ammo,u?.kits,u?.smokes,u?.repair>0,d.forms,d.form,d.spacing,d.pointAim].join('/');
 if(str!==d.key){d.key=str;drawOrders(d)}
 if(u){
  batteryDetail($('#batteryDetail'),u,w);
  if(u.mount){
   const q=u.aux,c=u.auxCool,cut=q&&u.mount===1;
   text($('.auxButton b'),cut?'脱缆':REELS[u.mount].badge);
   text($('#auxTime'),cut?'张力 '+percent(q.load):q?u.mount===3?'切索 × '+q.left:'已抛射':c>.001?'整备 '+Math.ceil(c)+' 秒':u.mount===3?'准备妥当':'Shift 右舷');
   $('.auxButton').classList.toggle('ready',cut||c<=.001);
  }
  const whale=caught(w,u),harpoon=u.device==='winch'&&w.cables.find(q=>q.owner===u.id);
  const cut=bargeTime(w,u),glide=canFold(u),brake=canBrake(u);
  text($('.castButton .grow b'),whale?'松开鲸索':brake?'抱闸定向':glide?'折翼备炮':cut?'扯断引线':u.s.trait.action);
  let status=whale?PARTS[whale.part]+' · '+Math.ceil(whale.slack)+' 米':harpoon?(harpoon.phase==='aim'?'抬叉':'出叉')+' · '+(harpoon.side===1?'后舱':'前舱'):brake?(u.turnLeft>0?'右':'左')+'转 '+Math.round(180-Math.abs(u.turnLeft)*180/Math.PI)+'°':glide?'封炮 '+u.effect.toFixed(1)+' 秒':cut?'止损 '+cut.toFixed(1)+' 秒':wound(u)<1?'直航上弦 '+Math.floor(wound(u)*100)+'%':u.cool>0?'冷却 '+Math.ceil(u.cool)+' 秒':u.effect>0?'启动中':u.device==='winch'?'前舱 / Shift 后舱':u.device==='gyro'?'Shift + G 右旋':u.device==='furnace'?'Shift 横扫':u.device==='mirror'?'Shift 右舷':'可发动';
  const solution=deviceSolution(w,u,d.target),risk=solution.risk;
  const ace=$('.reserveAction');
  if(ace){
   const state=reserveState(d);
   ace.disabled=state.used;
   ace.dataset.tip=state.tip;
   ace.classList.toggle('ready',!state.error&&!state.risk);
   ace.classList.toggle('danger',!!state.risk);
   text($('#aceTime'),state.risk?'留意友舰':state.status);
  }
  const guided=solution.turret&&!whale||w.rules>=6&&['swift','gyro'].includes(u.device)&&!brake||
   w.rules>=10&&u.device==='kite'&&underSail(w,u)||w.rules>=12&&u.device==='hive';
  if(guided)status=solution.alternate?'Shift + G 后舱可用':solution.status;
  text($('#castTime'),risk?'慎射 · 有友舰':status);
  $('.castButton').classList.toggle('danger',!!risk);
  $('.castButton').classList.toggle('ready',!risk&&(guided?solution.ready:!!whale||brake||glide||cut>0||u.cool<=.01&&wound(u)>=1));
 }
 updateFocus(d,u);
 const advice=[
  ['先给舰队下令','左键选舰　右键航行<br>F 跟随　M 全图'],
  ['本舰武器',weaponsTip(u,w)],
  ['接舷夺舰','选敌舰 → B 追击并换霰弹<br>友舰停火，掩护登舰队。']
 ];
 const tip=(intelLevel(w,live(w,w.priority))==='identified'?w.tip||'':(w.tip||'').replace(/^精英 · [^　]+　/,''))
  .replace('东侧出口','金色突破线').replace('全速南下','全速突进');
 const brief=[d.showTip,!!d.target,d.advice,u?.id,tip].join('.');
 if(d.brief!==brief){d.brief=brief;$('.infoBrief').innerHTML=d.showTip&&!d.target?`<div class="briefTitle">${ico('info',17)} ${d.advice?advice[d.advice-1][0]:'战术提示'}${B('tip','×','sml ghost push')}</div><p>${d.advice?advice[d.advice-1][1]:esc(tip)}</p><div class="actions">${advice.map(([t],i)=>B('advice:'+(i+1),['起步','射界','俘获'][i],'ghost sml '+(d.advice===i+1?'active':''))).join('')}</div>`:'';
 }
 html($('.warRadio'),watchJournal(w).map(l=>`<div class="${l.team===1?'foe':''}"><time>${timer(l.t)}</time>${esc(l.message)}</div>`).join(''));
 minimap(d);
}
export function minimap(d,levels){
 const {w,view}=d,c=document.getElementById('miniSea')?.getContext('2d');if(!c)return;
 const {visible,gate,course,marks}=watchPlot(w,levels);
 const center=d.leader||live(w,w.flag)||visible.find(p=>!p.t.team)||view.center;
 const {x,z,yaw,sx,sz}=d.mapBounds=chartFrame(center,view.yaw,marks);
 c.save();c.setTransform(2,0,0,2,220,189);
 c.fillStyle='#071f2ce8';c.fillRect(-110,-95,220,190);
 c.lineWidth=.8;c.strokeStyle='#63a7ad33';c.beginPath();
 for(let i=-4;i<=4;i++){c.moveTo(i*24,-95);c.lineTo(i*24,95);c.moveTo(-110,i*24);c.lineTo(110,i*24)}
 c.stroke();
 c.beginPath();c.arc(0,0,70,0,TAU);c.stroke();c.beginPath();c.arc(0,0,32,0,TAU);c.stroke();
 // Use one transform for the ship markers, frustum, gate, reefs and
 // withdrawal route. The range rings are centred on the selected ship.
 c.rotate(PI/2-yaw);c.translate(-x*sx,-z*sz);
 for(const q of w.reefs){c.beginPath();c.fillStyle='#9cb1a078';c.arc(q.x*sx,q.z*sz,q.r*sx,0,TAU);c.fill()}
 if(gate.length){
  const [a,b]=gate;
  c.strokeStyle='#f4cf81';c.lineWidth=2;c.beginPath();
  c.moveTo(a.x*sx,a.z*sz);c.lineTo(b.x*sx,b.z*sz);c.stroke();
  c.beginPath();c.moveTo(w.gate.x*sx+3,w.gate.z*sz-3);c.lineTo(w.gate.x*sx+7,w.gate.z*sz);
  c.lineTo(w.gate.x*sx+3,w.gate.z*sz+3);c.stroke();
 }
 const pts=[[0,0],[view.width,0],[view.width,view.height],[0,view.height]].map(([x,y])=>view.ground(x,y));
 if(pts.every(Boolean)){
  c.beginPath();pts.forEach((p,i)=>c[i?'lineTo':'moveTo'](p.x*sx,p.z*sz));c.closePath();c.fillStyle='#c1dcd211';c.strokeStyle='#a3bcbb9b';c.fill();c.stroke();
 }
 c.strokeStyle='#efd391';c.beginPath();c.arc(view.center.x*sx,view.center.z*sz,3,0,TAU);c.stroke();
 if(course){
  const f=live(w,w.withdrawal.flag);
  if(f){
   c.save();c.strokeStyle='#ffe3a1';c.lineWidth=1.5;c.setLineDash([4,3]);
   c.beginPath();c.moveTo(f.x*sx,f.z*sz);c.lineTo(course.x*sx,course.z*sz);c.stroke();
   c.setLineDash([]);c.beginPath();c.arc(course.x*sx,course.z*sz,5,0,TAU);c.stroke();c.restore();
  }
 }
 for(const {t,x,z,level} of visible){
  c.save();c.translate(x*sx,z*sz);
  if(level==='silhouette'){
   c.beginPath();c.arc(0,0,4.7,0,TAU);c.setLineDash([3,2]);c.strokeStyle='#ffbd90';c.stroke();c.restore();continue;
  }
  c.rotate(t.h);c.fillStyle=t.team?'#ff9477':d.selection.includes(t.id)?'#ffe3a1':'#5edef0';
  c.beginPath();c.moveTo(6,0);c.lineTo(-4,-3);c.lineTo(-2,0);c.lineTo(-4,3);c.closePath();c.fill();
  if(t.id===w.priority&&['flag','capture'].includes(w.goal)){c.strokeStyle='#ffab55';c.beginPath();c.arc(0,0,7,0,TAU);c.stroke()}
  c.restore();
 }
 c.restore();
}
