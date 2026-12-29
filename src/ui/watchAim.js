// Ocean clicks and battle orders share the pressed water point. Keep it
// independent of both the ship's later motion and the current cursor.
import {beginOrbit,orbit} from './freeLook.js';

const bare=e=>!e.shiftKey&&!e.altKey&&!e.ctrlKey&&!e.metaKey;
const design=(v,e)=>({x:e.clientX/v.a.scale,y:e.clientY/v.a.scale});
export function mayAim(v){
 return !v.a.modal&&!v.n.report&&!v.n.job&&!v.n.patch&&!v.panel&&!v.instrument&&!v.scope&&!v.photo&&
  !v.foot&&!v.awayStep&&!v.review&&!(v.teaching&&v.n.anchor==='down');
}
export function lowerGuns(v){
 if(!v.gunAim)return false;
 v.gunAim=null;v.drag=null;v.openDeck=false;v.refresh=0;
 if(v.view?.canvas)v.view.canvas.style.cursor=v.mode==='chart'?'crosshair':'grab';
 return true;
}
export function chooseGuns(v,side=0){
 if(v.gunAim&&(!side||v.gunAim.side===side)){lowerGuns(v);return}
 if(!mayAim(v))return v.a.say('先回到舵位，等甲板腾出来。');
 v.releaseMark();v.drag=null;v.pendingPoint=null;v.rate=1;v.openDeck=false;v.refresh=0;
 v.gunAim={side};
 if(v.view.canvas)v.view.canvas.style.cursor='crosshair';
}
export function gunPointer(v,e){
 v.gunCursor=design(v,e);
}
export function gunPress(v,e,planAt){
 if(!v.gunAim)return false;
 if(e.button===2||!mayAim(v)){lowerGuns(v);return true}
 gunPointer(v,e);
 beginOrbit(v,e);v.drag.canOrder=false;
 if(e.button===0&&bare(e))v.drag.salvo=planAt(v,v.gunCursor);
 return true;
}
export function gunRelease(v,e,commit){
 if(!v.gunAim)return false;
 const d=v.drag;
 if(!d||!e||d.id!=null&&e.pointerId!=null&&d.id!==e.pointerId)return true;
 orbit(v,e);v.drag=null;
 if(!d.salvo||d.moved||d.button!==0||e.button!==0||!bare(e)||!mayAim(v)||v.view.cameraMoving)return true;
 if(!d.salvo.ready||d.salvo.error)v.a.say(d.salvo.error||'请瞄准海面',true);
 else commit(v,d.salvo);
 return true;
}
export function relativeShot(lead,at){
 return {dx:at.x-lead.x,dz:at.z-lead.z};
}
export function battleShot(leader,offset){
 return {point:{x:leader.x+offset.dx,z:leader.z+offset.dz}};
}
