import {clamp} from '../math.js';
import {watchNote} from './battleIntel.js';

// All rectangles use the HUD's virtual resolution. Keep the pointer, ship,
// sight picture and controls clear. Labels are soft constraints when the
// anchorage is crowded. Never cover the controls, even as a last resort.
const W=258,H=112;
const intersects=(a,b,pad=6)=>Math.abs(a.x-b.x)<(a.w+b.w)*.5+pad&&Math.abs(a.y-b.y)<(a.h+b.h)*.5+pad;
export function lookoutPlace(p,width,height,controls,ships=[]){
 if(width<W+20||height<H+20)return null;
 const direction=p.x<width/2?1:-1,vertical=p.y<height/2?1:-1;
 const hand={x:p.x,y:p.y,w:28,h:32};
 let best,penalty=Infinity;
 const test=(x,y)=>{
  const b={x:Math.round(clamp(x,W/2+9,width-W/2-9)),y:Math.round(clamp(y,H/2+9,height-H/2-9)),w:W,h:H};
  if(intersects(b,hand)||controls.some(t=>intersects(b,t)))return;
  const cost=Math.hypot(x-p.x,y-p.y)+ships.reduce((s,r)=>s+(intersects(b,r)?(r.cost||450):0),0);
  if(cost<penalty){best=b;penalty=cost}
 };
 for(const i of [direction,-direction]){
  // A broadside silhouette can be wider than the gap used beside the
  // pointer. Leave room for its whole hull between two rows of controls.
  for(const gap of [54,92,146])test(p.x+i*(W/2+gap),p.y);
  for(const j of [vertical,-vertical]){
   test(p.x+i*(W/2+22),p.y+j*(H/2+10));
   test(p.x+i*(W/2+26),p.y+j*15);
   for(const step of [90,155,218]){
    test(p.x+i*(W/2+22),p.y+j*step);
    test(p.x+i*36,p.y+j*step);
   }
  }
 }
 if(!best){
  // The fire arcs, pause banner and command deck can leave just a narrow
  // slot. Search the remaining space before suppressing this tooltip.
  for(let y=H/2+10;y<=height-H/2-9;y+=H/3)
   for(let x=W/2+10;x<=width-W/2-9;x+=W/4)test(x,y);
 }
 return best;
}
function tacticalPanels(scale){
 const rects=[];
 for(const el of document.querySelectorAll('.fightHud :is(.warHeader,.battleWing,.targetBox,.infoBrief,.miniBox,.orderDeck,.starHelp,.pauseBanner,.warRadio)')){
  const box=el.getBoundingClientRect();if(!box.width||!box.height)continue;
  rects.push({x:(box.left+box.right)/(2*scale),y:(box.top+box.bottom)/(2*scale),w:box.width/scale,h:box.height/scale});
 }
 return rects;
}
const hullBox=({q,a,b,lift})=>({
 x:q.x,y:q.y-lift/2,w:Math.abs(a.x-b.x)+21,h:Math.abs(a.y-b.y)+lift+18
});

export class BattleWatch{
 hide(){
  if(this.el?.isConnected)this.el.remove();
  this.hover=null;
 }
 update(hud){
  const p=hud.p,{a,w,pointer,leader}=p;
  if(!p.pointerOnWater||p.drag||p.photo||a.modal||p.inspectSkill||p.inspectAux||w.outcome)return this.hide();
  const u=hud.hit(pointer);
  if(!u){p.hover=0;return this.hide()}
  const item=hud.contact.find(t=>t.u===u);
  if(!item)return this.hide();
  p.hover=u.id;
  const now=performance.now();
  if(this.hover!==u.id){
   this.hide();this.hover=u.id;this.arrival=now;this.refresh=0;
  }
  if(now-this.arrival<145)return;
  if(this.level===item.level&&this.el?.isConnected&&now<this.refresh&&
    Math.abs(this.px-pointer.x)+Math.abs(this.py-pointer.y)<8)return;
  const note=watchNote(w,u,leader,item.level);
  if(!note)return this.hide();
  hud.decorateNote?.(note,u,item);
  const controls=p.bridge?(hud.panels||[]).slice():tacticalPanels(a.scale);
  const ships=[],target=p.target;
  for(const it of hud.contact){
   if(it.u===u||it.u===leader||it.u===target)controls.push(hullBox(it));
   else ships.push(hullBox(it));
   if(it.label)ships.push({...it.label,cost:it.u===u?270:98});
  }
  if(hud.voice?.box)controls.push(hud.voice.box);
  for(const mark of hud.arcLabels||[])controls.push({x:mark.x,y:mark.y,w:158,h:27});
  const seat=lookoutPlace(pointer,a.W,a.H,controls,ships);
  if(!seat){this.el?.remove();return}
  if(!this.el){
   const el=this.el=document.createElement('aside');
   el.className='navalLookout';el.setAttribute('role','tooltip');
   el.style.width=W+'px';el.style.height=H+'px';
   this.parts=['tag','title','line','order','hull'].map(key=>{
    const cell=document.createElement('div');cell.className='watch-'+key;el.append(cell);return [key,cell];
   });
  }
  this.px=pointer.x;this.py=pointer.y;this.refresh=now+85;this.level=note.level;
  const el=this.el;
  el.dataset.level=note.level;el.dataset.side=note.ally?'own':'foe';
  for(const [key,element] of this.parts){
   const value=note[key];
   if(element.textContent===value)continue;
   if(key==='title'&&Array.from(value).length>8){
    // Keep the serial and the end of a long name readable together.
    const chars=Array.from(value),stem=document.createElement('span'),end=document.createElement('span');
    stem.textContent=chars.slice(0,-3).join('');end.textContent=chars.slice(-3).join('');
    element.replaceChildren(stem,end);
   }else element.textContent=value;
  }
  el.style.transform='translate3d('+(seat.x-W/2)+'px,'+(seat.y-H/2)+'px,0)';
  if(!el.isConnected)a.screen.append(el);
 }
}
