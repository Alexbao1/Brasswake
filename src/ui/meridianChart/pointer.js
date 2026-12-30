import {inside,copy,hit,clamp,axisTool,component,translate,select} from './paper.js';

// Bind on the chart only. The surrounding panel also contains native
// input elements which must never count as endpoints or start a pan.
export function bindPointer({sheet,page,ui,pen,edit,view,paint,on,stop,focus}){
 const fingers=new Map();
 let drag=null;
 const pos=e=>{
  const rect=sheet.getBoundingClientRect();
  return {x:(e.clientX-rect.left)*view.w/rect.width,y:(e.clientY-rect.top)*view.h/rect.height};
 };
 const find=(p,e)=>hit(page.marks,page.tool,view,p,e.pointerType==='touch'?17:10);
 const pair=()=>{
  const [a,b]=fingers.values();
  return {mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},length:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
 };
 function forget(){
  pen.old=pen.next=pen.mouse=null;drag=null;
  sheet.style.cursor=ui.clean?'grab':'crosshair';
 }
 function cancel(){
  const active=!!(drag||page.temp);
  const ids=[...fingers.keys()];
  fingers.clear();forget();
  for(const id of ids)if(sheet.hasPointerCapture?.(id))sheet.releasePointerCapture(id);
  return active;
 }
 function place(p,e){
  const q=view.world(p),tool=page.tool;
  if(!inside(q)){ui.warning='图外';return}
  if(tool==='del'){
   const a=find(p,e);
   if(a)edit.erase(a.mark);
  }else if(tool==='rule'){
   if(!page.temp){page.temp=q;select(page)}
   else if(Math.hypot(page.temp.x-q.x,page.temp.z-q.z)*view.k>=3){
    edit.commit({kind:tool,p:page.temp,q});page.temp=null;
   }
  }else if(tool==='pin')edit.commit({kind:tool,p:q});
  else edit.commit({kind:tool,v:component(tool,q)});
 }
 function down(e){
  stop(e);
  if(e.button===2){
   cancel();page.temp=null;ui.warning='';focus();paint();return;
  }
  if((e.button!==0&&e.button!==1)||fingers.size>=2)return;
  focus();ui.warning='';
  const p=pos(e);
  if(e.isTrusted)sheet.setPointerCapture?.(e.pointerId);
  fingers.set(e.pointerId,p);
  if(fingers.size===2){
   const {mid,length}=pair();
   forget();drag={kind:'pair',origin:view.world(mid),length,k:view.k};paint();return;
  }
  const forcePan=ui.clean||e.button===1||e.shiftKey;
  const target=!forcePan&&!page.temp&&page.tool!=='del'&&find(p,e);
  drag={kind:target?'edit':'pan',target,point:p,start:copy(view),k:view.k,moved:forcePan};
  pen.mouse=null;
  paint();
 }
 function move(e){
  e.stopPropagation();
  const p=pos(e);
  if(!drag){
   if(!ui.clean){
    const target=page.tool!=='del'&&find(p,e);
    sheet.style.cursor=target?'move':page.tool==='del'?'pointer':'crosshair';
    if(page.temp||axisTool(page.tool)){
     pen.mouse=p;paint();
    }
   }
   return;
  }
  if(!fingers.has(e.pointerId))return;
  fingers.set(e.pointerId,p);
  if(drag.kind==='pair'){
   const {mid,length}=pair();
   view.anchor(mid,drag.origin,drag.k*length/drag.length);
   paint(true);return;
  }
  const dx=p.x-drag.point.x,dy=p.y-drag.point.y;
  if(Math.hypot(dx,dy)>3)drag.moved=true;
  if(!drag.moved)return;
  if(drag.kind==='pan'){
   sheet.style.cursor='grabbing';
   view.move(drag.start.x-dx/drag.k,drag.start.z-dy/drag.k,drag.k);
   paint(true);
  }else{
   sheet.style.cursor='move';
   const {mark,end}=drag.target;
   pen.mouse=p;pen.old=mark;pen.next=translate(mark,end,dx/drag.k,dy/drag.k);
   paint();
  }
 }
 function up(e){
  if(!drag||!fingers.has(e.pointerId))return;
  stop(e);
  // Windows can deliver the final pointer location only on pointerup.
  move(e);fingers.delete(e.pointerId);
  const last=drag,next=pen.next;
  forget();
  if(last.kind==='pair'){
   if(fingers.size)drag={kind:'pan',point:[...fingers.values()][0],start:copy(view),k:view.k,moved:true};
  }else if(last.kind==='edit'){
   const {mark}=last.target;
   if(next)edit.commit(next,mark);
   else if(mark.kind==='pin'){
    // A second pencil click a metre away is still a distinct estimate.
    // Only a deliberate drag edits an existing circle.
    const point=view.world(pos(e));
    if(Math.hypot(point.x-mark.p.x,point.z-mark.p.z)>1e-6)place(pos(e),e);
    else select(page,mark);
   }else select(page,mark);
  }else if(!last.moved)place(pos(e),e);
  if(sheet.hasPointerCapture?.(e.pointerId))sheet.releasePointerCapture(e.pointerId);
  paint();
 }
 on(sheet,'contextmenu',stop);
 on(sheet,'pointerdown',down);
 on(sheet,'pointermove',move);
 on(sheet,'pointerup',up);
 on(sheet,'pointerleave',()=>{if(!drag&&pen.mouse){pen.mouse=null;paint()}});
 const lost=e=>{if(fingers.has(e.pointerId)){cancel();paint()}};
 on(sheet,'pointercancel',lost);
 on(sheet,'lostpointercapture',lost);
 on(sheet,'wheel',e=>{
  stop(e);
  if(!e.deltaY||drag)return;
  const p=pos(e),delta=e.deltaY*(e.deltaMode===1 ? .046 : e.deltaMode===2 ? 1 : .0024);
  ui.warning='';
  view.zoom(p,Math.exp(clamp(-delta,-1.2,1.2)));
  pen.mouse=ui.clean?null:p;paint(true);
 },{passive:false});
 return {cancel,busy:()=>!!drag};
}
