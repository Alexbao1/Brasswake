// Player-facing text for ship contacts. No reference to a ship, weapon
// preset, or crew list is returned to a tooltip or a minimap marker.
import {coords,dist,percent,clamp} from '../math.js';
import {shipSize} from '../game/shipSize.js';
import {typeName} from '../game/shipNames.js';
import {captainOf,TACTICS} from '../game/captains.js';
import {STEP,danger,unit} from '../sim/world.js';
import {intelLevel,located} from '../sim/battleIntel.js';
import {currentGear} from '../sim/navalHelm.js';
import {commandName} from '../game/propulsion.js';

export function contactName(w,t,level=intelLevel(w,t)){
 if(level==='identified')return t.name;
 if(level==='class')return typeName(t);
 return level==='silhouette'?shipSize(t.s)+'舰影':'未发现';
}

// The sighting is continuous, the plotted fix is not. A watcher cannot
// use a hover, a minimap or a pursuit line to resolve a distant heading.
export function contactPoint(t,level){
 if(level==='unknown')return null;
 if(located(level))return {x:t.x,z:t.z};
 if(level!=='silhouette')return null;
 const cell=80;
 return {x:Math.round(t.x/cell)*cell||0,z:Math.round(t.z/cell)*cell||0};
}
export function relativeBearing(u,p){
 const {f,r}=coords(u,p);
 if(f*f+r*r<1)return '近旁';
 return ['正前方','右前方','右舷','右后方','正后方','左后方','左舷','左前方'][(Math.round(Math.atan2(r,f)*4/Math.PI)+8)%8];
}
export function watchRange(w,u,t,level){
 const range=contactRange(w,u,t,level);
 return located(level)?relativeBearing(u,t)+' · '+range:range;
}
export function contactRange(w,observer,t,level=intelLevel(w,t)){
 if(!observer||level==='unknown')return '';
 if(level==='silhouette')return Number.isFinite(observer.h)?'约在'+relativeBearing(observer,contactPoint(t,level)):'方向待测';
 const d=dist(observer,t);
 return level==='class'?'约 '+Math.round(d/50)*50+' 米':Math.round(d)+' 米';
}

export function hullReport(t,level){
 if(!located(level))return '船况不明';
 const state=danger(t);
 const hull=state<.25?'濒临瘫痪':state<.5?'船体重创':state<.8?'船体受损':'未见重创';
 return t.fire>0?hull+' · 起火':hull;
}

function currentOrder(w,u){
 if(u.disabled)return '已失去战斗力';
 if(u.intent==='避让友舰')return '正在让行';
 if(u.watch){
  const a=u.watch,now=a.falling?'撤回避险':a.station&&a.station!=='就位'?a.station:TACTICS[a.tactic]?.name;
  const next=TACTICS[a.pending?.tactic];
  if(!next&&!a.falling){
   if(a.cover?.due>w.tick)return '等待冲撞旗号 · '+Math.ceil((a.cover.due-w.tick)*STEP)+' 秒';
   if(a.flank)return (a.flank.side>0?'右路':'左路')+(a.flank.cover?' · 链弹掩护':' · 集火');
  }
  return (now||'待命')+(next?' · '+next.short+'令在途':'');
 }
 if(u.charge)return '全速拦撞';
 if(w.withdrawal?.flag===u.id)return w.withdrawal.auto?'收队撤离':'手动脱离';
 if(u.board)return '准备接舷';
 if(u.attack)return '追击目标';
 if(u.auto)return '自主接敌';
 if(u.guide)return '跟随领舰';
 if(u.path?.length)return '沿航点前进';
 if(u.hold)return w.rules>=7?commandName(u.s.drive,0)+(Math.abs(u.speed)>.5?' · 滑行中':''):'停车挡';
 if(w.rules>=7&&u.helm!=null)return '手动操舵 · '+commandName(u.s.drive,currentGear(w,u));
 return u.helm!=null?'手动操舵':'保持航向';
}

