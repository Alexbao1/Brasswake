import {esc} from '../math.js';
import {berths} from '../game/archipelago.js';
import {approachPier} from '../game/roadstead.js';
import {helmKeys} from '../game/propulsion.js';
import {berthDial,transitDial} from './berthDial.js';
import {drillFeedback,trialBoats} from '../game/pilotDrill.js';
import {group} from '../game/company.js';
import {dialTime} from '../game/almanac.js';
import {skyPosition} from '../game/reckoning.js';
import {btn,ico,keycap,stat} from './kit.js';

const screw='M0 0C-10-3-7-10-3-8Q0-6 0 0C10 3 7 10 3 8Q0 6 0 0C3-10 10-7 8-3Q6 0 0 0C-3 10-10 7-8 3Q-6 0 0 0Z';
const emblems={
 sail:'M20 4v27M17 7Q7 15 5 27l12-2ZM24 10l11 17-11-2ZM4 31q16 7 32 0l-5 5H10Z',
 paddle:'M20 5a15 15 0 1 1-.1 0ZM20 2v36M2 20h36M7 7l26 26M7 33 33 7M20 15a5 5 0 1 1-.1 0Z',
 twin:'M10 5v19M30 5v19',
 screw:'M20 4v11M10 37q10-5 20 0',
 living:'M20 5Q14 15 2 13q4 11 14 13l4 10 4-10q10-2 14-13Q26 15 20 5ZM20 12v13M14 18l-3 1m15-1 3 1',
 vector:'M20 4Q10 11 14 34h12Q30 11 20 4ZM2 20h36M8 14l-6 6 6 6m24-12 6 6-6 6'
};
function trialMark(id){
 if(id==='own')return ico('flag',31);
 const rotors=id==='screw'?[[20,22,1.36]]:id==='twin'?[[10,24,1],[30,24,1]]:[];
 return `<svg class="trialMark" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
  <path d="${emblems[id]}"/>${rotors.map(([x,y,k])=>`<path transform="translate(${x} ${y}) scale(${k})" d="${screw}"/>`).join('')}</svg>`;
}
function boatList(v){
 const current=v.drill===true?'own':v.drill;
 const flagship=v.a?.c&&group(v.a.c)[0];
 const option=(id,{title,tip})=>btn('drill:choose:'+id,
  trialMark(id)+`<span><b>${esc(title)}</b><small>${esc(tip)}</small></span>`+ico(current===id?'check':'next',18),
  '','',false,current===id?'aria-current="true"':'');
 return `<div class="navCurtain solid"><section class="deckPanel pilotExercise">
  <header class="hflex gap">${ico('ship',28)}<h2>试船</h2><span class="sub">从 420 米交舵点重开</span><span class="push"></span>${btn('drill:boats',ico('left',18)+'返回练习','sml')}</header>
  <div class="trialList">${option('own',{title:'当前旗舰',tip:flagship?.name||'使用自己的船'})}${Object.entries(trialBoats).map(([id,boat])=>option(id,boat)).join('')}</div>
 </section></div>`;
}

export function drillCard(v){
 if(v.tryBoats)return boatList(v);
 const {c,n}=v,done=v.conclusion,drive=v.convoy.info[0].drive,sail=drive==='sail';
 const q=approachPier(c,c.at,v.convoy.info[0]);
 const sky=skyPosition(n,v.lead),night=sky.night;
 const {title,text,hint}=done?drillFeedback(c):{
  title:'精靠练习 · '+berths[c.at].name
 };
 return `<div class="navCurtain solid"><section class="deckPanel pilotExercise">
  <header class="hflex gap">${ico('compass',28)}<h2>${esc(title)}</h2><span class="push"></span>${btn('drill:boats',ico('ship',18)+'试船','sml tryBoats','从同一交舵点换船练习')}${ico('clock',19)} ${dialTime(sky)}</header>
  ${done?`<p>${esc(hint||text)}</p>`:''}
  ${done?`<div class="planNums hflex between">
   ${stat('偏离中线',Math.abs(q.x).toFixed(1)+' 米')+stat('离岸',Math.max(0,q.gap).toFixed(1)+' 米')+
   stat('船身夹角',(q.along*180/Math.PI).toFixed(1)+'°')+stat('碰撞',n.impacts+' 次')}</div>`:
  `<div class="drillTips">
   <div class="berthLesson">
    <div><b>对灯示意</b>${transitDial({split:0,word:'对齐'})}<span>${keycap('V')} 船首　${keycap('H')} 对灯</span></div><i aria-hidden="true">›</i>
    <div><b>泊位标准</b>${berthDial({side:q.side,facing:q.facing,gap:6,x:0,along:0,safe:true},q.facing,0,false,true)}<span>${keycap('Z')} 抛锚　${keycap('F')} 带缆</span></div>
   </div>
   <div class="hflex between"><span>${keycap('X')} ${helmKeys(drive).stop}</span><span>${sail?keycap('U')+' 拖离　≤0.8 节':keycap('S')+' 倒车'}</span><span>${keycap('R')} 测位</span></div>
  </div>`}
  <div class="hflex gap drillSky"><strong>天气</strong>${done?'':btn('nav:hourDrill','过一小时','sml','只拨练习船钟。看看星星和云往哪儿走。')}${[['clear','晴天'],['bank','远处雷雨'],['rain','驶入暴雨'],['fog','低雾']].map(([kind,title])=>btn('nav:weatherDrill:'+kind,title,(n.exerciseFront?.stage||'clear')===kind?'aqua sml':'sml')).join('')}</div>
  <p class="sub">练习不计损耗，不写入商会存档</p>
  <footer>${btn('drill:leave','返回港湾')+(done?'':btn('nav:nightDrill',night?'换到白天':'换到夜里','','只变练习时的天色和观测钟，船位、风流都不变'))+btn('drill:start','从交舵点重来',done?'primary':'')+
    (done?'':btn('nav:drillResume',keycap('空格')+'继续掌舵','primary'))}</footer>
 </section></div>`;
}
