import {angle,D,direction,dist,timer} from '../math.js';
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
import {helmKeys,windAngle,NO_GO} from '../game/propulsion.js';
import {payOut} from '../game/whaler.js';
import {bargeTime} from '../game/ordnance.js';
import {canBrake} from '../game/flywheel.js';
import {canFold} from '../game/biometry.js';
import {bowWarning} from './bowWarning.js';
import {intelLevel} from '../sim/battleIntel.js';
import {contactName,publicMessage} from './battleIntel.js';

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
 if(intelLevel(w,threat)!=='identified')return {key:'N',tone:'warning',text:'敌炮朝向这里，Shift + N 放烟。'};
 const name=[...threat.name],label=name.length<=8?threat.name:'…'+name.slice(-6).join('');
 return {key:'N',tone:'warning',text:'「'+label+'」舷炮将就位，Shift + N 放烟。'};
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
 const status=progress?progress.status:pending?'瞄准中':risk?'慎射 · 有友舰':
  underway&&!action?'生效中 '+Math.ceil(u.effect)+' 秒':
  ready?(freeAim?'向前喷射':train?'转架约 '+(Math.ceil(train.train*10)/10).toFixed(1)+' 秒':
   hitWindow&&(bow(u)||u.device==='mortar')?'可发射':'可用'):
  u.cool>0?(turret?'装填 ':'冷却 ')+Math.ceil(u.cool)+' 秒':!visible&&offensive?'未对准':
   error.includes('米内无目标')?'未对准':error.includes('转架限位')?'转架限位':error||'待命';
 return {name,action,ready,pending,status:publicMessage(w,status),hitWindow,risk,target:visible,ally,offensive,support,limited,range,angle,freeAim,
  turret,train,alternate,detail:progress?.detail||(limited&&!action?(turret?'转架':'艏')+' ±'+angle+'° · '+range+' m':support||offensive&&!action?range+' m':'')};
}

export function enemyMount(w,t,u){
 if(intelLevel(w,t)!=='identified')return '';
 if(t.chase?.guns.some(g=>!g.fired))return '敌艏炮瞄准中';
 if(mountState(w,t)?.pending)return t.device==='winch'?'敌鲸叉已升起':'敌臼炮瞄准中';
 if(ram(t))return t.effect>0?'敌舰正在冲刺':'留意敌舰撞角';
 if(!REQUIRE_TARGET.includes(t.device)||specialName(w,t))return '';
 if(!checkDevice(w,t,u))return '敌'+t.s.trait.action+'可用';
 return '';
}

export function objective(w){
 if(w.withdrawal)return withdrawalLine(w);
 if(w.goal==='survive')return '守住旗舰 '+timer(Math.max(0,w.limit-w.time));
 if(w.gate){
  const flag=live(w,w.flag);
  if(!flag)return '';
  const dx=Math.max(0,w.gate.x-flag.x),dz=Math.max(0,Math.abs(flag.z-w.gate.z)-w.gate.r);
  return (w.goal==='guard'?'护送领航船':'旗舰突围')+' · 距出口 '+Math.ceil(Math.hypot(dx,dz))+' 米';
 }
 if(['capture','flag'].includes(w.goal)){
  const t=live(w,w.priority);
  return (w.goal==='capture'?'夺取':'瘫痪')+(intelLevel(w,t)==='identified'?'「'+t.name+'」':'敌方旗舰');
 }
 return '';
}

