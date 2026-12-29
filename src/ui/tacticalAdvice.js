import {angle,D,direction,dist} from '../math.js';
import {abilityArc,checkDevice,manualTarget,DEVICE_REACH,REQUIRE_TARGET,SUPPORT,patient,mountWindow,smokeScreens} from '../sim/devices.js';
import {rotary,mountState} from '../sim/navalMounts.js';
import {withdrawalLine} from '../sim/navalWithdrawal.js';
import {canBoard,live,spotted,sideOf,sideKey,reach,deltaAim,arc} from '../sim/world.js';
import {gunWindow,layeredPlan} from '../sim/guns.js';
import {bankOpening} from '../sim/navalBattery.js';
import {toKnots} from '../sim/navalMotion.js';
import {underSail,splitDrive} from '../sim/navalSail.js';
import {chargeError,readyToRush} from '../sim/battleTactics.js';
import {helmLocked} from '../sim/navalHelm.js';
import {windAngle,NO_GO} from '../game/propulsion.js';
import {payOut} from '../game/whaler.js';
import {bargeTime} from '../game/ordnance.js';
import {canBrake} from '../game/flywheel.js';
import {canFold} from '../game/biometry.js';
import {bowWarning} from './bowWarning.js';
import {intelLevel} from '../sim/battleIntel.js';
import {contactName,battleStatus} from './battleIntel.js';

export const sideName=s=>s<0?'左舷':'右舷';
// Old bridges used the unscaled log. Keep metres per second in the simulation.
export const battleKnots=(w,u)=>w.rules>=6?toKnots(u.speed):u.speed;
export const logValue=n=>(Math.abs(n)<.05?0:n).toFixed(1);
// A visible firing opportunity is not a prediction of the opposing captain's
// target. Only offer smoke before the guns train, while it can cut that sight
// line. The marker, close range and an existing cloud can all defeat the hint.
export function openingScreen(w,u){
 if(!w.marine||!u.smokes||u.disabled||w.rules<6)return null;
 let count=0,largest=0,threat;
 for(const v of w.ships){
  if(v.team===u.team||v.disabled||!v.unlash||!spotted(w,v,u.team))continue;
  const side=sideOf(v,u),left=bankOpening(w,v,side);
  if(!left||left>1.8||!v.fireAtWill||!smokeScreens(w,u,u,[v]))continue;
  const ready=gunWindow(w,v,u,side).ready;
  count+=ready;
  if(ready>largest){largest=ready;threat=v}
 }
 if(count<(w.goal==='survive'&&w.flag===u.id?4:8))return null;
 // The selected opponent in the return-fire line can be pointing away
 // while a different vessel has the opening. Name the actual gun line.
 if(intelLevel(w,threat)!=='identified')return {key:'N',tone:'warning',text:'敌炮指向本舰 · ⇧N 烟幕'};
 const name=[...threat.name],label=name.length<=8?threat.name:'…'+name.slice(-6).join('');
 return {key:'N',tone:'warning',text:'「'+label+'」舷炮将就位 · ⇧N 烟幕'};
}
const ram=u=>u.device==='auger'||u.device==='bastion';
const bow=u=>u.device==='manta'||u.device==='lance';
const turning=(delta,arc)=>{
 const remaining=Math.ceil((Math.abs(delta)-arc)/D-1e-8);
 return remaining>0?(delta<0?'左':'右')+'转 '+remaining+'°':'';
};
export const bankTurn=(u,t,side=sideOf(u,t))=>turning(deltaAim(u,t,side),arc(u,side));
export function specialName(w,u){
 return payOut(w,u)?'松开鲸索':canBrake(u)?'抱闸定向':canFold(u)?'折翼备炮':bargeTime(w,u)>0?'扯断引线':'';
}

