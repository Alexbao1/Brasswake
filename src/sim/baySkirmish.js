import {TAU,angle,clamp,coords,direction,dist,xy} from '../math.js';
import {sailFactor,sailingAim,windAngle} from '../game/propulsion.js';
import {STEP,live,unit,canSee,journal,reach,reefBetween,waterSpeed,width} from './world.js';
import {intelLevel,located} from './battleIntel.js';

const leader=w=>live(w,w.officers?.flag||w.flag)||w.ships.find(u=>!u.team&&!u.disabled);

// The helmsman can finish the pass he plotted before a smoke screen.
// Keep the last sighting only, never the mutable hull object.
function watch(w,b,u,f){
 if(f&&canSee(w,u,f)){
  b.mark={x:f.x,z:f.z,h:f.h,speed:f.speed,beam:f.s.beam,time:w.time};
 }
 return b.mark;
}

// The bay cutter wants the log at the salvage site. This is a single
// interception, not an order to pursue a freighter all the way to port.
export function enterBay(w,spec){
 if(spec.bayRun!==true||w.rules<12||!spec.cruise||w.scenarioId!=='patrol'||
    !w.marine||w.contact!=='approach'||w.goal!=='rout')return;
 const raiders=w.ships.filter(u=>u.team);
 const f=live(w,w.flag),t=raiders[0];
 if(!f||raiders.length!==1||t.type!=='swift'||t.s.drive!=='sail')return;
 const drift=coords(f,t);
 w.bayRun={skiff:t.id,origin:{x:f.x,z:f.z},side:drift.r<0?-1:1,
  beforeHaul:spec.beforeHaul===true,
  overtake:drift.f<0||Math.cos(f.h-t.h)>.4,rounds:0,confirmed:[],shots:0,
  volley:t.lastVolley,clear:0};
 watch(w,w.bayRun,t,f);
 // Keep actual helm, rigging, way, opening times and deck cooldowns.
 // Only this first gun lesson starts with the player's battery held.
 if(!f.auto)f.fireAtWill=false;
 t.released=true;t.path=[];t.auto=true;t.throttle=1;
}

// Choose a clear reach out of the fight. Commit to a tack until the next
// check, and never use the real position of a ship hidden in smoke.
function escapeHeading(w,u,mark){
 const away=mark?direction(mark,u):u.h;
 const upwind=windAngle(u.h,w.wind);
 let best=-Infinity,heading=u.h;
 for(let i=0;i<24;i++){
  const h=away+i*TAU/24;
  const point=xy(u,245,0,h);
  const wind=sailFactor(h,w.wind),turn=Math.abs(angle(h-u.h));
  // When the prize is dead ahead, take a reaching leg instead of
  // oscillating between the two possible 180-degree turns.
  if(turn>2.24||wind<.69)continue;
  const blocked=reefBetween(w,u,point,width(u)+16)||Math.max(Math.abs(point.x),Math.abs(point.z))>w.bound-50;
  // A heading on the far side of the wind may look ideal at steady
  // speed, but losing way crossing the eye can leave us abeam for 20s.
  const tack=Math.abs(upwind)<turn&&upwind*angle(h-u.h)<0;
  const score=wind*(.52+Math.cos(h-away))-.21*turn-(blocked?3:0)-(tack?.57:0);
  if(score>best){best=score;heading=angle(h)}
 }
 return heading;
}

export function skiffOrder(w,u){
 const b=w.bayRun,f=watch(w,b,u,leader(w));
 const speed=waterSpeed(w,u);
 if(!f||b.exit||w.time-f.time>8){
  if(b.reach==null||w.tick>=b.review){
   b.reach=escapeHeading(w,u,f);
   b.review=w.tick+Math.round(4/STEP);
  }
  return {h:b.reach,speed,intent:b.exit?'撤出湾口':'绕出烟幕'};
 }
 const {f:ahead,r}=coords(f,u);
 // Overtake along one side of the merchant, or pass counter-course
 // on the original side. Never chase the stern straight into the rudder.
 const sign=b.side;
 const offset=sign*clamp(f.beam+width(u)+68,83,130);
 const leg=b.overtake?1:-1;
 let h=angle(f.h+(leg<0?Math.PI:0)+leg*clamp((offset-r)/104,-.72,.72));
 // Against a running merchant the opposite course points into the
 // wind. Take the outward tack while still inside the passing lane.
 if(leg<0&&Math.abs(angle(f.h-w.wind))<.42&&sign*r<Math.abs(offset))h=sailingAim(h,w.wind,-sign);
 // A raider needs time alongside the cargo. Shorten sail as the two
 // bows pass, then gather way again when the prize drops astern.
 const crossing=2.65+clamp((Math.abs(ahead)-18)/13,0,2.65);
 const pace=b.overtake?clamp(f.speed+2.2-ahead*.086,4,speed):crossing;
 return {h,speed:Math.min(speed,pace/Math.max(.4,sailFactor(h,w.wind))),
  intent:b.overtake?'沿舷抢箱':'错舷截船'};
}

