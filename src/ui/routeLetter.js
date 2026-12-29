import {heading,clamp} from '../math.js';
import {handChart,sheetOrigin,sheetSource,markOrigin,paperLog,logRange,departureBuoy,gridCross,gridOffset,gridWords,plotCell} from '../game/paperLog.js';
import {paperOffset,paperPoint,mile,fisher,trader,markSlip,logPin} from '../game/openingPassage.js';
import {btn,ico,keycap} from './kit.js';
import {plotSpace,paperPixel,paperUnder,panSheet} from './paperScale.js';
import {logView,ruleGrid,referenceLabels} from './logGrid.js';
import {handCaption} from './paperPosition.js';
import {handPaper} from './plotLetter.js';
import {countGrid,guideCross} from './plotChart.js';

export function logTools(){
 const zoom=(name,label,tip)=>`<button class="btn sml" type="button" data-log-zoom="${name}" data-tip="${tip}" aria-label="${tip}">${label}</button>`;
 return `<output id="scaleReading" aria-live="off"></output><div class="paperTools">${zoom('out','−','缩小一级')+
  zoom('all','全图','查看全海域')+zoom('fit','航段','同时查看锚地、纸位和记号')+
  zoom('near','纸位','放大纸面基准附近')+zoom('in','＋','放大一级')}</div>`;
}
function deltaText(p,base){
 const {east,north}=paperOffset(p,base);
 const legs=[];
 if(east)legs.push((east>0?'东':'西')+Math.abs(east).toFixed(1));
 if(north)legs.push((north>0?'北':'南')+Math.abs(north).toFixed(1));
 return legs.length?'在锚地'+legs.join('、')+' 海里处':'在锚地附近';
}

function invoice(n){
 if(n.plotByHand===true||(n.home??0)!==0||!n.passage||n.passage.port)return null;
 return n.collected?.includes(0)||n.cacheRest?.[0]||n.respite?.[0]||n.won?.includes(0)||n.receipt?
  paperPoint(29.5,19):null;
}
const reading=leg=>leg?heading(leg.course)+' · '+(leg.range/mile).toFixed(1)+' 海里':'已在附近';
export function passagePaper(n,{readOnly=false,oldNote=!!n.passage&&!n.passage.port}={}){
 if(handChart(n))return handPaper(n,readOnly,!!invoice(n));
 const base=departureBuoy(n),{run,radius}=paperLog(n),center=sheetOrigin(n),source=sheetSource(n);
 const clue=oldNote&&base.id===0;
 // The merchant's figures use Whitewhale's zero. A later departure
 // has a different zero and must not inherit those ruler readings.
 const addressed=invoice(n),order=markSlip(n,addressed);
 const searching=clue&&!addressed&&!n.passage?.pin&&!n.survey?.finds?.includes(0)&&
  !(n.job?.kind==='lift'&&n.job.id===0);
 const insert=clue?`<div class="written">
  ${searching?`<p class="fisherLine"><b>渔船口信</b>　${fisher}</p>`:''}
  <details${addressed?' open':''}><summary>${addressed?'赤炉港':'双黄旗'}　·　旧货单背面</summary><p>${trader}</p></details>
  ${addressed&&!readOnly?btn('nav:ink:invoice','按旧单保向　'+reading(order),'sml primary','从纸位量向，不代为避礁',!order,'id="invoiceRun"'):''}
 </div>`:'';
 const row=(axis,name)=>`<section class="ruleRow" data-axis="${axis}"><span>${name}</span>
  ${btn('nav:nudge:'+axis+'-','−','sml',(axis==='e'?'向西':'向南')+' 0.1 海里，Shift 跳 1 海里')}
  <output>—</output>${btn('nav:nudge:'+axis+'+','＋','sml',(axis==='e'?'向东':'向北')+' 0.1 海里，Shift 跳 1 海里')}</section>`;
 const act=readOnly?`<p class="runHint">只读试量，海战结束后再下航令。</p>`:
  btn('nav:ink',keycap('Enter')+'让舵手保向','primary','舵手只守罗经方向，沿途自行避礁、修正和停车',true,'id="inkRun"')+
  `<p class="runHint">${n.anchor==='down'?'保向后仍需起锚。':''}避礁和到港停车由你掌握。</p>`;
 return `<div class="seaMapGrid letterGrid"><div><canvas width="1530" height="1200" id="navMap" class="interactive" data-method="log" aria-label="点图落笔，滚轮缩放，拖动移图，方向键微调记号"></canvas>
  <div class="navLegend">${readOnly?'':'<span>Shift＋左键 标纸位</span><button type="button" data-clear-origin>擦除</button>'}<span>＋　铅笔记号</span><span>┄ 从锚地量距</span><span style="color:#fff7cf">➜ 从纸位量航向</span></div>
 </div><aside class="paperSlip voyageLog">
  ${insert}
  <section class="ruler">
   <b>${ico('home',19)} ${base.name}外锚地起算 <small>海里</small></b>
   ${row('e','→ 东')}${row('n','↑ 北')}
   <div class="logDelta" data-log-delta>纸位　${deltaText(center,base)}</div>
  </section>
  <section class="paperBearing">
   <b>${ico('compass',20)} 理论航向 · 直线里程</b>
   <output id="paperRun" aria-live="polite">点图落笔</output>${act}
  </section>
  <div class="logRecord"><b data-paper-source>${source}</b><span>计程 ${run.toFixed(1)} 海里</span><span>误差约 ${logRange(radius)}</span></div>
 </aside></div>
 <footer><span class="chartKeys" data-tip="点图落笔，方向键细调。按住 Shift 每次移动 1 海里">点图落笔　${keycap('← ↑ ↓ →')} 0.1 海里　${keycap('Shift')} 1 海里</span>
 ${btn('nav:ports','群岛海图')}${btn('nav:close',readOnly?'回到战斗':'回到海面')}</footer>`;
}

