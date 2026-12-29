// Presentation policy only. Do not issue an order, estimate damage, or write
// a preference from here. Availability and the selected battery come from
// bridgeSolution, the same read-only assessment used by the full helm.
import {active,danger,live} from '../sim/world.js';
import {underSail} from '../sim/navalSail.js';
import {helmKeys} from '../game/propulsion.js';

const single={more:'进一挡',less:'退一挡',stop:'车钟停车'};
export function helmLabels(w,u){
 const {more,less,stop}=w.rules>=7?helmKeys(u.s.drive):single;
 return {more,less,stop,up:more,down:less,neutral:stop,rudder:'转舵'};
}

export function bridgeCaptain(w){
 const current=live(w,w.officers?.flag??w.flag);
 if(current&&current.team===0)return current;
 return active(w,0)[0]||null;
}

export function bridgeAlarm(u,w){
 // Show visible fire immediately. The other three thresholds follow the
 // existing emergency repair cues in the captain AI. They do not trigger it.
 const reason=u.fire>0?'起火':u.parts[0]<.2?'舵舱重创':u.parts[2]<.28?(underSail(w,u)?'中舱重创':'轮机重创'):
  danger(u)<.52?'舰体重创':'';
 return {reason,ongoing:u.repair>0,available:u.kits>0&&u.repair<=0};
}

export function bridgeCue({paused,device,goal},solution,alarm){
 const {advice,mount,ready,banks}=solution;
 // A friendly crossing the predicted line always remains visible, even
 // during a capture objective or an unrelated emergency on deck.
 if(mount.risk)return {tone:'warning',text:'友舰「'+mount.risk.name+'」 · 艏炮误伤风险'};
 if(solution.brief?.tone==='warning')return solution.brief;
 if(alarm.reason&&!alarm.ongoing&&alarm.available){
  return {key:'T',tone:'warning',text:alarm.reason+' · T 抢修'};
 }
 if(solution.screen)return solution.screen;
 if(solution.brief&&!advice.key&&!mount.pending&&!solution.withdraw)return solution.brief;
 if(solution.withdraw)return advice;
 if(mount.pending&&paused)return {key:'play',text:mount.turret?mount.status:'艏炮瞄准中',inline:true};
 if(banks.some(b=>b.ordered))return {text:'齐射待命',inline:true};
 if(advice.key==='Q'&&ready.length&&ready.every(b=>b.opening))return {key:'Q',text:'齐射预令',inline:true};
 if(paused&&advice.key==='G'&&mount.hitWindow&&['manta','lance'].includes(device)&&mount.limited)
  return {key:'G',text:'艏炮就绪',inline:true};
 if(paused&&goal!=='capture'&&!advice.key&&!ready.length&&banks.some(b=>b.wait>.021)&&
    !mount.hitWindow&&solution.reason==='装填中')return {key:'play',text:'装填中 · 暂停',inline:true};
 return advice;
}

// Only surface a damaged escort when it needs attention. A change here
// affects the short roster, never the selection or a captain's orders.
export function escortWatch(all,leader){
 let first=null,count=0;
 for(const u of all){
  if(u===leader||u.disabled||u.team!==leader.team)continue;
  const alarm=bridgeAlarm(u);
  if(!alarm.reason||alarm.ongoing)continue;
  count++;
  if(!first||danger(u)<danger(first))first=u;
 }
 return {first,count};
}
