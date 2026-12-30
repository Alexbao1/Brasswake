import {copy,axisTool,select,tools,readEntry,stepEntry,leg} from './paper.js';
import {fields} from './face.js';

// Only the map itself owns the two ends of a ruler. There is no implicit
// origin, even if a position, a port or two pencil lines are in view.
export function bindTools({desk,sheet,buttons,page,ui,pen,view,pointer,edit,paint,on,stop,focus,actions}){
 const separate=()=>select(page);
 const increment=(i,fine)=>[3600,60,fine ? .1 : 1][i];
 function cancel(){
  const drag=pointer.cancel();
  if(drag||page.temp){page.temp=null;return}
  if(ui.clean){ui.clean=false;return}
  if(axisTool(page.tool)&&(page.selected||page.form.dirty)){separate();return}
  actions.close?.();
 }
 function step(amount){
  const next=stepEntry(page.tool,page.form,amount);
  if(next)page.form={...next,dirty:true};
  else ui.warning=readEntry(page.tool,page.form).v!=null?'图外':'';
  pen.mouse=null;
 }
 function invoke(id,amount=1){
  if(pointer.busy()&&id!=='escape')return;
  ui.warning='';pen.mouse=null;
  let redraw=false;
  if(tools.includes(id)){
   ui.clean=false;
   if(page.tool!==id){page.temp=null;page.tool=id;separate()}
  }else switch(id){
   case 'escape':cancel();break;
   case 'close':actions.close?.();break;
   case 'glass':case 'book':case 'legacy':
    if(ui.allowed.has(id))actions[id]();
    break;
   case 'steer':{
    const line=page.selected;
    if(ui.allowed.has('steer')&&page.tool==='rule'&&!page.temp&&line?.kind==='rule'&&leg(line.p,line.q).range)
     actions.steer(copy(line.q),copy(line.p));
    break;
   }
   case 'hide':ui.clean=!ui.clean;break;
   case 'in':case 'out':
    view.zoom({x:view.w/2,y:view.h/2},id==='in'?1.6:1/1.6);redraw=true;
    break;
   case 'fit':case 'local':view[id]();redraw=true;break;
   case 'undo':edit.undo();break;
   case 'cancel':page.temp=null;break;
   case 'fresh':separate();break;
   case 'west':case 'east':
    page.form={...page.form,side:id==='west'?-1:1,dirty:true};break;
   case 'more':case 'less':step(id==='more'?amount:-amount);break;
   case 'apply':{
    if(!axisTool(page.tool))return;
    const {v}=readEntry(page.tool,page.form);
    if(v==null)return;
    if(!page.form.dirty&&page.selected)return;
    edit.commit({kind:page.tool,v},page.selected);
    view.ensure(page.tool,v);redraw=true;
    break;
   }
  }
  sheet.style.cursor=ui.clean?'grab':page.tool==='del'?'pointer':'crosshair';
  paint(redraw);
 }

 for(const [id,el] of buttons){
  const i=fields.indexOf(id);
  if(i===-1){
   on(el,'click',e=>{
    stop(e);
    if(!el.disabled&&!el.hidden){focus();invoke(id)}
   });
   continue;
  }
  on(el,'focus',()=>el.select());
  on(el,'input',e=>{
   e.stopPropagation();
   const digits=page.form.digits.slice();
   digits[i]=el.value.trim().replace(',','.');
   page.form={...page.form,digits,dirty:true};
   pen.mouse=null;ui.warning='';paint();
  });
  on(el,'wheel',e=>{
   stop(e);
   if(e.deltaY){
    invoke(e.deltaY<0?'more':'less',increment(i,e.shiftKey));el.select();
   }
  },{passive:false});
 }
 function cycle(e){
  const available=[sheet,...Array.from(buttons.values()).filter(e=>!e.hidden&&!e.disabled)];
  const index=available.indexOf(e.target);
  const next=(index+(e.shiftKey?-1:1)+available.length)%available.length;
  available[next].focus({preventScroll:true});
 }
 const pan={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
 const shortcuts={KeyM:'close',KeyH:'hide',KeyL:'book',KeyR:'glass',Home:'fit',Digit0:'local',Numpad0:'local',
  Equal:'in',NumpadAdd:'in',Minus:'out',NumpadSubtract:'out',BracketLeft:'less',BracketRight:'more'};
 on(desk,'keydown',e=>{
  e.stopPropagation();
  if(e.isComposing)return;
  const code=e.code||e.key;
  if(code==='Tab'){stop(e);cycle(e);return}
  const input=fields.indexOf(e.target?.dataset?.paper);
  if(code==='Escape'){
   stop(e);
   if(!e.repeat){
    focus();
    if(input>=0){select(page,page.selected);ui.warning='';paint()}
    else invoke('escape');
   }
   return;
  }
  if(input>=0){
   if(code==='Enter'||code==='NumpadEnter'){
    stop(e);
    if(!e.repeat&&readEntry(page.tool,page.form).v!=null){focus();invoke('apply')}
   }else if(code==='ArrowDown'||code==='ArrowUp'){
    stop(e);invoke(code==='ArrowUp'?'more':'less',increment(input,e.shiftKey));
    e.target.select();
   }
   // Text selection, typing and native edit undo stay in the field.
   return;
  }
  if(e.ctrlKey||e.metaKey){
   if(code==='KeyZ'){stop(e);invoke('undo')}
   return;
  }
  if(e.altKey)return;
  if(pan[code]){
   stop(e);if(pointer.busy())return;
   const [dx,dz]=pan[code],distance=(e.shiftKey?140:40)/view.k;
   view.move(view.x+dx*distance,view.z+dz*distance);
   pen.mouse=null;paint(true);return;
  }
  if((code==='Enter'||code==='NumpadEnter')&&e.target===sheet&&axisTool(page.tool)){
   stop(e);if(!e.repeat)invoke('apply');return;
  }
  const id=shortcuts[code]||(/^(Digit|Numpad)[1-5]$/.test(code)?tools[+code.at(-1)-1]:null);
  if(!id)return;
  stop(e);
  const adjust=id==='less'||id==='more';
  if(adjust&&!axisTool(page.tool))return;
  if(!e.repeat||adjust||id==='in'||id==='out'){focus();invoke(id,adjust&&e.shiftKey ? .1 : 1)}
 });
 // No keypress, release or pointer action leaks to the helm.
 for(const name of ['keypress','keyup','pointerdown','pointerup','pointermove','click','dblclick',
  'mousedown','mouseup','auxclick','wheel'])on(desk,name,e=>e.stopPropagation());
 on(desk,'contextmenu',stop);
}