// Keep one arrow on the visible stretch, even when close inspection
// puts the buoy, the pin or both outside the viewport.
function visibleArrow(w,h,u,v,dx,dy,length){
 let start=30,end=length-36;
 for(const [anchor,component,span] of [[u,dx,w],[v,dy,h]]){
  if(Math.abs(component)<1e-10){
   if(anchor<36||anchor>span-36)return null;
   continue;
  }
  const a=(36-anchor)/component,b=(span-36-anchor)/component;
  start=Math.max(start,Math.min(a,b));end=Math.min(end,Math.max(a,b));
 }
 return end-start>=66?start+(end-start)*.65:null;
}

function routeInk(ctx,canvas,at,base,origin,p,preview,possible,hand){
 const {width:w,height:h}=canvas,[a,b]=at(base),[u,v]=at(origin);
 const line=(x,y,r,s)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(r,s);ctx.stroke()};
 const [x,y]=at(p),{east:e,north:z}=paperOffset(p,base),tags=[];
 ctx.save();
 ctx.lineWidth=2.3;ctx.strokeStyle='#ffce7799';ctx.setLineDash([15,9]);
 line(a,b,x,b);
 ctx.strokeStyle='#88ead899';ctx.setLineDash([5,8]);line(x,b,x,y);
 ctx.setLineDash([]);
 // Only the proposed bearing starts at the paper estimate. Leave room
 // around both marks, including when they almost coincide.
 const length=Math.hypot(x-u,y-v);
 if(possible&&length>76){
  const dx=(x-u)/length,dy=(y-v)/length;
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();
  ctx.moveTo(u+dx*30,v+dy*30);ctx.lineTo(x-dx*36,y-dy*36);
  const reach=visibleArrow(w,h,u,v,dx,dy,length);
  if(reach!=null){
   const tx=u+dx*reach,ty=v+dy*reach;
   ctx.moveTo(tx-dx*26-dy*16,ty-dy*26+dx*16);
   ctx.lineTo(tx,ty);
   ctx.lineTo(tx-dx*26+dy*16,ty-dy*26-dx*16);
  }
  ctx.strokeStyle='#031e2e';ctx.lineWidth=13;ctx.stroke();
  ctx.strokeStyle='#fff7cf';ctx.lineWidth=7;ctx.stroke();
  ctx.restore();
 }
 // Match the two drafting legs to their readouts, even in monochrome.
 const label=(cx,cy,value,color,flipX,flipY)=>{
  // Prefer the outside of the triangle. A returning course can cross
  // the usual label position, so check the opposite side as well.
  if(possible&&length>76){
   const clearance=(i,j)=>{
    i=clamp(i,78,w-78);j=clamp(j,85,h-40);
    const t=clamp(((i-u)*(x-u)+(j-v)*(y-v))/(length*length),0,1);
    return Math.max(Math.abs(i-u-t*(x-u))-67,Math.abs(j-v-t*(y-v))-25);
   };
   if(clearance(cx,cy)<20&&clearance(flipX,flipY)>clearance(cx,cy)){
    cx=flipX;cy=flipY;
   }
  }
  cx=clamp(cx,78,w-78);cy=clamp(cy,85,h-40);
  tags.push([cx,cy,67,25]);
  ctx.fillStyle='#061c28ef';ctx.fillRect(cx-67,cy-25,134,50);
  ctx.fillStyle=color;ctx.textAlign='center';ctx.font='bold 30px "Microsoft YaHei"';
  if(hand)ctx.fillText(value,cx,cy+11,123);
  else ctx.fillText(value,cx,cy+11);
 };
 // A whole-leg number at the clipped edge would contradict the local
 // grid. The sidebar still gives both figures at every zoom.
 const eastY=y>b?-42:42,northX=x>w-165?-85:85;
 const units=v=>hand?Math.round(Math.abs(v)*mile/plotCell)+' 格':Math.abs(v).toFixed(1);
 if(b>30&&b<h-20&&Math.min(x,a)>=0&&Math.max(x,a)<=w&&Math.abs(x-a)>170)label((a+x)/2,b+eastY,(e<0?'西 ':'东 ')+units(e),'#ffce77',(a+x)/2,b-eastY);
 if(x>20&&x<w-30&&Math.min(y,b)>=0&&Math.max(y,b)<=h&&Math.abs(y-b)>90)label(x+northX,(b+y)/2,(z<0?'南 ':'北 ')+units(z),'#88ead8',x-northX,(b+y)/2);
 ctx.lineWidth=3.4;
 ctx.strokeStyle=preview?'#fff0c0':'#fac47a';ctx.beginPath();ctx.arc(x,y,19,0,2*Math.PI);ctx.stroke();
 line(x-28,y,x+28,y);line(x,y-28,x,y+28);ctx.restore();
 return tags;
}

