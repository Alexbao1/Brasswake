import {Vector3} from 'three';
import {noteFlags,bindNoteFlags} from './noteFlags.js';
import {D,angle,clamp,ease,esc,heading} from '../math.js';
import {btn,ico,keycap} from './kit.js';
import {NOTE_LIMIT} from '../game/firstRun.js';
import {skyPosition} from '../game/reckoning.js';
import {deskTools} from '../view/helmCounter.js';

const find=id=>document.getElementById(id);
const corner=new Vector3();
export function projectDesk(shelf,camera,slot,w,h){
 const [x,y,z,width,height]=slot;
 const map=(u,t)=>corner.set(u,t,z).applyMatrix4(shelf.matrixWorld).project(camera);
 const l=map(x-width/2,y+height/2),left=(1+l.x)*w*.5,top=(1-l.y)*h*.5;
 const r=map(x+width/2,y-height/2);
 return {left,top,width:(1+r.x)*w*.5-left,height:(1-r.y)*h*.5-top};
}

export const deskMarkup=()=>`<div id="deckTools" hidden>
 <button class="deskTool" id="reachSpy" data-act="nav:spy" aria-label="拿起望远镜" data-tip="O 望远镜 · 拖动环视，滚轮调倍率"><span>${keycap('O')} 望远镜</span></button>
 <button class="deskTool" id="reachBook" data-act="nav:book" aria-label="打开随船笔记" data-tip="N 纸笔 · 随船保存"><span>${keycap('N')} 纸笔</span></button></div>
 <div id="fieldGlass" hidden>
  <div class="opticalCircle"><div class="scopeCourse"><b id="scopeBearing"></b><small id="scopeRelative"></small></div>
   <i class="rangeHair"></i>
   <div class="scopePower">${btn('nav:lens:less','−','sml','缩小')}<b id="scopeZoom"></b>${btn('nav:lens:more','+','sml','放大')}</div></div>
  ${btn('nav:spy',keycap('O')+' 收镜','ghost','Esc 收起望远镜')}
 </div>`;

export function updateDesk(v){
 const wrap=find('deckTools'),{view,console:desk}=v;
 if(!wrap||!desk?.shelf)return;
 const show=!v.friends?.[0]?.model?.userData?.helmSeat?.walk?.tools&&!v.panel&&!v.photo&&!v.instrument&&!v.scope&&v.mode!=='chart'&&view.cameraPhase>.985&&!view.cameraMoving;
 wrap.hidden=!show;
 if(!show)return;
 const {W,H}=v.a;
 // Sill compensates for near, zoom and camera rotation. At a settled
 // station the two screen boxes depend only on the layout and viewport.
 const key=v.layout.family+' '+W+' '+H;
 if(wrap._key===key)return;
 const slots=deskTools(v.layout);
 for(const k of ['spy','book']){
  const box=projectDesk(desk.shelf,view.camera,slots[k],W,H);
  const button=find(k==='spy'?'reachSpy':'reachBook');
  for(const prop in box)button.style[prop]=box[prop].toFixed(1)+'px';
 }
 wrap._key=key;
}

export function setGlass(v,reportLook=null){
 if(v.scope){
  const {home,report}=v.scope;
  v.scope=null;
  if(v.mode!==home.mode)v.changeView(home.mode,false);
  v.look=home.look;v.tilt=home.tilt;v.gaze=null;v.elevation=null;
  if(report&&v.n.report)v.renderPanel();
 }else{
  const report=!!v.n.report&&Number.isFinite(reportLook);
  if(v.photo||!report&&(v.panel||v.n.report||v.n.job))return;
  const home={mode:v.mode,look:v.look,tilt:v.tilt};
  v.releaseMark();v.resetInput();if(report)v.rate=1;
  v.scope={power:3,target:3,home,report};
  if(report){v.panel='';v.renderPanel()}
  if(v.mode==='chart'){v.changeView('bow',false);v.tilt=-.028}
  else if(Math.abs(v.tilt+.093)<.004||Math.abs(v.tilt+.141)<.004)v.tilt=-.027;
  else v.tilt=clamp(v.tilt,-.3,.34);
  if(report){v.look=reportLook;v.tilt=-.004;v.gaze=null}
  v.elevation=null;
 }
 const root=find('voyage'),pane=find('fieldGlass');
 if(pane)pane.hidden=!v.scope;
 root?.classList.toggle('lookingOut',!!v.scope);
 v.drag=null;v.refresh=0;v.a.audio.play('order',.38);
}