// A nearly bow-on approach can change sign by a fraction of a degree
// while the rudder is still crossing. Don't alternate full helm commands
// or spread all canvas into the other bow. Hold the chosen passing side.
export function clearSkiff(w,u,aim,yielding){
 const b=w.bayRun;
 if(b.exit||b.overtake||w.time>12||!canSee(w,u,leader(w)))return yielding;
 // In irons the nearest sailable heading can actually lead back into
 // the merchant. Agree the passing side before picking a new tack.
 const turn=angle(b.mark.h+Math.PI-u.h);
 if(turn*b.side>=0&&angle(aim.h-u.h)*b.side>=0)return yielding;
 const h=angle(u.h-b.side*.94);
 const p=xy(u,Math.max(80,u.speed*9),0,h);
 if(Math.max(Math.abs(p.x),Math.abs(p.z))>=w.bound-34||reefBetween(w,u,p,width(u)+11))return yielding;
 return {h,speed:aim.speed,intent:yielding.intent};
}

function breakAway(w,b,t,reason){
 b.exit=reason;b.departed=w.tick;b.from={x:t.x,z:t.z};b.clear=0;b.reach=null;
 t.fireAtWill=false;t.goal=null;
 if(located(intelLevel(w,t)))journal(w,b.beforeHaul?'快艇正在撤离，留意它的航向。':reason==='beat'?'快艇转舵避战，护好日志。':'快艇放弃抢箱，正驶回湾口。',1,t.id);
}

// Count distinct salvos that landed, never clicks, preparation requests,
// incidental splashes or multiple hits by the same battery.
function hits(w,b){
 for(const u of w.ships){
  if(u.team)continue;
  for(const g of u.fireControl?.groups||[]){
   if(b.rounds>=2)return;
   if(!g.rounds.some(r=>r.result==='hit'&&(g.aim===b.skiff||w.rules>=13&&r.struck===b.skiff)))continue;
   const id=u.id+'-'+g.id;
   if(!b.confirmed.includes(id)){
    b.confirmed.push(id);b.rounds++;
   }
  }
 }
}
export function bayVerdict(w,escaped){
 const b=w.bayRun,t=unit(w,b.skiff),f=leader(w);
 hits(w,b);
 const next=b.beforeHaul?'继续寻找白布箱':'带日志回白鲸湾';
 if(t.disabled)return {won:true,reason:b.beforeHaul?'快艇已失去战斗力，'+next:t.defeat==='prize'?'快艇已降旗，日志保住了':'拆灯快艇已失去战斗力'};
 if(t.lastVolley!==b.volley){b.shots++;b.volley=t.lastVolley}
 const d=dist(f,t);
 if(b.exit!=='beat'&&b.rounds>=2)breakAway(w,b,t,'beat');
 // A short raid: a limited number of passes, or the prize has already
 // run out of the intercept area. Neither condition itself ends combat.
 // A merchant still right alongside is not getting away merely because
 // both ships have sailed far from the box. Don't cut short that exchange.
 // A visible withdrawal flag also tells the cutter to give up once
 // the merchant has made real progress away from the salvage site.
 if(!b.exit){
  const losing=w.time>=12&&(d>135||w.withdrawal)&&dist(f,b.origin)>151&&canSee(w,t,f);
  if(w.time>=40||b.shots>=3&&w.time>=36||t.hull<t.s.hp*.52||losing)breakAway(w,b,t,'spent');
 }
 // Turning away is not yet a win. Require a sustained opening range
 // under the cutter's own way and let the last salvos actually land.
 if(b.exit){
  const spent=b.exit==='spent';
  const danger=w.pending.length||w.shots.length;
  const dx=t.x-f.x,dz=t.z-f.z,way=dx*t.vx+dz*t.vz;
  const clear=!danger&&d>(spent?reach(t)+4:155)&&dist(t,b.from)>42&&way>0&&way>dx*f.vx+dz*f.vz;
  b.clear=clear?b.clear+Number(b.sampled!==w.tick):0;
  b.sampled=w.tick;
  if(b.clear*STEP>=(spent?5:2.5)){
   if(!spent)return {won:true,reason:'快艇已退走，'+next};
   b.evaded=true;
   return {won:false,reason:'快艇已离开，'+next};
  }
 }
 if(escaped){
  b.evaded=true;
  return {won:false,reason:'已甩开快艇，'+next};
 }
 if(w.time>=w.limit)return {won:false,reason:'没能摆脱拦截'};
}

export function bayResult(w,won){
 const b=w.bayRun,t=unit(w,b.skiff);
 const own=w.ships.filter(u=>!u.team);
 return {duel:won?'beat':b.evaded?'evaded':'lost',repelled:won&&!t.disabled,
  rounds:b.rounds,hits:own.reduce((n,u)=>n+u.score.hits,0),damage:own.reduce((n,u)=>n+u.score.damage,0)};
}
