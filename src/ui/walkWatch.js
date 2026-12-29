import {btn,ico,keycap} from './kit.js';

const steps=`<svg width="19" height="22" viewBox="0 0 24 28" fill="currentColor" aria-hidden="true">
 <path transform="rotate(-12 6 15)" d="M4 19C3 16 1 15 1 11c0-7 8-7 8-1v9zm0 2h5v2a2.5 2.5 0 0 1-5 0z"/>
 <path transform="rotate(12 17 10)" d="M15 14V5c0-6 8-6 8 1 0 4-2 5-3 8zm0 2h5v2a2.5 2.5 0 0 1-5 0z"/>
</svg>`;
const wheel=`<svg width="26" height="26" viewBox="0 0 32 32" stroke="currentColor" stroke-width="2" fill="none" aria-hidden="true">
 <circle cx="16" cy="16" r="10"/><path stroke-linecap="round" d="M2 16h28M16 2v28M6 6l20 20M6 26 26 6"/>
 <circle cx="16" cy="16" r="3" fill="currentColor"/></svg>`;

export function walkEntry(){
 return btn('nav:walk',steps+'<span>上甲板</span>'+keycap('⇧ V'),'ghost',
  'Shift + V · 在甲板上走动，WASD 移动，左键拖动环视',false,
  'id="walkEntry" aria-keyshortcuts="Shift+V" hidden');
}

export function walkHud(){
 return `<div id="walkHud" hidden>
  <div class="walkKeys">
   ${btn('nav:pause',ico('pause')+'<span>暂停</span>','','空格 · 暂停或继续',false,'id="walkPause" aria-keyshortcuts="Space"')}
   ${btn('nav:backHelm',keycap('V')+'<span>返回操船</span>','','V 或 Esc · 回到原操船视角',false,'id="walkBack" aria-keyshortcuts="V Escape"')}
  </div>
  <div class="wheelRoute" data-tip="WASD 移动 · Shift 快走 · 左键拖动或方向键环视">
   <svg width="42" height="42" viewBox="-22 -22 44 44" aria-hidden="true">
    <circle r="19" fill="#122d34" stroke="#947044"/><circle r="17" fill="none" stroke="#dfc990" stroke-dasharray="1 5.676"/>
    <path class="walkNeedle" fill="currentColor" d="M0-16 9 11 0 6-9 11Z"/>
   </svg>
   <span>舵位</span><b></b>
  </div>
  ${btn('nav:takeWheel',wheel+'接舵'+keycap('F'),'primary','在这里掌舵',false,'id="walkTake" aria-keyshortcuts="F" hidden')}
 </div>`;
}

function visible(node,on){
 if(node.hidden===on)node.hidden=!on;
}
function label(node,text){
 if(node.textContent!==text)node.textContent=text;
}
export function updateWalkWatch(root,state){
 const entry=root.querySelector('#walkEntry'),hud=root.querySelector('#walkHud');
 const allowed=!!state?.allowed,walking=allowed&&!!state.walking;
 if(entry){
  visible(entry,allowed&&!walking);
  if(allowed&&!walking)label(entry.querySelector('span'),state.aboard?'离舵':'上甲板');
 }
 if(!hud)return;
 visible(hud,walking);
 if(!walking)return;
 const pause=hud.querySelector('#walkPause'),paused=!!state.paused;
 if(pause.dataset.paused!==String(paused)){
  pause.dataset.paused=String(paused);
  pause.innerHTML=paused?ico('play')+'<span>继续</span>':ico('pause')+'<span>暂停</span>';
 }
 const route=hud.querySelector('.wheelRoute'),near=!!state.near;
 const back=hud.querySelector('#walkBack'),take=hud.querySelector('#walkTake'),tool=state.tool;
 if(back&&back.dataset.physical!==String(!!state.physical)){
  back.dataset.physical=String(!!state.physical);
  label(back.querySelector('span'),state.physical?'找舵':'返回操船');
  back.dataset.tip=state.physical?'V 或 Esc · 看向回舵的路。卡住时按住 Esc 两秒脱困。':'V 或 Esc · 回到原操船视角';
 }
 if(take.dataset&&take.dataset.act!==(tool?'nav:fit-'+tool.key:'nav:takeWheel')){
  take.dataset.act=tool?'nav:fit-'+tool.key:'nav:takeWheel';
  take.dataset.tip=tool?tool.name:'在这里掌舵';
  take.innerHTML=(tool?'<span></span>':wheel+'接舵')+keycap('F');
  if(tool)label(take.querySelector('span'),tool.name);
 }
 visible(take,near||!!tool);
 visible(route,!tool&&!near&&(!state.physical||!!state.guide)&&Number.isFinite(state.bearing)&&Number.isFinite(state.metres));
 if(route.hidden)return;
 // The next waypoint may be a stair. Distance is along the walkable path.
 const degrees=Math.round(state.bearing*180/Math.PI);
 const angle='rotate('+degrees+'deg)',needle=route.querySelector('.walkNeedle');
 if(needle.style.transform!==angle)needle.style.transform=angle;
 const distance=state.metres<1?'不足 1 米':Math.round(state.metres)+' 米';
 label(route.querySelector('b'),distance);
 const side=Math.abs(degrees)<8?'前方':Math.abs(degrees)>172?'身后':degrees>0?'向右':'向左';
 const description='去舵位 · '+side+' · '+distance;
 if(route.getAttribute('aria-label')!==description)route.setAttribute('aria-label',description);
}
