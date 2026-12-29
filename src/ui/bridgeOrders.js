// Presentation policy only. Do not issue an order, estimate damage, or write
// a preference from here. Availability and the selected battery come from
// bridgeSolution, the same read-only assessment used by the full helm.
import {active,danger,live} from '../sim/world.js';
import {underSail} from '../sim/navalSail.js';
import {helmKeys} from '../game/propulsion.js';

const wheel='按住 A 左转、D 右转，松开后舵回正。';
const single={
 more:'进一挡',less:'退一挡',stop:'车钟停车',
 up:'每按一次提高一挡，依次为倒车、停车、微速、半速、全速。',
 down:'每按一次降低一挡。减到停车后，再按一次进入倒车挡。',
 neutral:'回到停车挡。船身仍会滑行，倒车制动需要时间。',
 rudder:wheel+'航速越低越难转。停稳后先按 W 前进或 S 倒车。'
};
export const helmLabels=(w,u)=>w.rules>=7?helmKeys(u.s.drive):single;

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

export function bridgeCue({paused,tick,device,goal},solution,alarm){
 const {advice,mount,ready,banks}=solution;
 const play=tick?'继续':'开战';
 // A friendly crossing the predicted line always remains visible, even
 // during a capture objective or an unrelated emergency on deck.
 if(mount.risk)return {tone:'warning',text:'友舰「'+mount.risk.name+'」 · 艏炮误伤风险'};
 if(solution.brief?.tone==='warning')return solution.brief;
 if(alarm.reason&&!alarm.ongoing&&alarm.available){
  return {key:'T',tone:'warning',text:alarm.reason+'　T 抢修'};
 }
 if(solution.screen)return solution.screen;
 if(solution.brief&&!advice.key&&!mount.pending&&!solution.withdraw)return solution.brief;
 if(solution.withdraw)return advice;
 if(mount.turret&&mount.pending)return paused?{key:'play',text:'转架瞄准中　空格继续'}:advice;
 if(paused&&mount.pending)return {key:'play',text:'艏炮瞄准中　空格继续'};
 if(banks.some(b=>b.ordered))return {text:paused?'齐射待命　空格继续':'齐射待命 · 就位后校射'};
 if(advice.key==='Q'&&ready.length&&ready.every(b=>b.opening)){
  return {key:'Q',text:'Q 齐射预令'};
 }
 if(paused&&advice.key==='Q'&&ready.length){
  const side=ready[0].side<0?'左舷':'右舷';
  return {key:'Q',text:'Q '+play+' · '+(ready.length>1?'双舷齐射':side+' '+ready[0].count+' 门齐射')};
 }
 if(paused&&advice.key==='G'&&mount.hitWindow&&['manta','lance'].includes(device)&&mount.limited){
  return {key:'G',text:'G 发射并'+play+' · 保持艏向'};
 }
 if(paused&&goal!=='capture'&&!advice.key&&!ready.length&&banks.some(b=>b.wait>.021)&&
    !mount.hitWindow&&solution.reason==='装填中'){
  return {key:'play',text:'空格继续装填'};
 }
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
