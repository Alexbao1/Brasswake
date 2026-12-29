import {loadedSide} from '../game/dispatch.js';
import {landPayload} from './acePayload.js';
import {bankOpening} from './navalBattery.js';
import {insideBattle,pointWindow,pointLine,samplePoint,trainDelay,trainJitter} from './pointGunnery.js';
import {noteSalvo,noteDischarge,noteMountedShot,closeBatteries,noteCompartment,noteExplosion,retireShells} from './debrief.js';
import {stationsAt,batteryAt,limitYaw,gunOrigin,cycleOf} from '../game/battery.js';
import {trackForward,shootForward} from './chasers.js';
import {glancing} from './shells.js';
import {shellDown} from '../game/biometry.js';
import {foldingBlocks,canFold} from '../game/biometry.js';
import { D,PI,TAU,lerp,angle,dist,sqdist,direction,xy,coords,clamp,random,pickBy } from '../math.js';
import { traverse,release } from './barrage.js';
import { muzzle } from '../game/structure.js';
import {drillFactor,spread,sightPicture,queueVolley,launched,fall} from './gunnery.js';
import { AMMO,active,live,unit,engaged,locked,diver,clearOfWater,reach,reload,arc,inArc,sideKey,sideOf,deltaAim,reefBetween,sweptCircle,traceHull,smokeBetween,canSee,spotted,compartment,danger,width,journal,harm,signal,loose,enemies,canBoard,rangeToHull } from './world.js';

