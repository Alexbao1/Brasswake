import {hasCabin} from '../view/helmFittings.js';
import {DeckSteps} from './deckSteps.js';
import {fittingAt} from './walkFocus.js';
import {takeHelm} from './cruisePace.js';
import {lessonLocksHelm} from './firstSail.js';

function helmOf(v){return v.friends?.[0]?.model?.userData?.helmSeat}
function clearWatch(v){
 const {n,convoy:q}=v;
 return !(n.report||q.forced!=null||q.threat||q.handover||n.job||n.approach?.stage==='helm'||
  v.drill||v.panel||v.photo||v.instrument||v.scope||v.review||v.waterWatch||v.openDeck||v.weatherPeek||
  v.c.battle||lessonLocksHelm(v));
}
export function canWalk(v){return !!helmOf(v)?.walk&&clearWatch(v)}
export function beginWalk(v){
 if(!canWalk(v)||v.foot||v.awayStep||v.a.modal)return false;
 takeHelm(v);v.resetInput();v.releaseMark();
 v.vesselHover?.hide();
 v.railReturn=v.leaveWatch?.();
 v.foot=new DeckSteps(helmOf(v),v.mode==='pilot',v.gaze??v.look);
 v.deckFocus='';
 v.view.canvas.style.cursor='grab';v.refresh=0;
 return true;
}
export function returnToShip(v,atWheel=false){
 const seat=v.foot;
 if(!seat||atWheel&&!seat.near)return false;
 v.foot=null;v.deckFocus='';v.resetInput();takeHelm(v);v.refresh=0;
 if(v.railReturn){
  const manual=v.manualZoom;
  v.takeWatch?.(v.railReturn);v.manualZoom=manual;
 }
 v.railReturn=null;
 v.view.canvas.style.cursor=v.mode==='chart'?'crosshair':'grab';
 if(atWheel){
  v.gaze=0;v.elevation=-.093;
  v.changeView('pilot');
  v.a.audio.play('order',.42);
 }
 return true;
}
function focus(v){
 const tool=fittingAt(v.foot,v.friends[0].model);
 v.deckFocus=tool?.key??'';
 return tool;
}
function findWheel(v){
 const w=v.foot;
 if(!hasCabin(w?.walk))return returnToShip(v);
 w.guide=5;
 w.turn(w.near?0:w.course,-.155);
 focus(v);
}
function interact(v,key){
 if(!v.foot||!clearWatch(v)||v.a.modal)return;
 const tool=focus(v);
 if(key&&tool?.key!==key)return;
 if(!tool)return returnToShip(v,true);
 v.useFitting(tool.key);
 if(!v.foot){v.deckFocus='';v.resetInput()}
}
export function walkAction(v,key){
 if(key.startsWith('fit-')){interact(v,key.slice(4));return true}
 if(key==='walk'){
  if(v.foot)findWheel(v);
  else if(!beginWalk(v)&&helmOf(v)?.walk&&!v.panel&&!v.instrument&&!v.scope){
   v.a.say(lessonLocksHelm(v)?'练习中':'暂不可离舵');
  }
  return true;
 }
 if(key==='takeWheel'||key==='backHelm'){
  if(key==='backHelm')findWheel(v);
  else if(v.foot&&!focus(v))returnToShip(v,true);
  return true;
 }
 if(!v.foot)return false;
 if(key==='pause'){v.paused=!v.paused;v.resetInput()}
 // No hidden orders may leak from the helm, including clicks from its
 // previous frame that arrived after leaving the wheel.
 return true;
}

const moveKeys=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
export function walkKeys(v,e){
 const k=e.code;
 if(!v.foot){
  if(k!=='KeyV'||!e.shiftKey||!helmOf(v)?.walk||v.instrument||v.scope||v.panel||v.n.report)return false;
  e.preventDefault();if(!e.repeat)walkAction(v,'walk');
  return true;
 }
 e.preventDefault();
 if(e.repeat)return true;
 if(moveKeys.has(k))v.keys.add(k);
 else if(k==='KeyV'||k==='Escape'){
  if(k==='Escape')v.keys.add(k);
  findWheel(v);
 }
 else if(k==='KeyF')interact(v);
 else if((k==='KeyR'||k==='KeyM')&&v.a.meridian&&v.n.ember&&!e.shiftKey){
  // A shortcut leaves the officer on this exact plank on return.
  v.awayStep=v.foot;v.foot=null;v.deckFocus='';v.resetInput();
  v.action(k==='KeyR'?'sight':'map');
 }
 else if(k==='Space')walkAction(v,'pause');
 return true;
}
export function walkDrag(v,e){
 const w=v.foot,g=v.drag;
 if(!w||!g||g.id!==e.pointerId)return;
 const o=v.a.options,k=(o.sensitivity||1)*.0042;
 w.turn(g.yaw+(e.clientX-g.x)*k*(o.invertLookX?1:-1),g.pitch+(e.clientY-g.y)*k*(o.invertLookY?-1:1));
}

export function stepWalk(v,dt){
 if(!v.foot)return;
 if(!clearWatch(v)||helmOf(v)!==v.foot.seat){returnToShip(v);return}
 const w=v.foot,held=k=>+v.keys.has(k);
 w.rescue=held('Escape')?(w.rescue||0)+Math.min(.1,dt):0;
 if(w.rescue>=2){returnToShip(v);return}
 w.guide=Math.max(0,(w.guide||0)-dt);
 w.turn(w.yaw+dt*(held('ArrowRight')-held('ArrowLeft'))*1.68,w.pitch+dt*(held('ArrowUp')-held('ArrowDown'))*1.16);
 if(!v.paused)w.move(held('KeyW')-held('KeyS'),held('KeyD')-held('KeyA'),dt,
  !!(held('ShiftLeft')||held('ShiftRight')),v.a.options.reduced);
 focus(v);
}

export function onFootView(v){
 const w=v.foot,view=v.view,l=v.lead;
 view.eye={ship:v.friends[0],mode:'foot',localEye:w.eye,look:w.yaw,tilt:w.pitch,fov:71};
 view.center.set(l.x,w.eye[1],l.z);view.distance=16;view.pitch=.06;view.yaw=l.h+Math.PI+w.yaw;
}
export function showDeck(v,root,draw){
 if(!root)return;
 const foot=v.foot;
 const fitted=foot?.walk.tools?.find(t=>t.key===v.deckFocus);
 const physical=!!fitted||hasCabin(foot?.walk);
 const tool=fitted?.key==='glass'&&v.n?.ember?{...fitted,name:v.a?.meridian?'六分仪':'烬镜'}:fitted;
 if(foot&&root.dataset.walk!=='yes')root.dataset.walk='yes';
 if(!foot&&root.dataset.walk)delete root.dataset.walk;
 draw(root,{allowed:!!foot||(!v.awayStep&&canWalk(v)),walking:!!foot,near:foot?.near,metres:foot?.metres,
  physical,guide:foot?.guide,tool,
  bearing:foot?.bearing,aboard:v.mode==='pilot',paused:v.paused});
}
