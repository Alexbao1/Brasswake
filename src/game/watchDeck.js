// The same real guns, watches and sail orders serve both halves of a voyage.
// Only shots into empty water are resolved here. A hostile target transfers
// to the naval simulation before an order spends a charge or trains a crew.
import {PI,D,angle,dist,direction,xy,coords,clamp,rng} from '../math.js';
import {stats} from './hulls.js';
import {shores} from './archipelago.js';
import {batteryAt,viewBank,gunOrigin} from './battery.js';
import {gunMounts} from './structure.js';
import {trainingOf,replyTime,logSeaPractice} from './deckCrew.js';
import {canFollowSail,sailSkill} from './sailLink.js';
import {rushTime} from './breacher.js';
import {open,within,clear,patrolPose} from './pilotage.js';
import {sightRange} from './survey.js';
import {poorVisibility} from './weather.js';
import {sailingSkill} from '../sim/navalSail.js';
import {createBattle} from '../sim/battle.js';
import {abilityArc,checkDevice,DEVICE_REACH,REQUIRE_TARGET} from '../sim/devices.js';
import {orderCheck} from '../sim/guns.js';
import {pointWindow,samplePoint} from '../sim/pointGunnery.js';
import {BATTLE_RULES} from './battleRules.js';
import {canFold,foldingBlocks,valvesClosed} from './biometry.js';

