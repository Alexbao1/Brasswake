import {esc} from '../math.js';
import {detailNames,detailTarget} from '../game/seaDetail.js';
import {captainOf,watchAt} from '../game/captains.js';
import {stats} from '../game/hulls.js';
import {gearAt,liftTools} from './deckWatch.js';
import {btn,ico,keycap} from './kit.js';
import {orderPages} from './fleetOrders.js';

const marks={
 press:'M6 16l10-8 10 8M6 25l10-8 10 8',
 retire:'M3 7l8 9-8 9M29 7l-8 9 8 9M16 10v12'
};
export function flagOrders(c,choices){
 const n=c.cruise,q=n.detail,solo=n.fleet.length<2;
 const blocked=solo||!n.underway||n.signal||q||n.job||n.report||c.battle||c.encounter;
 const target=!blocked&&detailTarget(c);
 const name=i=>esc(c.ships.find(s=>s.id===n.fleet[i].id)?.name||('第 '+(i+1)+' 艘'));
 const command=k=>btn('nav:dispatch:'+k,
  `<svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3"><path d="${marks[k]}"/></svg>
  <b>${detailNames[k]}</b><small>90 秒</small>`,
  'flagOrder',n.anchor!=='up'?'起锚后可用':'',blocked||n.anchor!=='up');
 const status=q?q.go!=null?'执行中':n.time-q.at+1e-6>=q.delay?'已回旗　'+keycap('C')+' 落旗':'等候回旗':
  solo?'仅旗舰':ico('flag',18)+' 升旗　›　回旗　›　'+keycap('C')+' 落旗执行';
 let lower='';
 if(q){
  lower=`<div class="flagNow">${ico('flag',21)} ${q.kind==='lift'?name(q.worker):'全队'}　${detailNames[q.kind]}</div>`;
 }else if(target){
  const ships=n.fleet.map(u=>c.ships.find(s=>s.id===u.id));
  const info=ships.map(s=>({...stats(s),mount:s.mount}));
  const boats=ships.map((s,i)=>{
   const key=i&&watchAt(c,s.id).captain;
   const who=!i?'旗舰':key?captainOf(key).name:'#'+(i+1);
   const tool=liftTools[gearAt(n,info,target.id,i)];
   const title=who+' · '+s.name+' · '+tool;
   return btn('nav:dispatch:lift:'+i,
    `<span style="display:grid;width:100%;line-height:1.15;text-align:left">
     <span class="ellipsis">${esc(who)} · ${name(i)}</span>
     <small>${tool}${i?'':' · 立即'}</small></span>`,
    'flagBoat',title+(i?' · 升旗等回旗':' · 立即打捞'),false,'aria-label="'+esc(title)+'"');
  }).join('');
  lower=`<h3 class="flagCargo">${ico('cargo',19)} 打捞　<span class="ellipsis">${esc(target.name)}</span></h3>
   <div class="flagBoats">${boats}</div>`;
 }else if(!blocked){
  lower='<p class="flagHint">'+(n.anchor==='up'?'浮货旁停稳抛锚后，可点名打捞。':'起锚后可发航行令。')+'</p>';
 }
 const body=orderPages(c,{
  formation:`<div class="seaSignals">${choices}</div>`,
  combat:`<div class="flagOrders">${command('retire')}</div>`,
  sailing:`<div class="flagOrders">${command('press')}${q?'':lower}</div>`
 },target);
 return {body:body+(q?lower:''),
  status,recall:q?btn('nav:withdraw',q.go==null?'撤回旗令':'召回') :''};
}
