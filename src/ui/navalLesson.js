// Optional F encounter only. No timers, pauses or orders originate in this
// module. The side card follows the real gun solution and stops at the
// first signal visit, even if the captain simply returns to the bridge.
import {esc} from '../math.js';
import {live,spotted} from '../sim/world.js';
import {underSail} from '../sim/navalSail.js';
import {windAngle,CLOSE_HAUL} from '../game/propulsion.js';
import {ico,btn,keycap} from './kit.js';

export const firstWatch=d=>d.w?.rules>=7&&d.w.scenarioId==='patrol'&&d.w.contact==='lesson'&&
 d.a?.c?.cruise?.guide!==false&&d.showTip!==false&&!d.lessonDismissed&&!d.w.outcome&&!d.w.withdrawal&&!d.photo;
const point=d=>d.a?.c?.cruise?.lessonLight!==false;

function launched(w,u){
 if(u.score.shots)return true;
 // A raised harpoon counts as a device use even if its traverse expires.
 // Only a departing spear (or one still attached) is proof of a shot.
 return u.device==='winch'&&w.cables.some(q=>q.owner===u.id&&(q.phase==='cast'||q.phase==='bound'));
}

export function lessonStep(d,solution,cue,alarm){
 if(!firstWatch(d)||d.ordersOpen||alarm.reason||solution.screen||cue.tone==='warning')return null;
 const w=d.w,u=d.leader,{mount:g,banks,ready,level,target}=solution;
 if(!u||u.disabled||u.id!==w.flag||g.risk||u.board||u.auto)return null;
 if(d.flagVisited){
  if(d.paused&&w.ships.some(v=>v.watch?.pending&&!v.disabled))
   return {action:'play',key:'空格',title:'传令',text:'继续战斗才能传达旗令。',label:'继续战斗'};
  return null;
 }
 if(w.time>24||g.pending||banks.some(b=>b.ordered))return null;
 if(!launched(w,u)){
  if(w.time>9)return null;
  // Only point at the ship chosen by the actual weapon. The contact card
  // can also be showing a different mount's target or just a nearby sail.
  const sight=(t,side)=>t&&t===target&&level==='identified'?{from:u.id,to:t.id,side}:null;
  if(cue.key==='Q'&&ready.length&&!ready.some(b=>b.opening)){
   const bank=ready[0],aim=ready.length===1?sight(bank.target,bank.side):null;
   const group=(bank.side<0?'左舷':'右舷')+' '+bank.count+' 门炮';
   let text=ready.length>1?'两舷的炮各有目标。':group+'已瞄准。';
   if(aim&&target.name.length<=5){
    const ship=u.name.length+target.name.length<=5?u.name:'';
    text=ship+group+'对准了「'+target.name+'」。';
   }
   return {action:'fire',key:'Q',title:'第一轮齐射',text,label:'舷炮齐射',aim};
  }
  if(cue.key==='G'&&g.hitWindow&&g.ready&&u.device==='winch')
   return {action:'skill',key:'G',title:'船头的鲸叉',text:'鲸叉瞄准前舱后自动发射。',label:g.name,aim:sight(g.target,0)};
  return null;
 }
 const spear=u.device==='winch';
 if(!w.officers||w.time<1||level!=='identified'||target!==live(w,w.priority))return null;
 // Pausing during a reload does not cancel the chance to inspect the
 // signal board. A new firing opportunity still takes precedence.
 if(cue.key&&cue.key!=='play'&&!(spear&&g.action==='松开鲸索'))return null;
 if(underSail(w,u)&&Math.abs(windAngle(u.h,w.wind))<=CLOSE_HAUL)return null;
 if(!w.ships.some(v=>v.team&&!v.disabled&&v!==target&&spotted(w,v)))return null;
 const wing=w.ships.filter(v=>v.watch&&!v.disabled);
 if(!wing.length||wing.some(v=>v.watch.pending||v.watch.falling||v.officerLog?.orders))return null;
 return {action:'bridge',key:'Tab',title:'指挥僚舰',text:w.rules>=11?'右上角能给全队下令。想单独叫一艘船，再按 Tab。':'选旗令时，战斗会暂停。',label:'分队旗令'};
}

// The signal desk already selects the current target or the first sighting.
// Highlight a real, enabled order. Never alter the recipient or retarget it.
export function lessonPennant(d,eligible,focus,available){
 if(!d.flagLesson||!firstWatch(d)||!point(d)||!eligible.length)return null;
 if(['winch','freight'].includes(d.leader?.device)){
  if(available('guard'))return {order:'guard',text:'让僚舰回到身旁护卫。'};
  if(available('strike'))return {order:'strike',text:'让僚舰离队迎敌。直接返回可保留护卫。'};
  return null;
 }
 if(focus&&available('focus'))return {order:'focus',text:'让僚舰追击你选中的敌舰。'};
 return null;
}

// A slow freighter has another choice during the first reload. Keep this
// in the normal, non-blocking advice slot and defer to real warnings.
export function lessonCue(d,solution,cue,alarm){
 if(!d.flagVisited||d.leader?.device!=='freight'||!firstWatch(d)||d.paused||
    d.ordersOpen||d.leader.auto||d.leader.board||d.leader.id!==d.w.flag||d.w.time>12||
    !d.leader.score.shots||alarm.reason||cue.tone==='warning'||cue.key||
    solution.brief||solution.screen||solution.level!=='identified'||
    !solution.mount.ready||solution.reason!=='装填中')return cue;
 return {key:point(d)?'G':undefined,text:'船尾放个浮桶，试着引开炮火。'};
}

export function lessonSide(root,step,d){
 const box=root.querySelector('#battleLesson');
 const light=step&&point(d)?(d.paused?'shade':'ring'):'';
 // Same text may describe a different ship. Never cache the aim by name.
 d.lessonAim=box&&light==='shade'?step.aim:null;
 if(!box)return;
 if(box.dataset.step===(step?.action||'')&&box._line===step?.text&&box._light===light)return;
 box._light=light;
 box._line=step?.text;
 box.dataset.step=step?.action||'';
 root.querySelector('.lessonSpot')?.classList.remove('lessonSpot');
 root.classList.toggle('lessonShade',light==='shade');
 root.classList.toggle('lessonSight',light==='shade'&&(step.action==='fire'||step.action==='skill'));
 if(!step){
  box.hidden=true;
  box.replaceChildren();
  return;
 }
 const control=root.querySelector('[data-act="b:'+step.action+'"]');
 if(!control){box.hidden=true;return}
 if(light)control.classList.add('lessonSpot');
 box.hidden=false;
 box.innerHTML=`<header>${ico(step.action==='bridge'?'flag':'compass',19)}${esc(step.title)}
  ${btn('b:skipLesson','跳过教学','push ghost','本场不再显示首战引导')}</header>
  <p>${esc(step.text)}</p>
  <div class="lessonKey"><small>快捷键</small>${keycap(step.key)}<strong>${esc(step.label)}</strong></div>`;
}
