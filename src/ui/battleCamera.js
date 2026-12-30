import {hasCabin} from '../view/helmFittings.js';
import {angle,clamp,PI,coords,xy,ease} from '../math.js';
import {HelmCamera} from '../view/helmCamera.js';
import {Pilothouse} from '../view/pilothouse.js';
import {scopeFov,nearRange,seaPitch,startRange} from './freeLook.js';
import {HELM_PITCH} from './bridgeFraming.js';

// One position in the rate ladder per input, including the fractional speeds.
// Changing the rate during a tactical pause must not issue a play order.
export const battleSpeeds=[.25,.5,1,2,4];
export const nextRate=(rate,dir)=>dir>0?battleSpeeds.find(n=>n>rate)??4:
 battleSpeeds.findLast(n=>n<rate)??.25;
export const physicalWatch=d=>!!(d?.w?.rules>=12&&hasCabin(d.view?.ships?.get?.(d.leader?.id)?.model?.userData?.helmSeat?.walk));
export const nextSeat=(seat,d)=>seat==='pilot'?(physicalWatch(d)?'chart':'bow'):seat==='bow'?'chart':'pilot';
export const seatName=seat=>seat==='pilot'?'驾驶台':seat==='bow'?'船首':'外景';
export const onDeck=d=>!!d.bridge&&(d.mode==='pilot'||d.mode==='bow')&&!d.photo&&!d.wide;
export const observing=d=>!!(d.scope||d.instrument||d.tools?.active);
const turnLimit=1.06;

// On contact the world origin changes. Store the chart focus in the
// flagship's frame, not in either map's absolute coordinates. A target
// order must not turn the camera away from the player's chosen bearing.
export function takeBattleWatch(d,q){
 const leader=d.leader,v=d.view;
 if(!q||!d.bridge||!leader||!d.spec?.cruise||d.a.c?.battle?.record||
    d.w.outcome||d.w.tick>0||!['pilot','bow','chart'].includes(q.mode))return false;
 const u=d.frames?.pose(leader)??leader;
 const number=(x,other)=>Number.isFinite(x)?x:other;
 const distance=clamp(number(q.distance,startRange(u.s.length)),40,2490);
 d.mode=q.mode;d.look=angle(number(q.look,0));d.tilt=number(q.tilt,q.mode==='bow'?-.141:-.093);
 d.sweep=angle(number(q.sweep,0));
 const raise=number(q.raise,0),pitch=number(q.pitch,seaPitch(distance,raise));
 d.watchFrame={id:u.id,distance,pitch,raise,range:q.range,focusHeight:q.focusHeight,
  f:number(q.f,14+Math.min(u.speed,18)-distance*.011*Math.cos(d.sweep)),
  r:number(q.r,-distance*.011*Math.sin(d.sweep))};
 d.opening=null;d.resumeView=null;d.lookHold=0;d.follow=u.id;d.refresh=0;
 d.distance=v.distance=distance;v.pitch=pitch;
 followBattleWatch(d,u,0);
 // The seat is already occupied at sea. Don't fly down from the battle
 // overview again when the renderer mounts the new flagship model.
 d.snapDeck=(onDeck(d)||q.phase>0&&q.phase<1)?q:null;
 updateSeat(d);
 return true;
}
export function followBattleWatch(d,u,dt){
 const frame=d.watchFrame,v=d.view;
 if(!frame||frame.id!==u.id)return false;
 const p=xy(u,frame.f,frame.r);
 v.center.set(p.x,frame.focusHeight??4,p.z);
 v.distance=ease(v.distance,d.distance,13,dt);
 if(v.pitch<.1){
  const arm=v.distance*Math.cos(v.pitch),yaw=u.h+PI+d.sweep;
  const wave=v.ocean?.surface?.height?.(p.x+arm*Math.cos(yaw),p.z+arm*Math.sin(yaw));
  v.center.y=Math.max(v.center.y,(Number.isFinite(wave)?wave:0)+1.9-v.distance*Math.sin(v.pitch));
 }
 v.yaw=u.h+PI+(onDeck(d)?d.look:d.sweep);
 return true;
}
export function leaveBattleWatch(d){
 if(!d.spec?.cruise||!d.bridge||d.photo)return null;
 const leader=d.leader??d.w.ships.find(s=>s.id===d.selection[0]);
 if(!leader)return null;
 const u=d.frames?.pose(leader)??leader,v=d.view,home=d.tools?.home??d;
 const frame=d.watchFrame,mode=home.mode;
 const distance=d.wide?.d??v.distance,pitch=d.wide?.pitch??v.pitch;
 const raise=frame&&distance===frame.distance&&pitch===frame.pitch?frame.raise:pitch-seaPitch(distance);
 return {mode,look:home.look,tilt:home.tilt,raise,distance,pitch,
  ...(frame?.range&&distance===frame.distance?{range:frame.range,focusHeight:v.center.y}:{}),
  sweep:mode==='chart'&&!d.wide?angle(v.yaw-u.h-PI):d.sweep,
  phase:v.cameraPhase??v.helmCamera?.phase??+(mode!=='chart'),station:v.helmCamera?.station,
  ...coords(u,d.wide?.c??v.center)};
}