const blank=id=>({id,port:0,star:0,skill:0,active:0});
export const readyDeck=v=>v.n.deck?.id===v.lead.id?v.n.deck:blank(v.lead.id);
const seconds=x=>Number.isFinite(x)&&x>=0&&x<=240;
const validTimers=(s,id)=>s&&s.id===id&&seconds(s.active)&&s.active<=14;
export function validDeck(d,id){
 return !!(validTimers(d,id)&&[d.port,d.star,d.skill].every(seconds)&&d.active<=d.skill&&
   (d.retract===undefined||!d.active&&Number.isFinite(d.retract)&&d.retract>0&&d.retract<=1));
}
export function validWingDeck(list,ids,atSea=false){
 if(!Array.isArray(list)||list.length>ids.length-1)return false;
 const seen=new Set();
 for(const d of list){
  const timer=atSea?d?.cool:d?.skill;
  if(!d||!ids.includes(d.id)||d.id===ids[0]||seen.has(d.id)||!validTimers(d,d.id)||d.active>9||
     !seconds(timer)||d.active>timer||atSea&&(!seconds(d.delay)||d.delay>12||d.delay&&timer))return false;
  seen.add(d.id);
 }
 return true;
}
function activeLimit(s){
 const key=s.trait.device;
 return ({winch:9,kite:9,swift:s.drive==='sail'?9:6,clipper:14,vigil:14,ray:12,nautilus:14})[key]??
  (key==='bastion'||key==='auger'?rushTime(s):0);
}
const hinge=.677;
const folds=key=>key==='ray'||key==='nautilus';
// Armed craft use the same hinge speed and clearance limits in both modes.
// Only the final stroke needs its own saved value, since a ray may fold early.
export function seaDeployment(v,i=0){
 const {n}=v,d=i?n.sailSignals?.find(a=>a.id===n.fleet[i].id):n.deck;
 if(!d)return 0;
 return d.active>0?clamp((activeLimit(v.info[i])-d.active)*hinge):d.retract??0;
}
const mechanism=v=>({device:v.info[0].trait.device,effect:v.n.deck?.active??0,deployment:seaDeployment(v)});
export function batteryBlock(v){
 if(!v.n.deck?.active&&!v.n.deck?.retract)return '';
 const u=mechanism(v);
 if(valvesClosed(u))return '护壳还没打开，舷炮封住了。';
 if(foldingBlocks(u))return u.effect?'水翼挡住炮口，按 G 收翼。':'水翼正在收回，等炮口露出来。';
 return '';
}
export const sealedBattery=v=>!!batteryBlock(v);
export function validWatchDeck(c){
 const n=c.cruise;
 if(!n)return true;
 if(n.turnLeft!=null&&(!Number.isFinite(n.turnLeft)||n.turnLeft<0||n.turnLeft>PI*.5||!n.deck?.active))return false;
 if(n.deck!=null&&(!n.underway||!validDeck(n.deck,c.fleet[0])))return false;
 if(n.sailSignals!=null&&(!n.underway||!validWingDeck(n.sailSignals,c.fleet,true)))return false;
 if(n.sailSignals?.length){
  // A captain can use her own sails in battle. Only an order still in
  // flight on the voyage requires a live sender from the same faction.
  const flag=c.ships.find(u=>u.id===c.fleet[0]);
  for(const signal of n.sailSignals){
   const wing=c.ships.find(u=>u.id===signal.id);
   if(signal.delay>0?(!n.deck?.active||!canFollowSail(flag,wing)):!sailSkill(wing))return false;
  }
 }
 if(n.deck){
  const boat=c.ships.find(u=>u.id===n.deck.id);
  if(!boat)return false;
  const s=stats(boat),key=s.trait.device;
  if(n.studding!=null&&(n.studding!==true||!n.deck.active||key!=='kite'||s.drive!=='sail'))return false;
  if(n.deck.active>activeLimit(s)||n.deck.retract!=null&&!folds(key)||
     n.turnLeft!=null&&(key!=='swift'||s.drive==='sail')||
     n.decoy!=null&&(key!=='freight'||n.deck.skill<=0))return false;
 }else if(n.decoy!=null||n.studding!=null)return false;
 const q=n.decoy;
 if(q!=null&&(!n.underway||!Number.isFinite(q.x)||!Number.isFinite(q.z)||!within(q)||
    !Number.isFinite(q.until)||q.until<n.time||q.until>n.time+8.01))return false;
 return true;
}
// The pending battle and the frozen cruising fleet describe one instant.
// Unacknowledged flags have no effect until the escort actually answers.
export function matchingDeck(n,a){
 const d=n.deck,entry=a?.deck;
 if((!d)!==(!entry)||d&&['id','port','star','active','skill','retract'].some(k=>entry[k]!==d[k]))return false;
 const live=(n.sailSignals||[]).filter(q=>q.cool>0||q.active>0);
 const wing=a?.wingDeck||[];
 return wing.length===live.length&&live.every(signal=>wing.some(q=>q.id===signal.id&&
  q.active===signal.active&&q.skill===signal.cool));
}
export function stowDeck(n){
 delete n.studding;delete n.deck;delete n.sailSignals;delete n.patch;delete n.decoy;delete n.turnLeft;
}
export function restoreDeck(c,result){
 const n=c.cruise;
 stowDeck(n);
 if(validDeck(result.deck,c.fleet[0])&&(result.deck.port||result.deck.star||result.deck.skill||result.deck.retract))n.deck={...result.deck};
 if(result.wingDeck?.length&&validWingDeck(result.wingDeck,c.fleet)){
  const signals=result.wingDeck.filter(q=>q.skill>0).map(({id,skill,active})=>({id,delay:0,cool:skill,active}));
  if(signals.length)n.sailSignals=signals;
 }
}

