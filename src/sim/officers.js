import {dist,coords,clamp,pickBy,direction} from '../math.js';
import {TACTICS,captainOf,validSignal} from '../game/captains.js';
import {BONDS,chorus,beacon,observer,hospital,grapple,covering,smokeTender} from '../game/bonds.js';
import {STEP,FORMS,active,live,spotted,inArc,reach,canBoard,danger,reefBetween,smokeBetween,journal} from './world.js';
import {stationSpan} from './helm.js';
import {intelLevel,located} from './battleIntel.js';
import {watchLane} from './battleTactics.js';
import {useSmoke,smokeScreens,checkSignalDevice,useSignalDevice,patient,SUPPORT} from './devices.js';

// Ship ids are local to this battle. A serial belongs to the player's career.
// Keep the original mission flag intact even after the player moves to another bridge.
export function flagshipId(w){
 return live(w,w.officers?.flag??w.flag)?.id||active(w,0)[0]?.id||0;
}
function giveWatch(w,u,post){
 const standing=post?.tactic||'guard',captain=post?.captain||'';
 u.officerLog??={captain,orders:0,links:[]};
 u.watch={captain,standing,tactic:standing,target:0,pending:null,station:'就位',search:null,falling:false,returning:false};
 if(w.rules>=11)Object.assign(u.watch,{formation:'wedge',pendingForm:null});
 if(w.rules>=12)u.watch.pendingDevice=null;
 if(u.column)u.watch.formation='wake';
}
export function commissionOfficers(w,book){
 if(book?.v!==1)return;
 w.officers={flag:w.flag,links:[],recent:null,screened:false};
 for(const u of active(w,0)){
  if(u.id===w.flag)continue;
  giveWatch(w,u,book.posts.find(p=>p.serial===u.serial));
 }
}
export function changeBridge(w){
 if(!w.officers)return;
 for(const u of w.ships)if(u.disabled&&u.watch){
  u.watch.pending=null;
  if(w.rules>=11){u.watch.pendingForm=null;u.watch.arrangement=''}
  if(w.rules>=12)u.watch.pendingDevice=null;
 }
 const flag=flagshipId(w);
 if(flag===w.officers.flag||!flag)return;
 w.officers.flag=flag;
 const u=live(w,flag);
 if(w.rules>=6){u.helm=null;u.centerAt=0}
 if(w.rules>=10)standDown(u);
 delete u.watch;
 Object.assign(u,{guide:0,slot:0,attack:0,focus:0,board:0,path:[],hold:false,holdHeading:u.h,
   auto:false,autoOrders:false,throttle:1,goal:null});
 for(const a of active(w,0))if(a.watch){a.guide=0;a.goal=null;a.watch.arrangement='';a.watch.returning=false}
 w.officers.screened=false;w.officers.reform=true;
 journal(w,'旗舰失能 · 已接管「'+u.name+'」',0,u.id);
}
export function addressees(w,{ship=0,division=0,ships}={}){
 const candidates=w.officers?active(w,0).filter(u=>u.watch&&u.id!==flagshipId(w)&&(!ship||u.id===ship)&&(!division||division===u.division)):[];
 if(ships===undefined)return candidates;
 // A malformed or outdated selection must never fall back to "all".
 if(w.rules<12||ship||division||!Array.isArray(ships)||!ships.length||ships.length>candidates.length)return [];
 const selected=candidates.filter(u=>ships.includes(u.id));
 return selected.length===ships.length?selected:[];
}
const signalWeather={mist:1.05,squall:1.35,dusk:.4,moon:.6};
const airTime=(w,a,b)=>1.1+dist(a,b)/160+(signalWeather[w.weather]||0)+(smokeBetween(w,a,b)?.life>0?1.15:0)+(reefBetween(w,a,b)?1.25:0);
const nearEcho=(w,a,b)=>a!==b&&chorus(a)&&chorus(b)&&dist(a,b)<=360&&!reefBetween(w,a,b);
const echoTime=(a,b)=>.47+dist(a,b)/390;
// A dispatch samples the physical channel at the instant it is sent. An
// intermediate ship can repeat once. No frame rate or RNG affects an ETA.
export function channel(w,u,tactic){
 const f=live(w,flagshipId(w)),reply=captainOf(u.watch.captain).reply;
 let base=airTime(w,f,u),via=0;
 if(nearEcho(w,f,u)){base=echoTime(f,u);via=f.id}
 if(chorus(u))for(const m of active(w,0)){
  if(m===f||!nearEcho(w,m,u))continue;
  const leg=nearEcho(w,f,m)?echoTime(f,m):airTime(w,f,m);
  const relay=leg+.12+echoTime(m,u);
  if(relay<base){base=relay;via=m.id}
 }
 const drill=w.rules>=10?1-.12*((f.training?.signals||0)+(u.training?.signals||0)):1;
 const seconds=clamp((base+reply)*(tactic==='rear'?.65:1)*drill,via?.6:tactic==='rear'?.95:1.25,7.5);
 return {ticks:Math.ceil(seconds/STEP-1e-8),via};
}
export const secondsLeft=(w,p)=>Math.max(0,(p.due-w.tick)*STEP);
const timeDisplay=n=>(Math.ceil(n*10-1e-6)/10).toFixed(1)+' 秒';
function mark(w,key,u,message){
 const a=w.officers;
 const log=u.officerLog;
 if(log&&!log.links.includes(key))log.links.push(key);
 let proof=a.links.find(v=>v.key===key);
 if(!proof){proof={key,count:0};a.links.push(proof)}
 proof.count++;proof.tick=w.tick;proof.by=u.name;
 a.recent={tick:w.tick,text:BONDS[key].name+' · '+u.name};
 journal(w,BONDS[key].name+' · '+message,0,u.id);
}
const receiptText=u=>u.name+' · '+TACTICS[u.watch.tactic].short+'已收令';
export function signalLine(w,compact=false){
 if(!w.officers)return '';
 const list=addressees(w);
 if(!list.length)return '仅旗舰在航';
 const pending=list.filter(u=>u.watch.pending||u.watch.pendingForm||u.watch.pendingDevice);
 if(pending.length){
  const last=Math.max(...pending.map(({watch:a})=>Math.max(a.pending?.due||0,a.pendingForm?.due||0,a.pendingDevice?.due||0)));
  return pending.length+' 艘待回旗 · '+timeDisplay(secondsLeft(w,{due:last}));
 }
 const recent=w.officers.recent;
 if(recent&&w.tick-recent.tick<75&&!(compact&&list.some(u=>receiptText(u)===recent.text)))return recent.text;
 const tally={};
 for(const {watch:p} of list){
  const key=p.falling?'避险':p.search?(p.station==='循灯寻迹'?'寻迹':'保留灯号'):TACTICS[p.tactic].short;
  tally[key]=(tally[key]||0)+1;
 }
 return Object.entries(tally).map(([k,n])=>k+' '+n).join(' · ');
}
const sighting=t=>({x:t.x,z:t.z});
// The two hoists share line of sight and signalmen but not a queue.
// A station change is never a new attack order (or a reset of the helm).
export function sendFormation(w,args){
 const form=args?.form;
 if(w.rules<11||!w.officers||!['wake','abreast','wedge'].includes(form)||Object.keys(args).length!==1)
  return '请选择全队阵形';
 const wing=addressees(w);
 if(!wing.length)return '没有能接令的僚舰';
 let sent=0;
 for(const u of wing){
  const a=u.watch;
  if((a.pendingForm?.form??a.formation)===form)continue;
  const {ticks,via}=channel(w,u,'guard');
  a.pendingForm={form,due:w.tick+ticks};
  if(via)mark(w,'echo',u,u.name+' 由 '+live(w,via).name+' 转达');
  sent++;
 }
 if(!sent)return '该阵形已下达';
 journal(w,'升旗 · '+FORMS[form]+'，等候 '+sent+' 艘回旗',0,w.officers.flag);
 return '';
}
function receiveFormation(w,u){
 const a=u.watch,p=a.pendingForm;
 if(!p||p.due>w.tick)return false;
 a.formation=p.form;a.pendingForm=null;
 if(u.column)delete u.column;
 // Only tactical receipts increment officerLog.orders: the crew call
 // attached to that counter speaks the current tactic, not a formation.
 const text=u.name+' · '+FORMS[p.form]+'已收令';
 w.officers.recent={tick:w.tick,text};
 journal(w,text,0,u.id);
 return true;
}
function sendDevices(w,list,target=0){
 // Check the entire selection before committing any signal or echo credit.
 const dispatch=[];
 for(const u of list){
  const error=checkSignalDevice(w,u,target);
  if(error)return u.name+' · '+error;
  const id=target||(SUPPORT.includes(u.device)?patient(w,u)?.id:0)||0;
  if(u.watch.pendingDevice?.target!==id)dispatch.push([u,id]);
 }
 if(!dispatch.length)return '该舰技令已下达';
 for(const [u,id] of dispatch){
  const {ticks,via}=channel(w,u,'device');
  u.watch.pendingDevice={target:id,due:w.tick+ticks};
  if(via)mark(w,'echo',u,u.name+' 由 '+live(w,via).name+' 转达');
 }
 journal(w,'升旗 · 发动舰技，等候 '+dispatch.length+' 艘回旗',0,w.officers.flag);
 return '';
}
function receiveDevice(w,u){
 const a=u.watch,p=a.pendingDevice;
 if(!p||p.due>w.tick)return;
 a.pendingDevice=null;
 const issue=useSignalDevice(w,u,p.target);
 // If the target just vanished, don't let the automatic officer immediately
 // answer the same order by attacking somebody else. Repairs remain enabled.
 a.deviceHold=w.tick+(issue?80:5);
 const text=u.name+' · '+(issue?'舰技未执行，'+issue:'已发动舰技');
 w.officers.recent={tick:w.tick,text};
 journal(w,text,0,u.id);
}
export function sendSignal(w,args){
 if(!w.officers||!args)return '请选择旗令与收令分队';
 if(w.rules<12&&(args.tactic==='device'||Object.hasOwn(args,'ships')))return '旧战局不支持该旗令';
 if(Object.hasOwn(args,'ships')&&!Array.isArray(args.ships))return '请明确选择收令舰';
 const isDevice=args.tactic==='device';
 if(!validSignal(isDevice?{ship:args.ship,division:args.division,tactic:'guard'}:args))return '请选择旗令与收令分队';
 const list=addressees(w,args),t=live(w,args.target);
 if(!list.length)return '该队没有能接令的僚舰';
 if(isDevice)return sendDevices(w,list,args.target);
 if(args.tactic==='focus'&&(!t||t.team!==1||!spotted(w,t,0)))return '请指定仍在视野内的敌舰';
 let sent=0;
 for(const u of list){
  const a=u.watch,p=a.pending,target=t?.id||0;
  const tactic=args.tactic==='resume'?a.standing:args.tactic;
  // A repeat never pushes back the current delivery. A contrary order
  // supersedes the old one even if the current standing order is identical.
  if((p||a).tactic===tactic&&(p||a).target===target&&(p||!u.column))continue;
  const {ticks,via}=channel(w,u,tactic);
  a.pending={due:w.tick+ticks,tactic,target,via,last:t?sighting(t):null};
  if(via)mark(w,'echo',u,u.name+' 由 '+live(w,via).name+' 转达');
  sent++;
 }
 if(!sent)return '该旗令已下达';
 journal(w,'升旗 · '+TACTICS[args.tactic].name+'，等候 '+sent+' 艘回旗',0,w.officers.flag);
 return '';
}
function restore(w,u,reason){
 const a=u.watch;
 a.tactic=a.standing;a.target=0;a.search=null;a.last=null;
 const text=u.name+' · '+reason+'，恢复'+TACTICS[a.standing].short;
 w.officers.recent={tick:w.tick,text};
 journal(w,text,0,u.id);
}
function receipt(w,u){
 const a=u.watch,p=a.pending;
 if(!p||p.due>w.tick)return false;
 if(u.officerLog)u.officerLog.orders++;
 a.pending=null;a.tactic=p.tactic;a.target=p.target;a.last=p.last;a.search=null;
 if(u.column)delete u.column;
 w.officers.recent={tick:w.tick,text:receiptText(u)};
 journal(w,captainOf(a.captain).name+'回旗 · '+u.name+' 执行'+TACTICS[a.tactic].name,0,u.id);
 return true;
}
function sightTarget(w,u,hasLight){
 const a=u.watch;
 if(a.tactic!=='focus')return;
 const t=live(w,a.target);
 if(!t){restore(w,u,'目标失能');return}
 if(spotted(w,t,0)){a.last=sighting(t);a.search=null;return}
 if(!hasLight||!a.last||a.search?.until<=w.tick){restore(w,u,'丢失目击');return}
 if(!a.search){
  a.search={...a.last,until:w.tick+140,started:false};
  w.officers.recent={tick:w.tick,text:u.name+' · 暂存最后灯号'};
 }
}