export function glassZoom(v,d){
 const g=v.scope;
 if(!g)return;
 g.target=clamp(g.target*Math.exp(-clamp(d,-500,500)*.00205),2,8);
}

export function sightThrough(v,dt){
 const g=v.scope;if(!g)return;
 if(g.report?!v.n.report:(v.n.report||v.panel||v.convoy.contact||v.convoy.obstructed||v.convoy.bank||
    v.talk?.urgent&&v.clock<v.talkUntil)){
  setGlass(v);
  return;
 }
 g.power=ease(g.power,g.target,13,dt);
 const pane=find('fieldGlass');
 if(!pane)return;
 pane.hidden=false;find('voyage').classList.add('lookingOut');
 const size=Math.round(Math.min(v.a.H*.85,v.a.W*.73));
 if(pane._size!==size){pane.style.setProperty('--lens',size+'px');pane._size=size}
 const set=(id,text)=>{const el=find(id);if(el.textContent!==text)el.textContent=text};
 const rel=angle(v.gaze??v.look);
 set('scopeZoom',g.power.toFixed(1)+'×');
 set('scopeBearing',heading(v.lead.h+rel));
 set('scopeRelative',Math.abs(rel)<1.5*D?'船头':(rel>0?'右':'左')+'舷 '+Math.round(Math.abs(rel)/D)+'°');
}

// Only a clock and the ship's compass can be copied. No true coordinates,
// objective vectors, hidden goods or unobserved contacts enter this page.
export function noteStamp(c){
 const n=c.cruise,l=n.fleet[0],clock=skyPosition(n,l).clock;
 const two=x=>String(x).padStart(2,'0');
 return '第 '+c.day+' 天　'+two(Math.floor(clock))+':'+two(Math.floor((clock%1)*60))+'　船头 '+heading(l.h);
}
export function notePaper(v){
 return `<div class="bookShade"><section class="watchBook" role="dialog" aria-label="随船笔记">
  <header><h2>随船笔记</h2><i>${v.drill?'练习用纸':esc(v.c.company)}</i>${btn('nav:close',ico('x',18),'ghost','收起 · Esc')}</header>
  <textarea id="shipNotebook" maxlength="${NOTE_LIMIT}" spellcheck="false" aria-label="写下你的笔记"></textarea>
  <footer>${btn('nav:stamp','抄下此刻的时间和艏向','sml','在光标处写入船钟和罗盘的读数')}<output id="noteLength"></output>
   ${btn('nav:close','收笔','primary')}</footer>
  ${noteFlags(v)}
 </section></div>`;
}

export function writeNote(v){
 const box=find('shipNotebook');
 if(!box)return;
 bindNoteFlags(box.closest?.('.bookShade'));
 box.value=v.c.notebook||'';
 const ink=()=>{
  v.c.notebook=box.value.slice(0,NOTE_LIMIT);
  find('noteLength').textContent=v.c.notebook.length+' / '+NOTE_LIMIT;
  v.noteDirty=.45;
 };
 box.addEventListener('input',ink);
 box.addEventListener('compositionend',ink);
 find('noteLength').textContent=box.value.length+' / '+NOTE_LIMIT;
 box.focus({preventScroll:true});box.setSelectionRange(box.value.length,box.value.length);
 box.scrollTop=box.scrollHeight;
}
export function stampPage(v){
 const box=find('shipNotebook');
 if(!box)return;
 const from=box.selectionStart,to=box.selectionEnd;
 const text=(from&&box.value[from-1]!=='\n'?'\n':'')+noteStamp(v.c)+'\n';
 if(box.value.length+text.length-to+from>NOTE_LIMIT){v.a.say('这一页写满了。');return}
 box.setRangeText(text,from,to,'end');
 box.focus({preventScroll:true});box.dispatchEvent(new Event('input',{bubbles:true}));
}
export function saveNotes(v,dt=Infinity){
 if(!v.noteDirty)return;
 v.noteDirty-=dt;
 if(v.noteDirty<=0){v.noteDirty=0;v.a.persist()}
}