// Resolve G exactly as Command.send does. A locked target must not be silently
// replaced just because a different ship happens to be inside the mount arc.
export function deviceSolution(w,u,locked){
 const offensive=REQUIRE_TARGET.includes(u.device),support=SUPPORT.includes(u.device);
 const action=specialName(w,u),name=action||u.s.trait.action;
 const target=offensive&&!action?locked||manualTarget(w,u):null;
 const visible=target&&spotted(w,target,u.team)?target:null;
 const ally=support?patient(w,u):null;
 const turret=rotary(w,u),progress=mountState(w,u);
 const pending=progress?.pending||u.chase?.guns.some(g=>!g.fired);
 const angle=abilityArc(u,w),range=DEVICE_REACH[u.device],limited=angle<180;
 const error=checkDevice(w,u,target);
 const train=turret&&visible&&!pending&&!u.cool?mountWindow(w,u,visible):null;
 const alternate=!!(turret&&u.device==='winch'&&error&&!u.cool&&visible&&
  !checkDevice(w,u,visible,1));
 const freeAim=u.device==='furnace'&&!target&&!error;
 // The UI must not announce an unseen target picked by indirect fire.
 const ready=!error&&(!offensive||!!visible||freeAim||!!action);
 const hitWindow=ready&&!!visible&&!action;
 const risk=hitWindow&&bow(u)?bowWarning(w,u,visible):null;
 const underway=w.rules>=10&&u.effect>0&&['kite','bastion','auger','clipper','vigil','nautilus','ray','swift'].includes(u.device);
 const status=progress?progress.status:pending?'瞄准中':risk?'友舰在炮线内':
  underway&&!action?'生效中 '+Math.ceil(u.effect)+' 秒':
  ready?(freeAim?'向前喷射':train?'转架约 '+(Math.ceil(train.train*10)/10).toFixed(1)+' 秒':
   hitWindow&&(bow(u)||u.device==='mortar')?'可发射':'可用'):
  u.cool>0?(turret?'装填 ':'冷却 ')+Math.ceil(u.cool)+' 秒':!visible&&offensive?'未对准':
   error.includes('米内无目标')?'未对准':error.includes('转架限位')?'转架限位':error||'待命';
 return {name,action,ready,pending,status:battleStatus(w,status),hitWindow,risk,target:visible,ally,offensive,support,limited,range,angle,freeAim,
  turret,train,alternate,detail:progress?.detail||(limited&&!action?(turret?'转架':'艏')+' ±'+angle+'° · '+range+' 米':support||offensive&&!action?range+' 米':'')};
}

export function enemyMount(w,t,u){
 if(intelLevel(w,t)!=='identified')return '';
 if(t.chase?.guns.some(g=>!g.fired))return '敌艏炮瞄准中';
 if(mountState(w,t)?.pending)return t.device==='winch'?'敌鲸叉已升起':'敌臼炮瞄准中';
 if(ram(t))return t.effect>0?'敌舰正在冲刺':'敌舰有撞角';
 if(!REQUIRE_TARGET.includes(t.device)||specialName(w,t))return '';
 if(!checkDevice(w,t,u))return '敌'+t.s.trait.action+'可用';
 return '';
}

export function objective(w){
 if(w.withdrawal)return battleStatus(w,withdrawalLine(w));
 if(w.goal==='survive')return '守住旗舰'; // The adjacent clock is already a countdown.
 if(w.gate){
  const flag=live(w,w.bell?.cargo??w.flag);
  if(!flag)return '';
  const dx=Math.max(0,w.gate.x-flag.x),dz=Math.max(0,Math.abs(flag.z-w.gate.z)-w.gate.r);
  return (w.bell?'护送'+flag.name:w.goal==='guard'?'护送领航船':'旗舰突围')+' · 距出口 '+Math.ceil(Math.hypot(dx,dz))+' 米';
 }
 if(['capture','flag'].includes(w.goal)){
  const t=live(w,w.priority);
  return (w.goal==='capture'?'夺取':'瘫痪')+(intelLevel(w,t)==='identified'?'「'+t.name+'」':'敌方旗舰');
 }
 return '';
}

// Only expose operating limits, exclusive inputs and costs. Full trait
// descriptions and scenario tips are not active firing solutions.
export function deviceTip(u,w){
 if(!u)return '';
 if(underSail(w,u)){
  if(u.device==='swift')return '前帆 · 9 秒';
  if(u.device==='kite')return '侧帆 · 9 秒';
 }
 if(w?.rules>=10){
  if(u.device==='bastion')return '冲刺 · 7 秒内锁舵';
  if(u.device==='auger')return '冲刺 10 秒 · 可修正航向';
 }
 if(w?.rules>=12&&u.device==='hive')return '旋翼机 ×4 · '+DEVICE_REACH.hive+' 米';
 if(w?.rules>=6&&u.device==='winch')return 'G 前舱 · ⇧G 后舱';
 const reach=DEVICE_REACH[u.device];
 const arc=abilityArc(u,w);
 return [arc<180?(w&&rotary(w,u)?'转架':'舰艏')+' ±'+arc+'°':'',
  reach?(SUPPORT.includes(u.device)?'友舰 ':'')+reach+' 米':''].filter(Boolean).join(' · ');
}

export function weaponsTip(u,w){
 if(!u)return '未选舰船';
 const detail=deviceTip(u,w);
 return 'G '+(u.s.trait.action||'舰技')+(detail?' · '+detail:'');
}

