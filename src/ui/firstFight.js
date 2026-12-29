// Bay encounter only. t is the bridge's current contact, not a timer.
// Keep this pure so a paused frame or a replay cannot queue a second shot.
import {live,sideKey,sideOf} from '../sim/world.js';
import {gunWindow} from '../sim/guns.js';
import {pointWindow} from '../sim/pointGunnery.js';
import {bankOpening} from '../sim/navalBattery.js';
import {intelLevel,located} from '../sim/battleIntel.js';
import {objective} from './tacticalAdvice.js';

export function firstFight(w,u,t,pointAim=false){
 const b=w.bayRun;
 if(!b||w.outcome||!u||u.team||u.disabled)return null;
 const goal=(b.beforeHaul?'击退快艇':'护住日志')+' · 命中 '+b.rounds+'/2 轮';
 if(w.withdrawal)return {goal:b.beforeHaul?'脱离接战':'带日志撤离',text:objective(w)};
 const mark=live(w,b.skiff);
 if(!mark||t&&t!==mark||!located(intelLevel(w,mark)))
  return {goal,text:'快艇未辨明'};
 if(b.exit==='beat')return {goal:'快艇正在撤离',text:'已命中 '+b.rounds+' 轮'};
 const side=sideOf(u,mark),name=side<0?'左舷':'右舷',slot=sideKey(side);
 const free=w.rules>=13&&!u.fireAtWill;
 if(free&&u.unlash?.[slot]?.point)return {goal,text:name+'已定落点'};
 const bank=free?pointWindow(w,u,mark):gunWindow(w,u,mark,side);
 if(bank.ready){
  const prep=bankOpening(w,u,side);
  if(prep&&u.unlash[slot].target)return {goal,text:name+'齐射待命'};
  if(u.fireAtWill)return {goal,text:name+' · 自动炮击'};
  if(free)return {goal,text:pointAim?'左键 开火 · 右键 / Esc 取消':name+' · Q 瞄准'};
  if(prep)return {goal,text:name+'备炮中 · Q 预令'};
  return {goal,text:name+'可开火 · '+(w.rules===12?'左击 / Q':'Q')};
 }
 if(bank.error==='装填中'||free&&u[slot]>.021)return {goal,text:name+'装填 '+Math.ceil(u[slot])+' 秒'};
 if(b.exit==='spent')return {goal,text:'快艇正在撤离'};
 if(bank.error==='射界外'||bank.error==='炮位无法对准预计落点'||bank.error==='炮口无法转到此处'||bank.error==='船身移动中，落点将离开射界')
  return {goal,text:name+'射界外'+(!w.tick?' · 可撤离':'')};
 return {goal,text:bank.error==='距离过远'||bank.error==='超出射程'?'射程外':'炮线受阻'};
}