export function mountRulers(canvas,n,projection,draft=null,onDraft=null,options={}){
 const {draw,first=false,readOnly=false}=options;
 const ctx=canvas.getContext('2d'),base=departureBuoy(n);
 const hand=handChart(n);
 let origin=sheetOrigin(n);
 const {width:w,height:h}=canvas;
 const header=document.getElementById('scaleReading'),run=document.getElementById('paperRun');
 const out=Array.from(document.querySelectorAll('.ruleRow output')),ink=document.getElementById('inkRun');
 const east=document.querySelector('[data-axis="e"] span'),north=document.querySelector('[data-axis="n"] span');
 const sheet=document.createElement('canvas');
 sheet.width=w;sheet.height=h;
 const cache=sheet.getContext('2d');
 const read=p=>logPin(n,p);
 canvas.invoicePin=first?invoice(n):null;
 canvas._ink=read(draft)||canvas.invoicePin;
 const view=draw?logView(canvas,n,canvas._ink,first,readOnly):null;
 const active=()=>options.current?.()!==false&&(!view||view.active());
 const buttons=Array.from(canvas.closest?.('.mapPanel')?.querySelectorAll?.('[data-log-zoom]')??[]);
 let grid,drag=null,discard=false,placing=false;
 const reset=(dx=0,dy=0)=>{
  ctx.clearRect(0,0,w,h);ctx.drawImage(sheet,dx,dy);
 };
 const show=(p,preview=false)=>{
  reset();
  const possible=markSlip(n,p),{at}=projection;
  const tags=p?routeInk(ctx,canvas,at,base,origin,p,preview,possible,hand):[];
  referenceLabels(ctx,canvas,at,base,origin,p,tags,hand);
  const {east:e,north:z}=p?paperOffset(p,base):{east:0,north:0};
  east.textContent=e<0?'← 西':'→ 东';north.textContent=z<0?'↓ 南':'↑ 北';
  out[0].textContent=p?Math.abs(e).toFixed(1):'—';
  out[1].textContent=p?Math.abs(z).toFixed(1):'—';
  const range=possible&&(possible.range<mile*.1?'不足 0.1 海里':(possible.range/mile).toFixed(1)+' 海里');
  const start=hand?(origin===base?'从锚地　':'从手标　'):'从纸位　';
  run.textContent=possible?(preview?'试量　':start)+heading(possible.course)+' · '+range:
   p?(hand?'目标离起点太近':'记号离纸位太近'):hand?(readOnly?'左键试量':'左键标目标'):'点图落笔';
  header.textContent=hand?(placing?'点选纸位':'每 '+grid+' 格标数'):(preview?'试量　':'')+grid+' 海里 / 格';
  if(ink)ink.disabled=!possible||preview||readOnly;
  if(clear&&hand)clear.disabled=readOnly||origin===base;
 };
 const paint=()=>{
  if(view){
   canvas._paper=view.sheet();draw();projection=plotSpace(canvas);
   for(const el of buttons){
    const cmd=el.dataset.logZoom;
    el.disabled=cmd==='in'?view.min():cmd==='out'&&view.full();
   }
  }
  grid=hand?countGrid(ctx,canvas,projection,base):ruleGrid(ctx,canvas,projection,base);
  cache.clearRect(0,0,w,h);cache.drawImage(canvas,0,0);
  show(canvas._ink);
 };
 const toggle=hand&&!readOnly&&canvas.closest?.('.mapPanel')?.querySelector?.('[data-place-origin]');
 const pen=value=>{
  placing=value;
  if(toggle)toggle.setAttribute('aria-pressed',String(value));
  if(canvas.dataset&&hand)canvas.dataset.pen=value?'origin':'target';
 };
 if(toggle)toggle.onclick=()=>{if(active()){pen(!placing);show(canvas._ink)}};
 const setOrigin=p=>{
  if(!active()||readOnly)return;
  pen(false);
  origin=markOrigin(n,p);
  const panel=canvas.closest?.('.mapPanel');
  const caption=panel?.querySelector?.('[data-paper-source]'),delta=panel?.querySelector?.('[data-log-delta]');
  if(caption)caption.textContent=hand?handCaption(n):sheetSource(n);
  if(delta)delta.textContent='纸位　'+deltaText(origin,base);
  const button=panel?.querySelector?.('#invoiceRun'),order=markSlip(n,canvas.invoicePin);
  if(button){button.disabled=!order;button.textContent='按旧单保向　'+reading(order)}
  paint();
 };
 const clear=canvas.closest?.('.mapPanel')?.querySelector?.('[data-clear-origin]');
 if(clear)clear.onclick=()=>setOrigin(null);
 const set=p=>{
  if(!active())return;
  canvas._ink=read(p);
  if(!readOnly||!hand)onDraft?.({...canvas._ink});
  if(view?.reveal(canvas._ink))paint();
  else show(canvas._ink);
 };
 // A printed harbour dot or lighthouse can serve as the second end.
 // Bare water and unnamed land cannot magnetise the pencil to a port.
 const here=e=>read(options.pick?.(e)??paperUnder(canvas,paperPixel(canvas,e)));
 const zoom=(cmd,anchor)=>{
  if(!view||!active()||drag||!view.change(cmd,canvas._ink,anchor))return false;
  paint();return true;
 };
 canvas.logZoom=cmd=>zoom(cmd);
 for(const button of buttons)button.onclick=()=>zoom(button.dataset.logZoom);
 canvas.onwheel=e=>{
  e.preventDefault();e.stopPropagation();
  if(e.deltaY)zoom(e.deltaY>0?'out':'in',paperPixel(canvas,e));
 };
 canvas.onpointerdown=e=>{
  if(!view||!active()||e.button!==0)return;
  discard=false;drag={id:e.pointerId,start:paperPixel(canvas,e),pan:panSheet(canvas,p=>{
   if(active()){view.center(p);paint()}
  })};
  canvas.setPointerCapture?.(e.pointerId);
 };
 canvas.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const [u,v]=paperPixel(canvas,e),dx=u-drag.start[0],dy=v-drag.start[1];
  if(Math.hypot(dx,dy)>8)discard=true;
  if(discard)drag.pan(dx,dy);
 };
 canvas.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const [u,v]=paperPixel(canvas,e),[x,y]=drag.start,{pan}=drag;
  drag=null;
  if(Math.hypot(u-x,v-y)>8)discard=true;
  if(discard)pan(u-x,v-y,true);
 };
 canvas.onpointercancel=()=>{drag?.pan(0,0,true);drag=null;discard=true;show(canvas._ink)};
 // A hover is a preview only on a blank sheet. Once a pin is down the
 // course shown beside Enter must always agree with the course it issues.
 canvas.onmousemove=e=>{
  if(drag||!active())return;
  if(!hand){if(!canvas._ink)show(here(e),true);return}
  const raw=paperUnder(canvas,paperPixel(canvas,e)),p=n.ember?raw:gridCross(n,raw);
  const put=!readOnly&&(e.shiftKey||placing);
  show(canvas._ink);
  guideCross(ctx,canvas,projection.at,p,put);
  header.textContent=(put?'标纸位　':'光标　')+gridWords(gridOffset(n,p));
 };
 canvas.onmouseleave=()=>{if(!drag&&active())show(canvas._ink)};
 canvas.onclick=e=>{
  if(discard||drag){discard=false;return}
  if(!active()||e.button!=null&&e.button!==0)return;
  if(e.shiftKey||placing){setOrigin(paperUnder(canvas,paperPixel(canvas,e)));return}
  set(here(e));
 };
 canvas.nudge=(code,big)=>{
  if(!/^[en][+-]$/.test(code))return;
  const {east,north}=paperOffset(canvas._ink||(hand?origin:base),base);
  const d=(code[1]==='+'?1:-1)*(big?1:.1);
  set(paperPoint(east+(code[0]==='e'?d:0),north+(code[0]==='n'?d:0),base));
 };
 paint();
}