const broadside=f=>f>0?'star':'port';
const sideName=f=>f>0?'右舷':'左舷';
// The winch runs the cargo sling while it is in use. A visible patrol
// must not turn an ordinary manoeuvre or a lift into a combat order.
export function needsDeckTarget(s,n){
 const key=s.trait.device;
 return REQUIRE_TARGET.includes(key)&&!(key==='winch'&&n.job?.kind==='lift');
}
// Preview only on an actual request to open hostilities. The same fitted
// ship, receiving crew, weather, launcher limits and obstructions apply
// as on the first tick. Nothing is fired or added to the campaign log.
export function checkOpening(spec,hit,opening){
 const w=createBattle(spec);
 const u=w.ships.find(b=>b.id===w.flag),t=w.ships.filter(b=>b.team===1)[hit.index];
 if(opening==='fire'&&u&&('dx' in hit||'dz' in hit)){
  if(!Number.isFinite(hit.dx)||!Number.isFinite(hit.dz))return '请选择海面';
  return pointWindow(w,u,{x:u.x+hit.dx,z:u.z+hit.dz}).error;
 }
 if(!u||!t)return '目标已离开视野。';
 return opening==='skill'?checkDevice(w,u,t,hit.side):orderCheck(w,u,t,hit.side);
}
// No aiming by the true position of an unseen raider. Even an escort's
// report does not expose a target behind an island to the flagship.
export function directContact(lead,p,s,weather,skill=false){
 if(p?.kind!=='enemy'||!Array.isArray(p.types)||dist(lead,p)>820)return null;
 const device=s.trait?.device;
 if(skill&&!REQUIRE_TARGET.includes(device))return null;
 const reach=sightRange(poorVisibility(weather));
 let best=null;
 for(let index=0;index<p.types.length;index++){
  const q=patrolPose(p,index),range=dist(lead,q);
  if(range>reach||!clear(lead,q,2))continue;
  const off=angle(direction(lead,q)-lead.h),side=off>0?1:-1;
  const bank=batteryAt(s,side);
  const turn=Math.abs(off-side*PI*.5);
  if(range>(skill?DEVICE_REACH[device]:bank.range))continue;
  const canBear=skill?Math.abs(off)<=abilityArc({device},{rules:BATTLE_RULES})*D:turn<=bank.arc*D;
  if(!best||canBear&&!best.canBear||canBear===best.canBear&&range<best.range)best={id:p.id,index,side,range,canBear};
 }
 return best;
}

function splash(origin,h,range){
 const end=xy(origin,range,0,h);
 if(within(end)&&clear(origin,end,0))return {...end,land:false};
 let a=0;
 // Find the first shore, including a thin spit before open water.
 for(let b=Math.min(4,range);a<range;b=Math.min(range,b+4)){
  const q=xy(origin,b,0,h);
  if(!within(q))return {...xy(origin,a,0,h),land:false};
  if(!open(q,.25)){
   for(let i=0;i<5;i++){
    const mid=(a+b)/2;
    if(open(xy(origin,mid,0,h),.25))a=mid;else b=mid;
   }
   return {...xy(origin,a,0,h),land:true};
  }
  a=b;
 }
 return {...end,land:false};
}
function blocksFire(v,origin,h,d){
 for(let i=1;i<v.n.fleet.length;i++){
  const ship=v.n.fleet[i],s=v.info[i];
  const e=coords(origin,ship,h),a=ship.h-h;
  if(e.f>0&&e.f<d+s.length*.5&&Math.abs(e.r)<s.beam*.55+s.length*.5*Math.abs(Math.sin(a))+d*.024)return true;
 }
 return false;
}
export function practiceVolley(v,f=-1,point){
 if(point!==undefined)return practiceVolleyAt(v,point,f);
 const {lead,n,info,c}=v,deck=readyDeck(v),side=broadside(f);
 if(!n.underway||c.battle||c.encounter||n.report||n.job||n.patch)return {error:'先等甲板腾出来。'};
 const blocked=batteryBlock(v);
 if(blocked)return {error:blocked};
 if(deck[side]>.022)return {error:sideName(f)+'还要装填 '+Math.ceil(deck[side])+' 秒。'};
 const s=viewBank(info[0],f),guns=gunMounts(s);
 if(!guns.length)return {error:'这边没有炮。'};
 const rounds=[],base=lead.h+Math.sign(f)*PI*.5,watch=trainingOf(v.vessels[0]);
 const scatter=1-.30*watch.gunnery;
 // Adjacent gun numbers shared almost every range bit. Use two draws per
 // muzzle from a local stream so a retry never advances the campaign seed.
 const spread=rng([c.birthSeed,n.time,lead.id,f].join('/'));
 for(const m of guns){
  const h=base+spread(-.026,.026)*scatter;
  const origin=gunOrigin(lead,m,f);
  const range=s.range*(.69+spread(-.052,.052)*scatter);
  const end=splash(origin,h,range),d=dist(origin,end);
  if(end.land&&shores.some(b=>dist(end,b.quay)<195))return {error:sideName(f)+'正对码头。换一边，朝外海试炮。'};
  if(d<12||blocksFire(v,origin,h,d))return {error:sideName(f)+'有人或障碍，换一边试炮。'};
  rounds.push({...origin,y:m.y,tx:end.x,ty:end.land?1.7:.2,tz:end.z,land:end.land,flight:d/s.velocity});
 }
 deck[side]=s.reload;n.deck=deck;
 if(s.trait.device==='vigil')deck.active=0;
 if(!v.drill)logSeaPractice(v.vessels[0],'fire');
 return {id:lead.id,side,rounds,caliber:s.bore,t:n.time};
}

