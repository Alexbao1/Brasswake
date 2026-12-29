// The camera lives in the moving ship's frame. Surveying the hull never
// writes an order, touches the pilot or leaves a permanent north-up view.
import {angle,clamp,D} from '../math.js';

export const QUARTER=29*D;
export const startRange=length=>clamp(length*4.32+39,254,540);
export const nearRange=length=>clamp(length*1.88,117,245);
export const seaPitch=(distance,delta=0)=>clamp(.54+Math.log(distance/320)*.234+delta,.12,1.28);
export const scopeFov=(power,base=67)=>2*Math.atan(Math.tan(base*D*.5)/power)/D;

export function beginOrbit(v,e){
 const chart=v.mode==='chart';
 v.drag={x:e.clientX,y:e.clientY,button:e.button,id:e.pointerId,orbit:chart,
  look:chart?v.sweep??QUARTER:v.look,tilt:chart?v.raise||0:v.tilt,
  canOrder:chart&&e.button!==1&&!e.altKey&&!v.photo,moved:false};
}
export function orbit(v,e){
 const d=v.drag;
 if(!d||e.pointerId!=null&&d.id!=null&&d.id!==e.pointerId)return;
 const dx=e.clientX-d.x,dy=e.clientY-d.y;
 if(!d.moved&&Math.hypot(dx,dy)<5*(v.a.scale||1))return;
 d.moved=true;v.pendingPoint=null;
 const speed=(v.a.options.sensitivity||1)*.0042/(v.scope?.power||1);
 if(d.orbit){
  v.sweep=angle(d.look+dx*speed);
  v.raise=clamp(d.tilt+dy*speed*.78,-.72,.66);
  v.manualZoom=true;
 }else{
  v.look=angle(d.look-dx*speed*(v.a.options.invertLookX?-1:1));
  v.tilt=clamp(d.tilt+dy*speed*(v.a.options.invertLookY?-1:1),-.65,1.06);
 }
}

// Keep a click separate from both drag and double-click. Resolve the
// sea ray on release so movement during the grace period cannot move it.
export function endOrbit(v,e){
 const d=v.drag;
 if(!d||e?.pointerId!=null&&d.id!=null&&d.id!==e.pointerId)return;
 if(e&&!d.glass)orbit(v,e);
 v.drag=null;
 if(!d.canOrder||d.moved||d.glass||!e||v.drill||v.view.cameraMoving||v.instrument||v.panel||v.scope)return;
 const pos=v.view.ground(e.clientX,e.clientY);
 if(!pos)return;
 if(d.button===2){v.pendingPoint=null;v.seaPoint(pos,true);return}
 if(v.pendingPoint&&Math.hypot(d.x-v.pendingPoint.x,d.y-v.pendingPoint.y)<14){
  v.pendingPoint=null;v.resetView();return;
 }
 v.pendingPoint={x:d.x,y:d.y,pos,delay:.28};
}
export function finishClick(v,dt){
 if(!v.pendingPoint)return;
 const q=v.pendingPoint;
 if(v.panel||v.a.modal||v.scope||v.n.report||v.mode!=='chart'||v.instrument||v.photo){v.pendingPoint=null;return}
 q.delay-=dt;
 if(q.delay<=0&&!v.drag){v.pendingPoint=null;v.seaPoint(q.pos,false)}
}

export function dolly(v,d){
 if(!Number.isFinite(d)||!d)return;
 const now=performance.now(),out=d>0,move=clamp(d,-400,400)*(v.a.options.sensitivity||1);
 const min=nearRange(v.friends[0].length);
 v.pendingPoint=null;
 if(v.mode==='chart'){
  if(v.workingView||!v.manualZoom&&v.n.approach?.stage==='helm')v.zoom=v.view.distance;
  v.manualZoom=true;
  const to=v.zoom*Math.exp(move*.00192);
  if(out||to>=min){v.zoom=clamp(to,min,2490);v.rack=0;return}
  v.zoom=min;
 }
 // Require meaningful travel at each detent, absorbing the tiny lingering
 // deltas from a trackpad without making the user wait out a camera move.
 if(now-(v.lastNotch||0)>380||Math.sign(v.rack||0)!==Math.sign(move))v.rack=0;
 v.lastNotch=now;
 v.rack+=move;
 if(Math.abs(v.rack)<54)return;
 v.rack=0;
 const next=v.mode==='chart'?'pilot':v.mode==='pilot'?(out?'chart':'bow'):out?'pilot':'bow';
 if(next===v.mode)return;
 if(next==='chart'){v.zoom=Math.max(min*1.13,min+12);v.manualZoom=true}
 v.changeView(next);
}

export function recenter(v){
 v.pendingPoint=null;v.drag=null;v.rack=0;
 v.look=0;v.tilt=v.scope?-.025:v.mode==='bow'?-.141:-.093;
 v.zoom=startRange(v.friends[0].length);v.manualZoom=false;
 v.sweep=QUARTER;v.raise=0;
}
export function quarterView(v,dt,pan){
 if(pan)v.sweep=angle((v.sweep??QUARTER)+pan*dt*1.4);
 return v.aft+(v.sweep??QUARTER);
}
