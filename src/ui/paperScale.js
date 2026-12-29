// Integer stops remain the atlas, regional, coastal and harbour sheets.
// Four equal ratios per interval keep the paper moving at the same pace
// in both directions. A ruler uses the projection, never a rounded legend.
import {clamp} from '../math.js';
import {bounds} from '../game/archipelago.js';
import {mile} from '../game/openingPassage.js';

const intervals=4;
const metres=[0,48000,8500,2750];
const spacing=[10000,10000,5000,4000,2000,2000,1000,750,500,400,250,200,100];
const valid=q=>Number.isFinite(q)?clamp(q,0,metres.length-1):0;
export const sheetGrid=level=>spacing[Math.round(valid(level)*intervals)];
export function zoomSheet(level,order){
 if(order==='all')return 0;
 if(order==='region')return 1;
 if(order==='local')return 2;
 const v=valid(level);
 if(order!=='in'&&order!=='out')return v;
 return valid((Math.round(v*intervals)+(order==='in'?1:-1))/intervals);
}
const midX=(bounds.left+bounds.right)/2,midZ=(bounds.top+bounds.bottom)/2;
export function plotSpace(canvas){
 const {width:w,height:h,_paper:q}=canvas,level=valid(q?.level);
 const world=Math.max(bounds.right-bounds.left+316,w/h*(bounds.bottom-bounds.top+234));
 const i=Math.floor(level),a=metres[i]||world,b=metres[i+1]||a;
 const logWidth=Number.isFinite(q?.span)&&q.span>0?q.span:44*mile;
 const k=w/(q?.letter?logWidth:a*(b/a)**(level-i));
 const x=w/2-k*((level||q?.panned)&&Number.isFinite(q?.x)?q.x:midX);
 const y=h/2-k*((level||q?.panned)&&Number.isFinite(q?.z)?q.z:midZ);
 return {k,x,y,at:p=>[x+k*p.x,y+k*p.z]};
}
export const onSheet=(x,z)=>({x:clamp(x,bounds.left,bounds.right),z:clamp(z,bounds.top,bounds.bottom)});
export function paperPixel(canvas,e){
 const r=canvas.getBoundingClientRect();
 return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];
}
export function paperUnder(canvas,[u,v]){
 const {x,y,k}=plotSpace(canvas);
 return onSheet((u-x)/k,(v-y)/k);
}
// One redraw per frame, always from the initial projection.
export function panSheet(canvas,update){
 const {k}=plotSpace(canvas),p=paperUnder(canvas,[canvas.width/2,canvas.height/2]);
 let frame=null,dx=0,dy=0,done=false;
 function paint(){
  if(done)return;
  frame=null;
  update(onSheet(p.x-dx/k,p.z-dy/k));
 }
 return (x,y,end=false)=>{
  dx=x;dy=y;
  if(end||!globalThis.requestAnimationFrame){paint();done=end}
  else if(frame==null)frame=requestAnimationFrame(paint);
 };
}
export function zoomCenter(canvas,level,[u,v]=[canvas.width/2,canvas.height/2]){
 const {width,height}=canvas,old=plotSpace(canvas);
 const {k}=plotSpace({width,height,_paper:{level}});
 // Unproject the actual mouse position, not a port label or a landmark
 // it may snap to. Fit to the world boundary only after changing scale.
 return onSheet((u-old.x)/old.k-(u-width/2)/k,(v-old.y)/old.k-(v-height/2)/k);
}