// Fitted stats are stable during a voyage. Cache only mount locations.
// Position, weather, folding hulls, loading and crew are live.
const practiceGuns=new WeakMap();
function seaSight(v,point,side){
 const {lead,n,info,c}=v,s=info[0],deck=readyDeck(v);
 let guns=practiceGuns.get(s);
 if(!guns){
  guns={points:gunMounts(s),rightPoints:s.starboard?gunMounts(viewBank(s,1)):null};
  practiceGuns.set(s,guns);
 }
 const u={x:lead.x,z:lead.z,h:lead.h,rudder:lead.rudder||0,s,...guns,ammo:'solid',crew:1,
  port:deck.port,star:deck.star,training:trainingOf(v.vessels[0]),deployment:seaDeployment(v)};
 const w={rules:BATTLE_RULES,weather:v.weather==='wind'?'squall':v.weather};
 const error=!n.underway||c.battle||c.encounter||n.report||n.job||n.patch?'先等甲板腾出来。':
  ![-1,0,1].includes(side)?'请选择炮舷':batteryBlock(v);
 const check=(a,b)=>{
  if(!within(b)||!open(b,.25)||!clear(a,b,0))return '岸边或礁石挡住炮线';
  if(blocksFire(v,a,direction(a,b),dist(a,b)))return '友舰挡住炮线';
  return '';
 };
 const plan=pointWindow(w,u,point,{side,error,clear:check});
 return {u,plan,deck};
}
export function practiceAim(v,point,side=0){
 return seaSight(v,point,side).plan;
}
export function practiceVolleyAt(v,point,side=0){
 const {u,plan,deck}=seaSight(v,point,side);
 if(plan.error)return {error:plan.error};
 const {lead,n,c}=v,f=plan.side,bank=batteryAt(u.s,f),key=broadside(f);
 const guns=f>0&&u.rightPoints?u.rightPoints:u.points;
 const draw=rng([c.birthSeed,n.time,lead.id,f].join('/'));
 const rounds=[];
 for(const {index} of plan.lines){
  const m=guns[index],{origin,at,h,d}=samplePoint(u,plan,m,draw,within);
  // Keep the real shore hit if a dispersed shell falls short of open
  // water. The trial has no friendly damage solver, so block that line.
  const end=splash(origin,h,d);
  if(end.land&&shores.some(b=>dist(end,b.quay)<195))return {error:'码头在炮线内，请换个方向。'};
  if(blocksFire(v,origin,h,dist(origin,end)))return {error:'友舰挡住炮线'};
  rounds.push({...origin,y:m.y,tx:end.land?end.x:at.x,ty:end.land?1.7:.2,tz:end.land?end.z:at.z,
   land:end.land,flight:dist(origin,end)/plan.speed});
 }
 deck[key]=bank.reload;n.deck=deck;
 if(u.s.trait.device==='vigil')deck.active=0;
 if(!v.drill)logSeaPractice(v.vessels[0],'fire');
 return {id:lead.id,side:key,rounds,caliber:bank.bore,t:n.time,point:plan.point,spread:plan.spread};
}