export function watchNote(w,u,leader,level=intelLevel(w,u)){
 if(level==='unknown')return null;
 if(!u.team){
  const helmsman=u.watch?captainOf(u.watch.captain).name:u===leader?'你':'随船大副';
  const serial=u.serial>0?u.serial+' 号 · ':'';
  const condition=u.fire>0?'起火':u.repair>0?'抢修中':u.snare>0?'被缠住':u.rig<.55?'帆索受损':'';
  return {level,ally:true,title:serial+u.name,tag:'我方',
   line:typeName(u)+' · '+helmsman,order:currentOrder(w,u),
   hull:'舰体 '+percent(clamp(danger(u)))+(condition?' · '+condition:'')};
 }
 const range=contactRange(w,leader,u,level);
 if(level==='silhouette')return {level,ally:false,title:contactName(w,u,level),tag:'远望',
  line:range||'方向待测',order:'船型未辨明',hull:'船况不明'};
 const known=level==='identified';
 const closing=leader?((u.x-leader.x)*(u.vx-leader.vx)+(u.z-leader.z)*(u.vz-leader.vz))/Math.max(1,dist(leader,u)):0;
 const motion=closing< -1?'正在接近':closing>1?'正在远离':'距离平稳';
 return {level,ally:false,title:contactName(w,u,level),tag:known?motion:'敌舰',
  line:(known?typeName(u):shipSize(u.s))+(range?' · '+range:''),
  order:known?'敌舰 · '+u.s.role:'武器尚未辨明',hull:hullReport(u,level)};
}

// Orders can fail on an intervening hull. Do not disclose its identity
// in a gunnery error or a log line if the lookout cannot read the name.
export function publicMessage(w,text){
 if(!text||!text.includes('「')&&!text.includes('接防 ')&&!text.includes(' 停止选射'))return text;
 for(const t of w.ships){
  if(!t.team||!t.name)continue;
  const full='「'+t.name+'」',cover='接防 '+t.name,spare=' 对 '+t.name+' 停止选射';
  if(!text.includes(full)&&!text.endsWith(cover)&&!text.endsWith(spare))continue;
  const level=intelLevel(w,t);
  if(level==='identified')continue;
  const seen=level==='unknown'?'未辨明的敌舰':contactName(w,t,level);
  // Two company log formats in archived battles do not quote their names.
  if(text.endsWith(cover))text=text.slice(0,-cover.length)+'接防 '+seen;
  if(text.endsWith(spare))text=text.slice(0,-spare.length)+' 对 '+seen+' 停止选射';
  text=text.replaceAll(full,level==='unknown'?'不明障碍':'「'+seen+'」');
 }
 return text;
}

