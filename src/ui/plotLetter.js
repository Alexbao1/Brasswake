import {departureBuoy} from '../game/paperLog.js';
import {btn,ico,keycap} from './kit.js';
import {handCaption,receiptCard} from './paperPosition.js';

// The instrument slip is a read-only transcription. Neither the compass
// controls nor the ordinary destination pencil can enter a position for us.
export function handPaper(n,readOnly,invoice=false){
 const row=(axis,name)=>`<section class="ruleRow" data-axis="${axis}"><span>${name}</span>
  ${btn('nav:nudge:'+axis+'-','−','sml',(axis==='e'?'向西':'向南')+'移目标 0.1 海里')}
  <output>—</output>${btn('nav:nudge:'+axis+'+','＋','sml',(axis==='e'?'向东':'向北')+'移目标 0.1 海里')}</section>`;
 const mode=readOnly?'<span>战时只读　·　可试量距离</span>':
  '<button type="button" data-place-origin aria-pressed="false">标纸位</button><span>Shift＋左键</span><button type="button" data-clear-origin>擦除纸位</button>';
 const run=readOnly?'<p class="runHint">战后可标纸位、下航令。</p>':
  btn('nav:ink',keycap('Enter')+'让舵手保向','primary','只守罗经方向，沿途自行避礁和停车',true,'id="inkRun"')+
  `<p class="runHint">${n.anchor==='down'?'保向后仍需起锚。':''}留意礁石，靠港前自行减速。</p>`;
 return `<div class="seaMapGrid letterGrid ruledLog"><div>
  <canvas width="1530" height="1200" id="navMap" class="interactive" data-method="log" aria-label="${readOnly?'战时只读，移动鼠标试量':'Shift 加左键标纸位，左键标目标'}，拖动移图，滚轮缩放"></canvas>
  <div class="navLegend">${mode}<span data-tip="目标每次移 0.1 海里，等于日志 2 格">＋　左键${readOnly?'试量':'标目标'}</span><span>➜　理论航向</span></div>
 </div><aside class="paperSlip voyageLog">
  ${receiptCard(n,readOnly)}
  ${invoice?'<p class="handOrigin">赤炉港旧单　白鲸湾向东 29.5、向北 19 海里</p>':''}
  <p class="handOrigin" data-paper-source>${handCaption(n)}</p>
  <section class="ruler">
   <b>${ico('home',18)} ${departureBuoy(n).name}外锚地到目标 <small>海里</small></b>
   ${row('e','→ 东')}${row('n','↑ 北')}
  </section>
  <section class="paperBearing">
   <b>${ico('compass',20)} 理论航向 · 直线里程</b>
   <output id="paperRun" aria-live="polite">左键标目标</output>${run}
  </section>
 </aside></div>
 <footer><span class="chartKeys">${readOnly?'试量不改变航次记录':'按格数找交点，Shift＋左键标纸位'}　${keycap('← ↑ ↓ →')} 移目标 0.1 海里</span>
 ${btn('nav:ports','群岛海图')}${btn('nav:close',readOnly?'回到战斗':'回到海面')}</footer>`;
}