function relay(v){
 const {n,vessels}=v,recipients=[];
 for(let i=1;i<vessels.length;i++){
  const u=n.fleet[i],d=dist(v.lead,u);
  if(d>350||!canFollowSail(vessels[0],vessels[i])||!clear(v.lead,u,1))continue;
  const list=n.sailSignals??=[];
  if(list.some(r=>r.id===u.id&&(r.cool>0||r.delay>0)))continue;
  const delay=(1.4+d/156+(poorVisibility(v.weather)?1.8:0))*replyTime(vessels[0],vessels[i]);
  list.push({id:u.id,delay,cool:0,active:0});
  recipients.push(vessels[i].name);
 }
 return recipients;
}
// These are voyage sail orders. On contact the still-spread cloth uses
// the ordinary combat timer, never a second free cast or a new cooldown.
function furlSide(n){
 delete n.studding;
 n.deck.active=0;n.deck.skill=Math.min(3,n.deck.skill);
 if(n.sailSignals){
  n.sailSignals=n.sailSignals.filter(s=>!s.delay);
  for(const s of n.sailSignals){s.active=0;s.cool=Math.min(3,s.cool)}
  if(!n.sailSignals.length)delete n.sailSignals;
 }
}
export function seaDevice(v){
 const {n,c,lead,wind}=v,s=v.info[0],deck=readyDeck(v),key=s.trait.device;
 if(!n.underway||c.battle||c.encounter||n.report||n.patch)return {error:'甲板上正忙。'};
 if(n.studding){
  furlSide(n);
  return {name:'收侧帆',note:'侧帆收好了。',duration:0};
 }
 if(key==='ray'&&deck.active>0){
  const u=mechanism(v);
  if(!canFold(u))return {error:'水翼刚展开，稍等再按 G 收翼。'};
  deck.retract=u.deployment;deck.active=0;
  return {name:'收回水翼',note:'翼面收起后就能开炮。',duration:0};
 }
 if(deck.skill>.01)return {error:s.trait.action+'还要等 '+Math.ceil(deck.skill)+' 秒。'};
 if(n.job&&!(key==='winch'&&n.job.kind==='lift'))return {error:'先等甲板上的活儿干完。'};
 const sail=sailingSkill(s,lead.h,wind,n.gear);
 let duration=0,note='';
 if(sail){
  if(sail.error)return {error:sail.error};
  if(!sail.backJib&&v.weather==='wind')return {error:'风太猛，先别张侧帆。'};
  if(n.anchor!=='up'||lead.warp)return {error:'先起锚，收回小艇。'};
  duration=sail.duration;
  if(!sail.backJib)n.studding=true;
  const names=relay(v);
  note=(sail.backJib?'打舵，让前帆帮忙转过去。':'侧帆撑起来了，再按 G 收。')+(names.length?'　已向 '+names.join('、')+' 打旗。':'');
 }else if(key==='freight'){
  const q=xy(lead,-s.length*.74);
  if(!within(q)||!open(q,3))return {error:'船尾没地方放桶。'};
  n.decoy={...q,until:n.time+8};
  note='桶放下去了。趁追兵过去查看，转向！';
 }else if(key==='winch'){
  if(n.job?.kind!=='lift')return {error:'靠近浮货，抛锚后按 F 打捞，再开绞盘。遇敌时可发射鲸索。'};
  duration=9;note='绞盘带上劲了，收索快一倍。';
 }else if(key==='crown'){
  if(Math.max(deck.port,deck.star)<.61)return {error:'两舷都装好炮了。'};
  const side=deck.port>deck.star?'port':'star';deck[side]=0;
  note=(side==='port'?'左':'右')+'舷装填完毕。';
 }else if(['kite','swift','bastion','auger','clipper','vigil','ray','nautilus'].includes(key)){
  if(n.anchor!=='up'||n.gear<=0||n.split||lead.warp)return {error:'起锚后挂前进挡，再发动。'};
  if(key==='swift'&&lead.speed<3)return {error:'先提到 5.9 节。'};
  if(key==='swift')n.turnLeft=PI*.5;
  if(key==='vigil')note='旗舰已熄灯。开炮会暴露，敌船靠到 117 米内也能发现你。';
  duration=activeLimit(s);
 }else return {error:s.trait.action+(needsDeckTarget(s,n)?
  '需要看见 '+DEVICE_REACH[key]+' 米内的敌船。':'需在海战中使用。')};
 delete deck.retract;
 deck.skill=s.trait.cool;deck.active=duration;n.deck=deck;
 return {name:s.trait.action,note,duration};
}
export function runDeck(v,dt){
 const {n}=v,d=n.deck;
 if(d){
  const key=v.info[0].trait.device;
  // A folding wing obstructs the gun but not the loading crew. A sealed
  // shell stops both until the covers have actually cleared the ports.
  const shut=key==='nautilus'?d.active+Math.max(0,(d.active?1:d.retract??0)-.02)/hinge:0;
  const running=Math.max(0,dt-shut);
  if(folds(key)&&d.active>0&&dt>=d.active)d.retract=1;
  if(d.retract){
   d.retract-=Math.max(0,dt-d.active)*hinge;
   if(d.retract<=0)delete d.retract;
  }
  d.port=Math.max(0,d.port-running);d.star=Math.max(0,d.star-running);
  d.skill=Math.max(0,d.skill-dt);d.active=Math.max(0,d.active-dt);
  if(n.studding){
   const wind=sailingSkill(v.info[0],v.lead.h,v.wind,n.gear);
   if(n.anchor!=='up'||!wind||wind.error||v.lead.warp||v.weather==='wind'){
    furlSide(n);
    v.hail=v.weather==='wind'?'风太猛，侧帆收了！':'风向变了或主帆已收，侧帆收回。';
   }else{
    d.active=Math.max(4,d.active);d.skill=Math.max(d.skill,d.active);
   }
  }
  if(!d.active)delete n.turnLeft;
 }
 if(n.decoy&&n.time>=n.decoy.until)delete n.decoy;
 if(n.sailSignals){
  for(const r of n.sailSignals){
   const stay=n.studding&&r.active>0;
   r.active=Math.max(stay?4:0,r.active-dt);r.cool=Math.max(r.active,r.cool-dt);
  }
  n.sailSignals=n.sailSignals.filter(q=>q.cool>0||q.delay>0);
  if(!n.sailSignals.length)delete n.sailSignals;
 }
}
// Never mutate a cached escort order. An order may be reused across many
// small steps, so multiplying it in place would compound the extra sail.
export function deckOrder(v,i,order,dt){
 const {n}=v,d=i?n.sailSignals?.find(r=>r.id===n.fleet[i].id):n.deck;
 if(!d)return order;
 const s=v.info[i],ship=n.fleet[i],key=s.trait.device;
 const sail=sailingSkill(s,ship.h,order.wind,order.speed);
 if(i&&d.delay>0){
  d.delay=Math.max(0,d.delay-dt);
  if(!d.delay){
   if(!sail||sail.error||order.anchor||order.lock||dist(ship,v.lead)>350||!clear(v.lead,ship,1)){
    v.deckCall={i,move:'noCanvas',at:n.time};return order;
   }
   d.active=sail.duration;d.cool=s.trait.cool;
   v.deckCall={i,move:'copyCanvas',at:n.time};
  }
 }
 if(!(d.active>0)||order.anchor||order.lock||order.speed<=0||order.split)return order;
 if(i&&n.studding&&sail?.error){d.active=0;return order}
 if(sail)return {...order,speed:order.speed*sail.ratio,boost:!sail.backJib,backJib:sail.backJib};
 if(i)return order;
 if(key==='swift'&&n.turnLeft>0)return {...order,differential:true,helm:1};
 const ratio=key==='kite'?1.79:key==='bastion'?1.886:key==='ray'?1.78:key==='auger'?1.69:
  key==='clipper'?1.78+.675*Math.cos(ship.h-order.wind):1;
 if(ratio>1)return {...order,speed:s.speed*ratio,boost:true,lock:key==='bastion'||key==='kite'};
 if(key==='vigil'||key==='nautilus')return {...order,speed:order.speed*(key==='vigil'?.646:.29)};
 return order;
}
export function afterWheel(v,h,order){
 if(!order.differential||v.n.turnLeft==null)return;
 const n=v.n;
 n.turnLeft=clamp(n.turnLeft-angle(v.lead.h-h),0,PI*.5);
 if(n.turnLeft<=1e-5||v.lead.speed<.3){
  delete n.turnLeft;n.deck.active=0;v.lead.wheel=v.lead.rudder=0;
 }
}
