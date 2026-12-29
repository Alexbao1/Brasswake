// Moving the key, wheel or alidade requests an order. The crew still has
// to move the blades, spars and rudder. No hull state is set by the DOM.
import {D,angle,heading,clamp} from '../math.js';
import {windAngle,CLOSE_HAUL,commandName} from '../game/propulsion.js';
import {gearFraction} from '../sim/navalMotion.js';
import {noteWeatherTurn} from './rainWatch.js';

export function rimHeading(x,y,step=1){
 const units=Math.round(Math.atan2(y,x)/D/step);
 return angle(units*step*D);
}
export function powerLever(drive,x,y){
 const t=clamp((Math.atan2(x,-y)/D+72)/144);
 const q=drive==='sail'?100*t:t<.25?(t-.25)*120:(t-.25)*100/.75;
 return Math.round(q*10)/10;
}
export function powerDetent(drive,x,y){
 const a=Math.atan2(x,-y)/D;
 const sail=drive==='sail',gears=sail?[0,1,2,3]:[-1,0,1,2,3];
 let best=Infinity,n=0;
 for(const gear of gears){
  const f=gearFraction(gear),t=sail?f:gear<0?0:.25+f*.75;
  const gap=Math.abs(a-(t*144-72));
  if(gap<best){best=gap;n=gear}
 }
 return n;
}
export function releaseHelm(v){
 v.hand=null;
 const host=v.handNode;
 if(!host)return;
 host.classList.remove('held');v.handNode=null;v.refresh=0;
 const hint=document.getElementById('leverReadout');
 if(hint)hint.hidden=true;
}
export function fitHands(v){
 const root=document.getElementById('voyage'),hint=document.getElementById('leverReadout');
 const command=(kind,value)=>v.action(kind,String(value));
 const feedback=text=>{hint.textContent=text;hint.hidden=false};
 const bind=(part,tip)=>{
  const box=root.querySelector('.bay-'+part);
  const target=part==='rose'?box.querySelector('button'):box;
  target.dataset.tip=tip;
  let skip=false;
  const measure=e=>{
   const r=box.getBoundingClientRect();
   return {x:(e.clientX-r.left-r.width*.5)/(r.width*.5),y:(e.clientY-r.top-r.height*.5)/(r.height*.5)};
  };
  const move=e=>{
   const h=v.hand;
   if(!h||h.part!==part||h.id!==e.pointerId)return;
   const {x,y}=measure(e);
   if(part==='rose'){
    if(Math.hypot(x,y)<.38){h.aim=null;feedback('松手取消');return}
    h.aim=rimHeading(x,y,e.shiftKey?5:1);
    const pinched=v.convoy.sailSpeed&&Math.abs(windAngle(h.aim,v.convoy.wind))<CLOSE_HAUL;
    feedback('保向 '+heading(h.aim)+(pinched?' · 顶风，要换舷':' · 松手下令'));
   }else if(part==='power'){
    // A click selects a marked detent. A drag reads the entire graduated arc.
    if(Math.hypot(x-h.x,y-h.y)>.055)h.slid=true;
    h.gear=y<-.055&&Math.hypot(x,y)>.22?powerDetent(v.lead.drive,x,y):null;
    h.lever=h.slid&&h.gear!=null?powerLever(v.lead.drive,x,y):null;
    const label=v.lead.drive==='sail'?'展帆 ':h.lever<0?'倒车 ':'推进 ';
    feedback(h.gear==null?'拖回刻度，或松手取消':(h.lever!=null?label+Math.abs(h.lever)+'%':commandName(v.lead.drive,h.gear))+' · 松手下令');
   }else{
    const a=Math.atan2(y,x);
    if(part==='wheel'){
     if(h.inside)h.value=clamp((x-h.x)*1.07,-1,1);
     else{
      h.rotation+=angle(a-h.last);
      h.value=clamp(h.rotation/(Math.PI*.65),-1,1);
      h.last=a;
     }
    }else h.value=clamp(x*1.24,-1,1);
    if(Math.abs(h.value)<.04)h.value=0;
    if(h.value){v.paused=false;v.rate=1;v.timer=0}
    const d=Math.abs(Math.round(35*h.value));
    feedback(d?(h.value>0?'右':'左')+'舵 '+d+'° · 松手回正':'正舵 · 左右拖动');
   }
   v.refresh=0;
  };
  target.addEventListener('pointerdown',e=>{
   skip=false;
   if(e.button!==0||!e.isPrimary||v.n.report||v.panel||v.photo||v.a.modal||v.instrument)return;
   const {x,y}=measure(e),d=Math.hypot(x,y);
   if(part==='rose'&&d<.58)return;
   if(part!=='rose'&&(v.n.job||v.n.anchor==='down')){v.a.say(v.lead.drive==='living'?'按 Z 让它游起来。':'先起锚，再动舵和动力。');return}
   e.preventDefault();e.stopPropagation();
   if(part!=='rose'||!v.weatherPeek)v.releaseMark();
   releaseHelm(v);
   target.setPointerCapture(e.pointerId);
   v.handNode=box;box.classList.add('held');
   v.hand={id:e.pointerId,part,inside:d<.43,x,y,rotation:0,last:Math.atan2(y,x),value:0};
   if(part==='rose')skip=true;
   v.a.clearTip();
   move(e);
  });
  target.addEventListener('pointermove',move);
  target.addEventListener('pointerup',e=>{
   const h=v.hand;
   if(h?.part!==part||h.id!==e.pointerId)return;
   move(e);releaseHelm(v);
   if(v.a.modal||v.panel||v.n.report)return;
   if(h.aim!=null){
    command('setHeading',h.aim);
    if(v.weatherPeek)noteWeatherTurn(v);
   }
   if(h.lever!=null)command('lever',h.lever);
   else if(h.gear!=null)command('telegraph',h.gear);
  });
  const clear=e=>{if(v.hand?.id===e.pointerId&&v.hand?.part===part)releaseHelm(v)};
  target.addEventListener('pointercancel',clear);
  target.addEventListener('lostpointercapture',clear);
  if(part==='rose')target.addEventListener('click',e=>{
   if(skip&&e.detail!==0){e.preventDefault();e.stopPropagation()}
   skip=false;
  });
  if(part==='power')target.addEventListener('wheel',e=>{
   if(!e.deltaY||v.instrument||v.a.modal||v.panel||v.photo||v.n.report)return;
   e.preventDefault();e.stopPropagation();
   v.action(e.deltaY<0?'ahead':'astern');
  },{passive:false});
 };
 bind('wheel','按住舵轮转动，松手回舵。按住轮心也能左右拖动。');
 bind('helm','沿舵角表左右拖动，松手回舵。');
 bind('rose','青箭指风吹去的方向，金菱是舵手的目标。拖外圈定向，点中心测位。');
 bind('power',v.lead.drive==='sail'?'沿上弧拖动调帆量，点按或滚轮换挡。':'沿上弧拖动调动力，点按或滚轮换挡。');
}

export function courseIndex(v){
 const dial=document.querySelector('#voyage .courseMark');if(!dial)return;
 const q=v.instrument;
 const value=v.hand?.part==='rose'?v.hand.aim:q?.slip?q.slip.course+q.trim:v.n.hold;
 const attr=value==null?'':String(Math.round(value/D+90));
 if(dial.dataset.angle===attr)return;
 dial.dataset.angle=attr;dial.style.display=attr?'':'none';
 if(attr)dial.setAttribute('transform','rotate('+attr+')');
}
