import {esc} from '../math.js';
import {ico,keycap} from './kit.js';

// This ring sits above the real control. It has no pointer handlers. Keys,
// controller buttons and mouse clicks all use the existing navigation code.
export function cueLine({cue,id},light){
 if(!cue)return '';
 const canPoint=!!cue.target;
 const tip=light?'关闭操作高亮，保留小满的提示':'点亮下一步要用的按键';
 return `<div class="mateCue" data-beat="${id}" role="status" aria-live="polite">
  ${cue.key?keycap(cue.key):ico('compass',20)}<strong>${esc(cue.label)}</strong>
  ${canPoint?`<button data-act="nav:light" aria-pressed="${light}" aria-label="${tip}" data-tip="${tip}">${ico('lighthouse',19)}</button>`:''}
 </div>`;
}

export function pointControl(v,q){
 const el=document.getElementById('lessonLight'),cue=q?.cue;
 if(!el)return;
 const hidden=!cue?.target||v.instrument||v.panel||v.paused||v.photo||v.a.modal||v.n.report||v.n.signal||v.n.lessonLight===false;
 const selector=!hidden&&`[data-act="nav:${cue.target}"]`;
 // A contact has a second button floating over its world model. That
 // label moves with waves and is absent from the wheelhouse.
 const control=selector&&document.getElementById('voyage').querySelector((cue.target.startsWith('contact:')?'#actionAtSea ':'')+selector);
 const target=control&&q.id==='paper'&&cue.target==='map'?document.getElementById('watchChartKey')||control:control;
 if(!target||target.disabled){
  el.hidden=true;el._target=null;return;
 }
 // Anchor, lift and berth are safe to study at rest. As soon as the chain
 // starts to move, clear the shade even if the next control is the same one.
 const shade=v.n.anchor==='down'&&['start','lift','dock'].includes(q.id)&&v.mode==='chart';
 if(el._target===target&&el._shade===shade&&el._width===v.a.W&&el._height===v.a.H&&el._scale===v.a.scale)return;
 const root=el.parentNode.getBoundingClientRect(),r=target.getBoundingClientRect(),s=v.a.scale;
 if(!r.width||!r.height||!s){el.hidden=true;el._target=null;return}
 const grip=target.classList.contains('handGrip'),g=grip?3:7;
 el.hidden=false;el._target=target;el._shade=shade;el._width=v.a.W;el._height=v.a.H;el._scale=s;
 el.classList.toggle('onGrip',grip);
 el.classList.toggle('atTop',r.top-root.top<root.height*.26);
 el.classList.toggle('shade',shade);
 Object.assign(el.style,{left:((r.left-root.left)/s-g)+'px',top:((r.top-root.top)/s-g)+'px',
  width:(r.width/s+2*g)+'px',height:(r.height/s+2*g)+'px'});
}
