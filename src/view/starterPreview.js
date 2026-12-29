import {clamp,ease} from '../math.js';
import {showSection} from './keelSection.js';
import {inspectionPose} from './inspection.js';
import {wetUniform} from './wetDeck.js';

const previews=new WeakMap();
const pitch=p=>Math.min(1.29,Math.max(.01,p));
const reset=state=>Object.assign(state,{yaw:1.18,pitch:.183,zoom:1,target:1,dx:0,dy:0});
function attach(state,host,canvas){
 state.detach?.();
 const controller=new AbortController();
 const on=(name,fn)=>canvas.addEventListener(name,fn,{signal:controller.signal});
 let point=null;
 on('wheel',e=>{
  e.preventDefault();e.stopPropagation();
  const step=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?360:1);
  state.target=clamp(state.target*Math.exp(clamp(step,-370,370)*.00148),.23,1.65);
 });
 on('dblclick',e=>{e.preventDefault();reset(state)});
 on('pointerdown',e=>{
  if(point||e.button!==0)return;
  e.preventDefault();e.stopPropagation();
  if(e.isTrusted)canvas.setPointerCapture(e.pointerId);
  point=e;state.dx=state.dy=0;
 });
 on('pointermove',e=>{
  if(e.pointerId!==point?.pointerId)return;
  const rate=3.7/Math.max(180,canvas.clientWidth);
  const dx=(e.clientX-point.clientX)*rate,dy=(e.clientY-point.clientY)*rate;
  const sec=Math.max(.016,(e.timeStamp-point.timeStamp)*.001);
  state.yaw+=dx;state.pitch=pitch(state.pitch+dy);
  state.dx=Math.max(-4,Math.min(4,dx/sec));state.dy=Math.max(-2,Math.min(2,dy/sec));
  point=e;
 });
 function release(e){
  if(e.pointerId!==point?.pointerId)return;
  if(e.type==='pointercancel'||e.timeStamp-point.timeStamp>100)state.dx=state.dy=0;
  point=null;
 }
 for(const event of ['pointerup','lostpointercapture','pointercancel'])on(event,release);
 state.dragging=()=>!!point;
 state.detach=()=>controller.abort();
 state.host=host;
 host.appendChild(canvas);
 canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block!important;opacity:1!important;visibility:visible!important;pointer-events:auto;touch-action:none;cursor:grab;z-index:1';
}

function begin(view){
 const {canvas,center}=view;
 const state={center:center.clone(),parent:canvas.parentNode,next:canvas.nextSibling,style:canvas.style.cssText,
  width:view.width,height:view.height,hidden:[],saved:{}};
 reset(state);
 previews.set(view,state);
 const wet=wetUniform(view.material).value;
 state.wet=wet.clone();wet.set(0,0,0);
 for(const k of ['yaw','pitch','distance','harbor','reefs','helmCamera','wind','windSpeed','weather','clock'])state.saved[k]=view[k];
 view.clearAll();view.picture.clear();view.effects.reset();
 for(const obj of [view.islands,view.docks,view.world?.mesh,view.pilothouse?.root])if(obj?.visible){
  obj.visible=false;state.hidden.push(obj);
 }
 Object.assign(view,{helmCamera:null,harbor:true,reefs:[],wind:-2.74,windSpeed:7});
 view.ocean.bank.clear();view.ocean.surface.reset();view.ocean.setSky?.(null);
 view.setWeather('fair');
 return state;
}

export function stopStarterPreview(view){
 const state=previews.get(view);
 if(!state)return;
 previews.delete(view);
 state.detach?.();view.clearAll();
 const {canvas}=view;
 state.parent.insertBefore(canvas,state.next?.parentNode===state.parent?state.next:null);
 canvas.style.cssText=state.style;
 for(const obj of state.hidden)obj.visible=true;
 Object.assign(view,state.saved);
 wetUniform(view.material).value.copy(state.wet);
 view.center.copy(state.center);view.setWeather(view.weather);
 view.resize(state.width,state.height);
}

// Borrowed only between voyages, for sign-up and actual offers in port.
export function starterPreview(view,host,v,t,dt){
 if(!view||!host||!v)return false;
 const w=host.clientWidth,h=host.clientHeight;
 if(!w||!h)return false;
 const state=previews.get(view)??begin(view);
 if(host!==state.host||view.canvas.parentNode!==host)attach(state,host,view.canvas);
 if(view.width!==w||view.height!==h)view.resize(w,h);
 const key=[v.id,v.type,v.paint,v.skin,v.mount,v.work,v.drivetrain,v.faction,v.starFit,v.fit,v.relics,v.strain,
  v.keel?.stamp,v.keel?.pattern,v.keel?.flag,v.keel?.tune,v.keel?.yard].join('|');
 if(key!==state.key){
  view.clearAll();
  state.item=view.setShip({...v,x:0,z:0,h:0,speed:0,anchor:false,moored:false,rig:1},0);
  state.key=key;
 }
 const small=host.dataset?.scale!=='fleet';
 if(small!==state.small){state.small=small;reset(state)}
 showSection(state.item,host.dataset?.section==='on',state.yaw);
 const step=Math.min(.1,Math.max(0,dt));
 if(!state.dragging()){
  const decay=Math.exp(-6*step);
  state.yaw+=state.dx*(1-decay)/6;
  state.pitch=pitch(state.pitch+state.dy*(1-decay)/6);
  state.dx*=decay;state.dy*=decay;
 }
 state.zoom=ease(state.zoom,state.target,15,step);
 const pose=inspectionPose(state.item,w,h,state.yaw,state.pitch,state.zoom,small);
 view.yaw=state.yaw;view.pitch=pose.pitch;view.distance=pose.distance;
 view.center.set(0,pose.y,0);
 const ruler=host.parentElement?.querySelector('[data-metric-rule]');
 if(ruler){
  const unit=h/(2*pose.distance*Math.tan(19*Math.PI/180));
  const metres=[20,10,5,2,1].find(n=>n*unit<=Math.min(102,w*.2))??1;
  const pixels=Math.round(metres*unit);
  if(ruler.textContent!==metres+' 米')ruler.textContent=metres+' 米';
  if(ruler.style.width!==pixels+'px')ruler.style.width=pixels+'px';
 }
 view.clock=t;view.updateModels(t,step);view.setCamera();
 const {ocean,renderer,camera}=view;
 ocean.update(t,view.center,camera,view.ships,view.reefs,true,false);
 ocean.reflect(renderer,camera);
 renderer.render(view.scene,camera);
 return true;
}
