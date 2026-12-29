// The game rebuilds a dialog after a choice. Keep a key for each layer of
// the stack, never a detached DOM node or the contents of an input.
const fields=['data-act','data-change','data-input'];
const matches=(root,key,value)=>Array.from(root.querySelectorAll('['+key+']')).filter(el=>el.getAttribute(key)===value);
function bookmark(root,el){
 if(!root.contains(el))return null;
 const key=fields.find(k=>el.hasAttribute(k));
 if(!key)return null;
 const value=el.getAttribute(key);
 return {key,value,index:matches(root,key,value).indexOf(el)};
}
function findControl(root,mark){
 if(!mark)return;
 const {key,value,index}=mark;
 const controls=matches(root,key,value);
 let el=controls[index]||controls[0];
 // The portrait viewer can return to a different person's profile.
 if(!el&&key==='data-act'&&value.startsWith('crew:portrait:'))el=root.querySelector('.inspectPoster');
 if(el&&!el.disabled&&el.getClientRects().length)return el;
}
function focus(el){
 el?.focus({preventScroll:true});
}

export class DialogFocus{
 constructor(screen,box){
  this.screen=screen;this.box=box;this.layers=new WeakMap();
 }
 render(next,html,page,restore){
  const {screen,box,current}=this,prev=document.activeElement;
  const oldAnchor=box.querySelector('[data-reveal]')?.dataset.reveal;
  if(!current&&next)this.origin={page,mark:bookmark(screen,prev)};
  if(current&&box.contains(prev)){
   const mark=bookmark(box,prev);
   if(mark)this.layers.set(current,mark);
  }
  this.current=next;
  screen.inert=!!next;
  box.innerHTML=html;
  restore?.();
  if(!next){
   if(current&&this.origin?.page===page)focus(findControl(screen,this.origin.mark));
   this.origin=null;
   return;
  }
  const card=box.querySelector('[role=dialog]');
  if(!card)return;
  const title=card.querySelector('h2');
  if(title){
   title.id||='activeDialogTitle';
   card.setAttribute('aria-labelledby',title.id);
  }
  // Selecting a ship on the sea may open a row outside the saved list viewport.
  // Reveal the recipient once, without stealing focus or resetting later scrolling.
  const anchor=card.querySelector('[data-reveal]');
  if(anchor&&(current!==next||anchor.dataset.reveal!==oldAnchor))
   anchor.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  const auto=card.querySelector('[autofocus]');
  const dest=auto||findControl(box,this.layers.get(next))||card;
  focus(dest);
  if(auto&&current!==next)auto.select?.();
 }
 // Tab returns to the bridge in the signal panel. Arrow keys there offer a
 // keyboard route through the controls. Otherwise Tab cycles in DOM order.
 navigate(e,kind){
  const tab=e.code==='Tab';
  const arrow=kind==='signals'&&['ArrowDown','ArrowUp'].includes(e.code);
  if(!tab&&!arrow||e.ctrlKey||e.altKey||e.metaKey||kind==='signals'&&tab)return false;
  e.preventDefault();
  const nodes=Array.from(this.box.querySelectorAll('button,input,select,textarea,summary,a[href],[tabindex]'))
    .filter(el=>el.tabIndex>=0&&!el.matches(':disabled')&&el.getClientRects().length&&getComputedStyle(el).visibility==='visible');
  if(nodes.length){
   const n=nodes.indexOf(document.activeElement),back=arrow?e.code==='ArrowUp':e.shiftKey;
   const dest=nodes[n<0?(back?nodes.length-1:0):(n+(back?-1:1)+nodes.length)%nodes.length];
   dest.focus({preventScroll:true});dest.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  return true;
 }
}
