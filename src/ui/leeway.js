import {angle,D,heading,clamp} from '../math.js';
import {sheetNames,rigBalance,driftAdvice,readWake,startWatch,setSheet} from '../game/seamanship.js';
import {clothState,propWash,finSpread} from '../game/handling.js';
import {pivotFraction} from '../sim/navalMotion.js';
import {paceReading} from '../game/cruisePace.js';
import {holdCourse} from '../game/pilot.js';
import {btn,ico} from './kit.js';

const node=id=>document.getElementById(id);
const side=d=>Math.abs(d)<.25?'正中':(d<0?'左 ':'右 ')+Math.abs(d)+'°';
const cloth={
 idle:['收帆','M64 22h14v4H64Z'],
 irons:['顶风','M71 21l-4 7 7 6-5 8 8-8-6-6Z'],
 drawing:['吃风','M71 21Q53 50 82 40Q72 34 71 21Z'],
 tight:['过紧','M71 21L68 44l5-2Z'],
 loose:['太松','M71 21Q61 27 67 33T63 43L76 39Q68 33 71 21Z']
};
const tips={
 sail:'飘带顺风，帆形随帆索变化。菱形是帆索实际位置。',
 screw:'低速时短暂进车，趁桨流冲过舵面打舵。',
 living:'X 收力，趁船还在滑行时按 A / D。鳍展得越开，转得越紧，也越费速度。',
 twin:'左轴 1 / 2，右轴 3 / 4。刻度向上为进车，向下为倒车。',
 paddle:'左轮 1 / 2，右轮 3 / 4。刻度向上为正转，向下为反转。',
 vector:'按住 Shift 配合 A / D 横移。刻度显示横推方向和强弱。'
};
function gear(drive){
 switch(drive){
 case 'sail':return `<path id="afterSail" fill="currentColor" stroke="currentColor" stroke-linejoin="round"/>
  <g id="windRibbon" transform="translate(105 32)"><path d="M0 0Q5-5 2-12L0-21 6-18 3-24Q-5-20-2-11Z" fill="currentColor" stroke="none"/><circle r="2" fill="#142929"/></g>`;
 case 'screw':return `<path d="M71 42v23M61 55l20 5m-20 0 20-5" stroke-width="3"/>
  <path id="propJet" d="M65 61l-5 22m17-22 5 22M68 63l-2 16m8-16 2 16" stroke="#96ffed" stroke-linecap="round"/>`;
 case 'living':return `<path d="M71 54l-10 12 10-3 10 3Z" fill="#539c91"/>`+
  [-1,1].map(k=>`<g transform="translate(${71+k*10} 30) scale(${k} 1)"><path class="sideFin" d="M0 0Q8 6 2 25Q-4 17 0 0" fill="#82dac2" stroke-width="1.2"/></g>`).join('');
 case 'vector':return `<path d="M30 31h82M71 24v14M31 26v10m10-8v6m10-6v6m10-6v6m20-6v6m10-6v6m10-6v6m10-8v10" opacity=".65"/>
  <path id="sideJet" d="M71 31h40" stroke="#91ffe5" stroke-width="5"/>`;
 default:return [34,108].map((x,i)=>`<g transform="translate(${x} 37)">
  ${drive==='paddle'?`<path d="M${i?-22:14} -13h8v21h-8Z" fill="#94592f" stroke-dasharray="3 1"/>`:
  `<path d="M${i?-28:28} 7v15m-5-5 10 4m-10 0 10-4"/>`}
  <path d="M0-28v56M-5 0H5m-8-14h6m-7-14h8m-7 42h6m-7 14h8" stroke-width="1.4"/>
  <path class="${i?'starboardBar':'portBar'}" d="M0 0v-28" stroke-width="5" stroke="#95f6db"/>
 </g>`).join('');
 }
}
function showGear(host,o,c){
 const d=o.drive,s=c.info[0],rig=node('driveRig');
 if(host.dataset.drive!==d){
  host.dataset.drive=d;delete host.dataset.cloth;rig.innerHTML=gear(d);
  node('driveReading').dataset.tip=tips[d];
 }
 const set=(key,x)=>host.style.setProperty('--'+key,String(x));
 let label;
 if(d==='sail'){
  const state=clothState(o,c.wind),[name,path]=cloth[state];
  if(host.dataset.cloth!==state){
   host.dataset.cloth=state;node('afterSail').setAttribute('d',path);
  }
  const ribbon=node('windRibbon'),windKnown=Number.isFinite(c.wind);
  ribbon.setAttribute('visibility',windKnown?'visible':'hidden');
  if(windKnown)ribbon.setAttribute('transform',`translate(105 32) rotate(${angle(c.wind-o.h)/D})`);
  label=name;
 }else if(d==='screw'){
  const wash=propWash(o,s);set('wash',wash);
  label=wash>.01?'桨流过舵':'单桨';
 }else if(d==='living'){
  const spread=finSpread(o,s);set('fin',-68*spread+'deg');
  label=spread>.01?'展鳍':'收鳍';
 }else if(d==='vector'){
  const thrust=o.transverse||0;set('jet',thrust);
  label=Math.abs(thrust)<.01?'横推':thrust<0?'← 横推':'横推 →';
 }else{
  // Automatic pivots imply opposed shafts until independent speeds exist.
  const offset=(o.pivot||0)*s.speed*pivotFraction;
  set('port',clamp((o.portShaft??((o.shaft||0)+offset))/s.speed,-1,1));
  set('starboard',clamp((o.starboardShaft??((o.shaft||0)-offset))/s.speed,-1,1));
  label=d==='paddle'?'明轮':'双轴';
 }
 write('driveReading',label);
}
function eye(){
 let marks='';
 for(let i=-5;i<=5;i++){
  const a=i*.135,x=71+91*Math.sin(a),y=24+91*Math.cos(a);
  marks+=`<path d="M${x} ${y}l${-Math.sin(a)*(i%5?6:11)} ${-Math.cos(a)*(i%5?6:11)}"/>`;
 }
 return `<svg viewBox="0 0 142 128" role="img" aria-label="从船尾看尾迹">
  <path d="M71 10v107" stroke="#f7d798" opacity=".63" stroke-dasharray="3 4"/>
  <path d="M14 95Q71 138 128 95" fill="none" stroke="#8b6739"/>
  <g stroke="#bfab7f" stroke-width="1.3">${marks}</g>
  <g id="wakeTrace" stroke="#a7f9ed" stroke-width="1.7">
   <path d="M62 51q-11 21-18 44M80 51q11 21 18 44" fill="none" opacity=".56"/>
   <path d="M64 60q-9 18-13 37M78 60q9 18 13 37" fill="none" opacity=".79"/>
   <path d="M71 53v46l-3 7 3 5 3-5-3-7" fill="#b6fff8"/>
  </g>
  <g stroke="#e8c380" stroke-width="2">
   <path d="M71 4Q51 22 62 55Q71 60 80 55Q91 22 71 4Z" fill="#805434"/>
   <path d="M71 10Q58 23 65 51H77Q84 23 71 10Z" fill="#162d32" stroke-width="1"/>
   <g id="driveRig"></g>
  </g>
  <text x="3" y="86" fill="#ffad88">左</text><text x="126" y="86" fill="#93e5c8">右</text>
 </svg>`;
}
const paceNames={paddle:'轮速',twin:'双轴',screw:'桨速',living:'摆尾',vector:'推力'};
export const paceName=drive=>paceNames[drive]||'动力';
const paceSteps=Array.from({length:17},(_,i)=>20+5*i);
function paceDial(){
 const buttons=paceSteps.map(p=>`<button type="button" data-act="nav:pace:${p}" aria-label="给令 ${p}%" data-tip="给令 ${p}% · ◇ 慢船同向跟航估计">
  ${p%20?'':`<span>${p}</span>`}</button>`).join('');
 return `<div id="paceDial" role="group" aria-label="前进动力微调">
  <div class="paceFace" data-tip="金针是给令，空心菱形是慢船同向跟航的估计位置。"><small id="paceKind"></small><b id="paceOrder"></b></div>
  <div class="paceScale">${buttons}<i id="paceHand" aria-hidden="true" hidden></i><i id="paceLimit" aria-hidden="true" hidden></i></div>
 </div>`;
}
// Marks fall at the centres of the 17 hit areas. An estimate below 20%
// sits outside the first tooth, so it can't look like a 20% order.
function pacePosition(p){
 return ((p-20)/5+.5)*100/paceSteps.length+'%';
}
function showPace(host,drive,{setting,limit,locked}){
 const dial=node('paceDial');if(!dial)return;
 const state=[drive,setting,limit,locked].join('/');
 if(dial._pace===state)return;
 dial._pace=state;
 const valid=p=>Number.isFinite(p)&&p>=0&&p<=100;
 const hand=node('paceHand'),wing=node('paceLimit');
 write('paceKind',paceName(drive));
 write('paceOrder',valid(setting)?Math.round(setting)+'%':'—');
 hand.hidden=!valid(setting)||setting<20;
 if(!hand.hidden)host.style.setProperty('--pace-order',pacePosition(setting));
 wing.hidden=!!locked||!valid(limit);
 if(!wing.hidden){
  wing.dataset.below=String(limit<20);
  host.style.setProperty('--pace-limit',limit<20?'0%':pacePosition(limit));
 }
 const buttons=host.querySelectorAll('#paceDial button');
 for(const el of buttons){
  const p=Number(el.dataset.act.split(':').at(-1)),pressed=String(p===setting);
  if(el.disabled!==!!locked)el.disabled=!!locked;
  if(el.getAttribute('aria-pressed')!==pressed)el.setAttribute('aria-pressed',pressed);
 }
}
export function leewayBoard(sail){
 return `<aside id="waterWatch" hidden aria-label="看尾迹">
 <header>${ico('wind',20)}<b>${sail?'帆与舵':'舵与水流'}</b><span id="driveReading"></span>${btn('nav:water','×','ghost','收起 · P')}</header>
 <div class="wakeScale">${eye()}<div>
   <small>尾迹</small><b id="wakeAngle"></b>
   <small>${sail?'船头偏势':'转向'}</small><b id="helmPull"></b>
 </div></div>
 ${sail?`<div class="sheetStop" role="group" aria-label="调帆">${sheetNames.map((q,i)=>btn('nav:sheet:'+(i-1),q,'sml ghost',
  ['收紧后帆，船头更容易转向来风处','回到通常的帆角','松后帆，减轻迎风偏转','再松一格，船头可能往下风偏'][i])).join('')}</div><i class="sheetRule"></i>`:paceDial()}
 <div id="currentSet" data-tip="两次测位的差值包含风和水的合力。别再把尾迹偏角加一遍。"></div>
 <div class="waterRuler">
  ${btn('nav:markCourse',ico('compass',20),'ghost','以当前船头为准线')}
  <span id="trialCourse"></span>
  ${btn('nav:trimCourse:left','−','ghost','保向往左 1° · 逗号 · 按住 Shift 调 5°')}
  ${btn('nav:trimCourse:right','＋','ghost','保向往右 1° · 句号 · 按住 Shift 调 5°')}
 </div></aside>`;
}
const trimLocked=n=>!!(n.path.length||n.job||n.approach?.stage==='pilot'||n.split);
export function commandWatch(v,key,param,event){
 if(key==='water'){
  if(v.waterWatch)v.waterWatch=null;
  else {v.releaseMark();startWatch(v)}
  v.a.audio.play('order',.26);
 }else if(!v.waterWatch)return;
 else if(key==='sheet'){
  if(setSheet(v.lead,Number(param))){
   v.a.audio.play('canvas',.57);v.a.persist();
  }
 }else if(key==='markCourse'){
  v.waterWatch.ref=v.lead.h;v.a.audio.play('order',.3);
 }else if(key==='trimCourse'&&!trimLocked(v.n)){
  const arm=v.n.hold??v.lead.h;
  const course=arm+(param==='left'?-1:1)*(event?.shiftKey?5:1)*D;
  if(v.n.hold==null)holdCourse(v.n,course);
  else v.n.hold=angle(course);
  v.rate=1;v.a.audio.play('order',.36);
 }
 v.refresh=0;showWatch(v);
}
function write(id,value){
 const e=node(id);
 if(e&&e.textContent!==value)e.textContent=value;
}
export function showWatch(v){
 const host=node('waterWatch');if(!host)return;
 const {n,lead:o,waterWatch:q,convoy:c}=v;
 const show=!!q&&!v.panel&&!n.report&&!v.photo&&!v.instrument&&!v.weatherPeek&&!v.focusMark;
 if(host.hidden===show)host.hidden=!show;
 if(!show)return;
 showGear(host,o,c);
 const wake=readWake(c),sail=o.drive==='sail';
 if(!sail)showPace(host,o.drive,paceReading(c));
 const correction=driftAdvice(n,o,q.ref,c.wind);
 const shift=correction?angle(correction.steer-q.ref)/D:wake?wake.stern:null;
 const sideForce=rigBalance(o.canvas||0,Math.sin(c.wind-o.h),o.sheet,c.lastOrder?.seaForce||0);
 const direction=sail&&!o.towing?-sideForce:(o.rudder||0)/D;
 const idle=n.anchor!=='up'||Math.abs(o.speed)<.6;
 write('wakeAngle',wake?side(wake.stern):idle?'—':'未成线');
 write('helmPull',idle?'—':Math.abs(direction)<.125?'平衡':direction<0?'↶ 左偏':'右偏 ↷');
 host.style.setProperty('--trail',clamp(wake?.slip||0,-5,5)*7.7+'deg');
 host.style.setProperty('--wake',wake?'1':'0');
 host.style.setProperty('--sheet',((o.sheet||0)+1)*25+12.5+'%');
 host.style.setProperty('--sweep',((o.trim||0)*(19+7*(o.sheet||0)))+'deg');
 if(sail)for(const el of host.querySelectorAll('.sheetStop button')){
  const checked=+el.dataset.act.split(':').at(-1)===(o.sheetSet||0);
  if(el.getAttribute('aria-pressed')!==String(checked))el.setAttribute('aria-pressed',String(checked));
 }
 const out=node('currentSet');
 const ref=heading(q.ref),aim=shift==null?'—':correction?.stalled?'迎风':heading(q.ref+shift*D);
 const label=correction?'偏移 '+heading(correction.toward)+'　'+correction.knots.toFixed(1)+' 节':wake?'横漂 '+side(wake.slip):'—';
 const html=`<span>${label}</span><b>${ref} → ${aim}</b>`;
 if(html!==out._label){out._label=html;out.innerHTML=html}
 write('trialCourse',n.hold==null?'保向 —':'保向 '+heading(n.hold));
 for(const el of host.querySelectorAll('[data-act^="nav:trimCourse:"]'))el.disabled=trimLocked(n);
}