export function deviceTip(u,w){
 const pick=w?.rules>=13?'点选敌舰':w?.rules>=12?'右键选舰':'点选敌舰';
 if(w?.rules>=12&&u.device==='hive')return (w.rules>=13?'点选敌舰。':'右键选定敌舰。')+'G 放飞四架旋翼机投网，J 派攻击机沿橙色航线投弹。等前一批离架就能再起飞，炸弹也会伤及友船。';
 if(w?.rules>=10&&u.device==='bastion')return pick+'，Shift + E 全速拦撞。对准后按 G 冲刺，7 秒内锁舵。舰艏正撞侧舷可破坏轮机，偏离船中则会撞偏对方。';
 if(w?.rules>=10&&u.device==='auger')return pick+'，Shift + E 全速拦撞。按 G 冲刺 10 秒，仍能修正航向。用钻头撞进侧舷会持续破舱 6 秒，对方可抢修。';
 if(underSail(w,u)){
  if(u.device==='swift')return '船头迎风、航速掉下来时，先按 W 展帆。按 G 后按住 A 或 D，借前帆转出红区，持续 9 秒。';
  if(u.device==='kite')return '风从侧面吹来时，先按 W 展帆，再按 G 张侧帆。持续 9 秒，横风下帆力最多提高 24%。顶风时先转出红区。';
 }
 return u.s.trait.combat;
}
export function weaponsTip(u,w){
 if(!u)return '先选中一艘友舰，查看它的武器射界。';
 if(underSail(w,u)&&['swift','kite'].includes(u.device))return 'G '+u.s.trait.action+'。'+deviceTip(u,w);
 const a=abilityArc(u,w);
 if(w?.rules>=6&&u.device==='winch')return 'G 瞄前舱，Shift + G 瞄后舱。鲸叉能向左右各转 108°，对准后才发射。别让友舰挡在中间。';
 if(w?.rules>=6&&u.device==='mortar')return 'G 臼炮能越过礁石，左右各转 79°。下令时已选好落点，敌舰变速可能躲开。';
 if(a<180)return 'G '+u.s.trait.action+'覆盖舰艏 ±'+a+'°，射程 '+DEVICE_REACH[u.device]+' 米。Q 另用两侧舷炮。';
 if(ram(u))return w?.rules>=10?deviceTip(u,w):'G '+u.s.trait.action+(u.device==='bastion'?'会锁定一段航向。':'期间仍能转舵。')+'先预判交点，留出冲刺距离。';
 if(SUPPORT.includes(u.device))return 'G '+u.s.trait.action+'支援 '+DEVICE_REACH[u.device]+' 米内的友舰。两舷可独立掩护。';
 return w?.rules>=13?'两舷分别装填。按 Q 瞄准，点船头前的水面，留出炮弹飞行的时间。右键退出瞄准。':
  '两舷分别装填。用 Q 齐射时，让目标落入有炮的一侧。敌舰的舰艏也可能带炮。';
}

