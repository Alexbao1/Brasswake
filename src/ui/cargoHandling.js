import {nameOf} from '../game/atlas.js';
import {freightPlan,freightFrame,locations} from '../game/freightHandling.js';
import {freightView} from '../view/freightHoist.js';
import {btn,ico} from './kit.js';

// There are no reservation records or timers in the archive. Until the last
// pallet lands the old ledger is authoritative. Commit through the game's
// usual run / save / receipt path once, even if a click races the last frame.
const active=new WeakMap();
function manifest(c){
 const {hold,stock,balance,news,prosperity,built}=c.ports[c.at];
 return JSON.stringify([c.at,c.day,c.fleet,c.credits,c.contracts,c.cargo,hold,stock,balance,news,prosperity,built,c.cruise?.receipt]);
}
function beginHandling(a,plan,commit){
 const c=a.c,page=a.page,modal=a.modal,tab=a.tab?.market;
 const signature=manifest(c);
 const current=()=>c===a.c&&page===a.page&&tab===a.tab?.market&&modal===a.modal&&
  (!job.dialog||job.dialog.isConnected&&job.dialog.open);
 const prior=active.get(a);
 if(prior?.current())return null;
 prior?.end(false);
 function end(finish){
  if(active.get(a)!==job)return false;
  active.delete(a);
  const valid=current();
  job.cleanup?.();
  if(finish&&valid){
   if(manifest(c)!==signature){a.say('货单或行情有变，请重新确认。',true);return false}
   commit();return true;
  }
  return false;
 }
 function tick(elapsed){
  if(!current()||active.get(a)!==job){end(false);return null}
  if(elapsed>=plan.seconds){end(true);return null}
  return freightFrame(plan,elapsed);
 }
 const job={end,tick,current};
 active.set(a,job);return job;
}
export function endHandling(a,complete=true){
 return active.get(a)?.end(complete)??false;
}

function card(plan){
 return `<header><div>${ico('cargo',24)}<h2 id="freightTitle">码头装卸</h2></div>
 <div class="freightTotal">共 ${plan.total} 箱</div></header>
 <div class="freightScene">
  <canvas width="576" height="288" aria-hidden="true"></canvas>
  <div class="freightFallback" hidden></div>
  <div class="freightWay"><span></span><b></b><span></span></div>
 </div>
 <div class="freightStatus"><b aria-live="polite"></b><span></span></div>
 <progress max="1" value="0" aria-label="本单装卸进度"></progress>
 <footer><small>完工结算 · 0 天</small>
 ${btn('freightCancel','撤回','sml')}${btn('freightFinish','立即搬完','primary')}</footer>`;
}

function showHandling(a,job,plan,host){
 const dialog=job.dialog=document.createElement('dialog');
 dialog.className='freightWatch';dialog.setAttribute('aria-labelledby','freightTitle');
 dialog.innerHTML=card(plan);
 const find=s=>dialog.querySelector(s);
 const canvas=find('canvas'),fallback=find('.freightFallback'),progress=find('progress');
 const left=find('.freightWay span:first-child'),right=find('.freightWay span:last-child'),arrow=find('.freightWay b');
 const summary=find('.freightStatus b'),clock=find('.freightStatus span');
 const lead=a.c.ships.find(v=>v.id===a.c.fleet[0]);
 const reduced=a.options?.reduced;
 let raf,view,previous,elapsed=0,lastDraw=-1,index=-1;
 job.cleanup=()=>{
  cancelAnimationFrame(raf);
  if(dialog.open)dialog.close();
  dialog.remove();view?.dispose();
 };
 dialog.oncancel=e=>{e.preventDefault();job.end(false)};
 dialog.onkeydown=e=>{
  if(e.code==='F11'||e.altKey&&e.code==='F4')return;
  e.stopPropagation();
  if(e.repeat&&['Space','Enter'].includes(e.code))e.preventDefault();
  if(e.code==='Escape'){e.preventDefault();job.end(false)}
 };
 dialog.onclick=e=>{
  e.stopPropagation();
  const action=e.target.closest('[data-act]')?.dataset.act;
  if(action==='freightCancel'||action==='freightFinish')job.end(action==='freightFinish');
 };
 host.append(dialog);dialog.showModal();
 // Do not let a held Enter key activate a newly inserted button.
 dialog.setAttribute('tabindex','-1');dialog.focus({preventScroll:true});
 const failed=error=>{
  console.warn('装卸货样无法绘制',error);
  view?.dispose();view=null;
 };
 try{view=freightView(a.view?.renderer,canvas,plan,lead?.paint)}catch(error){failed(error)}
 function draw(now){
  if(previous!==undefined&&!document.hidden)elapsed+=Math.min(.15,(now-previous)*.001);
  previous=now;
  const state=job.tick(elapsed);
  if(!state)return;
  const {batch,remaining}=state,change=index!==state.index;
  if(change){
   index=state.index;
   left.textContent=locations[batch.left];right.textContent=locations[batch.right];
   arrow.innerHTML=ico(batch.forward?'right':'left',29);
   const title=batch.lots.map(({key,n})=>nameOf(key)+' '+n+' 箱').join('　');
   summary.textContent=(plan.batches.length>1?(index+1)+' / '+plan.batches.length+'　':'')+title;
   summary.setAttribute('aria-label',locations[batch.from]+'运往'+locations[batch.to]+'，'+title);
  }
  progress.value=state.progress;
  clock.textContent=(Math.ceil(remaining*10)/10).toFixed(1)+' 秒';
  if(view&&(change||!reduced&&elapsed-lastDraw>=1/36)){
   try{view.show(state,elapsed,reduced);lastDraw=elapsed}catch(error){failed(error)}
  }
  if(!view&&(!canvas.hidden||change)){
   canvas.hidden=true;fallback.hidden=false;
   fallback.innerHTML=batch.lots.map(l=>`<cargo-sample data-item="${l.key}"><canvas width="200" height="160"></canvas></cargo-sample>`).join('');
  }
  raf=requestAnimationFrame(draw);
 }
 raf=requestAnimationFrame(draw);
}

export function handleFreight(a,lots,...args){
 const plan=freightPlan(lots);
 // Non-visual clients use the same immediate domain command as the
 // CLI replay. A rejected order has no valid load to animate.
 const host=a.modal?globalThis.document?.getElementById?.('modal'):a.screen;
 if(!plan||!host||typeof HTMLDialogElement==='undefined')return a.run(...args);
 const job=beginHandling(a,plan,()=>a.run(...args));
 if(!job)return false;
 try{showHandling(a,job,plan,host)}
 catch(error){job.end(false);throw error}
 return true;
}
