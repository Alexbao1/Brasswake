import {airborneStep,canRecoverFlight,flightDeckError,elevationOf} from '../game/airspace.js';
import {strikeDeck,strikeCarrier,strikeLoadout,flyStrike,hiveClearance} from './strikeWing.js';
import {beacon} from './acePayload.js';
import {crossPulse} from './acePulses.js';
import {advanceManoeuvre} from './aceManeuvers.js';
import {WHALE,payOut as canDetach} from '../game/whaler.js';
import {raiseSpear,winch,cut,whaleWindow} from './whaling.js';
import {rotary,mortarWindow} from './navalMounts.js';
import {toKnots} from './navalMotion.js';
import {DRAGON} from '../game/burner.js';
import {ignite,pump,spit,driftOil} from './burner.js';
import {FOUNDRY,WRIT} from '../game/dispatch.js';
import {offer,fireForge,release,catchPacket} from './dispatch.js';
import {reflect,silverFlight} from './silver.js';
import {strike as strikeBell,toll,attend} from './peal.js';
import {dropPiles,fortify} from './fortress.js';
import {skyReach,skyTime,LIFT} from '../game/observer.js';
import {openValves,condense,evaporate} from './mist.js';
import {canBrake,wound} from '../game/flywheel.js';
import {spin,brake} from './rotate.js';
import {transmit,relay} from './transmit.js';
import {SUN} from '../game/sun.js';
import {focus,illuminate} from './solar.js';
import {rushTime} from '../game/breacher.js';
import {endCharge,readyToRush} from './battleTactics.js';
import {aimForward} from './chasers.js';
import {bowArc} from '../game/bow.js';
import {reverse,gustFront,driftSmoke} from './gust.js';
import {trawl,spread as spreadNet} from './trawl.js';
import {orderShow,flower} from './fireworks.js';
import {outfitTender,recover} from './tenders.js';
import {easeOut} from './shells.js';
import {CHOIR,SCULL} from '../game/biometry.js';
import {sing,listen} from './resonance.js';
import {canFold} from '../game/biometry.js';
import {bargeTime,fireSeat} from '../game/ordnance.js';
import {castMines,payOut,lowerBoat,quench} from './launches.js';
import {indirectOrder} from './barrage.js';
import {MORTAR_ARC} from '../game/ordnance.js';
import {apiary,AIR_SLOTS,cradle,leaving,launchingTime,approachTime,catchFlight,landingTime} from '../game/flightDeck.js';
import {berthed,blockedSlip} from './cradle.js';
import {underSail,sailSkillError} from './navalSail.js';
import {clearRun} from './navalTraffic.js';
import { D,TAU,PI,angle,clamp,lerp,xy,coords,dist,sqdist,direction,ease,approach,pickBy,random } from '../math.js';
import { journal,signal,unit,live,engaged,locked,diver,anchored,reach,reload,active,enemies,reefBetween,smokeBetween,spotted,canSee,registerBoard,canBoard,harm,danger,resetDamage,zone,loose,sweptCircle,sideOf,width,sideKey,rangeToHull } from './world.js';
import { projectile,intercept,targetFor,layeredPlan,salvo,area } from './guns.js';

