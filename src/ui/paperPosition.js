import {heading,esc} from '../math.js';
import {readAngle} from '../game/skyLines.js';
import {handChart,paperLog,logRange,sheetSource,sheetOrigin,sightReceipt,gridOffset,gridWords} from '../game/paperLog.js';
import {btn,keycap} from './kit.js';
import {pencilCross} from './plotChart.js';

export function handCaption(n){
 const p=sheetOrigin(n);
 return p.kind==='port'?'未标纸位 · 外锚地起算':'手标　'+gridWords(gridOffset(n,p));
}
export function receiptCard(n,readOnly=false){
 if(n.ember){
  const {left,lamp,prints}=n.ember,p=prints.at(-1),polar=p?.kind==='ring';
  const stamp=(p?.combat?'战时':'')+(polar?'灼片':'双角');
  const action=readOnly?'':btn('nav:remeasure',keycap('R')+'测角','sml ghost');
  const lines=polar?
   '<strong>星高 <span>'+readAngle(p.alt)+'</span></strong><strong>环向 <span>'+readAngle(p.thread)+'</span></strong>':
   p?p.pair.map(a=>`<strong>${esc(a.name)} <span>${readAngle(a.alt)}</span></strong>`).join(''):'';
  const paper=(polar?btn('nav:atlas','断瓷海图','sml primary'):'')+
   (prints.some(s=>!!s.pair)?btn('nav:cross',readOnly?'试量交会':'海图交会','sml primary'):'');
  const time=at=>Math.max(0,Math.round((n.time-at)/60));
  const age=at=>time(at)?time(at)+' 分前':'刚才';
  return `<section class="plotReceipt emberSlip">
   <div class="slipTitle"><b>烬膜　${left} / 3</b>${action}${paper}</div>
   ${p?`<div class="slipValues">${lines}</div>`:''}
   ${lamp?`<div class="shoreBearing">${esc(lamp.name)}　${heading(lamp.bearing)}　约 ${Math.round(lamp.range)} 米 <span>${age(lamp.at)}</span></div>`:''}
   <div class="slipFoot">${p?stamp+' · '+age(p.at):'未印片'}　·　0.05 海里 / 格</div>
  </section>`;
 }
 const r=sightReceipt(n);
 const label=r?.combat?'战时测位读数':readOnly?'接战前读数':'测位读数';
 const action=readOnly?'':btn('nav:remeasure',keycap('R')+'测位','sml ghost');
 return `<section class="plotReceipt">
  <div class="slipTitle"><b>${label}</b>${action}</div>
  ${r?`<div class="slipZero">${r.base}外锚地起算<span>误差约 ${r.precision} 米</span></div>
  <div class="slipValues">${gridWords(r).split('　').map(v=>'<strong>'+v+'</strong>').join('')}</div>`:
  '<div class="slipZero">无读数</div>'}
  <div class="slipFoot">0.05 海里 / 格</div>
 </section>`;
}
export function plotNote(n){
 if(handChart(n))return receiptCard(n)+'<p class="handOrigin" data-paper-source>'+handCaption(n)+'</p>';
 const {run,radius}=paperLog(n);
 return `<section class="paperWatch">
  <div><b data-paper-source>${sheetSource(n)}</b>${btn('nav:remeasure',keycap('R')+'测位','sml ghost')}</div>
  <small><span>计程 ${run.toFixed(1)} 海里</span><span>累计误差约 ${logRange(radius)}</span></small>
 </section>`;
}
export function drawPaperMark(ctx,n,at,avoid=[]){
 const p=sheetOrigin(n);
 if(p.kind==='port')return;
 const [x,y]=at(p);
 if(handChart(n)){
  const {width,height}=ctx.canvas;
  if(x<0||x>width||y<0||y>height)return;
  const crowded=avoid.some(([a,b])=>Math.hypot(a-x,b-y)<36);
  ctx.save();ctx.translate(x,y);
  if(crowded)ctx.scale(.75,.75);
  pencilCross(ctx,0,0);ctx.restore();
  // The two inlet lamps are close together. Keep the caption off their
  // printed names. If the sheet is full, keep only the pencil glyph.
  const offsets=[[-80,21],[80,-21],[-70,-47],[70,47],[0,74],[0,-74],[0,116],[0,-116]];
  const slot=offsets.find(([u,v])=>x+u>=61&&x+u<width-61&&y+v>=21&&y+v<height-21&&
   !avoid.some(([a,b,w,h])=>Math.abs(a-x-u)<w+60&&Math.abs(b-y-v)<h+20));
  if(slot){
   ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.font='bold 25px "Microsoft YaHei"';ctx.strokeStyle='#0e2938';ctx.lineWidth=6;
   ctx.fillStyle='#ffdb91';const [u,v]=slot;
   if(!u){
    const side=Math.sign(v);
    ctx.beginPath();ctx.moveTo(x,y+18*side);ctx.lineTo(x,y+v-19*side);ctx.stroke();
    ctx.lineWidth=2;ctx.strokeStyle='#ffd68f';ctx.stroke();
    ctx.lineWidth=6;ctx.strokeStyle='#0e2938';
   }
   ctx.strokeText('手标纸位',x+u,y+v);ctx.fillText('手标纸位',x+u,y+v);ctx.restore();
  }
  return;
 }
 ctx.save();ctx.strokeStyle='#ffdb91';ctx.lineWidth=3;
 ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.stroke();
 ctx.beginPath();ctx.moveTo(x-16,y+16);ctx.lineTo(x+16,y-16);ctx.stroke();
 ctx.font='bold 25px "Microsoft YaHei"';ctx.textAlign='left';
 ctx.lineWidth=6;ctx.strokeStyle='#0e2938';ctx.fillStyle='#ffdb91';
 ctx.strokeText(sheetSource(n),x+19,y-10);ctx.fillText(sheetSource(n),x+19,y-10);ctx.restore();
}
export function rulerStart(ctx,at,point){
 const [x,y]=at(point);
 ctx.save();ctx.translate(x,y);
 ctx.strokeStyle='#73efd0';ctx.lineWidth=3;ctx.setLineDash([]);
 ctx.beginPath();ctx.arc(0,0,13,0,Math.PI*2);ctx.stroke();
 ctx.beginPath();ctx.moveTo(0,-24);ctx.lineTo(0,24);ctx.moveTo(-24,0);ctx.lineTo(24,0);ctx.stroke();
 ctx.font='bold 25px "Microsoft YaHei"';ctx.textAlign='left';ctx.lineWidth=6;ctx.strokeStyle='#102738';ctx.fillStyle='#b3ffed';
 ctx.strokeText('尺脚',22,-17);ctx.fillText('尺脚',22,-17);ctx.restore();
}