// Short statuses for existing command failures. Narrative and log entries
// keep their original wording, and hidden targets are always redacted first.
const statuses=new Map([
 ['请先选中友舰','未选友舰'],['请向僚舰发送分队旗令','僚舰受委任'],
 ['请指定仍在视野内的敌舰','未选可见敌舰'],['请指定有效的敌舰','目标无效'],
 ['请确认命令和收令舰','命令或收令舰无效'],['请选择旗令与收令分队','未选旗令或分队'],
 ['请明确选择收令舰','未选收令舰'],['请选择全队阵形','未选阵形'],['请选择海面','航点无效'],
 ['请确认目标','目标无效'],['装置已展开，请先收回','装置已展开'],['请指定敌舰','未选敌舰'],
 ['请选择另一艘友舰','需其他友舰'],['先选中要修正射击的敌舰','未选敌舰'],
 ['先选中看得见的敌舰','未选可见敌舰'],['本舰看不清目标，靠近或等烟散','本舰视线受阻'],
 ['岛礁侵入放飞通道，转向或驶离后再放飞','放飞通道受阻 · 岛礁'],
 ['岛礁侵入回收通道，转向或驶离后再放飞','回收通道受阻 · 岛礁'],
 ['等艏炮复位','艏炮复位中'],['等当前绝技结束','绝技生效中'],['等火箭架放空','火箭发射中'],
 ['等舰尾绞盘收妥','绞盘收回中'],['等风筒停稳','风筒转动中'],['等待上批艇队返航','艇队未归'],
 ['先展帆','帆力不足'],['先转出顶风区','正顶风'],['风从正后方吹来，侧帆吃不到风','正顺风 · 侧帆无力'],
 ['帆船不能倒车，收帆后仍会滑行','帆船无倒挡'],['需要留一份烟幕','需烟幕 ×1'],
 ['船头左右 45°、335 米以内需要一艘留有拖距的友舰','舰艏 ±45° · 335 米内无可拖友舰'],
 ['正被登舰、绞缠或钻破时才能弃货','需被登舰、绞缠或钻破'],
 ['撤离 · 请令追击舰归队','撤离 · 追击舰未归队'],['撤离 · 解开缆索','撤离 · 缆索未解'],
 ['撤离 · 甩开追兵','撤离 · 追兵未脱离'],['撤离令收回，继续执行战斗任务','撤离已取消'],
 ['快艇正在撤离，留意它的航向。','快艇正在撤离'],['快艇转舵避战，护好日志。','快艇转舵避战'],
 ['后帆正调回常位，留意推力和船头偏转。','后帆回位中'],
 ['请选择有效海面','落点无效'],['请把准星移到海面','海面外'],
 ['请单选开炮的船','仅限单舰开炮'],['请单独指定施放绝技的船','仅限单舰施放'],
 ['先击伤目标，再空投登舰队','敌舰舰体须 ≤ 89%'],['需要先发现敌舰','未目击敌舰'],
 ['先恢复甲板作业','甲板停用'],['先等锻炉送完弹匣','弹匣运送中'],
 ['起降甲板正忙，等机群离架或落稳','起降甲板正忙'],
 ['先带起船速，给自己留出退路','航速不足'],['先让船向前跑起来，免得引火上身','航速不足 · 自燃风险'],
 ['双炮转不过去，调正船头至 ±24°','舰艏射界 ±24°'],['让目标航路落在船头 ±12° 内','舰艏射界 ±12°'],
 ['给两舷都装好弹再借炮班','需双舷就绪'],['先放桩，等外堡坐稳','需下桩停稳'],
 ['360 米内没有看得到灯号、又能开火的友舰','360 米内无可应射友舰'],
 ['先带速，再掩护退路','航速不足'],['先让镜帆艇出水、展帆','镜帆艇未展开'],
 ['等外壳闭合再泄压','外壳未闭合'],['让敌船靠近左舷或右舷','目标在舷侧外'],
 ['先直航，让飞轮蓄满力','飞轮未蓄满'],['先带速，给飞轮留出水流','航速不足'],
 ['先展开水翼加速，至少留四秒翼程','需展翼加速 · 余程 ≥ 4 秒'],
 ['把目标转到聚光镜前方','目标不在镜前'],['敌舰已背向你，等它迎面驶来','需敌舰迎向本舰'],
 ['等艇队回舰后再派出','艇队未归'],['先等喷管停火','喷管工作中'],
 ['先等聚光镜收回','聚光镜未收回'],['船身移动中，落点将离开射界','落点将离开射界']
]);
function shortStatus(s){
 return statuses.get(s)??s.replace(/^选择 (\d+–\d+) 米内敌舰$/,'目标距离 $1 米')
  .replace(/^靠近至 (\d+) 米内$/,'射程 $1 米')
  .replace(/^先前进至 ([\d.]+) 节$/,'需前进 $1 节')
  .replace(/^(飞轮蓄能 \d+%) · 直航至满再发动$/,'$1')
  .replace(/^升撤离旗，全队收拢。驶离交火区后保持脱离 (\d+) 秒$/,'全队收拢 · 脱离须持续 $1 秒')
  .replace(/^(「.*」抱闸 · 转过 \d+°)，留意余滑$/,'$1 · 余转')
  .replace(/^(后帆(?:收紧|松一格|松两格))，([^。]+)。([^，]+)，水手稍后调回常位。$/,'$1 → 常位 · $2 · $3');
}
export function battleStatus(w,text){
 const safe=publicMessage(w,text);
 if(!safe)return safe;
 // Officer rejections can carry a player-chosen ship name, which may
 // itself contain the separator. Only shorten the actual error suffix.
 if(safe.includes(' · ')){
  const failed='舰技未执行，';
  for(const u of w.ships){
   if(u.team||!u.name||!safe.startsWith(u.name+' · '))continue;
   const suffix=safe.slice(u.name.length+3);
   const label=suffix.startsWith(failed)?'舰技失败 · '+shortStatus(suffix.slice(failed.length)):shortStatus(suffix);
   if(label!==suffix)return u.name+' · '+label;
  }
 }
 return shortStatus(safe);
}

export function watchJournal(w,count=3){
 const lines=[];
 for(let i=w.journal.length-1;i>=0&&lines.length<count;i--){
  const entry=w.journal[i],actor=entry.actor&&unit(w,entry.actor);
  if(actor?.team&&intelLevel(w,actor)!=='identified'||entry.team===1&&!actor)continue;
  if(w.ships.some(t=>t.team&&entry.message.includes('「'+t.name+'」')&&intelLevel(w,t)==='unknown'))continue;
  lines.unshift({...entry,message:battleStatus(w,entry.message)});
 }
 return lines;
}
