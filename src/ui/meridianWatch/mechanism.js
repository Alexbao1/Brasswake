import {D,angle,clamp,mod,smooth} from '../../math.js';
import {observePole,inMirror,takeRing,ringPrints,turnHair,deckClock} from '../../game/polarSight.js';
import {expose} from '../../game/emberLens.js';

// The telescope rotates about its pedestal. Its azimuth is relative to
// the deck, while the hair on a developed plate turns about a fixed mark.
const settings=new WeakMap();
export const seatOf=v=>v.friends?.[0]??v.view?.helmCamera?.ship;
const circle=x=>mod(x,360);
const sign=(a,b)=>+!!a-+!!b;
export const stepSize=[1,1/60,1/3600];
export const fineOptics=v=>!!v.c?.ports?.[5]?.built;
export const observedLog=v=>v.tactical?v.a.c.cruise.ember:v.n.ember;
const stands=new WeakMap();
function setBench(tool,state,left){
 if(!tool?.setLens)return;
 const film=state?.mode==='sight'?state.film:+!!(state?.loaded&&left);
 const alt=state?.alt??30;
 if(!Number.isFinite(film))return;
 let entry=stands.get(tool);
 if(!entry){entry={};stands.set(tool,entry)}
 if(entry.film===film&&entry.left===left&&entry.alt===alt)return;
 tool.setLens(film,left,alt);
 entry.film=film;entry.left=left;entry.alt=alt;
}
// Restoration and resupply can both happen while the eyepiece is closed.
export function refreshBench(v){
 if(!v.n?.ember||v.instrument?.polar)return;
 const model=seatOf(v)?.model;
 if(v.benchModel!==model){
  v.benchModel=model;
  v.benchTool=model?.userData?.helmSeat?.walk?.tools?.find(t=>t.key==='glass'&&t.pivot);
 }
 setBench(v.benchTool,settings.get(v.n.ember),v.n.ember.left);
}
export function polarInstrument(v){
 const e=observedLog(v),saved=settings.get(e);
 const tool=seatOf(v)?.model?.userData?.helmSeat?.walk?.tools?.find(t=>t.key==='glass'&&t.pivot);
 return {polar:true,ash:true,inspect:true,mode:'sight',home:{mode:v.mode,look:v.look,tilt:v.tilt,gaze:v.gaze,elevation:v.elevation},
  tool,mount:0,bench:false,loaded:!!(saved?.loaded&&e.left),film:+!!(saved?.loaded&&e.left),glow:0,thread:0,plate:null,rate:0,t:0,ready:false,zoom:1,
  az:saved?.az??tool?.yaw??0,pitch:saved?.pitch??0,alt:saved?.alt??30,prism:saved?.prism??0,
  step:saved?.step??0,held:new Set(),fine:fineOptics(v),dirty:false};
}
export function stowInstrument(v,q){
 if(!q)return;
 const {az,pitch,alt,step,prism,loaded}=q;
 if(observedLog(v))settings.set(observedLog(v),{az,pitch,alt,step,prism,loaded});
 setBench(q.tool,settings.get(observedLog(v)),observedLog(v)?.left??0);
 if(q.tool?.bench)q.tool.bench.visible=true;
 if(q.tool?.head)q.tool.head.rotation.y=0;
 if(v.view.sextant===q)v.view.sextant=null;
 q.held.clear();
}
export function changeLens(q){
 if(q.mode==='glow')return;
 q.zoom=q.zoom===1?4:q.zoom===4?16:1;
}
export function sightValues(v,q,sky){
 const f=v.convoy,star=observePole(v.n,f.weather,f.cloud??null,q.fine,sky);
 q.star=star;q.light=star.light;
 q.focus=24/q.zoom;
 q.yaw=circle((v.lead.h+q.az)/D+90);
 q.visible=star.visible;
 q.fog=f.weather==='fog'?1:f.weather==='wind'?.79:clamp(star.depth*.2);
 q.clock=q.plate?.clock??star.clock;
 q.ring=q.plate?.ring??star.ring;
 q.starH=star.height;
 // Both beams share the same small residual roll after the gimbals.
 const model=seatOf(v)?.model;
 q.roll=q.reduced?0:clamp(((model?.rotation?.x||0)*Math.cos(q.az)+(model?.rotation?.z||0)*Math.sin(q.az))*.04/D,-.46,.46);
 return star;
}
export function aimPolar(v,q,dt){
 const s=q.held,slow=s.has('ShiftLeft')||s.has('ShiftRight'),rate=dt*(slow?.06:1);
 const rotate=sign(s.has('ArrowRight')||s.has('KeyD'),s.has('ArrowLeft')||s.has('KeyA'));
 const elevate=sign(s.has('ArrowUp')||s.has('KeyW'),s.has('ArrowDown')||s.has('KeyS'));
 q.t+=dt;
 q.reduced=!!v.a.options?.reduced;
 if(q.mode==='sight'){
  q.az=angle(q.az+rotate*rate*1.06/q.zoom);
  q.pitch=clamp(q.pitch+elevate*rate*22/q.zoom,-18,78);
 }else if(q.mode==='plate'&&rotate)adjustDial(q,-rate*rotate*48/q.zoom);
 const signed=sign(s.has('Period'),s.has('Comma'));
 if(signed&&(q.holdTime+=dt)>.27)adjustDial(q,signed*Math.min(dt,.06)*stepSize[q.finePress?2:q.step]*18);
 const approach=(x,b,s)=>x+clamp(b-x,-s,s);
 const lens=q.mode==='sight'?+q.loaded:1;
 q.film=q.reduced?lens:approach(q.film,lens,dt*2.85);
 q.glow=q.mode==='glow'?(q.reduced?1:clamp(q.glow+dt*1.73)):0;
 // Pull back to the real mounting at any time. No observation state
 // depends on the animation having reached a particular position.
 const open=!q.bench;
 if((q.initialised&&!v.view.cameraMoving)||!open||q.reduced){
  q.mount=q.reduced?+open:approach(q.mount,+open,dt*2.1);
 }
 if(q.tool?.bench)q.tool.bench.visible=q.mount<1;
 if(q.tool?.head)q.tool.head.rotation.y=-(q.az-q.tool.yaw);
 if(q.mount<1)setBench(q.tool,q,observedLog(v).left);
 q.initialised=true;
 q.seatMix=smooth(q.mount);
 q.ready=q.mount===1&&!v.view.cameraMoving;
 v.view.sextant=q;
 return {angle:q.az,tilt:q.pitch*D};
}
export function adjustDial(q,delta){
 if(!Number.isFinite(delta)||!delta||q.mode==='glow')return;
 if(q.mode==='plate'){
  q.thread=circle(q.thread+delta);
  q.dirty=true;q.changedAt=q.t;
 }else q.alt=clamp(q.alt+delta,0,90);
}
export function notch(q,delta,fine=false){
 if(!delta)return;
 const unit=stepSize[fine?2:q.step];
 // Integer arcseconds on the worm; a drag can still coast between ticks.
 const x=q.mode==='plate'?q.thread:q.alt;
 adjustDial(q,Math.round(x*3600)/3600+delta*unit-x);
}
export function tripShutter(v,q){
 const e=observedLog(v);
 if(!q.ready||q.mode!=='sight'||!q.loaded||q.film<1)return '闸门未开';
 if(!e.left)return '无烬膜';
 const s=q.star;
 if(!s?.visible)return v.convoy.weather==='fog'?'雾遮星光':'星光被遮';
 const last=q.presented;
 const az=last?.az??v.lead.h+q.az,pitch=last?.pitch??q.pitch,arm=last?.alt??q.alt;
 if(!inMirror(az,pitch*D,arm,s,last?.focus??q.focus))return '镜内无星光';
 if(q.layers?.canExpose?.()===false)return '星光被遮';
 // Only the last presented frame can reach the emulsion. A turn between
 // pointer-down and release cannot manufacture illumination.
 if(!expose(e,takeRing(v.n,s,arm),v.tactical))return '此刻已留影';
 if(v.tactical)v.n.ember=structuredClone(e);
 q.plate=e.prints.at(-1);
 v.plateIndex=ringPrints({ember:e}).length-1;
 q.mode='glow';q.loaded=false;q.glow=0;q.thread=0;q.dirty=false;
 q.zoom=1;q.held.clear();q.clock=q.plate.clock;
 v.a.persist();
 return '';
}
export function annotate(v,q){
 if(!q.dirty||!q.plate)return;
 const e=observedLog(v);
 if(turnHair(e,q.plate,q.thread)){
  if(v.tactical)v.n.ember=structuredClone(e);
  v.a.persist();
 }
 q.dirty=false;
}
export function setPlate(v,q,index=-1){
 const prints=ringPrints({ember:observedLog(v)}),p=prints.at(index);
 if(!p)return false;
 annotate(v,q);
 v.plateIndex=prints.indexOf(p);
 q.dirty=false;q.mode='plate';q.plate=p;q.thread=p.thread??0;q.clock=p.clock;q.ring=p.ring;
 q.bench=false;q.held.clear();q.zoom=1;
 return true;
}
export function useSight(v,q){
 annotate(v,q);
 q.plate=null;q.dirty=false;q.mode='sight';q.zoom=1;q.held.clear();
 q.clock=deckClock(v.n,q.fine);
}
export function dragSight(q,dx,dy,fine){
 if(q.mode!=='sight')return;
 const k=(fine?.012:.205)/q.zoom;
 q.az=angle(q.az+dx*k*D);
 q.pitch=clamp(q.pitch-dy*k,-18,78);
}
export function handAngle(x,y){return mod(Math.atan2(-x,-y)/D,360)}
export function setHair(q,x,y){
 if(q.mode!=='plate'||Math.hypot(x,y)<.04)return;
 adjustDial(q,handAngle(x,y)-q.thread);
}
