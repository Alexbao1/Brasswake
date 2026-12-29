import {departureBuoy} from '../game/paperLog.js';
import {btn,ico,keycap} from './kit.js';
import {handCaption,receiptCard} from './paperPosition.js';

export function rulerRow(axis,label){
 const step=(code,symbol,direction)=>btn('nav:nudge:'+axis+code,symbol,'sml','',false,
  'aria-label="目标向'+direction+' 0.1 海里"');
 return `<section class="ruleRow" data-axis="${axis}"><span>${label}</span>
  ${step('-','−',axis==='e'?'西':'南')}<output>—</output>${step('+','＋',axis==='e'?'东':'北')}</section>`;
}
export function courseOrder(n,readOnly){
 if(readOnly)return '';
 return btn('nav:ink',keycap('Enter')+'保向','primary','',true,'id="inkRun"')+
  `<p class="runHint">${n.anchor==='down'?'已下锚　·　':''}手动避礁　·　手动停车</p>`;
}
export const rulerKeys=()=>keycap('← ↑ ↓ →')+' 0.1 海里　'+keycap('Shift')+' 1 海里';

export const originButtons='<button type="button" data-place-origin aria-pressed="false">标纸位</button><button type="button" data-clear-origin>擦除纸位</button>';
// Paper mode is local to the visible chart. A position mark never issues a course.
export function originPen(canvas,readOnly,current,refresh){
 const toggle=!readOnly&&canvas.closest?.('.mapPanel')?.querySelector?.('[data-place-origin]');
 let placing=false;
 const reset=(value=false)=>{
  placing=value;
  if(toggle)toggle.setAttribute('aria-pressed',String(value));
  if(canvas.dataset)canvas.dataset.pen=value?'origin':'target';
 };
 if(toggle)toggle.onclick=()=>{if(current()){reset(!placing);refresh()}};
 return {get active(){return placing},reset};
}
// The instrument slip is a read-only transcription. Neither the compass
// controls nor the ordinary destination pencil can enter a position for us.
export function handPaper(n,readOnly,invoice=false){
 const mode=readOnly?'':originButtons;
 return `<div class="seaMapGrid letterGrid ruledLog"><div>
  <canvas width="1530" height="1200" id="navMap" class="interactive" data-method="log" aria-label="${readOnly?'战时量图':'航次量图'}"></canvas>
  <div class="navLegend">${mode}<span>＋　${readOnly?'试量':'标目标'}</span><span>➜　理论航向</span></div>
 </div><aside class="paperSlip voyageLog">
  ${receiptCard(n,readOnly)}
  ${invoice?'<p class="handOrigin">赤炉港旧单　白鲸湾向东 29.5、向北 19 海里</p>':''}
  <p class="handOrigin" data-paper-source>${handCaption(n)}</p>
  <section class="ruler">
   <b>${ico('home',18)} ${departureBuoy(n).name}外锚地 → 目标 <small>海里</small></b>
   ${rulerRow('e','→ 东')}${rulerRow('n','↑ 北')}
  </section>
  <section class="paperBearing">
   <b>${ico('compass',20)} 理论航向 · 直线里程</b>
   <output id="paperRun" aria-live="polite">未定目标</output>${courseOrder(n,readOnly)}
  </section>
 </aside></div>
 <footer><span class="chartKeys">${rulerKeys()}</span>
 ${btn('nav:ports','群岛海图')}${btn('nav:close',readOnly?'回到战斗':'回到海面')}</footer>`;
}