// Repeated state can light a control without adding a second line of text.
const inline=(text,key)=>({text,key,inline:true});
const rush=u=>u.device==='bastion'?'锁舵冲刺':'钻艏冲刺';
export function suggest(w,u,{target:t,ready,assigned,mount:g},reason){
 if(w.withdrawal){
  const a=w.withdrawal;
  if(a.reason==='recall')return inline('追击舰未归队');
  if(a.reason==='rally')return {text:a.auto?'减速等队':'归队间隔 ≤ 260 米'};
  if(a.reason==='cable')return g.action==='松开鲸索'?{key:'G',text:g.action}:inline('缆索未解');
  if(a.reason==='pursuit'||a.reason==='fire')return inline(a.reason==='fire'?'仍在受击':'追兵未脱离');
  return inline(a.reason==='clear'?'脱离中':a.auto?'自动撤离':'手动撤离');
 }
 if(u.charge){
  if(helmLocked(w,u))return {text:'锁舵 '+Math.ceil(u.effect)+' 秒'};
  if(t?.id===u.charge.target&&ram(u)&&g.ready&&intelLevel(w,t)==='identified'&&readyToRush(w,u,t))
   return {key:'G',text:'舰艏已对准 · '+rush(u)};
  return inline('拦撞中');
 }
 const prize=w.goal==='capture'&&live(w,w.priority);
 if(prize&&intelLevel(w,prize)==='identified'&&canBoard(prize)){
  if(u.board===prize.id)return {text:'接舷中 · 友舰误伤风险'};
  return t===prize&&assigned?{key:'B',text:'B 接舷'}:{text:'目标可接舷'};
 }
 if(g.pending)return inline(g.turret?g.status:'艏炮瞄准中');
 if(g.action)return inline(g.action,'G');
 if(g.support&&g.ready&&g.ally)return {key:'G',text:'支援 · '+g.ally.name};
 const sail=underSail(w,u),stopped=Math.abs(u.speed)<.5;
 const intoWind=sail&&Math.abs(windAngle(u.h,w.wind))<=NO_GO;
 const pivot=splitDrive(w,u);
 if(!t&&!assigned&&pivot&&stopped&&u.hold)return inline('差速转向');
 if(!t&&(!intoWind||assigned))return inline(assigned?'目标丢失':'未目击敌舰');
 if(g.risk)return {tone:'warning',text:'艏炮误伤风险 · '+g.risk.name};
 if(g.alternate)return {text:'前舱受阻 · ⇧G 后舱'};
 if(g.hitWindow&&g.target===t&&(g.limited||!ready.length)){
  if(bow(u))return inline('艏炮可发射','G');
  if(u.device==='mortar')return inline('高抛可用','G');
  if(u.device==='winch')return {key:'G',text:'G 前舱 · ⇧G 后舱'};
  return inline(g.name,'G');
 }
 if(ready.length>1)return inline('双舷可射','Q');
 if(ready.length)return inline(sideName(ready[0].side)+' '+ready[0].count+' 门可射','Q');
 if(intoWind){
  if(!u.hold&&(u.auto||u.path.length||u.guide))return {text:'迎风换舷'};
  if(u.device==='swift'&&g.ready)return {key:'G',text:'顶风 · 前帆可用'};
  return {text:'顶风 · 帆力不足'};
 }
 if(w.rules>=6&&stopped&&u.hold)return inline(pivot?'差速转向':sail?'收帆':'停车');
 if(t&&intelLevel(w,t)==='silhouette')return inline('舰影未辨明');
 if(g.limited&&!u.cool){
  if(dist(u,t)>g.range)return inline(g.name+'射程 '+g.range+' 米');
  const turn=turning(g.train?.yaw??angle(direction(u,t)-u.h),g.angle*D);
  if(turn)return {text:g.name+' · '+turn};
  const error=checkDevice(w,u,t);
  if(error)return inline(battleStatus(w,error));
 }
 if(ram(u)&&!u.cool){
  if(w.rules<10)return inline(rush(u));
  const blocked=chargeError(w,u,t);
  if(blocked)return {text:battleStatus(w,blocked)};
  if(assigned&&g.ready&&intelLevel(w,t)==='identified'&&readyToRush(w,u,t))
   return {key:'G',text:rush(u)+'就绪'};
  return {text:'⇧E 拦撞 · G '+rush(u)};
 }
 if(w.rules>=4&&u.device==='regent'&&g.ready){
  const plan=layeredPlan(w,u);
  if(plan.target?.kind==='decoy')return {text:'分层齐射目标 · 诱饵'};
  if(plan.target&&spotted(w,plan.target,u.team)&&u[sideKey(plan.side)]>.021){
   const name=sideName(plan.side);
   if(plan.target!==t)return {text:name+'补射 · '+contactName(w,plan.target)};
   return {key:'G',text:name+'装填中 · G 补射'};
  }
 }
 if(reason==='装填中'||w.rules>=13&&reason?.includes('装填'))return inline(u.fireAtWill?'自动炮击 · 装填中':'装填中');
 if(reason==='射界外'){
  const turn=bankTurn(u,t);
  return inline(sideName(sideOf(u,t))+'射界外'+(turn?' · '+turn:''));
 }
 if(reason==='距离过远'||reason==='超出射程')return {text:sideName(sideOf(u,t))+'射程 '+Math.floor(reach(u,sideOf(u,t)))+' 米'};
 return reason?{text:battleStatus(w,reason)}:inline('待命');
}
