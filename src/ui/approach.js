import {dist,esc} from '../math.js';
import {typeName} from '../game/shipNames.js';
import {engagePatrol} from '../game/campaign.js';
import {createBattle} from '../sim/battle.js';
import {live,spotted,sideOf} from '../sim/world.js';
import {fireCheck} from '../sim/guns.js';
import {sideName,deviceSolution} from './tacticalAdvice.js';

function facing(w,u,t){
 const g=deviceSolution(w,u,t),err=fireCheck(w,u,t);
 const guns=[];
 if(!err)guns.push(sideName(sideOf(u,t))+'炮');
 if(g.hitWindow)guns.push((u.team?'':'G ')+g.name);
 const note=err==='射界外'?'舷炮未对准':err==='距离过远'?'舷炮够不到':'舷炮受阻';
 return {name:typeName(u.s),guns,note};
}

// Project the real bearing opening. engagePatrol replaces the request,
// campaign counters and the course on these private copies. It never mutates
// the campaign fleet or world clock. No ticks, orders or crew actions here.
export function estimateContact(c,id){
 const draft={...c,cruise:structuredClone(c.cruise)};
 if(engagePatrol(draft,id,false))return null;
 const w=createBattle(draft.battle.spec);
 const u=live(w,w.flag),t=live(w,w.priority);
 if(!u||!t||!spotted(w,t))return null;
 return {metres:Math.round(dist(u,t)),own:facing(w,u,t),enemy:facing(w,t,u)};
}

export function approachPanel(c,p){
 if(p?.kind!=='enemy')return '';
 const line=estimateContact(c,p.id);
 if(!line)return '';
 const row=(v,us)=>`<div>${us?'我':'敌'} · ${esc(v.name)}
  <em class="${v.guns.length?(us?'good':'bad'):''}">${esc(v.guns.length?v.guns.join(' / '):v.note)}</em></div>`;
 return `<div class="approachPanel" data-tip="按当前方位估计双方旗舰可下令的武器。炮架就位后重新校射，实际命中还取决于时机和弹道。按空格可暂停航行。">
  <div>按航向接战 · 旗舰相距 ${line.metres} 米</div>
  ${row(line.own,true)+row(line.enemy,false)}</div>`;
}
