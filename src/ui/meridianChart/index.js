import {pageFor,WindowOnPaper,editor,axisTool,readEntry,leg} from './paper.js';
import {atlas} from './terrain.js';
import {printPlaces,drawMarks,legend} from './marks.js';
import {layout,drawFace,keys,fields} from './face.js';
import {bindPointer} from './pointer.js';
import {bindTools} from './tools.js';

const mounted=new WeakMap();
const actionsOnPaper=['book','glass','legacy','steer'];
function html(ids){
 const controls=ids.map(id=>{
  const [name,shortcut]=keys[id];
  const attrs=' hidden data-paper="'+id+'" aria-label="'+name+'" title="'+name+(shortcut?' · '+shortcut:'')+'"';
  if(fields.includes(id))return '<input type="text" autocomplete="off" spellcheck="false" inputmode="'+
   (id==='sec'?'decimal':'numeric')+'" maxlength="'+(id==='sec'?5:2)+'"'+attrs+'>';
  return '<button type="button"'+attrs+'></button>';
 });
 return '<div id="meridianDesk" class="navCurtain solid" role="dialog" aria-modal="true" aria-label="断瓷海海图">'+
  '<canvas id="meridianCoast" aria-hidden="true"></canvas>'+
  '<canvas id="meridianSheet" tabindex="0" aria-label="海图"></canvas>'+controls.join('')+
  '<output aria-live="polite"></output></div>';
}

// The only voyage reference is an opaque WeakMap key in pageFor. A chart
// consumes public ink, never displacement, time, an observation or a fix.
export function mountMeridian(root,state,actions={}){
 mounted.get(root)?.();
 const page=pageFor(state);
 const readOnly=!!state.readOnly;
 const allowed=new Set(actionsOnPaper.filter(id=>typeof actions[id]==='function'&&
  !(readOnly&&(id==='glass'||id==='steer'))));
 const ids=Object.keys(keys).filter(id=>!actionsOnPaper.includes(id)||allowed.has(id));
 const publicInk={ports:new Set(state.ports),sites:new Set(state.sites)};
 const ui={readOnly,allowed,clean:false,warning:''};
 const pen={mouse:null,old:null,next:null,preview:null,clean:false};
 root.innerHTML=html(ids);
 const desk=root.querySelector('#meridianDesk');
 const sheet=desk.querySelector('#meridianSheet'),coast=desk.querySelector('#meridianCoast');
 const c=sheet.getContext('2d'),back=coast.getContext('2d',{alpha:false});
 const output=desk.querySelector('output');
 const buttons=new Map(ids.map(id=>[id,desk.querySelector('[data-paper="'+id+'"]')]));
 const win=desk.ownerDocument.defaultView;
 const release=[];
 const on=(obj,name,fn,options)=>{
  obj.addEventListener(name,fn,options);
  release.push(()=>obj.removeEventListener(name,fn,options));
 };
 const stop=e=>{e.preventDefault();e.stopPropagation()};
 let closed=false,frame=null,rebuild=true;
 const focus=()=>{if(!closed)sheet.focus({preventScroll:true})};
 const rect=desk.getBoundingClientRect();
 const view=new WindowOnPaper(rect.width||1280,rect.height||720,page.view);
 page.view=view;
 const edit=editor(page,readOnly?null:p=>actions.mark?.(p));
 const terrain=atlas(back);
 function controls(panel,entry){
  const visible=new Set();
  for(const {id,x,y,w,h,active,disabled} of panel.items){
   const el=buttons.get(id);
   visible.add(id);
   const box=[x,y,w,h,panel.w,panel.h].join('/');
   if(box!==el.dataset.box){
    el.dataset.box=box;
    Object.assign(el.style,{left:100*x/panel.w+'%',top:100*y/panel.h+'%',
     width:100*w/panel.w+'%',height:100*h/panel.h+'%',fontSize:1700/panel.w+'cqw'});
   }
   if(el.hidden)el.hidden=false;
   if(!!el.disabled!==!!disabled)el.disabled=!!disabled;
   if(active!=null)el.setAttribute('aria-pressed',String(active));
   if(id==='apply'){
    const label=page.selected?'改线':'落线';
    el.setAttribute('aria-label',label);el.title=label+' · Enter';
   }
   const i=fields.indexOf(id);
   if(i>=0){
    if(el.value!==page.form.digits[i])el.value=page.form.digits[i];
    el.setAttribute('aria-invalid',String(!!entry.error));
   }
  }
  for(const [id,el] of buttons)if(!visible.has(id)&&!el.hidden)el.hidden=true;
  const message=ui.warning||entry.error||(page.selected?.kind==='rule'?
   leg(page.selected.p,page.selected.q).label:'');
  if(message!==output.textContent)output.textContent=message;
 }
 function draw(){
  if(closed)return;
  frame=null;
  if(rebuild){terrain(view);rebuild=false}
  const panel=layout(view,page,ui);
  const entry=axisTool(page.tool)?readEntry(page.tool,page.form):{};
  pen.preview=page.form.dirty&&!pen.mouse?entry.v:null;
  pen.clean=ui.clean;
  const space=panel.avoid.slice();
  for(const m of page.marks)if(m.kind==='pin'){
   const {x,y}=view.project(m.p);
   space.push({x:x-13,y:y-13,w:26,h:26});
  }
  c.clearRect(0,0,view.w,view.h);
  printPlaces(c,view,publicInk,space);
  drawMarks(c,view,page,pen,panel.avoid);
  legend(c,view);drawFace(c,panel,page,ui);
  controls(panel,entry);
 }
 function paint(terrainChanged=false){
  if(closed)return;
  rebuild||=terrainChanged;
  if(frame==null)frame=win.requestAnimationFrame(draw);
 }
 const pointer=bindPointer({sheet,page,ui,pen,view,edit,paint,on,stop,focus});
 bindTools({desk,sheet,buttons,page,ui,pen,view,pointer,edit,paint,on,stop,focus,actions});
 function resize(){
  if(closed)return;
  const {width:w,height:h}=desk.getBoundingClientRect();
  if(!w||!h)return;
  const dpr=Math.min(win.devicePixelRatio||1,2,4096/w,3072/h);
  const width=Math.round(w*dpr),height=Math.round(h*dpr);
  if(w!==view.w||h!==view.h){
   pointer.cancel();
   Object.assign(view,new WindowOnPaper(w,h,view));
   rebuild=true;
  }
  if(sheet.width!==width||sheet.height!==height||rebuild){
   for(const el of [coast,sheet]){
    el.width=width;el.height=height;
    el.getContext('2d').setTransform(width/w,0,0,height/h,0,0);
   }
   rebuild=true;
   if(frame!=null)win.cancelAnimationFrame(frame);
   draw();
  }
 }
 on(win,'resize',resize);
 on(win,'blur',()=>{pointer.cancel();paint()});
 const observer=win.ResizeObserver&&new win.ResizeObserver(resize);
 observer?.observe(desk);
 resize();focus();
 function dispose(){
  if(closed)return;
  closed=true;
  if(frame!=null)win.cancelAnimationFrame(frame);
  observer?.disconnect();
  for(const off of release.splice(0))off();
  pointer.cancel();
  mounted.delete(root);
  desk.remove();
  for(const el of [coast,sheet])el.width=el.height=1;
 }
 mounted.set(root,dispose);
 return dispose;
}
