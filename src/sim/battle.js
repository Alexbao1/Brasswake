import {advanceSky,validAir} from './seaWeather.js';
import {summarizeDebrief} from './debrief.js';
import {takeHelm,releaseHelm} from './navalHelm.js';
import {underSail} from './navalSail.js';
import {requestWithdrawal,updateWithdrawal} from './navalWithdrawal.js';
import {commissionOfficers,sendSignal,sendFormation,updateOfficers,changeBridge,flagshipId} from './officers.js';
import {captainOf} from '../game/captains.js';
import {deployContact} from './contact.js';
import {BATTLE_RULES,deckSnapshot} from '../game/battleRules.js';
import {bellStatus} from '../game/bellBattle.js';
import {bellOpening} from './bell.js';
import {enterBay,bayVerdict,bayResult} from './baySkirmish.js';
import {battlePatrolBoat,validEnemySails} from '../game/patrols.js';
import {rushTime} from '../game/breacher.js';
import {chargeError,beginCharge,endCharge} from './battleTactics.js';
import {screenRange} from './engagement.js';
import {preOrder,cancelPreOrder} from './navalBattery.js';
import {operate} from './auxiliary.js';
import { D,PI,TAU,angle,clamp,xy,coords,dist,direction,sum,pickBy,random } from '../math.js';
import { STEP,AMMO,FORMS,active,unit,live,makeUnit,engaged,anchored,danger,canSee,sideOf,canBoard,enemies,journal,signal,spotted,defeat,reload } from './world.js';
import { navigation,regroup,groupSlots,placeFormation,setCourse,station,track,moveUnit,collide } from './helm.js';
import { guns,advanceShots,salvo,targetFor,orderCheck,validTrim,firePoint } from './guns.js';
import { maintain,fields,device,useRepair,useSmoke,officer } from './devices.js';
import {opposingAce,useAce} from './ultimate.js';