// Resume an interrupted exterior/deck move on the first actual model
// transform. The shared HelmCamera expresses phase as smoothstep(time).
class BattleSeatCamera extends HelmCamera{
 update(v,now=performance.now()){
  const q=this.crossing;
  if(q){
   this.crossing=null;
   const enter=q.mode!=='chart';
   if((v.eye?.mode??'chart')===q.mode){
    const from=Object.create(v);
    from.eye=enter?null:{mode:q.station==='pilot'?'pilot':'bow',look:q.look,tilt:q.tilt};
    if(enter)from.yaw=this.ship.h+PI+(q.sweep??0);
    super.update(from,now);
    super.update(v,now);
    const phase=enter?q.phase:1-q.phase;
    this.since=now-this.duration*(.5-Math.sin(Math.asin(1-2*phase)/3));
   }
  }
  return super.update(v,now);
 }
}

export function battleSeat(d,mode){
 if(mode==='bow'&&physicalWatch(d))mode='pilot';
 if(!['pilot','bow','chart'].includes(mode))return false;
 if(mode!=='chart'&&(!d.bridge||!d.leader||d.photo||d.w.outcome))return false;
 d.closeMap?.();
 d.snapDeck=false;d.mode=mode;d.look=0;d.tilt=mode==='pilot'?-.093:-.141;
 d.drag=null;d.rack=0;d.opening=null;d.hover=0;d.refresh=0;
 d.hud?.watch?.hide();
 d.view.eye=null;
 return true;
}

// A mount installs a material aperture. Re-use it for later V presses.
// On a transfer of command, the aperture on the old ship closes as well.
export function releaseSeat(d){
 const v=d.view,cam=v.helmCamera;
 if(cam){
  cam.sight.value.set(0,0,0,0);cam.peek.value=0;
  cam.mode=null;cam.phase=cam.booth=cam.open=0;cam.moving=false;cam.cabin=null;
  v.helmCamera=null;
 }
 v.eye=null;
 if(v.pilothouse?.root)v.pilothouse.root.visible=false;
}
export function destroySeats(d){
 releaseSeat(d);
 d.view.pilothouse?.dispose();d.view.pilothouse=null;
 d.seats=null;
}
export function updateSeat(d){
 const v=d.view;
 const seat=(onDeck(d)||d.snapDeck)&&!d.w.outcome&&v.ships?.get(d.leader?.id);
 if(!seat){
  v.eye=null;
  if(v.helmCamera&&(d.a.options.reduced||!v.helmCamera.moving&&v.helmCamera.mode==='chart'||!d.bridge||d.w.outcome))releaseSeat(d);
  return;
 }
 if(!seat.model||!v.camera)return;
 if(v.helmCamera?.ship!==seat){
  releaseSeat(d);
  const seats=d.seats??=new WeakMap();
  let cam=seats.get(seat);
  if(!cam?.ship){
   cam=new BattleSeatCamera();
   cam.mount(seat,v.material);
   // Unlike the voyage, battle may have rendered this ship for minutes
   // before the aperture is installed. Invalidate the cached programs
   // once, on first use, including unshared sails and pennants.
   const seen=new Set();
   seat.model.traverse(o=>{
    const m=o.material;
    if(!m||seen.has(m)||!m.isMeshStandardMaterial&&!m.isShaderMaterial)return;
    seen.add(m);m.needsUpdate=true;
   });
   seats.set(seat,cam);
  }
  v.helmCamera=cam;
  // Start the transfer at the actual orbit, even if V is pressed at rest.
  if(!d.a.options.reduced&&!d.snapDeck)cam.update(v);
 }
 if(d.mode==='pilot')v.pilothouse??=new Pilothouse(v);
 const instrument=!!d.instrument;
 v.eye=d.mode==='chart'?null:{ship:seat,mode:d.mode,look:d.look,tilt:d.tilt,instrument,
  observing:!!d.scope||instrument,fov:d.scope?scopeFov(d.scope.power||1):undefined};
 if(d.a.options.reduced||d.snapDeck){
  const q=d.snapDeck;
  v.helmCamera.crossing=!d.a.options.reduced&&q?.phase>0&&q.phase<1?q:null;
  if(q)v.helmCamera.phase=v.helmCamera.crossing?.phase??+onDeck(d);
  d.snapDeck=false;
  v.helmCamera.mode=null;
  v.helmCamera.moving=false;
 }
}