export const DEVICE_REACH={heron:730,regent:0,manta:492,ark:300,osprey:840,hive:774,gull:810,roost:823,winch:WHALE.reach,dock:135,dredge:260,tug:320,organ:621,raft:426,mortar:740,lance:719,furnace:DRAGON.reach,prism:SUN.reach,choir:CHOIR.range,clock:220,garden:300,revel:590,forge:FOUNDRY.range,mint:WRIT.range,skiff:639,abbey:280,leviathan:167,lantern:LIFT.reach,cyclone:300,citadel:479};
export const REQUIRE_TARGET=['heron','manta','osprey','hive','roost','winch','organ','raft','mortar','lance','furnace','prism','revel','mint','skiff','leviathan'];
export const SUPPORT=['ark','gull','tug','garden'];
const PASS_REEF=['osprey','hive','roost','organ','mortar','revel','gull','skiff'];
export const abilityArc=(u,w)=>u.device==='furnace'?DRAGON.arc:u.device==='prism'?SUN.arc:u.device==='mortar'?MORTAR_ARC:(u.device==='manta'||u.device==='lance')?bowArc(u.device):u.device==='winch'?(w?.rules>=6?Math.round(WHALE.swing/D):WHALE.arc):u.device==='leviathan'?72:180;
export const mountWindow=(w,u,t,side=-1)=>u.device==='winch'?whaleWindow(w,u,t,side):mortarWindow(w,u,t);
export function closestTarget(w,u,side=-1){
 const chosen=live(w,u.focus||u.attack||u.board);
 const distLimit=DEVICE_REACH[u.device]??760;
 const cone=abilityArc(u,w)*D;
 const list=enemies(w,u).filter(t=>t.id!==u.watch?.spare&&!diver(t)&&(w.rules<4||spotted(w,t,u.team))&&dist(u,t)<=distLimit&&
   (rotary(w,u)?!mountWindow(w,u,t,side).error:Math.abs(angle(direction(u,t)-u.h))<=cone));
 return list.includes(chosen)?chosen:pickBy(list,t=>dist(t,u)*(u.device==='mint'||u.device==='roost'?danger(t)+.38:1));
}
// A blocked gun must be able to explain why, without feeding impossible
// targets to a captain. Explicit locks still take precedence in the caller.
export function manualTarget(w,u,side=-1){
 const solution=closestTarget(w,u,side);
 if(solution||!rotary(w,u))return solution;
 return pickBy(enemies(w,u).filter(t=>t.id!==u.watch?.spare&&!diver(t)&&
   spotted(w,t,u.team)&&dist(u,t)<=DEVICE_REACH[u.device]),t=>dist(t,u));
}
export function patient(w,u){
 const list=active(w,u.team).filter(v=>dist(u,v)<=DEVICE_REACH[u.device]&&v.id!==u.id&&!diver(v));
 return pickBy(list,v=>u.device==='garden'?v.spirit+v.crew:danger(v)-v.fire*.061);
}
export function flight(w,u,t,n,line=null){
 for(let i=0;i<n;i++){
  const side=i%2?1:-1,type=line?'osprey':u.device;
  const air=!!AIR_SLOTS[type];
  const start=xy(u,air?i*4.41-.12*u.s.length:.171*u.s.length,side*(air?4.71:width(u)*.56+3.411));
  const kind=type==='roost'?'balloon':air?'wing':type==='raft'?'raft':'cutter';
  const speed=({roost:38,osprey:81,gull:72,hive:63,skiff:37,raft:25,garden:30,ark:33})[type];
  const q={...start,id:++w.entity,owner:u.id,team:u.team,type,kind,air,side,speed,i,n,y:air?u.s.deck+5:1.1,h:u.h,life:0,delay:i*.51,target:t.id,phase:'approach',home:false};
  if(air){
   if(w.rules>=7)q.elevation=0;
   q.delay=type==='hive'?apiary.delay+i*apiary.interval:i*(type==='gull'?.82:type==='osprey'?.623:.543);
   q.flightPhase='rail';q.run=0;
   if(line)strikeLoadout(q,line);
   const berth=cradle(line?strikeDeck(u.s):u.s,i);
   q.l=berth.l;berthPosition(q,u,berth);
  }
  if(['garden','ark','skiff'].includes(type))outfitTender(q,u,t);
  if(type==='raft'){
   q.phase='davit';q.run=0;
   q.l=fireSeat(u.s,side).l;lowerBoat(w,q,u,0);
  }
  w.flights.push(q);
 }
}
function cable(w,u,t,tow=false){
 const max=tow?337:u.device==='leviathan'?207:346;
 const l=dist(u,t);
 w.cables.push({id:++w.entity,owner:u.id,team:u.team,target:t.id,tow,life:tow?16:12,duration:tow?16:12,speed:tow?286:353,slack:l,limit:max+69});
 u.effect=tow?16:12;t.beamLock=1;
}
function smokeClouds(u){
 return [0,1,2].map(i=>({kind:'smoke',...xy(u,-u.s.length*(.22+i*.38)),r:47+i*3,life:21+i}));
}
// Test the same three plumes and sight exceptions used by the actual
// action. There is no move, zone id, charge, random draw or event on preview.
export function smokeScreens(w,u,ally,foes){
 if(u.disabled||u.smokes<1||diver(u))return false;
 const forecast={...w,zones:[...w.zones,...smokeClouds(u)]};
 return foes.some(t=>dist(ally,t)<420&&canSee(w,t,ally)&&!canSee(forecast,t,ally));
}
export function useSmoke(w,u){
 if(u.disabled||u.smokes<1||diver(u))return '没有可用烟幕';
 u.smokes--;
 for(const q of smokeClouds(u))zone(w,'smoke',q,q.r,q.life,u);
 signal(w,'smoke',u,{team:u.team});
 return '';
}
export function useRepair(w,u){
 if(u.disabled||u.repair>0||u.kits<1)return '无法抢修';
 if(danger(u)>.999&&u.parts.every(h=>h>.99)&&u.fire<=0&&u.rig>.99&&u.crew>.98)return '舰体完好';
 u.kits--;u.repair=11;u.fire=0;u.snare=0;u.coiled=0;u.stagger=0;
 resetDamage(u,u.s.hp*.056,w,u,.316,.047);signal(w,'care',u,{team:u.team});
 return '';
}
export function checkDevice(w,u,t,side=-1){
 return deviceError(w,u,t===undefined?manualTarget(w,u,side):t,null,side);
}
// A flag hoist is checked twice. Never reselect a target on receipt, or
// turn an aimed launch into a cable release if the device changed modes.
export function checkSignalDevice(w,u,target=0){
 if(w.rules<12||!u?.watch||u.disabled||u.team!==0)return '该船不能接收舰技令';
 if(!Number.isSafeInteger(target)||target<0)return '请确认目标';
 const t=live(w,target),key=u.device;
 const toggle=canDetach(w,u)||bargeTime(w,u)>0||canFold(u)||canBrake(u);
 if(target){
  if(!t)return '目标已失能';
  if(toggle)return '装置已展开，请先收回';
  if(SUPPORT.includes(key)){
   if(t===u||u.team!==t.team)return '请选择另一艘友舰';
   if(diver(t)||dist(u,t)>DEVICE_REACH[key])return '友舰在支援范围外';
  }else if(REQUIRE_TARGET.includes(key)||key==='regent'){
   if(t.team===u.team||!spotted(w,t,u.team))return '请指定仍在视野内的敌舰';
  }else return '该舰技无需指定船只';
 }else if(!toggle&&REQUIRE_TARGET.includes(key)&&key!=='furnace')return '请指定敌舰';
 const side=t?sideOf(u,t):-1;
 return deviceError(w,u,t,key==='regent'?layeredPlan(w,u,t):null,side,!!t);
}
export function useSignalDevice(w,u,target){
 const error=checkSignalDevice(w,u,target);
 if(error)return error;
 const t=live(w,target);
 return device(w,u,t,t?sideOf(u,t):-1,false,true);
}
function deviceError(w,u,t,layered,side=-1,designated=false){
 if(u.disabled)return '舰船已瘫痪';
 if(u.chase?.ace)return '等艏炮复位';
 if(u.manoeuvre&&(u.device==='cyclone'||u.device==='furnace'))return '等当前绝技结束';
 if(canDetach(w,u)||bargeTime(w,u)>0||canFold(u)||canBrake(u))return '';
 if(u.cool>0)return '还需 '+Math.ceil(u.cool)+' 秒';
 if(u.device==='gyro'&&wound(u)<1)return '飞轮蓄能 '+Math.floor(100*wound(u))+'% · 直航至满再发动';
 // Round the suggested speed up so the indicated tenth always suffices.
 if(underSail(w,u)){
  const reason=sailSkillError(w,u);
  if(reason)return reason;
 }else if(w.rules>=6&&(u.device==='swift'||u.device==='gyro')&&u.speed<3)return '先前进至 '+Math.ceil(toKnots(3)*10)/10+' 节';
 if(u.effect>0&&locked(u))return '装置运行中';
 const key=u.device;
 if(key==='furnace'&&!t)return '';
 if(REQUIRE_TARGET.includes(key)){
  const turret=rotary(w,u),sector=abilityArc(u,w);
  if(turret&&u.blind>0)return '瞄准受阻';
  if(turret&&t&&!spotted(w,t,u.team))return '需要先发现敌舰';
  if(!t||t.disabled||t.team===u.team||diver(t)||dist(t,u)>DEVICE_REACH[key]||!turret&&Math.abs(angle(direction(u,t)-u.h))>sector*D)return (sector<180?(turret?'转架':'舰艏')+' ±'+sector+'° · ':'')+DEVICE_REACH[key]+' 米内无目标';
  if(turret){
   const issue=mountWindow(w,u,t,side).error;
   if(issue)return issue;
  }
  if(!turret&&!PASS_REEF.includes(key)&&reefBetween(w,u,t))return '岛礁挡住航向';
  if(key==='prism'&&smokeBetween(w,u,t))return '烟幕隔断了光束';
  if((w.rules>=4||!PASS_REEF.includes(key))&&!spotted(w,t,u.team))return '需要先发现敌舰';
  if(key==='roost'&&danger(t)>.89)return '先击伤目标，再空投登舰队';
  if(key==='mint'&&danger(t)>.73&&t.spirit>.58)return '目标仍拒绝谈判';
 }else if(SUPPORT.includes(key)){
  const v=designated?t:patient(w,u);if(!v)return DEVICE_REACH[key]+' 米内无其他友舰';
  if(danger(v)>.998&&v.crew>.99&&v.spirit>.99&&v.fire<=0&&key!=='tug')return '附近友舰无需救援';
 }else if(key==='dawn'&&!w.ships.some(t=>t.disabled&&t.team===u.team&&t.defeat==='disabled'&&!t.recalled))return '没有可召回的友舰';
 else if(key==='crown'&&Math.max(u.port,u.star)<.61)return '两舷均已就绪';
 else if(key==='regent'){
  if(w.rules>=4){
   const plan=layered??layeredPlan(w,u);
   if(plan.error)return plan.error;
  }else if(!targetFor(w,u,-1)&&!targetFor(w,u,1))return '两舷射界内没有可攻击目标';
 }
 if(w.rules>=12&&key==='hive')return hiveClearance(w,u,false);
 if(w.flights.some(a=>a.owner===u.id))return '等待上批艇队返航';
 if(w.rules>=7&&AIR_SLOTS[key])return flightDeckError(w,u);
 return '';
}
export function device(w,u,choice,side=-1,manual=true,signalOrder=false){
 const line=canDetach(w,u);
 if(line){cut(w,u,line);return ''}
 if(canBrake(u)){brake(w,u);return ''}
 if(canFold(u)){u.effect=0;journal(w,'「'+u.name+'」收回水翼，准备射击',u.team,u.id);return ''}
 if(bargeTime(w,u)>0){quench(w,u);return ''}
 const t=signalOrder?choice:choice||(manual?manualTarget:closestTarget)(w,u,side),key=u.device;
 const chosen=signalOrder&&t;
 const layered=key==='regent'&&w.rules>=4?layeredPlan(w,u,chosen||null):null;
 const fail=deviceError(w,u,t,layered,side,!!chosen);
 if(fail)return fail;
 // Commit the activation only after the selected layer has queued a gun.
 if(layered&&!salvo(w,u,layered.side,layered.target,true))return '分层炮位无法对准预计落点';
 if(w.rules>=10&&manual&&u.charge&&(key==='gyro'||key==='swift'&&!underSail(w,u)))endCharge(u,w);
 let v;
 const pulse=(r=211,kind='pulse')=>zone(w,kind,u,r,1.72,u);
 const friends=r=>active(w,u.team).filter(q=>dist(q,u)<=r);
 const foes=r=>enemies(w,u).filter(q=>!diver(q)&&dist(q,u)<=r);
 const p=xy(u,u.s.length*.392);
 u.effect=2.33;
 switch(key){
  case 'swift':
   if(underSail(w,u))u.effect=9;
   else{u.turnLeft=PI*.5;u.effect=w.rules>=6?6:1.41}
   break;
  case 'freight':zone(w,'decoy',xy(u,-u.s.length*.74),8,26,u,{type:'barrel'});break;
  case 'kite':u.effect=9;break;
  case 'bastion':case 'auger':u.effect=rushTime(u.s);break;
  case 'heron':t.mark=26;zone(w,'flash',t,51,2.61,u);break;
  case 'clipper':u.effect=14;break;
  case 'crown':u[u.port>u.star?'port':'star']=0;break;
  case 'manta':case 'lance':aimForward(w,u,t,intercept);break;
  case 'ark':case 'gull':case 'garden':
   v=chosen||patient(w,u);flight(w,u,v,key==='gull'?2:1);break;
  case 'dawn':
   v=pickBy(w.ships.filter(q=>q.disabled&&q.team===u.team&&q.defeat==='disabled'&&!q.recalled),q=>-q.s.hp);
   Object.assign(v,{disabled:false,recalled:true,defeat:'',hull:v.s.hp*.233,rig:.76,parts:[.67,.53,.63,.56,.6],crew:.57,spirit:.61,surrender:0,speed:2.5,auto:true,path:[],hold:false});
   if(w.rules>=9)delete v.casualty;
   zone(w,'care',v,107,2.21,u);journal(w,'「'+v.name+'」收到了归航电报',u.team,v.id);break;
  case 'regent':{
   if(layered)break;
   // Preserve the original side choice and failed attempts for rules 1–3.
   let f=u.port<u.star?-1:1;
   if(!targetFor(w,u,f))f*=-1;
   salvo(w,u,f,targetFor(w,u,f),true);break;
  }
  case 'vigil':u.effect=14;u.flash=0;break;
  case 'osprey':case 'hive':case 'skiff':case 'roost':case 'raft':
   flight(w,u,t,({osprey:3,hive:4,skiff:2,roost:2,raft:2})[key]);break;
  case 'lantern':u.effect=skyTime;break;
  case 'cyclone':reverse(w,u);break;
  case 'tug':cable(w,u,chosen||patient(w,u),true);break;
  case 'winch':raiseSpear(w,u,t,side,!manual);break;
  case 'leviathan':
   cable(w,u,t);
   harm(w,u,t,28,{panic:.46,crew:.113});t.snare=6;
   registerBoard(w,u,t,.193);
   break;
  case 'dock':u.effect=18;break;
  case 'dredge':
   w.zones=w.zones.filter(z=>!['net','mine','oil'].includes(z.kind)||dist(z,u)>260);
   for(v of friends(260))v.snare=0;
   u.effect=6;pulse(260);break;
  case 'weaver':trawl(w,u);break;
  case 'diver':u.effect=12;u.fire=0;break;
  case 'mortar':case 'organ':indirectOrder(w,u,t);break;
  case 'layer':
   castMines(w,u);
   break;
  case 'furnace':ignite(u,t,manual?side>0:t&&Math.abs(angle(t.h-u.h))>1.24);break;
  case 'prism':focus(w,u,t);break;
  case 'choir':sing(w,u);break;
  case 'gyro':spin(w,u,side,manual);break;
  case 'mirror':reflect(w,u,manual?side:t?sideOf(u,t):-1);break;
  case 'fog':openValves(w,u);break;
  case 'clock':transmit(w,u);break;
  case 'revel':orderShow(w,u,t);break;
  case 'forge':fireForge(u);break;
  case 'mint':offer(u,t);break;
  case 'abbey':toll(u);break;
  case 'nautilus':u.effect=14;break;
  case 'ray':u.effect=12;break;
  case 'crab':u.effect=SCULL.duration;u.drift=t?-sideOf(u,t):-1;break;
  case 'citadel':dropPiles(u);break;
  default:throw new Error('无效装置 '+key);
 }
 u.cool=u.s.trait.cool;u.lastCast=w.time;u.castAge=0;u.score.casts++;
 signal(w,'device',u,{owner:u.id,team:u.team,type:u.device,label:u.s.trait.action});
 journal(w,'「'+u.name+'」 · '+u.s.trait.action,u.team,u.id);
 return '';
}


