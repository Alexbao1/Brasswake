// Bay encounter only. t is the bridge's current contact, not a timer.
// Keep this pure so a paused frame or a replay cannot queue a second shot.
import {live,sideKey,sideOf} from '../sim/world.js';
import {gunWindow} from '../sim/guns.js';
import {pointWindow} from '../sim/pointGunnery.js';
import {bankOpening} from '../sim/navalBattery.js';
import {intelLevel,located} from '../sim/battleIntel.js';
import {withdrawalLine} from '../sim/navalWithdrawal.js';

export function firstFight(w,u,t,pointAim=false){
 const b=w.bayRun;
 if(!b||w.outcome||!u||u.team||u.disabled)return null;
 const goal=(b.beforeHaul?'击退快艇':'护住日志')+' · 命中 '+b.rounds+'/2 轮';
 if(w.withdrawal)return {goal:b.beforeHaul?'脱离接战':'带日志撤离',text:withdrawalLine(w)};
 const mark=live(w,b.skiff);
 if(!mark||t&&t!==mark||!located(intelLevel(w,mark)))
  return {goal,text:b.beforeHaul?'看不清快艇，注意保持距离':'看不清快艇，先护好日志'};
 if(b.exit==='beat')return {goal:'快艇正在撤离',text:'不用追，等它拉开距离'};
 const side=sideOf(u,mark),name=side<0?'左舷':'右舷',slot=sideKey(side);
 const free=w.rules>=13&&!u.fireAtWill;
 if(free&&u.unlash?.[slot]?.point)return {goal,text:name+'已记下落点，备好就开炮'};
 const bank=free?pointWindow(w,u,mark):gunWindow(w,u,mark,side);
 if(bank.ready){
  const prep=bankOpening(w,u,side);
  if(prep&&u.unlash[slot].target)return {goal,text:name+'已接令，备好炮再看射界'};
  if(u.fireAtWill)return {goal,text:name+'交给炮手了 · 按 C 改为手动'};
  if(free)return {goal,text:pointAim?'瞄住水线，略向船头偏 · 左键开炮':
   name+(b.rounds?'再中一轮':'看见快艇')+' · 按 Q 瞄准海面'};
  if(prep)return {goal,text:name+'备炮中 · 按 Q 可提前下令'};
  return {goal,text:name+(b.rounds?'再中一轮':'可开火')+' · 左击快艇或按 Q'};
 }
 if(bank.error==='装填中'||free&&u[slot]>.021)return {goal,text:(b.rounds?'再中一轮 · ':'')+name+'装填还需 '+Math.ceil(u[slot])+' 秒'};
 if(b.exit==='spent')return {goal,text:b.beforeHaul?'快艇要走了，等它离开再找白布箱':'快艇要走了，守住日志就能回港'};
 if(bank.error==='射界外'||bank.error==='炮位无法对准预计落点'||bank.error==='炮口无法转到此处'||bank.error==='船身移动中，落点将离开射界'){
  if(!w.tick)return {goal,text:'空格开战，等快艇到船侧 · 也可撤离'};
  return {goal,text:(b.rounds?'再中一轮 · ':'')+'等快艇进入'+name+'射界'};
 }
 return {goal,text:bank.error==='距离过远'||bank.error==='超出射程'?'快艇还在射程外，不必追':'炮线受阻，等它露出来'};
}