export const GOALS={rout:'击溃敌方舰队',flag:'瘫痪敌方旗舰',guard:'护送领航船穿过海峡',survive:'保存旗舰直到援军到达',breakout:'旗舰驶出封锁线',capture:'迫使目标降旗'};
// Explicit historical preset for test benches and original 22-ship records.
// Replays always deploy their recorded spec, never look up positions by id.
export const LEGACY_STRAIT={id:'strait',name:'碎日海峡',tag:'舰队战 · 破阵',tip:'两支分队正顶着炮火接近敌列。两个切口之间，是对方装甲最薄的尾廊。',friends:['dawn','bastion','crown','kite','winch','regent','heron','clipper','osprey','vigil'],enemies:['regent','crown','bastion','heron','kite','clock','crown','vigil','kite','bastion','clipper','crown'],ai:'line',setup:'trafalgar',weather:'sunset',map:1,wind:0,strength:1.27,limit:630,division:5,rules:11};
export const SCENARIOS=[
 {id:'training',name:'第一声炮响',tag:'入门 · 舰型与射界',tip:'击溃来敌。试着更换旗舰和接敌方向，比较同一距离下能开火的武器。Q 操作舷炮，G 使用本舰装置。',friends:['kite','winch'],enemies:['swift','freight'],ai:'line',setup:'cross',weather:'fair',map:0,wind:1.08},
 {id:'strait',name:'碎日海峡',tag:'舰队战 · 破阵',tip:'贯星的艏炮能沿着船头开火。另一列由石楠带队，后方的机群可以越过舰列支援。',friends:['lance','winch','swift','bastion','kite','osprey'],enemies:['regent','layer','tug','heron','kite','swift','freight'],ai:'line',setup:'trafalgar',weather:'sunset',map:1,wind:0,strength:1.27,limit:630,division:3},
 {id:'aviation',name:'祈风群礁',tag:'航空 · 夺旗',tip:'敌方旗舰会藏进群岛，滑翔机可以越过山峰。随队的照明弹与系留气球能穿透雾墙。',friends:['osprey','lantern','hive','bastion','skiff'],enemies:['citadel','fog','swift','kite','manta','winch'],goal:'flag',ai:'ambush',setup:'reef',weather:'mist',map:2,wind:-.52,division:3},
 {id:'convoy',name:'花冠洲以东',tag:'护航 · 敌前撤离',tip:'货轮自行前往东侧出口，你可以引它改道。留在敌舰与货轮之间，用烟幕挡住火线。',friends:['freight','dock','gull','tug','kite','bastion'],enemies:['heron','raft','hive','layer','organ'],ai:'raider',setup:'escort',weather:'squall',map:3,wind:1.43,goal:'guard',limit:310,division:3},
 {id:'hunt',name:'鲸骨回游',tag:'狩猎 · 登舰',tip:'捕鲸索可把猎舰拖近。用链弹削去它的动力，接着换霰弹，选定目标下达接舷令。',friends:['winch','roost','weaver','garden'],enemies:['leviathan','ray','nautilus'],goal:'capture',ai:'hunter',setup:'reef',weather:'dusk',map:4,wind:2.53},
 {id:'custom',name:'自定海战',tag:'自由编组 · 全舰开放',tip:'选舰、改海况，检验每个组合。演练对生涯没有影响。',friends:['kite','crown','osprey'],enemies:['crown','bastion','winch'],goal:'rout',setup:'meeting',weather:'sunset',wind:0,map:0}
];
export function reefsFor(setup,id=0){
 const arrays={
  cross:[[744,-449,132],[-859,389,166],[872,696,106],[-716,-578,74]],
  meeting:[[-93,-548,109],[192,509,85],[721,602,147],[-774,-651,181],[834,-547,127],[-836,485,107]],
  reef:[[-24,-47,96],[-156,299,71],[157,-369,128],[53,592,37],[-542,-661,106],[557,673,157],[913,-416,173],[-913,296,159]],
  escort:[[-387,-384,86],[51,327,58],[522,376,104],[411,-471,51],[-824,583,173],[913,-647,143]],
  trafalgar:[[-690,-862,104],[604,963,142],[932,-744,157],[-1242,661,183],[1113,198,69],[-843,542,86]]
 };
 return (arrays[setup]||arrays.meeting).map(([x,z,r],i)=>({x,z,r,height:r*(.42+.147*((i+id)%3)),id:i+1}));
}
function divisions(list,cap){
 const groups=new Map();
 list.forEach((u,k)=>{
  const d=cap?Math.floor(k/cap)+1:u.division;
  u.division=d;if(!groups.has(d))groups.set(d,[]);groups.get(d).push(u);
 });
 return [...groups.values()];
}
function arrange(w,c){
 const blue=active(w,0),red=active(w,1);
 const f=c.setup,escort=w.goal==='guard',wide=f==='trafalgar';
 const openLine=wide&&w.rules>=12&&!c.deployment&&!c.approach;
 const d=c.approach?null:c.division??(blue.length>6&&blue.every(u=>u.division===1)?Math.ceil(blue.length/2):null);
 const cols=divisions(blue,d);
 const fronts=divisions(red,wide?14:Math.max(3,Math.ceil(red.length/2)));
 const bound=Math.max(1120,Math.max(blue.length,red.length)*111+520);
 w.bound=c.bound||bound;
 const offset=(i,n,span)=>(i-(n-1)*.5)*span;
 const auto=!!c.auto;
 cols.forEach((list,j)=>{
  const z=offset(j,cols.length,wide?426:244);
  const p={x:wide?-381:f==='cross'?-249:escort?-614:-386,z:z+(f==='cross'?101:f==='reef'?155:0)};
  placeFormation(w,list,p,0,c.form||'wake',openLine?1.43:1);
  const lead=list[0];lead.auto=auto;
  if(wide)lead.path=[xy(p,721,0,0)];
  else if(f==='cross')lead.path=[{x:320,z:101}];
  else if(f==='reef')lead.path=[{x:155,z:p.z>0?138:-223}];
  else lead.path=[xy(p,592,0,0)];
  for(const u of list){
   u.autoOrders=!!c.autoOrders;u.preferred=j%2?1:-1;
   if(openLine&&c.officers?.v===1&&u!==blue[0]){
    u.column=lead.id;u.columnSlot=u.slot;u.autoOrders=true;
    if(lead===u)u.auto=true;
   }
   if(c.initialAmmo&&AMMO[c.initialAmmo])u.ammo=c.initialAmmo;
  }
 });
 fronts.forEach((list,j)=>{
  let p={x:416,z:offset(j,fronts.length,299)},h=PI;
  if(wide){p={x:239,z:openLine?(list.length-1)*91-146:733};h=PI*.5}
  if(f==='cross'){p={x:142,z:-31};h=PI*.5}
  if(f==='reef'){p={x:467,z:offset(j,fronts.length,337)};h=PI}
  if(escort){p={x:119+j*368,z:(j%2?-1:1)*157};h=j%2?PI*.5:-PI*.5}
  placeFormation(w,list,p,h,'wake',openLine?182/128:1);
  for(const u of list){u.autoOrders=c.ai!=='cadet';u.preferred=j%2?-1:1}
  list[0].auto=true;
  if(wide||f==='cross'){
   list[0].throttle=wide?.621:.664;
   list[0].path=[{x:p.x,z:p.z+(wide?608:360)}];
  }else if(!escort&&f!=='reef')list[0].path=[{x:122,z:p.z+(j%2?35:-35)}];
  if(escort)for(const u of list){u.focus=blue[0].id;u.auto=true;u.guide=0}
 });
 if(escort||w.goal==='breakout'){
  const t=blue[0];t.protected=true;t.auto=false;t.guide=0;
  w.gate={x:697,z:0,r:336};
  t.path=[{x:w.gate.x+97,z:0}];
 }
 if((c.cruise||c.gunneryDrill)&&c.approach){
  deployContact(w,c,cols,fronts);
 }else if(c.cruise&&f==='cross'){
  // Original unversioned records must reproduce their preset opening shot.
  placeFormation(w,blue,{x:-74,z:95},0,c.form||'wedge',.88);
  for(const u of blue){u.path=[];u.auto=false;u.autoOrders=u!==blue[0]}
  placeFormation(w,red,{x:-37,z:-122},PI,'wake',.83);
  red[0].path=[{x:-223,z:-122}];red[0].auto=true;
 }else if(c.cruise){
  for(const u of blue)if(u!==blue[0]){u.autoOrders=true;if(!u.guide)u.auto=true}
 }
 // A scenario's initial approach is not a request from the player to
 // stop. Only mark that generated leg. A plotted destination, the escape
 // gate, an encounter telegraph or a later order keeps its own semantics.
 if(w.rules>=11&&c.officers?.v===1&&!c.cruise&&!c.gunneryDrill&&!w.gate&&!auto&&blue[0].path.length)
  blue[0].path[0].opening=true;
 if(c.deployment){
  c.deployment.forEach((p,i)=>{const u=w.ships[i];if(u){Object.assign(u,p);u.trail=[{x:u.x,z:u.z,h:u.h,d:0}]}});
 }
 if(w.rules>=12&&c.setup==='bell'&&c.id==='bell'&&blue.length===3&&red.length===3)bellOpening(w);
 for(const u of w.ships){
  // A staged encounter starts underway. The animated rig and telegraph
  // need an actual initial setting as well as the requested sail order.
  // On a measured approach the chart, including coasting, takes precedence.
  if(w.rules>=7&&!w.marine&&!c.deployment&&u.sheetSet==null){
   if(underSail(w,u))u.canvas=clamp(u.speed/u.s.speed);
   else u.shaft=u.speed;
  }
  if(u.team===0&&u.device==='ark')w.support=true;
  if(w.ships.some(v=>v.team===u.team&&v.device==='ark'))u.kits++;
 }
 const names=new Map();
 for(const u of w.ships){
  const n=(names.get(u.name)||0)+1;names.set(u.name,n);if(n>1)u.name+='·'+n;
 }
 w.lastSeen=[{x:red[0].x,z:red[0].z},{x:blue[0].x,z:blue[0].z}];
 w.priority=red[0].id;w.flag=blue[0].id;
 if(c.goal==='capture'&&c.initialAmmo==null)for(const u of blue)u.ammo='chain';
}
// The deck belongs to the actual hull, not the commander's chair. Do not
// replay a cast, give credit twice, or create a device with no target.
const wingSail=u=>u.s.drive==='sail'&&(u.device==='swift'||u.device==='kite')&&u.serial>0;
function deckDuration(u){
 switch(u.device){
  case 'swift':return u.s.drive==='sail'?9:0;
  case 'kite':return 9;
  case 'bastion':case 'auger':return rushTime(u.s);
  case 'ray':return 12;
  case 'vigil':case 'nautilus':case 'clipper':return 14;
  default:return 0;
 }
}
const activeDeckTime=(u,seconds)=>Math.min(deckDuration(u),seconds);
const foldingDeck=u=>u.device==='ray'||u.device==='nautilus';
function resumeEffect(u,deck){
 u.cool=deck.skill;
 u.effect=activeDeckTime(u,deck.active);
 if(foldingDeck(u)&&!u.effect&&deck.retract){
  // The same deployment drives visuals, protection, gun ports and reload.
  // A ray can be folded by hand well before its nominal duration expires.
  u.deployment=deck.retract;
  u.castAge=Math.max(0,u.s.trait.cool-u.cool);
  u.lastCast=-u.castAge;
 }
 if(!u.effect)return;
 u.castAge=deckDuration(u)-u.effect;
 u.lastCast=-u.castAge;
 u.deployment=clamp(u.castAge*.677);
 if(u.device==='vigil')u.flash=0;
}
function resumeDeck(w,c){
 if(!c.cruise||!c.approach)return;
 const u=unit(w,w.flag),deck=deckSnapshot(c.approach.deck,u.serial);
 w.deckShip=u.id;
 if(Array.isArray(c.approach.wingDeck))for(const v of active(w,0)){
  if(v===u||!wingSail(v))continue;
  const stamp=deckSnapshot(c.approach.wingDeck.find(q=>q?.id===v.serial),v.serial);
  if(stamp)resumeEffect(v,stamp);
 }
 if(!deck)return;
 u.port=deck.port;u.star=deck.star;
 resumeEffect(u,deck);
 if(u.port||u.star)u.loadingSpan={port:Math.max(u.port,reload(u,-1)),star:Math.max(u.star,reload(u,1))};
}
export function createBattle(spec=SCENARIOS[0]){
 const c=structuredClone(spec);
 if(!c.friends?.length||!c.enemies?.length)throw new Error('交战双方至少需要一艘船');
 if((c.rules??BATTLE_RULES)>=7&&c.wind!==undefined&&!Number.isFinite(c.wind))throw new Error('战场风向记录异常');
 const w={rules:c.rules??BATTLE_RULES,battleId:c.battleId,name:c.name||'海上遭遇战',tip:c.tip||'',seed:c.seed??345276,map:c.map||0,setup:c.setup||'meeting',
  wind:c.wind??-.94,strength:c.strength??1,weather:c.weather||'fair',limit:c.limit??420,ai:c.ai||'normal',
  goal:c.goal||'rout',reefs:c.reefs??reefsFor(c.setup,c.map),bound:1280,
  time:0,tick:0,ships:[],events:[],event:0,entity:0,entry:0,journal:[],shots:[],pending:[],flights:[],zones:[],cables:[],
  lastSeen:[],outcome:null,commands:[],scenarioId:c.id||'mixed',auto:!!c.auto};
 const rigged=c.enemySails&&validEnemySails(c);
 for(const [team,side] of [c.friends,c.enemies].entries()){
  for(const [i,v] of side.entries()){
   const id=w.ships.length+1;
   const hull=team&&rigged?battlePatrolBoat(c,i,id):v;
   const u=makeUnit(hull,id,team,team?c.enemyFaction:undefined);
   if(w.rules>=10&&v.training){
    const t=k=>Number.isFinite(v.training[k])?clamp(v.training[k]):0;
    u.training={gunnery:t('gunnery'),seamanship:t('seamanship'),repair:t('repair'),signals:t('signals')};
   }
   w.ships.push(u);
  }
 }
 arrange(w,c);
 if(w.rules>=10)resumeDeck(w,c);
 if(c.seaTrack&&c.cruise){
  const {x,z,h}=unit(w,w.flag);
  w.atSea={x,z,lastX:x,lastZ:z,h,run:0,turn:0};
  if(validAir(c.skyOrigin)){
   w.skyOrigin=c.skyOrigin;
   advanceSky(w,unit(w,w.flag));
  }
 }
 if(c.elite){
  const rival=captainOf(c.elite);
  if(rival.rare)unit(w,w.priority).name=rival.name+' · '+unit(w,w.priority).name;
 }
 commissionOfficers(w,c.officers);
 if(c.bayRun)enterBay(w,c);
 const bayGoal=w.bayRun?.beforeHaul?'击退或甩开快艇，继续寻找白布箱':'护好日志，击退快艇或脱离';
 journal(w,(w.bell?'护送满仓驶出西堤':w.bayRun?bayGoal:GOALS[w.goal])+' · '+w.name);
 return w;
}
export function order(w,ids,key,args={}){
 if(w.outcome)return '战斗已结束';
 if(w.rules>=12&&(!Array.isArray(ids)||!args||typeof args!=='object'||Array.isArray(args)))return '请确认命令和收令舰';
 if(key==='fleetForm'&&(w.rules<11||!w.officers||!args))return '当前战斗不能发送阵形旗令';
 const list=[...new Set(ids)].map(n=>live(w,n)).filter(u=>u&&u.team===0);
 if(!list.length&&key!=='retreat')return '请先选中友舰';
 if(w.officers&&key!=='retreat'&&(ids.length!==1||list[0]?.id!==flagshipId(w)||key==='form'||key==='division'))return '请向僚舰发送分队旗令';
 const head=list[0];
 if(key==='ultimate'){
  if(w.rules<12||ids.length!==1||ids[0]!==head.id)return '请单独指定施放绝技的船';
  const error=useAce(w,head,args.target);
  if(error)return error;
  w.commands.push({tick:w.tick,ids:[head.id],key,args:{target:args.target??0}});
  return '';
 }
 // Point fire has no implicit focus or nearest-ship fallback. Do not
 // record a rejected click, or let extra keys reinterpret a replay.
 if(key==='fire'&&Object.hasOwn(args,'point')){
  if(w.rules<13||Object.keys(args).length!==1||!args.point||
     Object.keys(args.point).length!==2||!Object.hasOwn(args.point,'x')||!Object.hasOwn(args.point,'z'))
   return '请选择有效海面';
  if(ids.length!==1||ids[0]!==head.id)return '请单选开炮的船';
  const point={x:args.point.x,z:args.point.z};
  const err=firePoint(w,head,point);
  if(err)return err;
  w.commands.push({tick:w.tick,ids:[head.id],key,args:{point}});
  return '';
 }
 const t=live(w,args.target);
 const aim=t&&t.team!==0;
 if(w.rules>=12&&key==='fire'){
  if(args.trim!==undefined&&!validTrim(args.trim))return '提前量须在前后 80 米内';
  if(args.target!==undefined&&args.target!==0&&(!Number.isSafeInteger(args.target)||!aim||!spotted(w,t,0)))
   return '请指定仍在视野内的敌舰';
  if(args.trim&&!aim&&!live(w,head.focus))return '先选中要修正射击的敌舰';
 }
 if(w.rules>=12&&key==='skill'&&args.target!==undefined&&args.target!==0&&
    (!Number.isSafeInteger(args.target)||!t||t.team!==0&&!spotted(w,t,0)))return '目标已失能或失去目击';
 const errs=[];
 if(key==='ram'){
  if(list.length!==1)return '冲撞需单独选一艘船';
  const fail=chargeError(w,head,t);
  if(fail)return fail;
 }
 if(['attack','board','focus'].includes(key)&&!aim&&!(key==='focus'&&!args.target))return '请指定有效的敌舰';
 if(key==='course'&&(!Number.isFinite(args.p?.x)||!Number.isFinite(args.p?.z)))return '请选择海面';
 const hand=key==='gear'||key==='helm';
 if(hand&&(w.rules<6||!Number.isInteger(args.value)||args.value< -1||args.value>(key==='helm'?1:3)))return '无效的车钟或舵令';
 if(key==='gear'&&args.value<0&&list.some(u=>underSail(w,u)))return '帆船不能倒车，收帆后仍会滑行';
 if(w.rules>=6){
  const steering=['sail','hold','auto','turn','attack','board','course','throttle'];
  if(w.rules>=10){
   steering.push('ram');
   for(const u of list)if(u.charge&&(hand||steering.includes(key)||key==='form'||key==='focus'&&args.target!==u.charge.target))endCharge(u,w);
  }
  if((hand||steering.includes(key)||key==='form')&&w.withdrawal&&list.some(u=>u.id===w.withdrawal.flag))w.withdrawal.auto=false;
  if(steering.includes(key))for(const u of list)releaseHelm(u);
 }
 if(key==='retreat'){
  if(w.rules<6)endBattle(w,false,'主动撤离');
  else{
   const error=requestWithdrawal(w,args.cancel===true);
   if(error)return error;
  }
 }
 else if(key==='pennant'){
  const error=sendSignal(w,args);
  if(error)return error;
 }
 else if(key==='fleetForm'){
  const error=sendFormation(w,args);
  if(error)return error;
 }
 else if(key==='course')setCourse(w,list,args.p,args);
 else if(key==='form')groupSlots(w,list,FORMS[args.form]?args.form:'wake',clamp(args.spacing??1,.83,1.57));
 else for(const u of list){
  let err='';
  switch(key){
   case 'gear':case 'helm':takeHelm(w,u,key,args);break;
   case 'hold':
    if(w.rules>=6)u.throttle=0;
    Object.assign(u,{hold:true,path:[],auto:false,guide:0,attack:0,board:0,holdHeading:u.h});break;
   case 'sail':
    if(w.rules>=6&&u.throttle<0)u.throttle=1;
    Object.assign(u,{hold:false,path:[],auto:false,guide:0,attack:0,board:0,holdHeading:args.h??u.h,throttle:u.throttle||1});break;
   case 'turn':
    Object.assign(u,{hold:false,path:[],auto:false,guide:0,attack:0,board:0,holdHeading:angle(u.h+args.amount*D)});break;
   case 'throttle':u.throttle=clamp(args.value??1,0,1);if(u.throttle>0)u.hold=false;break;
   case 'auto':
    u.auto=args.value??!u.auto;u.autoOrders=u.auto;
    u.path=[];u.board=0;u.attack=0;u.hold=false;u.holdHeading=u.h;
    if(u.auto){u.guide=0;u.throttle=1}
    break;
   case 'abilities':u.autoOrders=args.value??!u.autoOrders;break;
   case 'focus':u.focus=t?.id||0;break;
   case 'ram':beginCharge(w,u,t);break;
   case 'attack':case 'board':
    Object.assign(u,{auto:true,path:[],guide:0,attack:t.id,focus:t.id,board:key==='board'?t.id:0,hold:false,throttle:1});
    if(key==='board')u.ammo='grape';
    break;
   case 'ammo':if(AMMO[args.ammo])u.ammo=args.ammo;break;
   case 'toggle':
    u.fireAtWill=args.value??!u.fireAtWill;
    if(!u.fireAtWill)cancelPreOrder(u);
    break;
   case 'fire':{
    const a=t||live(w,u.focus);
    const side=a?[sideOf(u,a)]:[-1,1];
    let n=0;
    for(const f of side){
     const v=a||targetFor(w,u,f,true);
     if(!v)continue;
     const why=orderCheck(w,u,v,f,args.trim);if(why)err=why;
     else if(preOrder(w,u,f,v,args.trim)||salvo(w,u,f,v,false,args.trim))n++;
    }
    if(!n)err=err||'射界内没有可开火的目标';break;
   }
   case 'aux':err=operate(w,u,args.right?1:-1);break;
   case 'skill':err=device(w,u,args.target?t:undefined,args.right?1:-1);break;
   case 'repair':err=useRepair(w,u);break;
   case 'smoke':err=useSmoke(w,u);break;
   case 'division':u.division=clamp(args.n,1,4);break;
   default:err='无此命令';
  }
  if(err)errs.push(err);
  u.goal=null;
 }
 // Failed group orders can still include a successful cast on one vessel.
 w.commands.push({tick:w.tick,ids:[...ids],key,args:structuredClone(args)});
 return errs.length===list.length?errs[0]||'':'';
}
// Read-only for the practice room. Taking a look must never resolve a battle.
export function battleReport(w){
 const report={time:w.time,...(w.battleId?{battleId:w.battleId}:{}),
  log:w.ships.map(u=>({id:u.id,serial:u.serial,team:u.team,type:u.type,name:u.name,start:u.startHull,end:u.hull,max:u.s.hp,
   status:u.defeat||'safe',...u.score,...(u.officerLog?{officer:structuredClone(u.officerLog)}:{})})),prizes:w.ships.filter(u=>u.team===1&&u.defeat==='prize').map(q=>q.type)};
 if(w.atSea){
  const a=w.atSea,p=unit(w,w.flag);
  report.atSea={x:p.x-a.x,z:p.z-a.z,h:p.h,run:a.run,turn:a.turn};
 }
 if(w.deckShip){
  const u=unit(w,w.deckShip);
  const deck=deckSnapshot({id:u.serial,port:u.port,star:u.star,skill:u.cool,active:activeDeckTime(u,u.effect),
   retract:foldingDeck(u)?u.deployment:0},u.serial);
  if(deck)report.deck=deck;
  const wing=w.ships.filter(v=>!v.team&&v!==u&&wingSail(v));
  if(wing.length)report.wingDeck=wing.map(v=>({id:v.serial,skill:v.cool,active:activeDeckTime(v,v.effect)}));
 }
 const summary=summarizeDebrief(w);
 if(w.bell)report.bell=bellStatus(w);
 if(summary)report.debrief=summary;
 if(w.officers?.links.length)report.links=structuredClone(w.officers.links);
 return report;
}
export function endBattle(w,won,reason){
 if(w.outcome)return;
 w.outcome={won,reason,...battleReport(w)};
 if(w.bayRun){
  w.outcome.bayRun=bayResult(w,won);
  if(w.outcome.bayRun.duel==='evaded')w.outcome.retreated=true;
 }
 journal(w,reason);
}
export function checkVictory(w){
 const a=active(w,0),b=active(w,1),target=unit(w,w.priority),flag=unit(w,w.flag);
 if(!a.length)return endBattle(w,false,'主力全部瘫痪');
 if(w.bayRun){
  const result=bayVerdict(w,w.withdrawal&&updateWithdrawal(w,a,b));
  if(result)return endBattle(w,result.won,result.reason);
  return;
 }
 if(w.bell){
  if(bellStatus(w).saved)return endBattle(w,true,'西堤失守，满仓已穿过封锁线');
  if(!live(w,w.bell.cargo))return endBattle(w,false,'满仓失去动力，没能驶出西堤');
  if(w.withdrawal&&updateWithdrawal(w,a,b))return endBattle(w,false,'护航队撤离西堤');
  if(w.time>=w.limit)return endBattle(w,false,'西堤失守，满仓未能及时脱出');
  return;
 }
 if(w.goal==='capture'&&target.disabled)return endBattle(w,target.defeat==='prize',target.defeat==='prize'?'目标已降旗，登舰队取得控制':'目标瘫痪，未能夺船');
 if(w.goal==='flag'&&target.disabled)return endBattle(w,true,'敌方旗舰已失去指挥能力');
 if(['survive','guard','breakout'].includes(w.goal)&&flag.disabled)return endBattle(w,false,'护送目标失去动力');
 if(w.gate&&flag.x>w.gate.x&&Math.abs(flag.z-w.gate.z)<w.gate.r)return endBattle(w,true,'船队突破了封锁线');
 if(!b.length)return endBattle(w,true,'敌舰全部失去战斗力');
 if(w.rules>=6&&w.withdrawal&&updateWithdrawal(w,a,b))return endBattle(w,false,'舰队已收拢，脱离交火区');
 if(w.time>=w.limit){
  if(w.goal==='survive')return endBattle(w,true,'援军赶到，敌方撤退');
  if(w.goal==='rout'){
   const power=team=>sum(active(w,team),u=>u.hull*(.5+u.crew*.5));
   const won=power(0)>power(1)*1.15;
   return endBattle(w,won,won?'海潮转向，失势的敌舰主动撤离':'海潮封航，未能击溃敌军');
  }
  endBattle(w,false,'错过了预定时限');
 }
}
function intelligence(w){
 for(const side of [0,1]){
  const visible=active(w,1-side).filter(t=>spotted(w,t,side));
  if(visible.length)w.lastSeen[side]={x:sum(visible,t=>t.x)/visible.length,z:sum(visible,t=>t.z)/visible.length};
 }
 // Loose enemy manoeuvre starts only as the line collapses or the enemy cuts in.
 const line=w.setup==='trafalgar';
 for(const u of active(w,1)){
  const t=pickBy(active(w,0),o=>dist(o,u));
  if(!t)continue;
  const d=dist(u,t);
  if(w.ai==='cadet'&&w.time<29)continue;
  const standard=line?184:w.ai==='line'?142:317;
  const open=w.rules>=12&&spotted(w,t,1)?Math.max(standard,screenRange(u)*1.44,line?289:0):standard;
  if(!u.released&&(d<open||w.time>(line?89:w.ai==='line'?65:38)||u.parts[0]<.6)){
   u.guide=0;u.auto=true;u.path=[];u.hold=false;u.throttle=1;u.released=true;
  }
  if(w.ai==='raider'&&live(w,w.flag))u.focus=w.flag;
  if(u.id%4===1&&w.time>10&&w.time<23)u.ammo='chain';
  else if(w.time>24)u.ammo=u.id%4===0&&w.weather!=='squall'&&t.fire<3?'hot':'solid';
 }
}
export function tick(w){
 if(w.outcome)return w;
 w.tick++;w.time=w.tick*STEP;
 if(w.skyOrigin&&(w.tick%4===1))advanceSky(w,unit(w,w.flag));
 if(w.tick%10===1)intelligence(w);
 if(w.officers)updateOfficers(w);
 regroup(w);
 for(const u of w.ships){
  maintain(w,u,STEP);
  if(!u.disabled){
   if(w.tick%4===u.id%4||!u.goal)navigation(w,u);
   if(w.tick%17===u.id%17){
    officer(w,u);
    if(w.rules>=12&&u.team)opposingAce(w,u);
   }
  }
  moveUnit(w,u,STEP);
 }
 collide(w,STEP);
 if(w.atSea){
  const a=w.atSea,p=unit(w,w.flag);
  a.run+=Math.hypot(p.x-a.lastX,p.z-a.lastZ);
  a.turn+=Math.abs(angle(p.h-a.h));a.lastX=p.x;a.lastZ=p.z;a.h=p.h;
 }
 for(const u of w.ships)if(!u.disabled)track(u);
 guns(w,STEP);advanceShots(w,STEP);fields(w,STEP);
 if(w.officers)changeBridge(w);
 checkVictory(w);
 return w;
}
export function step(w,count=1){
 for(let i=0;i<count&&!w.outcome;i++)tick(w);
 return w;
}
export function replay(spec,commands,until){
 const w=createBattle(spec);
 let i=0;
 while(!w.outcome){
  while(i<commands.length&&commands[i].tick===w.tick){
   const c=commands[i++];order(w,c.ids,c.key,c.args);
  }
  if(w.tick>=until)break;
  tick(w);
 }
 return w;
}