function berthPosition(q,u,slot){
 const {p,yaw=0,tilt=0}=slot;
 const n=xy(u,p[0],p[2]);
 q.x=n.x;q.y=p[1];q.z=n.z;q.h=angle(u.h+yaw);q.tilt=tilt;q.bank=slot.bank||0;q.attachment=slot;
 if(q.elevation!=null)q.elevation=q.y=p[1]+elevationOf(u);
}
function deckMove(w,u,q,dt){
 const s=q.strike?strikeDeck(u.s):u.s;
 if(q.flightPhase==='rail'){
  if(u.disabled)return false;
  if(q.delay>0){
   q.delay=Math.max(0,q.delay-dt);
   berthPosition(q,u,cradle(s,q.i));return true;
  }
  q.run+=dt;
  berthPosition(q,u,leaving(s,q.i,q.run));
  if(q.run>=launchingTime(q.type)){q.flightPhase='away';q.attachment=null}
  return true;
 }
 if(q.flightPhase==='berthing'){
  if(u.disabled)return false;
  q.run+=dt;
  // Reserve the last simulated frame for the deck latch. Ease into the
  // cradle even when the carrier's turn changed the approach duration.
  const clock=w.rules>=6?Math.min(q.duration,q.run+.05*clamp(1-(q.duration-q.run)/.41)):q.run;
  berthPosition(q,u,catchFlight(s,q.i,clock,q.catch));
  return q.run<q.duration;
 }
 return null;
}
function advanceFlight(w,q,dt){
 const u=unit(w,q.owner),t=q.waypoint||live(w,q.target);
 q.life+=dt;
 if(q.air){
  const result=deckMove(w,u,q,dt);
  if(result!==null)return result;
  if(q.strike&&!q.home)return flyStrike(w,q,u,dt);
 }
 if(q.water){
  const result=recover(w,u,q,dt);
  if(result!==null)return result;
 }
 if(q.phase==='davit')return lowerBoat(w,q,u,dt);
 if(q.delay>0){q.delay-=dt;q.x=u.x;q.z=u.z;return !u.disabled}
 if(!t||diver(t)||q.life>43){
  if(q.type==='raft'){signal(w,'splash',q);return false}
  q.home=true;
 }
 if(q.home&&q.water)return recover(w,u,q,dt);
 if((q.home&&u.disabled)||q.life>78)return false;
 let v=q.home?u:t;
 if(!v)return false;
 const r=dist(q,v);
 const carrier=q.strike?strikeCarrier(u):u;
 if(q.home&&r<Math.max(26,u.s.length*(q.air?.713:.382))&&(!q.air||w.rules<7||canRecoverFlight(w,q,carrier))){
  if(!q.air)return false;
  const a=coords(u,q);
  q.catch={p:[a.f,q.y-(w.rules>=7?elevationOf(u):0),a.r],yaw:angle(q.h-u.h),tilt:q.tilt||0,bank:q.bank||0};
  q.duration=approachTime(carrier.s,q.i,q.catch)+landingTime(q.type);
  // Leave clearance between floatplanes or gliders sharing a single lane.
  const crossing=w.rules>=12&&u.device==='hive'&&w.flights.some(f=>
   f.owner===u.id&&!!f.strike!==!!q.strike&&f.flightPhase!=='away');
  if(q.type==='osprey'||q.type==='gull'||crossing){
   const crowded=crossing||w.flights.some(f=>f.owner===u.id&&f.flightPhase==='berthing'&&f.duration-f.run>q.duration-(q.type==='gull'?.941:.572));
   if(crowded){
    q.y+=Math.max(0,Math.min(.677,66-q.y));
    if(w.rules>=7)q.elevation=q.y;
    q.h=angle(q.h+dt*.706);
    const pos=xy(q,dt*q.speed*.219);
    q.x=pos.x;q.z=pos.z;
    return true;
   }
  }
  q.flightPhase='berthing';q.run=0;
  return true;
 }
 const h=direction(q,v);
 let aim=xy(v,v.speed*clamp(r/(q.speed+1)*.48,0,3.96),q.home?0:q.side*(q.i+1)*2.61);
 let speed=q.speed;
 const skiff=q.type==='skiff',opposed=q.team!==v.team;
 if(!q.home&&skiff){
  if(q.phase==='approach'){
   aim=xy(t,-44,Math.min(193,r*.62+81)*q.side);
   if(dist(q,aim)<41||r<121||q.life>14)q.phase='attack';
  }else aim=intercept(q,t,61);
 }
 if(!q.home&&q.type==='osprey')speed*=clamp(1+.47*Math.cos(w.wind-h)*w.strength,.62,1.48);
 if(q.air&&w.rules>=7)speed=airborneStep(w,q,u,v,aim,speed,dt);
 else if(q.air){
  q.tilt=ease(q.tilt||0,q.home&&r<129?-.143:.014,3.42,dt);
  q.y=ease(q.y,q.home&&r<85?(q.type==='roost'?u.s.deck+52:q.type==='gull'?u.s.deck+29:u.s.deck+36):q.type==='hive'?33:q.type==='roost'?56:45,1.23,dt);
 }
 const turn=angle(direction(q,aim)-q.h);
 q.h=angle(q.h+clamp(turn,-dt*(q.air?2.83:1.618),dt*(q.air?2.83:1.618)));
 if(Math.abs(turn)>1.318)speed*=.411;
 if(q.air)q.bank=ease(q.bank||0,clamp(-turn*.72,-.467,.467),6.12,dt);
 const prev={x:q.x,z:q.z};
 q.x+=speed*Math.cos(q.h)*dt;q.z+=speed*Math.sin(q.h)*dt;
 if(!q.air&&reefBetween(w,prev,q,1.63)){
  signal(w,'splash',q);return false;
 }
 if(q.home)return true;
 const near=r<(skiff&&q.phase==='attack'?229:q.type==='raft'?21:42);
 if(near&&(!q.air||w.rules<7||!q.flightBlocked)){
  if(q.mission){
   if(!deliver(w,u,q,t))return false;
  }else switch(q.type){
   case 'osprey':
    projectile(w,u,q,q.y,h,Math.max(8,r),66,'mortar',48,{height:6});u.score.shots++;break;
   case 'hive':
    zone(w,'net',xy(t,31+q.i*12,(q.i-1.5)*34),36,17,u);break;
   case 'roost':registerBoard(w,u,t,.417+.191*(1-danger(t)),false,q);break;
   case 'gull':
    t.fire=0;resetDamage(t,t.s.hp*.135,w,u,.19,.07);zone(w,'care',t,57,1.4,u);break;
   case 'garden':
    t.crew=clamp(t.crew+.496);t.spirit=clamp(t.spirit+.591);t.surrender=0;
    zone(w,'care',t,69,2.25,u);break;
   case 'ark':
    t.fire=0;t.snare=0;resetDamage(t,t.s.hp*.26,w,u,.49,.082);zone(w,'care',t,71,2.4,u);break;
   case 'raft':area(w,u,q,68,96,'raft');return false;
   case 'skiff':
    projectile(w,u,q,.581,direction(q,intercept(q,t,61)),341,61,'torpedo',88);u.score.shots++;break;
  }
  q.home=true;q.phase='home';
 }
 return true;
}
function deliver(w,u,q,t){
 switch(q.type){
  case 'osprey':{
   const d=Math.max(1,dist(q,t));
   projectile(w,u,q,q.y,direction(q,t),d,d/2.4,'mortar',0,
    {payload:'mine',height:(q.y-1.34)/4,subRound:true});
   break;
  }
  case 'skiff':
   for(const offset of [-.105,.105]){
    projectile(w,u,q,.58,direction(q,t)+offset,338,61,'torpedo',65);
    u.score.shots++;
   }
   break;
  case 'raft':
   zone(w,'oil',q,38,w.weather==='squall'?10:21,u,{poured:true,y:.24});
   signal(w,'heat',q,{owner:u.id,team:u.team});return false;
  case 'gull':
   t.snare=0;t.fire=0;
   zone(w,'smoke',xy(t,0,q.side*29),50,12,u);break;
  case 'roost':
   t.crew=clamp(t.crew+.21);t.spirit=clamp(t.spirit+.18);
   t.surrender=Math.max(0,t.surrender-.36);zone(w,'care',t,49,1.7,u);break;
  case 'ark':
   t.kits++;zone(w,'care',t,55,1.6,u);break;
 }
 return true;
}
function tension(w,q,dt){
 const u=live(w,q.owner),t=live(w,q.target);
 q.life-=dt;
 if(!u||!t||diver(t)||q.life<=0||dist(u,t)>q.limit||reefBetween(w,u,t))return false;
 if(q.duration-q.life<Math.max(0,q.slack-.46*u.s.length)/q.speed)return true;
 q.slack=Math.max(q.salvage?(u.s.length+t.s.length)*.5+8:q.tow?93:(u.s.length+t.s.length)*.313+2,q.slack-dt*(q.tow?26:23));
 const force=clamp((dist(t,u)-q.slack)*.89,0,q.tow?30:24);
 const heading=direction(t,u),m=q.tow?.91:clamp(u.s.hp/(t.s.hp+u.s.hp),.29,.76);
 loose(w,t,heading,force*dt*m*2.23);loose(w,u,heading+PI,force*dt*(1-m)*2.23);
 t.h=angle(t.h+clamp(angle(heading-t.h),-.157,.157)*dt*force*.047);
 if(!q.tow)u.h=angle(u.h+clamp(angle(heading+PI-(q.broadside||0)*PI/2-u.h),-.066,.066)*dt*force*.031);
 t.beamLock=.34;u.beamLock=.34;
 return true;
}
export function fields(w,dt){
 for(const u of w.ships)if(u.solar)illuminate(w,u,dt);
 for(const z of w.zones){
  z.life-=dt;
  if(z.wave){
   // Process the outer rim once, even when the final time step lands
   // exactly on zero. A static contact at the advertised limit is valid.
   if(z.life<1e-8)z.life=0;
   crossPulse(w,z,unit(w,z.owner));continue;
  }
  if(z.life<=0)continue;
  const u=unit(w,z.owner);
  if(z.beacon)beacon(w,z);
  else if(z.kind==='pitch')spit(w,z,u,dt);
  else if(z.kind==='packet')catchPacket(w,z,u);
  else if(z.kind==='curtain')condense(w,z,u);
  else if(z.kind==='timing')relay(w,z,u);
  else if(z.kind==='gust')gustFront(w,z,u);
  else if(z.kind==='festival')flower(w,z,u);
  else if(z.kind==='bell')attend(w,z);
  else if(z.kind==='echo')listen(w,z);
  else if(z.kind==='smoke'){
   driftSmoke(z,dt);
   z.x+=Math.cos(w.wind)*dt*w.strength*3.11;z.z+=Math.sin(w.wind)*dt*w.strength*3.11;
   if(z.cold)evaporate(z,dt);else z.r+=dt*.31;
  }else if(z.kind==='decoy'&&z.type==='ghost'){
   silverFlight(w,z,u,dt);
  }else if(['mine','oil','net'].includes(z.kind)){
   if(z.kind==='oil')driftOil(w,z,dt);
   if(z.kind==='net'&&z.link){spreadNet(w,z,u);if(z.life<=0||z.fuse>0)continue}
   if(z.fuse>0){if(z.kind==='mine'&&z.line!==undefined)payOut(w,z,u,dt);else z.fuse-=dt;continue}
   for(const t of w.ships){
    if(diver(t)||t.disabled||z.team===t.team&&z.kind!=='oil'||t.id===u.id&&z.kind==='oil'&&z.total-z.life<4)continue;
    if(sqdist(z,t)>(z.r+t.s.length*.5)**2)continue;
    const c=coords(t,z);
    if((Math.max(0,Math.abs(c.f)-t.s.length*.392))**2+(Math.max(0,Math.abs(c.r)-width(t)*.48))**2>z.r*z.r)continue;
    if(z.kind==='mine'){
     z.life=0;area(w,u,z,71,126,'mine');signal(w,'mine',z);break;
    }else if(z.kind==='net'){
     if(z.link&&t.snare>10.31)continue;
     const caught=t.snare<=0;
     if(w.bell&&u.id===w.flag&&t.id===w.bell.interceptor&&caught)w.bell.nets++;
     t.snare=Math.max(t.snare,10.68);z.life=0;
     // Several panels in the same aircraft pass can catch the same shaft.
     if(caught||w.rules<12)journal(w,'「'+t.name+'」的推进器被拦网缠住',z.team,t.id);
     break;
    }else if(w.tick%5===t.id%5&&t.lastOil!==w.tick&&!reefBetween(w,z,t)){
     t.lastOil=w.tick;
     harm(w,u,t,3.51,{fire:1.68});signal(w,'heat',t,{target:t.id});
    }
   }
  }
 }
 w.zones=w.zones.filter(z=>z.life>0);
 w.flights=w.flights.filter(q=>advanceFlight(w,q,dt));
 w.cables=w.cables.filter(q=>{
  if(q.phase?winch(w,q,dt):tension(w,q,dt))return true;
  const ship=unit(w,q.owner);
  if(ship&&!q.salvage&&!q.broadside)ship.effect=0;
  return false;
 });
}
const counters=['cool','effect','smokeTime','snare','stagger','fireOrder','repair','ramWait','beamLock','flash','hot','coiled','mark','blind'];
export function maintain(w,u,dt){
 if(u.manoeuvre)advanceManoeuvre(w,u,dt);
 if(u.lastCast!==undefined)u.castAge=w.time-u.lastCast;
 // The deck may arrive from the chart with only part of a tick left.
 // A hinge cannot retract for the time still spent holding it open.
 const hinge=w.rules>=10&&!u.disabled&&(u.device==='ray'||u.device==='nautilus');
 const held=hinge?Math.min(dt,u.effect):0,prior=u.deployment;
 for(const key of counters)if(u[key]>0)u[key]=Math.max(0,u[key]-dt);
 const spread=!u.disabled&&(u.effect>0||['skiff','hive'].includes(u.device)&&w.flights.some(q=>q.owner===u.id));
 const interlock=!spread&&u.device==='dock'&&u.deployment>0&&blockedSlip(w,u);
 const pressure=u.device==='diver'&&!spread&&easeOut(w,u,dt);
 const travel=spread?dt:dt-held;
 u.deployment=approach(prior,spread||interlock?1:pressure?.704:0,travel*.677);
 if(hinge&&u.device==='nautilus'&&prior>.02&&u.deployment<=.02)
  u.unsealDelay=held+(prior-.02)/.677;
 if(u.device==='dock')u.occupied=interlock;
 if(u.disabled)return;
 if(u.repair>0){
  const work=w.rules>=10?dt*(1+.3*(u.training?.repair||0)):dt;
  resetDamage(u,u.s.hp*.0154*work,w,u,.048*work,.009*work);
 }
 if(u.fire>0){
  const weather=w.weather==='squall'?2.91:1;
  u.fire=Math.max(0,u.fire-dt*weather);
  const by=unit(w,u.hitBy);
  harm(w,by,u,dt*(3.71+.00271*u.s.hp),{crew:dt*.0046,panic:dt*.004});
 }
 if(u.coiled>0)harm(w,unit(w,u.coilSource),u,dt*12.36,{part:u.breach??2});
 if(u.disabled)return;
 if(u.surrender>0)u.surrender=Math.max(0,u.surrender-.0077*dt);
 if(u.spirit<.8&&u.fire===0)u.spirit=clamp(u.spirit+.00362*dt);
 if(u.board){
  const t=live(w,u.board);
  if(!t||diver(t)){
   u.board=0;u.attack=0;u.auto=true;
  }else if(rangeToHull(u,t)<21&&canBoard(t)&&!locked(u)&&!reefBetween(w,u,t)){
   const power=u.crew*(.53+u.spirit*.56)*clamp(Math.sqrt(u.s.hp/t.s.hp),.721,1.48);
   if(registerBoard(w,u,t,power*dt/(2.31+3.84*t.crew))){
    u.board=0;u.attack=0;u.auto=true;
   }else{
    u.speed=approach(u.speed,t.speed,dt*6.71);
    u.crew=clamp(u.crew-dt*.019*t.crew,.124,1);
    t.snare=Math.max(t.snare,.36);
    u.intent='接舷 · '+Math.round(t.surrender*100)+'%';
   }
  }
 }
 if(engaged(u,'lantern')&&w.tick%10===0){
  for(const t of enemies(w,u))if(dist(t,u)<skyReach(u)&&!diver(t))t.mark=1.1;
 }
 if(engaged(u,'dock')){
  for(const t of active(w,u.team))if(dist(t,u)<=135){
   const dry=berthed(u,t);
   resetDamage(t,dt*t.s.hp*(dry?.0321:.0167),w,u,(dry?.157:.056)*dt,.005*dt);
   t.fire=Math.max(0,t.fire-(dry?9:3)*dt);
   if(dry)t.snare=0;
  }
 }
 if(u.valve)pump(w,u);
 if(u.pour||u.promise)release(w,u);
 if(u.device==='abbey')strikeBell(w,u);
 if(u.device==='mirror'&&u.cool<=4.741)u.mirrors=null;
 if(u.redoubts)fortify(w,u,dt);
}
// Co-pilot uses the same checks, sectors and cooldowns as a manual order.
export function officer(w,u){
 if(u.disabled||!u.autoOrders)return;
 if(u.kits&&(danger(u)<.52||u.fire>9||u.parts[0]<.2||u.parts[2]<.28))useRepair(w,u);
 if(w.rules>=12&&(u.watch?.pendingDevice||w.tick<u.watch?.deviceHold))return;
 if(canFold(u)&&u.effect<10&&(targetFor(w,u,-1)||targetFor(w,u,1)))device(w,u);
 if(u.cool>.01)return;
 const t=closestTarget(w,u);
 const any=enemies(w,u).filter(o=>!diver(o)&&(w.rules<10||spotted(w,o,u.team)));
 const d=Math.min(1e6,...any.map(o=>dist(u,o)));
 const wounded=active(w,u.team).some(v=>dist(v,u)<271&&danger(v)<.79);
 const turn=angle((u.goal?.h??u.h)-u.h);
 const risk=d<195&&danger(u)<.36;
 if(u.smokes&&risk&&u.star>4&&u.port>4)useSmoke(w,u);
 const delayed=w.time<5;
 const launchNow={
  swift:underSail(w,u)?Math.abs(turn)>.16&&u.speed<u.s.speed*.43:turn>1.067,freight:d<373,kite:d>423&&d<922&&Math.abs(turn)<.36,bastion:d<266&&Math.abs(turn)<.27,heron:!!t,clipper:d>381&&d<841,
  crown:Math.max(u.star,u.port)>6,manta:!!t,ark:wounded,dawn:true,regent:d<reach(u),vigil:risk,
  osprey:!!t,hive:!!t,lantern:d<688,gull:wounded,cyclone:d<182||!!w.zones.find(z=>z.kind==='smoke'&&dist(u,z)<219),
  roost:!!t,winch:!!t,dock:wounded,dredge:w.zones.some(z=>['mine','net','oil'].includes(z.kind)&&dist(u,z)<243),weaver:d<226,
  tug:wounded,diver:risk,organ:!!t,raft:!!t,mortar:!!t,layer:d<246,lance:!!t,furnace:!!t,prism:!!t,choir:d<200,gyro:Math.abs(turn)>2.22,
  mirror:d<434,fog:risk,clock:d<323&&w.time>28,garden:wounded,revel:!!t,forge:d<459,mint:!!t,skiff:!!t,abbey:wounded,
  nautilus:risk||u.fire>5,ray:d>420&&d<836,auger:d<236&&Math.abs(turn)<.432,crab:d<132,leviathan:!!t,citadel:d<373
 };
 if(w.rules>=10&&(u.device==='bastion'||u.device==='auger')){
  const mark=live(w,u.attack||u.focus)||t;
  launchNow[u.device]=readyToRush(w,u,mark);
 }
 if(!delayed&&launchNow[u.device]){
  if(w.rules>=12&&(u.device==='kite'||u.device==='clipper'||u.device==='ray'||
     u.device==='swift'&&!underSail(w,u))&&!clearRun(w,u))return;
  device(w,u,t,Math.sign(turn)||u.preferred,false);
 }
}
