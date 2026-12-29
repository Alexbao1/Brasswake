import {esc} from '../math.js';
import {currentScene} from '../game/campaign.js';
import {btn,keycap,ico} from './kit.js';

// The temporary cursor never enters the campaign, its save or its history.
const sessions=new WeakMap();
function session(a){
 const r=a.c.story;
 let s=sessions.get(a);
 if(s?.reader!==r||s.at!==r.at||s.count!==r.history.length){
  s={reader:r,at:r.at,count:r.history.length,index:r.index,mode:'',auto:false,elapsed:0};
  sessions.set(a,s);
 }
 if(s.index!==r.index){
  s.index=r.index;s.mode='';s.elapsed=0;
 }
 return s;
}
export function speaker(pack,id,i,who){
 if(!who)return null;
 if(who==='i')return {name:'你'};
 if(who==='y'&&(id==='dock'||id==='silver'&&i===0))
  return {...pack.cast.y,name:'戴铜护目镜的女人',role:''};
 return pack.cast[who];
}
export function historyLines(pack,entry){
 const rows=entry.lines.map(([who,text],i)=>({name:speaker(pack,entry.id,i,who)?.name||'',text}));
 const choice=pack.nodes[entry.id]?.choices.find(q=>q.label===entry.answer);
 if(entry.answer&&!choice?.silent)rows.push({name:'你',text:entry.answer});
 return rows;
}
export function readLines(a,x){
 const {pack,c:{story:r}}=a,rows=[];
 for(const h of r.history){
  const title=pack.nodes[h.id].title;
  for(const line of historyLines(pack,h))rows.push({...line,title});
 }
 x.lines.slice(0,r.index+1).forEach((l,i)=>rows.push({title:x.title,name:speaker(pack,x.id,i,l.who)?.name||'',text:l.text}));
 return rows;
}
const active=a=>a.page==='cut'&&!a.modal&&a.c?.story&&!a.c.story.done;
export function readingOverlay(a){
 const s=sessions.get(a);
 return s?.reader===a.c?.story&&s?.at===a.c?.story?.at&&!!s?.mode;
}
export function novelStage(a,x){
 const s=session(a);
 if(x.finalLine)s.auto=false;
 s.delay=1.35+Array.from(x.line.text).length*.098+(x.line.text.match(/[，。！？；…—]/g)||[]).length*.19;
 const reviewing=s.mode==='review',hidden=s.mode==='hidden';
 let overlay='';
 if(reviewing){
  const rows=readLines(a,x);
  const row=rows[s.cursor]||rows.at(-1);
  overlay=`<section class="vnReview" aria-label="逐句回顾">
   <header><b>${esc(row.title)}</b><small>${s.cursor+1} / ${rows.length}</small></header>
   <div class="vnPast">${rows.map((l,i)=>`<button data-act="vn:line:${i}" ${s.cursor===i?'aria-current="true"':''}><b>${esc(l.name||'旁白')}</b><span>${esc(l.text)}</span></button>`).join('')}</div>
   <footer>${btn('vn:prev','上一句','', '↑',s.cursor===0)+btn('vn:next','下一句','','↓',s.cursor===rows.length-1)+btn('vn:return','回到当前','primary','回车')}</footer>
  </section>`;
 }else if(hidden)overlay='<button class="vnRestore" data-act="vn:return" aria-label="恢复对话"></button>';
 const previous=a.c.story.index>0||a.c.story.history.length>0;
 const controls=btn('vn:prev','上句','ghost','← 或滚轮向上',!previous)+btn('vn:review','回顾','ghost','逐句回顾 · L')+
  btn('vn:auto',s.auto?'自动中':'自动',s.auto?'active':'ghost','自动读到选项 · A',x.finalLine,'aria-pressed="'+s.auto+'"')+
  btn('read:999','跳至选择','ghost','直接读到本幕末尾 · End',x.finalLine)+btn('vn:hide','隐藏','ghost','隐藏对话 · H')+
  btn('vn:qsave','快存','ghost','专用快速存档 · F5')+btn('vn:qload','快读','ghost','读取快速存档 · F9')+
  btn('archive','存取','ghost','航海档案 · S')+btn('options','设置','ghost','设置 · O');
 const advance=x.finalLine?'':btn('read:1','继续 '+keycap('空格')+ico('next',16),'advanceLine');
 return {overlay,controls:controls+advance,mode:s.mode};
}
export function mountNovel(a){
 if(!active(a))return;
 const node=a.screen?.querySelector?.('.vnPast [aria-current="true"]');
 node?.scrollIntoView?.({block:'center'});
}
export function novelAction(a,key,v,t,j){
 const op=key==='vn'?v:key,value=key==='vn'?t:v;
 if(!active(a)||!['prev','next','review','return','auto','hide','line'].includes(op))return false;
 const s=session(a),x=currentScene(a.c,a.pack);
 if(!x?.ready)return false;
 s.elapsed=0;
 if(op==='auto')s.auto=!s.auto&&!x.finalLine;
 else{
  s.auto=false;
  if(op==='hide')s.mode=s.mode==='hidden'?'':'hidden';
  else if(op==='return'||op==='review'&&s.mode==='review')s.mode='';
  else{
   const last=readLines(a,x).length-1;
   const from=s.mode==='review'?s.cursor:last;
   const pos=op==='line'?Number(value):op==='prev'?from-1:op==='next'?from+1:last;
   s.cursor=Math.max(0,Math.min(last,Number.isInteger(pos)?pos:last));s.mode='review';
  }
 }
 a.render();return true;
}
export function novelFrame(a,dt){
 const s=sessions.get(a);
 if(!s)return;
 if(a.modal){s.elapsed=0;return}
 if(!active(a)||s.reader!==a.c.story){sessions.delete(a);return}
 if(!s.auto||s.mode||s.at!==s.reader.at||s.index!==s.reader.index)return;
 s.elapsed+=Math.max(0,Math.min(dt,.25));
 if(s.elapsed<s.delay)return;
 s.elapsed=0;
 const x=currentScene(a.c,a.pack);
 if(!x?.ready||x.finalLine){s.auto=false;return}
 a.click('read:1');
}
export function novelWheel(a,e){
 if(!active(a)||!e.deltaY||e.ctrlKey)return false;
 const s=session(a);
 if(!s.mode&&e.target?.closest?.('.answers,.vnLong'))return true;
 e.preventDefault?.();
 const now=e.timeStamp;
 if(now&&now<s.wheelUntil)return true;
 s.wheelUntil=now+100;
 if(s.mode==='hidden')return true;
 if(e.deltaY<0)return novelAction(a,'vn','prev');
 if(s.mode==='review')return novelAction(a,'vn','next');
 const x=currentScene(a.c,a.pack);
 if(x?.ready&&!x.finalLine)a.click('read:1');
 return true;
}
export function novelKey(a,e){
 if(!active(a)||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return false;
 const s=session(a),k=e.code||e.key;
 const press=fn=>{e.preventDefault?.();if(!e.repeat)fn();return true};
 const op=key=>press(()=>novelAction(a,'vn',key));
 const button=e.target?.closest?.('button');
 if(button&&['Space','Enter'].includes(k))return press(()=>button.click());
 if(s.mode){
  if(e.key==='Tab'||k==='Tab')return false;
  if(s.mode==='hidden'||['Escape','KeyL','KeyH','Space'].includes(k))return op('return');
  if(['ArrowUp','ArrowLeft','PageUp'].includes(k))return op('prev');
  if(['ArrowDown','ArrowRight','PageDown'].includes(k))return op('next');
  if(k==='Enter')return op('return');
  return true;
 }
 const cmd={KeyH:'hide',KeyL:'review',KeyA:'auto',ArrowLeft:'prev',PageUp:'prev'}[k];
 if(cmd)return op(cmd);
 const action={End:'read:999',KeyS:'archive',KeyO:'options',F5:'vn:qsave',F9:'vn:qload'}[k];
 if(action)return press(()=>a.click(action));
 if(k==='Escape'||k==='Tab')return false;
 const num=/^(Digit|Numpad)[1-9]$/.test(k);
 if(!num&&!['ArrowRight','Space','Enter','PageDown'].includes(k))return false;
 return press(()=>{
  const x=currentScene(a.c,a.pack);
  if(!x?.ready)return;
  if(!x.finalLine){if(!num)a.click('read:1');return}
  const q=num?x.choices[Number(k.at(-1))-1]:x.choices.length===1?x.choices[0]:null;
  if(q)a.click('answer:'+q.order);
 });
}
