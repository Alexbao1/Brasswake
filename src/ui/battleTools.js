// The bridge borrows the forecastle optics, timing, chart and notebook.
// Only the active ship's pose belongs to the battle. The paper and the
// navigator's record are a copy until the player commits a measurement.
import {angle,clamp,D} from '../math.js';
import {battlePaper,enterObservation} from '../game/battleNavigation.js';
import {openGlass,renderGlass,adjustGlass,pointGlass,rewindGlass,shootGlass,penAction,glassKeys,glassAim,drawGlass} from './skyGlass.js';
import {deskMarkup,setGlass,glassZoom,sightThrough,notePaper,writeNote,stampPage,saveNotes} from './watchTools.js';
import {seaMap,mountPlotter,zoomSheet} from './seaChart.js';
import {skyRule} from '../game/skyLines.js';
import {starBoard,mountStarBoard} from './starBoard.js';
import {beginOrbit,orbit,endOrbit} from './freeLook.js';
import {btn,keycap} from './kit.js';
import {releaseGlass} from './skyGlass.js';
import {grasp,pull,settleDial} from './meridianWatch/controls.js';
import {mountPage,isDesk,sheetReady} from './meridianWatch/pages.js';
import {sightValues} from './meridianWatch/mechanism.js';

const by=id=>document.getElementById(id);
const shortcuts={KeyO:'spy',KeyN:'book',KeyR:'sight',KeyM:'map'};
const arrows={ArrowUp:'n+',ArrowDown:'n-',ArrowRight:'e+',ArrowLeft:'e-'};
const shell=()=>`<div id="voyage" class="battleOptics fill">${deskMarkup()}<div id="glassDesk"></div><div id="glassClock"></div></div><div id="navPanel"></div>`;
export class BattleTools {
 constructor(command){
  this.command=command;
  this.mode='';this.sheet=0;this.letter=false;this.ink=null;this.foot=null;
 }
 get active(){return !!this.mode}
 get campaign(){
  const d=this.command;
  return !!(d.w.rules>=10&&d.spec.cruise&&d.w.skyOrigin&&d.w.atSea&&d.a.c?.cruise&&d.a.c.battle);
 }
 canOpen(key){
  const d=this.command;
  return d.bridge&&!d.photo&&!d.finished&&!d.w.outcome&&d.lead&&
   (key==='spy'||this.campaign&&['map','sight','book'].includes(key));
 }
 openMeridian(which,index){
  if(!this.active||!sheetReady(this.desk)||this.command.a.modal)return;
  if(['atlas','almanac','legacy','plate'].includes(which)){
   this.close();
   this.action(which==='plate'?'sight':'map',which,index);
  }
 }
 action(key,which,index){
  const d=this.command;
  if(this.active){
   if(this.mode===key){this.close();return}
   if(!this.canOpen(key))return;
   this.close();
  }
  if(!this.canOpen(key))return;
  const {w,a}=d,chart=this.campaign?battlePaper(a.c,w):null;
  if(!chart&&key!=='spy')return;
  const lead=d.lead,n=chart?.n??{fleet:[lead]};
  d.resetInput();d.closeMap();d.toolMenu=false;d.forms=false;
  this.home={mode:d.mode,look:d.look,tilt:d.tilt,paused:d.paused,ship:lead.id};
  this.mode=key;
  // Looking through the spyglass is live. Paper and horizon sights stop
  // the clock. Returning them never starts a previously paused battle.
  if(key!=='spy')d.paused=true;
  d.refresh=0;
  const tools=this;
  const v=this.desk={
   a,view:d.view,c:a.c,n,lead,tactical:true,convoy:{n,lead,weather:chart?.sky.front||'',cloud:chart?.sky.bank},
   ctx:d.hud.c,look:d.look,tilt:d.tilt,gaze:null,mode:d.mode,rate:1,panel:'',
   friends:[d.view.ships?.get?.(d.leader?.id)],paused:true,
   openMeridian:(page,i)=>this.openMeridian(page,i),
   releaseMark(){},resetInput(){this.drag=null;d.resetInput()},
   changeView(seat){if(d.changeView(seat)!==false){this.mode=d.mode;this.look=d.look;this.tilt=d.tilt}},
   action(k,p,e){tools.navAction(k,p,e)},
   project(p,y){return d.hud.project(p,y)},
   onGlassClose(){tools.close()},
   onSight(){return enterObservation(a.c,w,n)}
  };
  if(key==='map'||key==='book')v.panel=key;
  if(key==='map'&&sheetReady(v)&&which!=='legacy')v.panel=which==='almanac'?'almanac':'atlas';
  this.layout();
  if(!this.host){this.close();return}
  if(key==='sight'){
   openGlass(v,false,which,index);
   if(!v.instrument){this.close();return}
   d.instrument=v.instrument;
   if(d.instrument.polar)glassAim(v,0);
  }else if(key==='spy'){
   setGlass(v);d.scope=v.scope;d.look=v.look;d.tilt=v.tilt;
  }
  this.clock();
 }
 layout(){
  if(!this.active)return;
  const host=this.host=by('battleTools');
  if(!host)return;
  host.closest('.bridgeView')?.classList.add('usingTools');
  this.crossOff?.();this.crossOff=null;
  host.innerHTML=shell();
  const v=this.desk;
  if(this.mode==='book'){
   by('navPanel').innerHTML=notePaper(v);writeNote(v);
  }else if(isDesk(v.panel))this.crossOff=mountPage(v,by('navPanel'),v.panel,()=>this.close());
  else if(this.mode==='map')this.map();
  else if(v.instrument)renderGlass(v);
  else if(v.scope)sightThrough(v,0);
  this.clock();
 }
 clock(){
  const d=this.command,el=by('glassClock');
  if(!el||!['spy','sight'].includes(this.mode))return;
  const text=this.mode==='spy'?(d.paused?'暂停':d.rate+'×'):'测位 · 暂停';
  if(el.dataset.show===text)return;
  el.dataset.show=text;
  el.innerHTML=this.mode==='spy'?btn('nav:scopePause',keycap('空格')+(d.paused?'继续':text),'sml',d.paused?'':'暂停')+
    btn('nav:scopeFire',keycap('Q')+(d.w.rules>=13?' 瞄准':' 开火'),'sml'):text;
 }
 map(){
  this.crossOff?.();this.crossOff=null;
  const v=this.desk,c={...v.c,cruise:v.n};
  if(this.cross){
   const host=by('navPanel');
   host.innerHTML=starBoard(v.n,true);
   this.crossOff=mountStarBoard(host,v.n,skyRule,{readOnly:true,close:()=>this.navAction('close')});
   return;
  }
  by('navPanel').innerHTML=seaMap(c,'course',true,false,null,this.letter,this.foot,false,true);
  const canvas=by('navMap');if(!canvas)return;
  mountPlotter(canvas,c,null,true,this.sheet,()=>{},p=>this.navAction('zoom',p),
   null,this.letter,this.foot,p=>{this.foot=p;this.map()},this.ink,p=>{this.ink=p},false,true);
 }
 navAction(key,p,e={}){
  const d=this.command,v=this.desk;
  if(!this.active||!v)return;
  if(this.cross){
   if(key==='close'||key==='map'||key==='ports'){this.cross=false;this.letter=false;this.map()}
   return;
  }
  if(key==='close'||key==='foldGlass'){this.close();return}
  if(isDesk(v.panel))return;
  if(this.mode==='book'){
   if(key==='stamp')stampPage({...v,c:{...d.a.c,cruise:v.n}});
   return;
  }
  if(this.mode==='map'){
   if(key==='atlas'){this.openMeridian('atlas');return}
   if(key==='cross'&&v.n.ember?.prints?.some(p=>p.pair)){d.resetInput();this.cross=true;this.map();return}
   const map=by('navMap');
   if(key==='zoom'){
    if(this.letter){map?.logZoom?.(p);return}
    const level=zoomSheet(this.sheet,p);
    if(level!==this.sheet){this.sheet=level;this.map()}
   }else if(key==='letter'||key==='ports'){this.letter=key==='letter';this.map()}
   else if(key==='nudge'&&this.letter)map?.nudge?.(p,e.shiftKey);
   return;
  }
  if(this.mode==='spy'){
   if(key==='lens')glassZoom(v,p==='more'?-120:120);
   if(key==='spy')this.close();
   if(key==='scopePause')d.command(['play']);
   if(key==='scopeFire')d.command(['fire']);
   return;
  }
  if(!v.instrument)return;
  switch(key){
  case 'sight':shootGlass(v);if(this.active)d.instrument=v.instrument;break;
  case 'lookGlass':rewindGlass(v);break;
  case 'nextGlass':if(!v.instrument.shot){openGlass(v,true);d.instrument=v.instrument}break;
  case 'glassPen':penAction(v,p,e.shiftKey);break;
  case 'trimGlass':adjustGlass(v,(p==='up'?1:-1)*(e.shiftKey?.2:1));break;
  }
 }
 key(e){
  if(e.altKey||e.ctrlKey||e.metaKey)return false;
  const code=e.code,d=this.command,v=this.desk;
  if(!this.active){
   const cmd=shortcuts[code];
   if(!cmd||e.shiftKey||!this.canOpen(cmd))return false;
   e.preventDefault();if(!e.repeat)this.action(cmd);return true;
  }
  if(this.cross){
   e.preventDefault();if(!e.repeat&&(code==='Escape'||code==='KeyM'))this.navAction('close');return true;
  }
  if(code==='Escape'){e.preventDefault();if(!e.repeat)this.close();return true}
  if(this.mode==='sight'&&glassKeys(v,e))return true;
  if(this.mode==='map'&&this.letter&&arrows[code]){
   e.preventDefault();this.navAction('nudge',arrows[code],e);return true;
  }
  if(this.mode==='map'&&['Equal','Minus','NumpadAdd','NumpadSubtract','Digit0'].includes(code)){
   e.preventDefault();this.navAction('zoom',code==='Digit0'?(this.letter?'fit':'all'):code==='Equal'||code==='NumpadAdd'?'in':'out');return true;
  }
  if(this.mode==='spy'){
   if(code==='Space'||code==='KeyQ'){e.preventDefault();if(!e.repeat)this.navAction(code==='Space'?'scopePause':'scopeFire');return true}
   if(code==='BracketLeft'||code==='BracketRight'){
    e.preventDefault();if(!e.repeat)d.command(['faster',code==='BracketLeft'?'-1':'1']);return true;
   }
   if(arrows[code]){
    e.preventDefault();const step=D*4/v.scope.power;
    v.look=angle(v.look+step*((code==='ArrowRight')-(code==='ArrowLeft')));
    v.tilt=clamp(v.tilt+step*((code==='ArrowUp')-(code==='ArrowDown')),-.55,1.2);
    return true;
   }
  }
  if(shortcuts[code]&&!e.shiftKey){e.preventDefault();if(!e.repeat)this.action(shortcuts[code]);return true}
  // Stop other shortcuts reaching the ship while a paper tool owns focus.
  if(code==='Space'||code==='Enter'||arrows[code])e.preventDefault();
  return true;
 }
 down(e){
  const v=this.desk;
  if(!v||!['spy','sight'].includes(this.mode)||v.view.cameraMoving)return;
  if(v.instrument?.polar){grasp(v,e);return}
  if(e.button===2){this.close();return}
  if(v.scope)beginOrbit(v,e);
  if(v.instrument)v.drag={x:e.clientX,y:e.clientY,glass:true};
 }
 move(e){
  const v=this.desk;
  if(!v?.drag)return;
  if(v.scope){orbit(v,e);return}
  if(!v.instrument)return;
  if(v.instrument.polar){pull(v,e);return}
  const r=v.drag,scale=v.a.scale;
  if(v.instrument.inspect){
   pointGlass(v,(e.clientX-r.x)/scale,(e.clientY-r.y)/scale,e.shiftKey);
   r.x=e.clientX;r.y=e.clientY;
  }else{
   const step=Math.trunc((r.y-e.clientY)/(12*scale));
   if(step){r.y-=step*12*scale;adjustGlass(v,step*(e.shiftKey?.2:1))}
  }
 }
 up(e){
  if(!this.desk?.drag)return;
  if(this.desk.instrument?.polar)settleDial(this.desk);
  else endOrbit(this.desk,e);
 }
 wheel(delta,shift=false){
  const v=this.desk;
  if(v?.scope)glassZoom(v,delta);
  else if(v?.instrument)adjustGlass(v,-Math.sign(delta)*(shift?.2:1));
 }
 update(dt){
  if(!this.active)return;
  const d=this.command,v=this.desk;
  if(!d.bridge||d.finished||d.w.outcome||d.lead?.id!==this.home.ship){this.close();return}
  if(!this.host?.isConnected)this.layout();
  if(this.mode==='book'){saveNotes(v,dt);return}
  if(v.scope){
   d.scope=v.scope;d.look=v.look;d.tilt=v.tilt;
   sightThrough(v,dt);
   this.clock();
  }else if(v.instrument){
   const aim=glassAim(v,dt);if(!aim||!this.active)return;
   if(v.instrument.polar){
    sightValues(v,v.instrument);
    d.look=aim.angle;d.tilt=aim.tilt;drawGlass(v);return;
   }
   const stable=Math.abs(angle(d.look-aim.angle))<.01&&Math.abs(d.tilt-aim.tilt)<.01;
   // Update the camera for the next frame. Never read an image before
   // this frame's physical camera has reached the selected attitude.
   v.gaze=d.look;v.elevation=d.tilt;
   const k=1-Math.exp(-Math.max(0,dt)*9);
   d.look=angle(d.look+angle(aim.angle-d.look)*k);d.tilt+=(aim.tilt-d.tilt)*k;
   const g=v.ctx,scale=d.hud.scale*d.a.scale;
   g.save();g.setTransform(scale,0,0,scale,0,0);drawGlass(v);g.restore();
   if(!stable)v.instrument.ready=false;
  }
 }
 close(){
  if(!this.active)return;
  const d=this.command,mode=this.mode,home=this.home,desk=this.desk;
  this.crossOff?.();this.crossOff=null;this.cross=false;
  this.mode='';
  if(mode==='sight'){releaseGlass(desk);d.view.ocean?.useEmberLens?.(false)}
  if(mode==='book')saveNotes(desk);
  if(mode!=='spy')d.paused=home.paused;
  this.host?.closest('.bridgeView')?.classList.remove('usingTools');
  if(this.host)this.host.replaceChildren();
  d.scope=null;d.instrument=null;d.refresh=0;
  if(d.bridge&&!d.finished&&!d.w.outcome&&home.ship===d.lead?.id){
   if(d.mode!==home.mode)d.changeView(home.mode);
   d.look=home.look;d.tilt=home.tilt;
  }
  d.resetInput();
  this.desk=null;this.host=null;this.home=null;
 }
 destroy(){this.close();this.ink=this.foot=null}
}