export function shotBlocked(w,u,t,side,end=t){
 const origin=xy(u,0,side*width(u)*.503);
 const guard=u.watch?.flank;
 if(w.rules>=10&&guard?.cover){
  // In a covering volley the flagship is actively crossing the line.
  // Sweep in the moving ship's frame before committing the battery.
  const flag=live(w,guard.flag),speed=batteryAt(u.s,side).velocity*AMMO[u.ammo].speed;
  if(flag){
   const p=end===t?intercept(origin,t,speed):end,seconds=dist(origin,p)/speed;
   const ahead={x:p.x-flag.vx*seconds,z:p.z-flag.vz*seconds};
   if(traceHull(origin,ahead,flag,3))return flag;
  }
 }
 for(const f of w.ships){
  if(f===u||f===t||diver(f)||clearOfWater(w,f))continue;
  if(f.team!==u.team&&!f.disabled)continue;
  if(sweptCircle(origin,end,f,f.s.length*.51)>1)continue;
  if(traceHull(origin,end,f,1.2))return f;
 }
 return null;
}
function batteryCheck(w,u,t,side){
 if(foldingBlocks(u))return canFold(u)?'水翼挡炮 · G 收翼':u.effect>0?'水翼展开中':'水翼折叠中';
 if(u.disabled||locked(u)||u.blind>0)return '炮位封闭';
 if(!t||t.disabled||diver(t))return '目标丢失';
 if(!inArc(u,t,side))return '射界外';
 if(sqdist(u,t)>reach(u,side)**2)return '距离过远';
 if(reefBetween(w,u,t))return '岛礁遮挡';
 if(!canSee(w,u,t))return '视线受阻';
 const blocked=shotBlocked(w,u,t,side);
 if(blocked)return '被「'+blocked.name+'」遮挡';
 if(u[sideKey(side)]>.021)return '装填中';
 return '';
}
export function targetFor(w,u,side,forced=false,eligible=null){
 // A decoy draws the first battery that can actually bear on it.
 const phantom=w.zones.find(z=>z.kind==='decoy'&&z.unfurled!==false&&z.team!==u.team&&z.life>0&&inArc(u,z,side)&&dist(u,z)<reach(u,side)&&canSee(w,u,z)&&!shotBlocked(w,u,z,side)&&(!eligible||eligible(z)));
 if(phantom&&!forced)return phantom;
 let best=null,score=1e5;
 for(const t of w.ships){
  if(t.team===u.team||t.disabled||diver(t)||!inArc(u,t,side))continue;
  if(u.watch?.spare===t.id)continue;
  if(u.board===t.id&&canBoard(t)&&danger(t)<.44)continue;
  if(u.team===0&&t.surrender>.11&&danger(t)<.31&&u.focus!==t.id)continue;
  const d=dist(u,t);
  if(d>reach(u,side)||!canSee(w,u,t))continue;
  if(shotBlocked(w,u,t,side)||eligible&&!eligible(t))continue;
  if(t.id===u.focus)return t;
  const n=d*(.73+danger(t)*.32)*(t.protected?.85:1);
  if(n<score){best=t;score=n}
 }
 return best;
}
export function projectile(w,u,p,y,heading,range,speed,kind,power,props={}){
 const height=kind==='mortar'?128:kind==='rocket'?59:kind==='torpedo'?0:clamp(range*.034,.82,26);
 const z={id:++w.entity,owner:u.id,team:u.team,x:p.x,z:p.z,y,h:heading,startY:y,dx:Math.cos(heading),dz:Math.sin(heading),travel:0,range,speed,kind,power,height,through:[],...props};
 w.shots.push(z);
 noteMountedShot(w,u,z);
 if(!z.strike&&!z.subRound&&!['torpedo','rocket'].includes(kind))signal(w,'gun',p,{dir:heading,y,team:u.team,owner:u.id});
 return z;
}
export function intercept(u,t,speed){
 // Analytic lead with a conservative cap. No tracking after the shot is fired.
 const x=t.x-u.x,z=t.z-u.z,vx=t.vx||0,vz=t.vz||0;
 const a=speed**2-vx**2-vz**2,b=x*vx+z*vz,c=x*x+z*z;
 const time=clamp((b+Math.sqrt(Math.max(0,b*b+a*c)))/(a||1),0,7);
 return {x:t.x+vx*time,z:t.z+vz*time};
}
// A deliberate correction is a distance along the observed keel, not a
// change to the target's velocity. Apply it once before each gun trains.
export const validTrim=n=>Number.isFinite(n)&&Math.abs(n)<=80;
function aimPoint(w,u,t,speed,trim){
 const p=intercept(u,t,speed);
 if(w.rules>=12&&trim){
  p.x+=trim*Math.cos(t.h);p.z+=trim*Math.sin(t.h);
 }
 return p;
}
// The director can have a clear view while every individual gun is
// already at its traverse stop. Use identical pre-scatter geometry for
// previews and for the actual queued shots. No random samples in a preview.
function aimMount(w,u,side,p,mount,i,extra=false){
 if(extra&&i%2)return null;
 const part=mount.x<0?1:3;
 if(u.parts[part]<.55&&i%3===1)return null;
 const origin=xy(u,mount.x,side*(muzzle(mount,u.deployment)-(mount.throw||0)));
 const h=direction(origin,p);
 if(Math.abs(angle(h-u.h-side*PI*.5))>arc(u,side)+.027)return null;
 const d=dist(origin,p);
 if(d>reach(u,side)*1.079||reefBetween(w,origin,p))return null;
 return {origin,h,d};
}
// The layered volley bypasses reload, never a closed port, a failed
// traverse or an obstruction. Filter before ranking so a valid decoy still
// takes precedence and an unreachable one cannot consume the ability.
export function layeredPlan(w,u,designated=null){
 if(u.disabled||locked(u)||u.blind>0)return {error:'炮位封闭'};
 const preferred=u.port<u.star?-1:1;
 let candidate=false;
 for(const side of [preferred,-preferred]){
  if(bankOpening(w,u,side)>0)continue;
  const guns=stationsAt(u,side),speed=batteryAt(u.s,side).velocity*AMMO[u.ammo].speed;
  const target=targetFor(w,u,side,!!designated,t=>{
   if(designated&&designated!==t)return false;
   candidate=true;
   const p=intercept(u,t,speed);
   return guns.some((mount,i)=>aimMount(w,u,side,p,mount,i,true));
  });
  if(target)return {error:'',side,target};
 }
 if(!candidate&&(bankOpening(w,u,-1)||bankOpening(w,u,1)))return {error:'分层炮位准备中'};
 return {error:candidate?'分层炮位无法对准预计落点':'两舷射界内没有可攻击目标'};
}
export function gunWindow(w,u,t,side=t?sideOf(u,t):-1,trim=0){
 const error=w.rules>=12&&!validTrim(trim)?'提前量须在前后 80 米内':
  w.rules>=12&&t?.team===u.team?'请指定敌舰':batteryCheck(w,u,t,side);
 const guns=stationsAt(u,side);
 if(error)return {error,ready:0,total:guns.length};
 const p=aimPoint(w,u,t,batteryAt(u.s,side).velocity*AMMO[u.ammo].speed,trim);
 if(w.rules>=12&&trim){
  const blocked=shotBlocked(w,u,t,side,p);
  if(blocked)return {error:'修正后的炮线被「'+blocked.name+'」遮挡',ready:0,total:guns.length};
 }
 let ready=0;
 for(let i=0;i<guns.length;i++)if(aimMount(w,u,side,p,guns[i],i))ready++;
 return {error:ready?'':'炮位无法对准预计落点',ready,total:guns.length};
}
// Identified contacts only. The prediction uses the fired battery and
// ammunition and stays fixed as soon as a particular gun is released.
export function gunSight(w,u,t,side=t?sideOf(u,t):-1,trim=0){
 if(w.rules<10||!gunWindow(w,u,t,side,trim).ready)return null;
 const speed=batteryAt(u.s,side).velocity*AMMO[u.ammo].speed;
 return sightPicture(w,u,t,aimPoint(w,u,t,speed,trim),speed);
}
export const fireCheck=(w,u,t,side,trim=0)=>gunWindow(w,u,t,side,trim).error;
// Saved orders from previous versions can include a failed salvo attempt
// which nevertheless advanced their random stream. Preserve those calls.
export const orderCheck=(w,u,t,side,trim=0)=>w.rules>=4?fireCheck(w,u,t,side,trim):batteryCheck(w,u,t,side);
export function salvo(w,u,side,t,extra=false,trim=0){
 if(!t||locked(u)||u.disabled||u.blind>0||bankOpening(w,u,side)>0)return false;
 const key=sideKey(side);
 if(!extra&&u[key]>.022)return false;
 const guns=stationsAt(u,side),bank=batteryAt(u.s,side),cycle=cycleOf(bank.barrel);
 const ammo=AMMO[u.ammo],speed=bank.velocity*ammo.speed;
 const isHot=loadedSide(u,side),p=aimPoint(w,u,t,speed,trim);
 let n=0;
 const scatter=spread(w,u,ammo),factor=drillFactor(w,u),start=w.pending.length;
 // Older replays consumed this sample even on an empty half volley.
 let sightError=extra&&w.rules>=4?null:random(w,-scatter,scatter)*.681;
 for(let i=0;i<guns.length;i++){
  const line=aimMount(w,u,side,p,guns[i],i,extra);
  if(!line)continue;
  sightError??=random(w,-scatter,scatter)*.681;
  const {origin,d}=line;
  let h=line.h;
  const off=(!t.kind&&t.s)?.341*t.s.length:8;
  const aim=xy({...p,h:t.h||0},random(w,-off,off));
  h=angle(h+clamp(angle(direction(origin,aim)-h),-.16,.16)*.722);
  const e=random(w,-scatter,scatter)+random(w,-scatter,scatter)+sightError;
  const yaw=limitYaw(u,side,h+e);
  const delay=cycle.train+i*(bank.barrel===3?.016:.032)+random(w,0,.073);
  u.galleries[key][i]={due:w.time+delay,yaw};
  const error=clamp(d/592,.19,1.12)*random(w,-.202,.218)*ammo.scatter*factor;
  w.pending.push({due:w.time+delay,owner:u.id,index:i,side,h:angle(u.h+side*PI*.5+yaw),distance:d*(1+random(w,-.034,.045)*factor+error),speed,ammo:u.ammo,energy:bank.bore*ammo.power*(extra?1.114:1),lit:isHot});
  n++;
 }
 if(!n)return false;
 return commitVolley(w,u,t,start,side,n,isHot,extra);
}
function commitVolley(w,u,t,start,side,n,isHot,extra=false){
 const key=sideKey(side);
 queueVolley(w,u,t,start,key);
 const hot=isHot?u.hot:0;
 if(isHot)u.hot=0;
 if(t?.kind==='decoy'){t.count=(t.count??1)-1;if(!t.count)t.life=0;signal(w,'splash',t);journal(w,'「'+u.name+'」向诱饵开火',u.team,u.id)}
 if(!extra){
  u[key]=reload(u,side);
  // Mid-cycle damage changes the *next* reload, not the stroke underway.
  if(w.rules>=9)(u.loadingSpan??={})[key]=u[key];
 }
 u.fireOrder=0;
 // Reserve the bank immediately, but do not reveal a flash or announce
 // a salvo until a barrel actually fires. A late manoeuvre can spoil all.
 if(w.pending[start]?.at){
  (u.laying??={})[key]={left:n,guns:n,reserved:u[key],hotUntil:hot?w.time+hot:0,hotSide:u.hotSide||0};
 }else announce(w,u,side,n);
 noteSalvo(w,u,side,n);
 return true;
}
function announce(w,u,side,n){
 if(engaged(u,'vigil'))u.effect=0;
 u.lastVolley=w.time;u.flash=2.1;
 signal(w,'volley',u,{owner:u.id,team:u.team,side,guns:n});
}
// Water fire commits an immutable point. A crew still clearing the guns
// rechecks the same bank and location before it spends powder or RNG.
export function firePoint(w,u,point,requiredSide=0){
 const plan=pointWindow(w,u,point);
 if(plan.error)return plan.error;
 const {side,speed}=plan,key=sideKey(side);
 if(requiredSide&&side!==requiredSide)return '原来的炮舷已经转开';
 if(plan.opening){
  u.unlash[key].point=plan.point;
  u.fireAtWill=false;
  return '';
 }
 const mounts=stationsAt(u,side),bank=batteryAt(u.s,side);
 const start=w.pending.length,lit=loadedSide(u,side),ammo=AMMO[u.ammo];
 const draw=()=>random(w),inside=p=>insideBattle(w,p);
 for(const {index:i,from} of plan.lines){
  const {at,yaw,h,d}=samplePoint(u,plan,mounts[i],draw,inside,from);
  const due=w.time+trainDelay(bank,i)+random(w,0,trainJitter);
  u.galleries[key][i]={due,yaw};
  w.pending.push({due,owner:u.id,index:i,side,h,distance:d,speed,ammo:u.ammo,energy:bank.bore*ammo.power,lit,at});
 }
 u.fireAtWill=false;
 commitVolley(w,u,null,start,side,plan.ready,lit);
 return '';
}
function trainWaterGun(w,u,g){
 const key=sideKey(g.side),group=u.laying[key],m=stationsAt(u,g.side)[g.index];
 const line=u.disabled||locked(u)||u.blind>0?null:pointLine(u,g.side,m,g.at);
 if(line&&!group.fired){
  group.fired=true;announce(w,u,g.side,group.guns);
 }
 if(!line)delete u.galleries[key][g.index];
 if(!--group.left){
  if(!group.fired&&!u.disabled){
   // Only remove this salvo's own unspent reload, not a delay imposed
   // by an enemy. If the ship was jammed its loading clock was stopped.
   u[key]=Math.max(0,u[key]-group.reserved);
   if(!u.hot&&group.hotUntil>w.time){
    u.hot=group.hotUntil-w.time;u.hotSide=group.hotSide;
   }
   journal(w,'「'+u.name+'」未能对准落点，未开炮',u.team,u.id);
  }
  delete u.laying[key];
  if(!u.laying.port&&!u.laying.star)delete u.laying;
 }
 return line;
}
function readyBatteries(w,u){
 let attempted=0;
 for(const side of [-1,1]){
  const q=u.unlash[sideKey(side)];
  if(w.rules>=13&&q.point&&q.at<=w.tick){
   const point=q.point;
   delete q.point;
   attempted|=side<0?1:2;
   const error=firePoint(w,u,point,side);
   if(error)journal(w,'「'+u.name+'」'+(side<0?'左':'右')+'舷取消预令 · '+error,u.team,u.id);
   continue;
  }
  if(!q.target||q.at>w.tick)continue;
  const t=live(w,q.target);
  q.target=0;
  attempted|=side<0?1:2;
  const error=t?fireCheck(w,u,t,side,q.trim):'目标丢失';
  if(!error&&salvo(w,u,side,t,false,q.trim))continue;
  if(!u.team)journal(w,'「'+u.name+'」'+(side<0?'左':'右')+'舷取消预令 · '+(error||'未能齐射'),u.team,u.id);
 }
 if(w.tick>=Math.max(u.unlash.port.at,u.unlash.star.at))delete u.unlash;
 return attempted;
}
export function guns(w,dt){
 for(const u of w.ships){
  if(u.siege)traverse(w,u,dt);
  if(u.chase)trackForward(w,u);
  const blocked=u.disabled||u.blind>0||locked(u)&&!foldingBlocks(u);
  // Only the end of this step is available to a newly opened shell.
  const work=u.unsealDelay?Math.max(0,dt-u.unsealDelay):dt;
  if(u.unsealDelay)delete u.unsealDelay;
  if(!blocked){
   u.star=Math.max(0,u.star-work);u.port=Math.max(0,u.port-work);
   if(u.laying?.port)u.laying.port.reserved-=work;
   if(u.laying?.star)u.laying.star.reserved-=work;
  }
  // Both a successful pre-order and an automatic volley must start this
  // tick with a *full* loading cycle. A blocked pre-order still expires.
  const attempted=u.unlash&&!u.disabled?readyBatteries(w,u):0;
  if(blocked)continue;
  if(locked(u)||w.tick%4!==u.id%4&&!u.fireOrder)continue;
  if(!u.fireAtWill&&!u.fireOrder)continue;
  if(engaged(u,'vigil')&&u.fireOrder<=0)continue;
  for(const side of [-1,1]){
   if(attempted&(side<0?1:2)||bankOpening(w,u,side))continue;
   if(u[sideKey(side)]>.016)continue;
   if(!u.fireAtWill&&!u.fireOrder)break;
   salvo(w,u,side,targetFor(w,u,side,u.fireOrder>0));
  }
 }
 if(w.pending.length){
  const queue=[];
  for(const g of w.pending){
   if(g.due>w.time){queue.push(g);continue}
   const u=unit(w,g.owner);
   const line=g.at&&u&&trainWaterGun(w,u,g);
   if(!u||u.disabled||locked(u)||g.at&&!line)continue;
   if(w.rules>=6&&g.indirect&&u.siege?.remaining>1e-8){queue.push(g);continue}
   if(u.blind>0)continue;
   if(g.forward){shootForward(w,u,g,projectile);continue}
   if(g.indirect){release(w,u,g,projectile);continue}
   const point=stationsAt(u,g.side)[g.index];
   // Recompute the train from the moving muzzle to the fixed splash.
   // A sharp turn can carry a mount beyond its actual traverse stop.
   const yaw=line?.yaw??limitYaw(u,g.side,g.h);
   // Once the train reaches its stop, the salvo follows the ship through the turn.
   const origin=line?.origin??gunOrigin(u,point,g.side,yaw);
   const h=line?.h??angle(u.h+g.side*PI*.5+yaw);
   u.galleries[sideKey(g.side)][g.index]={due:w.time,yaw};
   const shot=projectile(w,u,origin,point.y,h,line?.d??g.distance,g.speed,g.ammo,g.energy,{lit:g.lit,side:g.side,station:g.index});
   if(line)shot.waterPoint=g.at;
   launched(w,u,g,shot);
   noteDischarge(w,u,g,shot);
   u.score.shots++;
  }
  w.pending=queue;
  closeBatteries(w);
 }
}
export function armorPass(target,trace,shot){
 const s=target.s;
 const nose=trace.normal>0&&trace.side===0;
 const plating=trace.side===0?(nose&&s.ram?.713:nose?.496:.276):trace.normal===0?1:.718;
 const thickness=s.armor*plating/(.46+.54*clamp(trace.incidence));
 const punch=(shot.kind==='lance'?166:shot.kind==='torpedo'?139:shot.kind==='grape'?72:47+shot.power*2.355);
 const strength=clamp(1.315-thickness/punch,.123,1.163);
 const depth=clamp((punch-thickness)*.867+9,5,128);
 const stop=Math.min(trace.length,depth);
 const first=compartment(target,trace.from),end=compartment(target,trace.from+trace.df*stop);
 let count=1+Math.abs(end-first);
 if(s.bulkhead)count=Math.min(count,2);
 if(shot.kind==='grape'||shot.kind==='chain')count=1;
 return {strength,first,count,dir:Math.sign(trace.df)||1};
}
// Report the substep that the swept intersection already measured. The
// presentation can now end a tracer, sound and splash at the same point.
// No extra trace, random draw or event is needed for these fields.
function arrival(w,shot,entry=1){
 if(w.rules<9||!shot.id)return;
 return {round:shot.id,roundKind:shot.kind,entry:clamp(entry),dir:shot.h};
}
export function strike(w,shot,t,hit,p){
 const u=unit(w,shot.owner),friend=t.team===shot.team;
 if(!u)return;
 const {strength,first,count,dir}=armorPass(t,hit,shot);
 const kind=shot.kind,flame=kind==='hot'||shot.lit;
 const blast=kind==='torpedo',grape=kind==='grape',chain=kind==='chain';
 let damage=0;
 if(!friend)u.score.hits++;
 const power=shot.power*random(w,.94,1.071)*(friend?.197:1);
 for(let j=0;j<count;j++){
  const part=first+dir*j;
  if(part<0||part>4||t.disabled)break;
  const energy=power*strength*(j===0?1:.681*.804**(j-1));
  const crew=(grape?.067:chain?.003:.006)*clamp((shot.power/(grape?3.8:17))**.51,.52,2.1)*(friend?.16:1);
  const partHit=chain?0:blast?2:part;
  damage+=harm(w,u,t,energy,{part:partHit,crew,panic:crew*(grape?1.63:1.081),fire:j===0&&flame&&!friend?(w.weather==='squall'?1.63:4.812):0});
  noteCompartment(w,shot,t,partHit,j,damage);
  if(chain&&!shellDown(t)){
   t.rig=clamp(t.rig-.136,.1,1);
   t.parts[0]=clamp(t.parts[0]-.081);t.parts[2]=clamp(t.parts[2]-.062);
  }
  if(blast)t.parts[2]*=.63;
 }
 if(count>=3&&!friend&&!blast){
  u.score.crossed++;
  if(w.time-(t.announced??-7)>4.1){
   t.announced=w.time;
   journal(w,'纵贯 '+count+' 舱 · 「'+u.name+'」击穿「'+t.name+'」',u.team,t.id);
  }
 }
 if(damage>0)signal(w,blast?'detonate':'hit',p,{y:Math.max(.6,shot.y),amount:damage,target:t.id,team:shot.team,through:count,...arrival(w,shot,hit.t)});
 if(damage>12)loose(w,t,shot.h,clamp(damage*.024,.07,2.49));
}
export function area(w,u,center,radius,power,kind){
 const fire=kind==='rocket'||kind==='raft';
 let seen=null;
 signal(w,'detonate',center,{y:2.38,team:u.team});
 for(const t of w.ships){
  if(t.disabled||diver(t)||t.id===u.id)continue;
  const local=coords(t,center);
  const d=Math.hypot(Math.max(0,Math.abs(local.f)-t.s.length*.407),Math.max(0,Math.abs(local.r)-width(t)*.48));
  if(d>=radius||center.strike&&reefBetween(w,center,t))continue;
  if(center.volley&&(!seen||!t.team||t.id===u.fireControl?.groups.find(g=>g.id===center.volley)?.aim&&seen.team))seen=t;
  const amp=(1-d/radius)*power*(t.team===u.team?.233:1);
  const hp=harm(w,u,t,amp,{part:kind==='mine'?2:compartment(t,local.f),crew:.00121*amp,panic:.0014*amp,fire:fire?amp*.19:0});
  noteExplosion(w,center,t,hp);
  if(kind==='mine'){t.parts[2]*=.411;t.snare=Math.max(7,t.snare)}
  if(u.team!==t.team)u.score.hits++;
  signal(w,'amount',t,{amount:hp,target:t.id,team:u.team});
  loose(w,t,direction(center,t),amp*.071);
 }
 if(center.volley)fall(w,center,center,seen?'hit':'water',seen);
}
export function advanceShots(w,dt){
 if(!w.shots.length)return;
 const left=[];
 for(const shot of w.shots){
  const airborne=shot.kind==='mortar'||shot.kind==='rocket';
  const aimed=shot.waterPoint&&!shot.bounced;
  const advance=airborne||aimed?Math.min(shot.range-shot.travel,shot.speed*dt):shot.speed*dt;
  const prev={x:shot.x,z:shot.z,y:shot.y};
  shot.x+=advance*shot.dx;shot.z+=advance*shot.dz;shot.travel+=advance;
  const f=shot.travel/Math.max(.0001,shot.range);
  if(shot.strike){
   // Retarding fins deploy at release. Exit at the aircraft's airspeed,
   // then bleed it off continuously while the payload falls.
   const forward=(1-(1-f)**3)*shot.range;
   shot.x=shot.startX+shot.dx*forward;shot.z=shot.startZ+shot.dz*forward;
  }else if(shot.vertical){
   const dz=f*f*(2-f)*shot.range;
   shot.x=shot.startX+shot.dx*dz;shot.z=shot.startZ+shot.dz*dz;
  }
  const high=airborne,torpedo=shot.kind==='torpedo',pierce=shot.kind==='lance';
  shot.y=torpedo?.49:lerp(shot.startY,aimed?0:high?1.34:1.817,f)+4*shot.height*f*(1-f);
  if(shot.bowDistance){
   // The flat-nosed lance skims the waves after descending to the waterline.
   const q=shot.travel/shot.bowDistance,t=pierce?Math.min(1,q):q;
   shot.y=lerp(shot.startY,2.16,t)+4*shot.height*t*(1-t);
  }
  if(high){
   if((shot.strike||shot.payload)&&w.reefs.some(r=>shot.y<=(r.height??r.r*.72)&&sweptCircle(prev,shot,r,r.r)<=1)){
    signal(w,'splash',shot,{team:shot.team,y:shot.y,owner:shot.owner});
   }else if(f>=1&&shot.payload)landPayload(w,shot);
   else if(f>=1)area(w,unit(w,shot.owner),shot,shot.blastRadius??(shot.kind==='rocket'?42:61),shot.power,shot.kind);
   else left.push(shot);
   continue;
  }
  let nearest=Infinity,tgt=null,trace=null;
  for(const r of w.reefs){
   const e=sweptCircle(prev,shot,r,r.r);
   if(e<nearest){nearest=e;tgt=null}
  }
  for(const t of w.ships){
   if(t.id===shot.owner||shot.through.includes(t.id)||diver(t)||clearOfWater(w,t,true))continue;
   if(sqdist(t,prev)>(t.s.length*.52+advance)**2)continue;
   if(shot.y>t.s.deck+(shot.kind==='chain'?19:4.72)&&prev.y>t.s.deck+5)continue;
   const hit=traceHull(prev,shot,t,torpedo?1.336:.491);
   if(hit&&hit.t<nearest){nearest=hit.t;tgt=t;trace=hit}
  }
  // Clip the last step at the chosen water surface, after testing the
  // entire swept segment against the actual moving ships and rocks.
  const fraction=aimed?advance/(shot.speed*dt):1;
  if(nearest<=1){
   const p={x:lerp(prev.x,shot.x,nearest),z:lerp(prev.z,shot.z,nearest)};
   if(tgt&&!tgt.disabled){
    const gunner=shot.owner;
    if(glancing(w,shot,tgt,trace,p)){fall(w,shot,p,'glance',tgt,gunner);left.push(shot);continue}
    fall(w,shot,p,'hit',tgt);
    if(aimed)trace.t*=fraction;
    strike(w,shot,tgt,trace,p);
    if(pierce&&!shellDown(tgt)&&shot.through.length<3&&f<1.03){
     shot.through.push(tgt.id);shot.power*=.781;left.push(shot);
    }
   }else{
    fall(w,shot,p,tgt?'wreck':'rock',tgt);
    signal(w,'splash',p,arrival(w,shot,nearest*fraction));
   }
   continue;
  }
  if(aimed?f>=1:shot.y<-.12||f>(torpedo?1:pierce?1.02:1.182)){
   fall(w,shot,shot,'water');signal(w,'splash',shot,arrival(w,shot,fraction));continue
  }
  left.push(shot);
 }
 w.shots=left;
 retireShells(w);
}
