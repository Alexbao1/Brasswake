import {angle,D,heading,clamp} from '../math.js';
import {daylightLine,mile} from '../game/openingPassage.js';
import {dialTime} from '../game/almanac.js';
import {pencil,splitReading} from '../game/sightPlot.js';
import {btn,keycap} from './kit.js';

const get=id=>document.getElementById(id);
const pin=(key,name,t)=>btn('nav:glassPen:'+key,name,'sml',t);
const rule=(y,deg,min)=>{
 const major=y===0;
 const span=major?54:43,unit=major?'°':'′',offset=major?min/60:0;
 let strokes='';
 for(let i=-6;i<=7;i++){
  const x=222+(i-offset)*span;
  if(x<33||x>411)continue;
  const v=major?deg+i:(min+i*6+60)%60;
  if(major&&(v<0||v>90))continue;
  const labelled=major||!(i%2);
  strokes+=`<path d="M${x} 0v${labelled?21:12}" stroke-width="${labelled?2.1:1.3}"/>`;
  if(labelled)strokes+=`<text x="${x}" y="49">${v}${unit}</text>`;
  if(major)for(let j=1;j<10&&x+j*span/10<420;j++)strokes+=`<path d="M${x+j*span/10} 0v${j===5?13:6}"/>`;
 }
 return `<g transform="translate(0 ${y+44})">
 <rect x="16" y="-21" width="412" height="82" rx="11" fill="url(#readBrass)" stroke-width="3"/>
 <path d="M22 0H422" stroke-width="2" />${strokes}
 <path d="M212 -18h20l-10 18Z" fill="#a73b20" stroke="#842610"/>
 <path d="M222 -3V25" stroke="#a73b20" stroke-width="2"/>
 </g>`;
};
function scale(index){
 const [deg,min]=splitReading(index);
 return `<div class="paperInHand brassReading"><b>弧尺 · 度</b>
 <svg viewBox="0 0 444 250" role="img" aria-label="弧尺和鼓轮。上面取指针左边最近的整度，下面读指针正对的分。">
 <defs><linearGradient id="readBrass"><stop stop-color="#775031"/><stop offset=".12" stop-color="#c4985d"/><stop offset=".45" stop-color="#ffe1a5"/><stop offset=".7" stop-color="#efd597"/><stop offset="1" stop-color="#7c593b"/></linearGradient></defs>
 <g stroke="#513620" fill="#2d2116" text-anchor="middle" font-family="Georgia,serif" font-size="21" font-weight="bold">
 ${rule(0,deg,min)}${rule(135,deg,min)}
 </g>
 <text x="222" y="151" text-anchor="middle" fill="#f5db9c" font-size="19">鼓轮 · 分</text>
 </svg></div>`;
}
export function logDial(q){
 const pad=[1,2,3,4,5,6,7,8,9,'erase',0,'clear'].map(k=>pin(k,k==='erase'?'⌫':k==='clear'?'清空':k+'')).join('');
 return scale(q.shot.read)+`<section class="glassBoard logAngle" aria-label="记下读数">
  <header><b>观测簿</b> ${q.line.name}　${dialTime(q.line)}</header>
  <output id="glassDigits" aria-live="polite">__°　__′</output>
  <div class="drumKeys">${pad}</div>
  <p id="glassAdvice" role="status">整度在上，分在下。</p>
  <footer>${btn('nav:sight',keycap('Enter')+'记下','primary')}${btn('nav:foldGlass','收起')}</footer>
 </section>`;
}
export function keyReading(q,k){
 if(k==='clear')q.digits='';
 else if(k==='erase')q.digits=q.digits.slice(0,-1);
 else if(/^\d$/.test(k))q.digits=(q.digits.length>=4?'':q.digits)+k;
 const s=q.digits.padEnd(4,'_');
 get('glassDigits').textContent=s.slice(0,2)+'°　'+s.slice(2)+'′';
 get('glassAdvice').textContent='按 Enter 记下。';
}
const range=(s,r)=>s.fisher?(r/mile).toFixed(1)+' 海里':Math.round(r)+' 米';
export function plotForm(q){
 const s=q.sheet;
 const leg=s.fisher?`<small>白鲸湾外锚地　07:30</small><p>日方位 ${heading(daylightLine)}　向右 11°<br/>渔船看见木箱，约 0.7 海里。</p>`:
 `<small>上一次推算处起笔</small><p>校正　${s.range?heading(s.course)+'　'+range(s,s.range):'在同一格，点圆心'}</p>`;
 return `<div class="paperInHand pencilPaper">
 <canvas class="interactive" id="sightSheet" width="976" height="976" aria-label="以图心为起点，点击或拖动铅笔"></canvas>
 <div>一格 ${range(s,s.tick)}　·　北朝上</div></div>
 <section class="glassBoard fixPlot">
 <header><b>航次日志</b>　${s.fisher?'老许的口信':'校正船位'}</header>
 <div class="fieldLeg">${leg}</div>
 <output id="sightPencil">点图落笔</output>
 <div class="paperNudge">${pin('left','←','左转一度')}${pin('right','→','右转一度')}${pin('up','↑','伸长一格')}${pin('down','↓','缩短一格')}</div>
 <p id="glassAdvice" role="status">左右转笔，上下量距。</p>
 <footer>${btn('nav:sight',keycap('Enter')+'落笔','primary')}${btn('nav:foldGlass','放下')}</footer>
 </section>`;
}
function graph(s,canvas){
 const g=canvas.getContext('2d');
 const gold='#f3d292',ink='#0d2f36';
 g.save();g.setTransform(2,0,0,2,488,488);
 const glow=g.createRadialGradient(0,0,0,0,0,258);
 glow.addColorStop(0,'#16474b');glow.addColorStop(.86,ink);glow.addColorStop(1,'#081b25');
 g.fillStyle=glow;g.fillRect(-244,-244,488,488);
 function line(x,z,u,v,c,width=1){
  g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.moveTo(x,z);g.lineTo(u,v);g.stroke();
 }
 function arc(r,c,width=1){
  g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke();
 }
 function label(x,y,str,color,font=15){
  g.fillStyle=color;g.font='600 '+font+'px Georgia,"Microsoft Yahei"';g.textAlign='center';g.textBaseline='middle';
  g.fillText(str,x,y);
 }
 arc(239,'#ae9460');arc(235,'#716045');arc(205,gold);
 for(let i=1;i<=10;i++)arc(i*20,i%5?'#80bbae56':'#96daca9d',i%5?1:1.6);
 for(let i=0;i<360;i+=1){
  const b=(i-90)*D,x=Math.cos(b),y=Math.sin(b),end=i%5?202:i%30?196:189;
  if(i%30===0){
   line(0,0,x*200,y*200,i%90?'#a8cabe55':'#bbdfbea1');
   label(x*221,y*221,['北','东','南','西'][i/90]||i+'°',i%90?'#f1dfba':gold,i%90?14:18);
  }
  line(x*205,y*205,x*end,y*end,i%5?'#b39558a5':gold);
 }
 for(let i=2;i<10;i+=2)label(-16,20*i,s.fisher?(i/10).toFixed(1):i*s.tick+'','#86d1bb',13);
 if(s.fisher){
  const x=Math.cos(s.zero),y=Math.sin(s.zero);
  g.setLineDash([8,6]);line(0,0,192*x,192*y,gold,2.5);g.setLineDash([]);
  g.beginPath();g.arc(168*x,168*y,7,0,Math.PI*2);g.fillStyle=gold;g.fill();
  for(let j=0;j<8;j++){
   const p=Math.cos(j*Math.PI/4),q=Math.sin(j*Math.PI/4);
   line(168*x+p*10,168*y+q*10,168*x+p*14,168*y+q*14,gold,1.5);
  }
 }
 if(s.made){
  const x=Math.cos(s.h),y=Math.sin(s.h),r=20*s.r/s.tick;
  line(0,0,x*205,y*205,'#c2f6f568',1.6);
  line(0,0,x*r,y*r,'#a2ffec',3.2);
  g.save();g.translate(x*r,y*r);arc(8,'#90f4e3',2);
  line(-12,0,12,0,'#fff');line(0,-12,0,12,'#fff');g.restore();
 }
 g.fillStyle='#fffbd6';g.beginPath();g.arc(0,0,5,0,Math.PI*2);g.fill();
 g.restore();
 const delta=Math.round(angle(s.h-s.zero)/D);
 const prefix=s.fisher?'　'+(delta>=0?'右':'左')+Math.abs(delta)+'°':'';
 get('sightPencil').textContent=s.made?heading(s.h)+prefix+'　'+range(s,s.r):'点图落笔';
}
export function movePencil(q,key,big=false){
 const s=q.sheet;
 const turn=key==='left'?-1:key==='right'?1:0,run=key==='up'?1:key==='down'?-1:0;
 if(!turn&&!run)return;
 pencil(s,s.h+turn*D*(big?5:1),s.r+run*s.tick*(big?5:1));
 graph(s,get('sightSheet'));
 get('glassAdvice').textContent='按 Enter 落笔。';
}
export function mountPencil(s){
 const canvas=get('sightSheet');
 const place=e=>{
  const r=canvas.getBoundingClientRect();
  const x=((e.clientX-r.left)/r.width-.5)*488,y=((e.clientY-r.top)/r.height-.5)*488;
  pencil(s,Math.hypot(x,y)<5?s.h:Math.atan2(y,x),clamp(Math.hypot(x,y)/20,0,10)*s.tick);
  graph(s,canvas);get('glassAdvice').textContent='按 Enter 落笔。';
 };
 canvas.onpointerdown=e=>{
  if(e.button!==0)return;
  e.preventDefault();if(e.isTrusted)canvas.setPointerCapture(e.pointerId);place(e);
 };
 canvas.onpointermove=e=>{if(e.buttons&1)place(e)};
 graph(s,canvas);
}