function choose(u,f,targets,captain){
 return pickBy(targets,t=>{
  const close=dist(u,t),line=dist(f,t);
  const score=captain.preference==='screen'?line*.8+close*.2:
   captain.preference==='arc'&&inArc(u,t)?close*.32:
   captain.preference==='weak'?close*.45+danger(t)*245:close;
  return score-(u.attack===t.id?19:0);
 });
}
function moveAs(u,mode,guide,slot,enemy,at,focus=enemy){
 const a=u.watch,target=enemy?.id||0,key=[mode,guide?.id||0,slot,target,at?.until||0].join('.');
 u.focus=focus?.id||0;
 if(a.formation&&guide&&guide.id===u.guide&&a.arrangement){
  if(u.form!==a.formation||u.slot!==slot){
   u.form=a.formation;u.slot=slot;u.goal=null;
  }
  if(a.station===mode){a.arrangement=key;return}
 }
 if(key===a.arrangement)return;
 a.arrangement=key;a.station=mode;
 if(u.marineSlot)delete u.marineSlot;
 if(u.helm!=null){u.helm=null;u.centerAt=0}
 Object.assign(u,{autoOrders:true,auto:!!target,guide:guide?.id||0,slot,
  attack:target,hold:false,board:0,path:at?[{x:at.x,z:at.z}]:[],throttle:a.formation&&guide?u.throttle:1,goal:null});
 if(guide){u.form=a.formation||'wedge';u.spacing=.86}
}
function standDown(u){
 const a=u.watch;
 if(!a)return;
 if(a.loaded){u.ammo=a.loaded;delete a.loaded}
 if(a.flank?.cover)delete a.flank;
 delete a.cover;
}
// A flag's own guards recognise the yard signal for a ramming run. It
// travels over the ordinary command channel. It cannot supersede an
// explicit order, a retreat, or a captain's own damage threshold.
const coverRange=360;
function coverOrder(w,f,u){
 const a=u.watch,t=live(w,f.charge?.target);
 const suitable=t&&f.faction&&f.faction!=='common'&&f.faction===u.faction&&!a.pending&&a.tactic==='guard'&&
  !w.withdrawal&&!a.falling&&!a.relief&&!a.search&&dist(u,f)<=coverRange&&watchLane(w,u,f)&&
  watchLane(w,u,t)&&located(intelLevel(w,t));
 if(!suitable){standDown(u);return null}
 if(a.cover?.flag!==f.id||a.cover?.tick!==f.charge.tick||a.cover?.target!==t.id){
  standDown(u);
  a.cover={flag:f.id,tick:f.charge.tick,target:t.id,due:w.tick+channel(w,u,'focus').ticks};
 }
 if(w.tick<a.cover.due)return null;
 if(!a.loaded){
  a.loaded=u.ammo;u.ammo='chain';
  const text=u.name+' · 让出冲撞航路，换链弹牵制';
  w.officers.recent={tick:w.tick,text};
  journal(w,text,0,u.id);
 }
 return t;
}
function planFlank(w,f,u,all){
 const a=u.watch,t=live(w,u.attack);
 const cover=!!a.loaded;
 const strike=w.rules>=11&&a.tactic==='strike';
 if(!t||!cover&&a.tactic!=='focus'&&!strike||!watchLane(w,u,t)||!located(intelLevel(w,t))){
  delete a.flank;return;
 }
 // Independent interceptors split only if both captains chose the same
 // contact. A lone hunter keeps her own weapon-specific approach.
 const pair=strike&&all.filter(v=>v.watch?.tactic==='strike'&&v.attack===t.id);
 if(strike&&pair.length<2){delete a.flank;return}
 if(a.flank?.target===t.id&&a.flank.flag===f.id&&a.flank.cover===cover&&!!a.flank.strike===strike)return;
 const axis=direction(f,t);
 const wing=(pair||all.filter(v=>v.watch&&(v.watch.tactic==='focus'&&v.watch.target===t.id||v.watch.cover?.target===t.id)))
  .sort((x,y)=>coords(f,x,axis).r-coords(f,y,axis).r||x.id-y.id);
 const index=wing.indexOf(u);
 if(index<0){delete a.flank;return}
 const side=index*2===wing.length-1?(coords(f,u,axis).r>=0?1:-1):index*2<wing.length?-1:1;
 a.flank={target:t.id,flag:f.id,side,row:Math.min(index,wing.length-index-1),cover};
 if(strike)a.flank.strike=true;
}
function plan(w,f,u,all,targets,slot,prize){
 const a=u.watch,c=captainOf(a.captain),distToLead=dist(u,f);
 const rear=a.tactic==='rear',guard=a.tactic==='guard';
 const protect=prize&&a.target!==prize.id?prize.id:0;
 if(protect&&!a.spare)mark(w,'prize',u,u.name+' 对 '+prize.name+' 停止选射');
 a.spare=protect;
 const foes=targets.filter(t=>t.id!==protect);
 const prefer=choose(u,f,foes,c);
 // A second column has its own leader. Do not cross every other wake on
 // tick one to form a wedge around the player's ship. The captain may
 // break off at weapon range or on receiving a new tactical/form flag.
 if(u.column){
  const lead=live(w,u.column);
  if(!lead||w.withdrawal||a.falling)delete u.column;
  else{
   const mark=choose(u,lead,foes,c);
   if(mark&&(u.attack===mark.id||dist(u,mark)<reach(u)*1.13)){
    moveAs(u,lead===u?'带队截击':'掩护分队',null,0,mark);return;
   }
   if(lead!==u&&(u.attack||u.guide!==lead.id)){
    moveAs(u,'跟随分队',lead,u.columnSlot,null,null,mark);
    u.spacing=lead.spacing;
   }
   else if(u.attack)moveAs(u,'带队破阵',null,0,null,null,mark);
   a.station=lead===u?'带队破阵':'跟随分队';u.focus=mark?.id||0;
   return;
  }
 }
 // A ferry keeps making the crossing even when its captain is asked to
 // fire on a particular ship. Retreat can recall it like any other boat.
 if(w.bell?.cargo===u.id&&!w.withdrawal){
  a.station='驶向出口';a.arrangement='ferry';
  u.focus=(foes.find(t=>t.id===a.target)||prefer)?.id||0;
  if(!u.path.length){
   u.path=[{x:w.gate.x+240,z:w.gate.z}];u.guide=0;u.attack=0;u.auto=false;u.hold=false;u.goal=null;
  }
  return;
 }
 const screen=w.rules>=10?coverOrder(w,f,u):null;
 const ring=guard?a.cover?coverRange:Math.min(c.leash,318):c.leash;
 if(a.falling||rear){
  let rescue=null;
  if(a.falling){
   // The retreat destination is always available. An actual rescue also
   // needs a clear, short approach to a healthy ship, including the flag.
   rescue=pickBy(all.filter(t=>t!==u&&hospital(t)&&!t.watch?.falling&&danger(t)>.32&&dist(u,t)<=420&&
    !reefBetween(w,u,t)&&(w.rules>=5||!t.watch?.rescuedBy)),t=>dist(u,t));
   // Keep orders recorded under v4 on their original path through a replay.
   if(w.rules<5&&!rescue&&hospital(f))rescue=f;
   if(rescue&&rescue.id!==a.rescuedBy)mark(w,'shelter',u,u.name+' 向 '+rescue.name+' 靠拢');
  }
  a.rescuedBy=rescue?.id||0;
  a.tail=!rescue;
  a.relief=0;
  moveAs(u,a.falling?(rescue?'靠近救护船':'撤回避险'):'后列掩护',rescue||f,slot,null,null,prefer);
  return;
 }
 a.tail=false;a.rescuedBy=0;
 // Once a ship has turned home it must get well inside the perimeter
 // before giving chase again. This prevents oscillation on the boundary.
 // The tail of a long column may be further aft than a cautious
 // captain's leash. Reaching her own berth must release the recall.
 const berth=w.rules>=11?stationSpan(a.formation,slot,.86):0;
 if(a.cover)a.returning=false;
 else if(a.returning?distToLead<Math.max(ring*.72,berth+12):distToLead>Math.max(ring,berth+54))a.returning=!a.returning;
 if(a.returning){a.relief=0;moveAs(u,'超距归队',f,slot,null,null,prefer);return}
 if(a.search){
  a.relief=0;
  if(dist(f,a.search)>ring+40){
   moveAs(u,'保留灯号，等候接近',f,slot,null,null,prefer);return;
  }
  moveAs(u,'循灯寻迹',null,0,null,a.search);
  if(!a.search.started){
   a.search.started=true;
   mark(w,'light',u,u.name+' 搜索最后一次目击点');
  }
  return;
 }
 let enemy;
 if(guard){
  if(smokeTender(u,a.captain)&&!w.officers.screened&&f.repair>0&&dist(f,u)<=155&&
   !reefBetween(w,u,f)&&smokeScreens(w,u,f,foes)&&!useSmoke(w,u)){
   w.officers.screened=true;mark(w,'smoke',u,u.name+' 为旗舰施放烟幕');
  }
  let relief=null;
  if(covering(u,a.captain)){
   const wounded=all.filter(v=>v!==u&&v.watch?.falling&&dist(u,v)<285);
   const dangerZone=foes.filter(t=>dist(f,t)<=ring+35&&wounded.some(v=>dist(v,t)<210));
   relief=choose(u,f,dangerZone,c);
   if(relief&&a.relief!==relief.id)mark(w,'cover',u,u.name+' 换哨，接防 '+relief.name);
  }
  a.relief=relief?.id||0;
  if(relief&&screen)standDown(u);
  enemy=relief||screen||choose(u,f,foes.filter(t=>dist(f,t)<(u.attack===t.id?235:192)),c);
 }else{
  a.relief=0;
  if(a.tactic==='focus')enemy=foes.find(t=>t.id===a.target&&dist(f,t)<=ring+90);
  else{
   // A captain can put a spotted contact in gun range without taking
   // her hull beyond the leash. The order grants neither sight nor range.
   const margin=w.rules>=11?Math.max(42,reach(u)*.58):42;
   enemy=choose(u,f,foes.filter(t=>dist(f,t)<ring+margin),c);
  }
 }
 if(enemy)moveAs(u,a.relief?'接防追兵':screen?'链弹掩护':guard?'拦截近敌':a.tactic==='focus'?'奉令集火':'自主截击',null,0,enemy);
 else moveAs(u,a.tactic==='focus'?'等待接近':guard?'贴身护卫':'等待战机',f,slot,null,null,prefer);
}
// Chart stations can be on either side of the flagship. The first escort
// slot in a battle wedge is starboard. Keep each pair on its own side on
// joining; continuously re-sorting by bearing during a turn would make
// the pair change places again. This does not reorder command recipients.
function wingSlots(f,wing){
 const slots=wing.map((_,i)=>i+1);
 for(let i=0;i+1<wing.length;i+=2){
  if(coords(f,wing[i]).r+1<coords(f,wing[i+1]).r){
   slots[i]=i+2;slots[i+1]=i+1;
  }
 }
 // A lone port scout has no starboard partner to swap with. Leave the
 // opposite station empty rather than bringing her across the flag's bow.
 if(wing.length%2&&coords(f,wing.at(-1)).r< -1)slots[wing.length-1]++;
 return slots;
}
export function updateOfficers(w){
 if(!w.officers)return;
 changeBridge(w);
 const f=live(w,w.officers.flag);
 if(!f)return;
 const all=active(w,0);
 // A refloated former flagship now sails as a consort. Never transfer
 // the player's wheel back or resurrect the former flagship's orders.
 if(w.rules>=11)for(const u of all)if(u!==f&&!u.watch&&u.recalled){
  giveWatch(w,u,u.officerLog);w.officers.reform=true;
 }
 const wing=all.filter(u=>u.watch);
 const hasLight=all.some(beacon)&&all.some(observer);
 let decide=w.tick%5===1||w.officers.reform;
 w.officers.reform=false;
 if(!f.repair)w.officers.screened=false;
 for(const u of wing){
  const a=u.watch,c=captainOf(a.captain),last=a.tactic,search=a.search;
  if(w.rules>=12)receiveDevice(w,u);
  if(w.rules>=11&&receiveFormation(w,u))decide=true;
  if(receipt(w,u))decide=true;
  if(a.cover&&(w.tick===a.cover.due||!f.charge||a.pending))decide=true;
  sightTarget(w,u,hasLight);
  if(last!==a.tactic||search!==a.search)decide=true;
  const fall=danger(u)<c.withdraw+(a.falling?.11:0);
  if(fall!==a.falling){a.falling=fall;decide=true}
  if(u.attack&&(!live(w,u.attack)||!spotted(w,live(w,u.attack),0)))decide=true;
 }
 const boarding=live(w,f.board);
 const prize=boarding&&canBoard(boarding)&&spotted(w,boarding,0)&&all.some(v=>grapple(v)&&dist(v,boarding)<=380)?boarding:null;
 if(!decide&&w.officers.boarding===(prize?.id||0))return;
 w.officers.boarding=prize?.id||0;
 const targets=active(w,1).filter(t=>spotted(w,t,0));
 if((w.rules>=11||w.rules>=7&&w.marine)&&w.officers.slots?.length!==wing.length)w.officers.slots=wingSlots(f,wing);
 wing.forEach((u,i)=>{
  // A port scout can leave the opposite wing empty, but a column needs
  // a contiguous order, including after the leading ship is lost.
  const slot=u.watch.formation==='wake'?i+1:w.officers.slots?.[i]??i+1;
  plan(w,f,u,all,targets,slot,prize);
 });
 if(w.rules>=10)for(const u of wing)planFlank(w,f,u,all);
}