// Dragging stays in the chosen ship's reference frame. Pointer-up after
// returning over the original pixel is still a drag, never a course order.
export function orbitBattle(d,p){
 const drag=d.drag;
 if(!drag)return false;
 const eye=onDeck(d);
 if(!(drag.button==='helm'||drag.button===1||!drag.area||eye))return false;
 if(!drag.moved&&Math.hypot(p.x-drag.start.x,p.y-drag.start.y)<=6)return false;
 drag.moved=true;d.opening=null;
 const speed=.0042*(d.a.options.sensitivity||1)/(d.scope?.power||1);
 const dx=(p.x-drag.start.x)*speed,dy=(p.y-drag.start.y)*speed;
 if(eye){
  d.look=angle(drag.look-dx*(d.a.options.invertLookX?-1:1));d.tilt=clamp(drag.tilt+dy*(d.a.options.invertLookY?-1:1),-.65,turnLimit);
 }else{
  const v=d.view;
  v.yaw=drag.yaw+dx;
  if(d.bridge&&!d.photo&&!d.wide){
   d.sweep=angle(v.yaw-PI-(d.frames?.pose(d.leader)?.h??d.leader?.h??0));
   d.follow=d.leader?.id||0;
  }
  if(!d.wide)v.pitch=clamp(drag.pitch+dy*.78,d.bridge&&!d.photo?.12:.032,1.555);
 }
 return true;
}
export function resetBearing(d){
 d.watchFrame=null;
 d.sweep=0;d.lookHold=0;d.opening=null;d.look=0;d.rack=0;
 d.tilt=d.scope?-.025:d.mode==='bow'?-.141:-.093;
 d.view.pitch=HELM_PITCH;
}

// The scroll stops match open water. Travel through two distinct stops
// before leaving the bridge, so a trailing touchpad delta is harmless.
export function dollyBattle(d,delta,now=performance.now()){
 if(!Number.isFinite(delta)||!delta)return;
 d.opening=null;d.closeMap();
 const step=clamp(delta,-400,400)*(d.a.options.sensitivity||1);
 if(!d.bridge||d.photo||!d.leader){
  d.distance=clamp(d.distance*Math.exp(step*.00183),78,4450);
  return;
 }
 const minimum=nearRange(d.leader.s.length),out=step>0;
 if(!onDeck(d)){
  const desired=d.distance*Math.exp(step*.00192);
  d.distance=clamp(desired,minimum,2550);
  if(out||desired>=minimum){d.rack=0;return}
 }
 if(now-(d.lastNotch||0)>380||Math.sign(d.rack||0)!==Math.sign(step))d.rack=0;
 d.lastNotch=now;d.rack+=step;
 if(Math.abs(d.rack)<54)return;
 d.rack=0;
 const mode=d.mode==='bow'?(out?'pilot':'bow'):d.mode==='pilot'?(out?'chart':'bow'):'pilot';
 if(mode===d.mode||mode==='bow'&&d.mode==='pilot'&&physicalWatch(d))return;
 if(mode==='chart')d.distance=Math.max(minimum*1.13,minimum+12);
 d.changeView(mode);
}