// The prompt is an option, never a victory test or a bonus. Prefer a
// vulnerable prize over a tempting kill shot, and show actual Q/G targets.
export function suggest(w,u,{target:t,ready,assigned,mount:g},reason){
 if(w.withdrawal){
  const a=w.withdrawal;
  if(a.reason==='recall')return {text:'按 Tab 传令后列掩护，召回追击舰。'};
  if(a.reason==='rally')return {text:a.auto?'正在减速等队，注意掩护落单僚舰。':'让落单舰与最近友舰相距 260 米内。'};
  if(a.reason==='cable')return {text:g.action==='松开鲸索'?'按 G 松开鲸索，驶离交火区。':'仍有船被缠住，保持掩护。'};
  if(a.reason==='pursuit'||a.reason==='fire')return {text:u.smokes?'拉开距离，Shift + N 放烟断后。':'拉开距离，借岛礁遮住敌舰炮线。'};
  return {text:a.reason==='clear'?'保持脱离，重新遇敌会中断。':a.auto?'正领航脱离，可随时接舵。':'正在手动撤离，保持航速并等候僚舰。'};
 }
 if(u.charge){
  if(helmLocked(w,u))return {text:'锁舵中，约 '+Math.ceil(u.effect)+' 秒后可转向。'};
  if(t?.id===u.charge.target&&ram(u)&&g.ready&&intelLevel(w,t)==='identified'&&readyToRush(w,u,t))
   return {key:'G',text:u.device==='bastion'?'舰艏已对准，G 锁舵冲刺。':'舰艏已对准，G 冲刺时仍能转舵。'};
  return {text:underSail(w,u)?'正在拦撞，转舵或收帆可接管。':'正在拦撞，按 A 或 D 可接管。'};
 }
 const prize=w.goal==='capture'&&live(w,w.priority);
 if(prize&&intelLevel(w,prize)==='identified'&&canBoard(prize)){
  if(u.board===prize.id)return {text:'正接舷夺船，留意友舰误击。'};
  return t===prize&&assigned?{key:'B',text:'目标已弱，按 B 接舷夺船。'}:{text:(w.rules===12?'右键选中':'点选')+'任务目标，按 B 接舷夺船。'};
 }
 if(g.pending){
  if(g.turret)return {text:u.device==='winch'?g.status==='鲸叉飞行中'?'鲸叉已离架，等待命中。':'留出叉路，短暂遮挡会推迟发射。':'正在对准预计弹着点，急转可能超出限位。'};
  return {text:'艏炮瞄准中，急转会偏离射线。'};
 }
 if(g.action)return {key:'G',text:'按 G 可'+g.action+'。'};
 if(g.support&&g.ready&&g.ally)return {key:'G',text:'G 可支援「'+g.ally.name+'」。'};
 const sail=underSail(w,u),stopped=Math.abs(u.speed)<.5;
 const intoWind=sail&&Math.abs(windAngle(u.h,w.wind))<=NO_GO;
 const keys=w.rules>=7&&helmKeys(u.s.drive);
 const pivot=splitDrive(w,u)&&keys.stop+'后按住 A 或 D 可原地转向。';
 if(!t&&!assigned&&pivot&&stopped&&u.hold)return {text:pivot};
 if(!t&&(!intoWind||assigned))return {text:assigned?'已丢失目标，可解除锁定。':
  keys?'W '+keys.more+'，S '+keys.less+'。按住 A 左转、D 右转。':
  w.rules>=6?'W / S 换挡，按住 A 左转、D 右转。':'点海面移动，发现敌舰后点击锁定。'};
 if(g.risk)return {text:'艏炮可能误伤「'+g.risk.name+'」，留意炮线。'};
 if(g.alternate)return {text:'前舱叉路不通，Shift + G 可瞄后舱。'};
 if(g.hitWindow&&g.target===t&&(g.limited||!ready.length)){
  if(bow(u))return {key:'G',text:'按 G 发射，瞄准时保持艏向。'};
  if(u.device==='mortar')return {key:'G',text:'G 高抛越礁，留意目标转向。'};
  if(u.device==='winch')return {key:'G',text:'G 瞄准前舱，Shift + G 瞄后舱。'};
  return {key:'G',text:'按 G 使用'+g.name+'。'};
 }
 if(w.rules>=13&&ready.length)return {key:'Q',text:'Q 瞄准，左键点海面开炮。'};
 if(ready.length>1)return {key:'Q',text:'按 Q，两舷可各自开火。'};
 if(ready.length)return {key:'Q',text:'按 Q 用'+sideName(ready[0].side)+ready[0].count+' 门炮齐射。'};
 if(intoWind){
  if(!u.hold&&(u.auto||u.path.length||u.guide))return {text:'逆风时自动左右交替斜着走，叫作换舷。'};
  if(u.device==='swift'&&g.ready)return {key:'G',text:'G 调帆，按住 A 或 D 转出罗盘红区。'};
  return {text:'W 展帆，按住 A 或 D 转出罗盘红区。'};
 }
 if(w.rules>=6&&stopped&&u.hold)return {text:pivot||'按 W '+(keys?keys.more:'前进')+'，船动起来再转向。'};
 if(t&&intelLevel(w,t)==='silhouette')return {text:'只看见舰影。派船靠近，辨清船型。'};
 if(g.limited&&!u.cool){
  if(dist(u,t)>g.range)return {text:g.name+'射程 '+g.range+' 米，可接近。'};
  const turn=turning(g.train?.yaw??angle(direction(u,t)-u.h),g.angle*D);
  if(turn)return {text:g.name+'对准此舰还差'+turn+'。'};
  const error=checkDevice(w,u,t);
  if(error)return {text:publicMessage(w,error)+'，可调整航线。'};
 }
 if(ram(u)&&!u.cool){
  if(w.rules<10)return {text:'预判交点后可用 G 冲刺。'};
  const blocked=chargeError(w,u,t);
  if(blocked)return {text:blocked+'。'};
  if(assigned&&g.ready&&intelLevel(w,t)==='identified'&&readyToRush(w,u,t))
   return {key:'G',text:u.device==='bastion'?'G 锁舵冲刺，留心对手转向。':'G 钻艏冲刺，仍能转舵。'};
  return {text:(assigned?'':w.rules===12?'右键选舰，':'点敌舰，')+'Shift + E 拦撞，对准后 G 冲刺。'};
 }
 if(w.rules>=4&&u.device==='regent'&&g.ready){
  const plan=layeredPlan(w,u);
  if(plan.target?.kind==='decoy')return {text:'G 分层齐射会优先攻击诱饵。'};
  if(plan.target&&spotted(w,plan.target,u.team)&&u[sideKey(plan.side)]>.021){
   const name=sideName(plan.side);
   if(plan.target!==t)return {text:'G 将用'+name+'向「'+contactName(w,plan.target)+'」补射。'};
   return {key:'G',text:name+'装填中，可按 G 用另一层炮位补射。'};
  }
 }
 if(reason==='装填中'||w.rules>=13&&reason?.includes('装填'))return {text:u.fireAtWill?'舷炮装填中，已开自动炮击。':
  w.rules>=13?'装填时也可按 Q 瞄准。':'舷炮装填后可按 Q 开火。'};
 if(reason==='射界外'){
  const onAxis=Math.abs(Math.sin(direction(u,t)-u.h))<.092;
  return {text:onAxis?w.rules>=6?'按住 A 左转、D 右转，松开后舵回正。':'A / D 选择舷炮方向，E 可追击。':'若用'+sideName(sideOf(u,t))+'炮，还需'+bankTurn(u,t)+'。'};
 }
 if(reason==='距离过远'||reason==='超出射程')return {text:sideName(sideOf(u,t))+'炮射程 '+Math.floor(reach(u,sideOf(u,t)))+' 米。'};
 return {text:publicMessage(w,reason)||'可按 E 追击，或手动操舵。'};
}
