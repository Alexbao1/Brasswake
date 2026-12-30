import {dialStamp,ringPrints} from '../../game/polarSight.js';
import {observedLog,annotate} from './mechanism.js';
import {lever} from './controls.js';

const digits=n=>String(n).padStart(2,'0');
export function circleText(a){
 const t=Math.round(Math.abs(a)*3600);
 return (a<0?'−':'')+digits(Math.floor(t/3600))+'° '+digits(Math.floor(t/60)%60)+'′ '+digits(t%60)+'″';
}
function key(id,title,code='',type=''){
 return '<button type="button" data-polar="'+id+'" class="'+type+'"><span>'+title+'</span>'+(code?'<kbd>'+code+'</kbd>':'')+'</button>';
}
const line=(id,desc='')=>'<output data-optic="'+id+'" aria-label="'+desc+'"></output>';
// The tabs are tools, not checkpoint gates. In particular the almanac,
// the index and the loose plates remain accessible with an empty case.
export function mountDial(v,host){
 const q=v.instrument;
 host.innerHTML=`<div class="polGlass">
  <div class="polTop"><div class="polRead">${line('mode')}${line('time','航钟')}</div>
   <div class="polLinks">${key('almanac','历书','B')}${key('atlas','海图','M')}${key('back','收镜','R')}</div></div>
  <div class="polLeft">
   <div class="polRead polBearing">${line('heading','方位')}${key('level','平置','0')}${key('prism','直望','H')}</div>
   <div class="polLinks">${key('power','1×','Z')}${key('seat','退镜','V')}</div>
   ${key('coast','岸灯')}${key('pause','暂停','空格')}
  </div>
  <div class="polRight"><div class="polSupply">${line('count','镜匣')}${key('film','装膜','G')}${key('expose','开闸','↵','polGold')}</div>
   <div class="polTurn">${key('before','‹','[')}${line('index','留影')}${key('after','›',']')}</div>
   ${key('ink','记角')}${key('toggle','读片','T')}${key('live','观星')}
  </div>
  <div class="polBase"><div class="polRead">
   ${line('label')}${line('angle','角度')}</div>
   <div class="polDrive">${key('smaller','−',',')}${key('degree','度')}${key('minute','分')}${key('second','秒')}${key('larger','+','.')}</div>
  </div>${line('flash')}
  <div class="polBlink"></div>
 </div>`;
 const node=host.firstElementChild;
 if(!node?.querySelectorAll)return;
 const labels={},knobs={};
 for(const e of node.querySelectorAll('[data-optic]'))labels[e.dataset.optic]=e;
 for(const e of node.querySelectorAll('[data-polar]'))knobs[e.dataset.polar]=e;
 q.display={node,labels,knobs};
 node.addEventListener('pointerdown',e=>{if(e.target.closest('[data-polar]'))e.preventDefault()});
 node.addEventListener('click',e=>{
  const button=e.target.closest('[data-polar]');
  if(button&&q===v.instrument&&!v.a.modal){
   e.stopPropagation();lever(v,button.dataset.polar,e.shiftKey);
   if(q===v.instrument)syncDial(v,q);
  }
 });
 node.addEventListener('wheel',e=>{
  if(!e.target.closest('.polBase')||v.a.modal)return;
  e.preventDefault();
  if(e.deltaY)lever(v,e.deltaY<0?'larger':'smaller',e.shiftKey);
 },{passive:false});
 syncDial(v,q);
}
const write=(el,text)=>{if(el.textContent!==text)el.textContent=text};
const show=(el,yes)=>{if(el.hidden===!!yes)el.hidden=!yes};
export function syncDial(v,q){
 const d=q.display;
 if(!d)return;
 const {node,knobs:b,labels:l}=d,ink=q.mode==='plate',live=q.mode==='sight';
 const log=observedLog(v),items=ringPrints({ember:log}),i=items.indexOf(q.plate);
 if(q.mode!==node.dataset.view)node.dataset.view=q.mode;
 const text=(key,s)=>write(b[key].firstElementChild,s);
 write(l.mode,q.bench?'甲板座架':live?'六分仪':ink?'读片镜':'灼片');
 write(l.time,dialStamp(q.clock??0));
 write(l.heading,'方位 '+(Math.round((q.yaw??0)*10)%3600/10).toFixed(1).padStart(5,'0')+'°');
 text('prism',['直望','右折 90°','反望','左折 90°'][q.prism/90]);
 show(b.coast,!v.tactical&&live&&!!q.coast);
 show(b.pause,!v.tactical);
 text('pause',v.paused?'继续':'暂停');
 text('power',q.zoom+'×');text('seat',q.bench?'贴镜':'退镜');
 show(b.power,!q.bench&&q.mode!=='glow');
 show(b.seat,live&&!!q.tool);
 show(b.level.parentNode,live);
 show(l.count.parentNode,live);
 write(l.count,'烬膜　'+log.left+' / 3');
 text('film',q.loaded?'卸膜':'装膜');
 b.film.disabled=!log.left&&!q.loaded;
 b.expose.disabled=!q.loaded||q.film<1||q.bench||!q.ready;
 show(b.toggle,!!items.length);text('toggle',ink?'观星':'读片');
 show(b.live,q.mode==='glow');
 show(l.index.parentNode,ink&&items.length>1);
 show(b.ink,ink);
 write(l.index,(i+1)+' / '+items.length);
 if(ink)text('ink',q.dirty||q.plate?.thread==null?'记角':'已记');
 write(l.label,ink?'环向 Q':'星高 H');
 write(l.angle,circleText(ink?Math.round(q.thread*3600)%1296000/3600:q.plate?.alt??q.alt));
 for(const [i,k] of ['degree','minute','second'].entries()){
  const pressed=String(q.step===i);
  if(b[k].getAttribute('aria-pressed')!==pressed)b[k].setAttribute('aria-pressed',pressed);
 }
 write(l.flash,q.t<q.until?q.msg:'');
 // Mask only the instant at which the physical eyecup fills the frame.
 if(!q.reduced){
  const f=q.mount<1?Math.max(0,(q.mount-.77)/.23):0;
  if(q.mount<1)q.blink=f;
  else if(q.blink>0)q.blink=Math.max(0,q.blink-.11);
  node.lastElementChild.style.opacity=String(q.blink||0);
 }
 if(q.dirty&&!q.held.size&&!v.drag){
  if(q.lastHair!==q.thread){q.changedAt=q.t;q.lastHair=q.thread}
  else if(q.t-q.changedAt>.5)annotate(v,q);
 }
}
export function drawPolar(v,q){
 if(q.ready){
  const provider=v.a.meridian;
  if(!q.layers&&provider)q.layers=provider.layers(v.view);
  q.layers?.draw(q);
  if(q.mode==='sight'){
   const out=q.presented??={};
   out.az=v.lead.h+q.az;out.pitch=q.pitch;out.alt=q.alt;out.focus=q.focus;
  }
 }
 syncDial(v,q);
}
export function removePolar(v,q){
 if(!q?.polar)return;
 annotate(v,q);
 q.layers?.dispose();q.layers=null;
 q.display=null;
}
