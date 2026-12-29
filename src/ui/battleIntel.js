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
  line:range||'方向待测',order:'靠近或派船侦察',hull:'船型与伤势不明'};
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

export function watchJournal(w,count=3){
 const lines=[];
 for(let i=w.journal.length-1;i>=0&&lines.length<count;i--){
  const entry=w.journal[i],actor=entry.actor&&unit(w,entry.actor);
  if(actor?.team&&intelLevel(w,actor)!=='identified'||entry.team===1&&!actor)continue;
  if(w.ships.some(t=>t.team&&entry.message.includes('「'+t.name+'」')&&intelLevel(w,t)==='unknown'))continue;
  lines.unshift({...entry,message:publicMessage(w,entry.message)});
 }
 return lines;
}
