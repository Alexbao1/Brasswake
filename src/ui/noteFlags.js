// Decorative keepsakes only. The short pennant string is illustrative,
// not a transcription of the historical signal.
const squadron=`<path fill="#eab939" d="M14 11h44L36 26Z"/>
 <path fill="#2059a5" d="M58 11v30L36 26Z"/>
 <path fill="#c23428" d="M58 41H14l22-15Z"/>
 <path fill="#16191e" d="M14 41V11l22 15Z"/>
 <path fill="none" stroke="#f5dfaa" d="M14 11h44v30H14z"/>
 <path fill="none" stroke="#fff6ce" stroke-opacity=".27" stroke-dasharray="1 2" d="M16 13h40v26H16z"/>`;

const trafalgar=`<g stroke="#ffe0a1" fill="none" stroke-linecap="round">
 <path stroke-width="2" d="M9 11Q35 24 62 11"/>
 <path stroke-width="1.7" d="M31 10c-10-9-9 8 1 3l6-4c10-6 9 10-1 4l-7-4M31 14l-3 4m8-5 4 5"/>
 </g>
 <g transform="rotate(16 13 13)"><path fill="#efbc40" d="M13 13h13v20H13z"/><path fill="#b63329" d="M13 19h13v7H13z"/></g>
 <path fill="#f6ecd0" d="M29 18h13v24l-6.5-5-6.5 5z"/>
 <path stroke="#245495" stroke-width="4" d="M29 26h13M35.5 18v18"/>
 <g transform="rotate(-16 58 13)"><path fill="#d03a2b" d="M45 13h13v20H45z"/><path fill="#fff0c7" d="M45 13h13L45 33z"/></g>`;

export function noteFlags({c,drill,review}){
 if(drill||review)return '';
 const tab=(title,art,quote='')=>`<button type="button" class="noteFlag" aria-pressed="false" aria-label="${title}${quote?' · '+quote:''}">
  <svg viewBox="0 0 68 50" width="68" height="50" aria-hidden="true">${art}</svg>
  <span aria-hidden="true">${title}${quote?`<em>${quote}</em>`:''}</span></button>`;
 const marks=(c.firstRun?.crew==='done'?tab('编队纪念 · Z 字旗',squadron):'')+
  (c.victories>0?tab('首胜纪念 · 特拉法尔加旗语',trafalgar,'英格兰期盼人人各尽其责'):'');
 return marks?`<div class="noteFlags">${marks}</div>`:'';
}

export function bindNoteFlags(shade){
 const flags=shade?.querySelectorAll('.noteFlag');
 if(!flags?.length)return;
 for(const flag of flags){
  const reset=()=>delete flag.dataset.dismissed;
  flag.addEventListener('pointerenter',reset);
  flag.addEventListener('focus',reset);
 }
 shade.addEventListener('click',event=>{
  const pick=event.target.closest('.noteFlag');
  for(const flag of flags){
   const pinned=flag.getAttribute('aria-pressed')==='true';
   flag.setAttribute('aria-pressed',String(flag===pick&&!pinned));
   if(pinned)flag.dataset.dismissed='';
   else if(flag===pick)delete flag.dataset.dismissed;
  }
 },true);
}
