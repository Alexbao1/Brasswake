import {sharesLayer} from '../game/airspace.js';
import {commandName,sailFactor} from '../game/propulsion.js';
import {exposure,forwardPlan,screenPass} from './engagement.js';
import {chargeOrder,endCharge,flankPlan} from './battleTactics.js';
import {handOn,handGoal,releaseHelm,driveBattle,dockAt,approachSpeed} from './navalHelm.js';
import {maxYaw,steerage} from './navalMotion.js';
import {underSail,sailingOrder,sailingWake} from './navalSail.js';
import {clearBow,followBend,wakeHasRoom,yieldToHelm} from './navalTraffic.js';
import {skiffOrder,clearSkiff} from './baySkirmish.js';
import {payAux} from './auxiliary.js';
import {clutch,slip} from './rotate.js';
import {contactHorizon} from '../game/breacher.js';
import {nearest,hullContact,strikeBow,hullImpact,normalSpeed} from './ram.js';
import {sideways} from '../game/biometry.js';
import {footprints,throughSlip} from './cradle.js';
import {opening} from '../game/lofts.js';
import { PI,D,TAU,clamp,lerp,mod,angle,approach,ease,xy,coords,direction,dist,sqdist,pickBy,random } from '../math.js';
import { FORMS, active,live,unit,engaged,anchored,diver,clearOfWater,canBoard,enemies,danger,width,reach,arc,waterSpeed,sweptCircle,reefBetween,smokeBetween,sideOf,deltaAim,inArc,rangeToHull,canSee,spotted,journal,harm,loose,signal,compartment } from './world.js';

export const FORM_INTERVAL=128;
const offsetFor=(form,n,gap)=>{
 const side=(n%2===1?1:-1)*Math.ceil(n/2);
 switch(form){
  case 'abreast':return [0,side*gap*.824];
  case 'stagger':return [n*gap*.758,n*gap*.56];
  case 'port':return [n*gap*.758,-n*gap*.56];
  case 'wedge':return [Math.ceil(n/2)*gap*.871,side*gap*.574];
  case 'twins':return [Math.floor(n/2)*gap,(n%2)*gap*1.348];
  case 'loose':return [Math.floor(n/3)*gap*1.34,((n+1)%3-1)*gap*1.26];
  default:return [n*gap,0];
 }
};
export const stationSpan=(form,slot,spacing)=>Math.hypot(...offsetFor(form,slot,FORM_INTERVAL*spacing));
export function groupSlots(w,ships,form='wake',spacing=1){
 if(!ships.length)return;
 if(w.rules>=6)for(const u of ships)delete u.marineSlot;
 const guide=ships[0];
 guide.guide=0;guide.slot=0;
 guide.form=form;guide.spacing=spacing;
 for(let k=1;k<ships.length;k++){
  const u=ships[k];
  if(w.rules>=6)releaseHelm(u);
  u.guide=guide.id;u.slot=k;u.form=form;u.spacing=spacing;
  u.path=[];u.auto=false;u.hold=false;u.escort=0;u.attack=0;
 }
}
export function placeFormation(w,list,o,h,form='wake',spacing=1){
 groupSlots(w,list,form,spacing);
 list.forEach((u,i)=>{
  const [behind,right]=offsetFor(form,i,FORM_INTERVAL*spacing);
  const p=xy(o,-behind,right,h);
  u.x=p.x;u.z=p.z;u.h=h;u.holdHeading=h;
  u.speed=waterSpeed(w,u)*.571;
  u.vx=Math.cos(h)*u.speed;u.vz=Math.sin(h)*u.speed;
  u.trail=[{x:u.x,z:u.z,h,d:0}];
 });
}
export function track(u){
 const q=u.trail.at(-1),d=q?dist(u,q):0;
 if(q&&d<5.27)return;
 u.trail.push({x:u.x,z:u.z,h:u.h,d:(q?.d||0)+d});
 if(u.trail.length>416)u.trail.shift();
}
export function wakePoint(u,behind,right){
 if(behind<.01||!u.trail.length)return {...xy(u,-behind,right),h:u.h};
 const end=u.trail.at(-1),target=end.d+dist(u,end)-behind;
 let lo=0,hi=u.trail.length-1;
 while(hi-lo>1){
  const k=(hi+lo)>>1;
  if(u.trail[k].d<target)lo=k;else hi=k;
 }
 let p=u.trail[lo],q=u.trail[hi];
 if(target<p.d)return {...xy(p,target-p.d,right),h:p.h};
 if(target>q.d){p=q;q={...u,d:end.d+dist(u,end)}}
 const f=clamp((target-p.d)/(q.d-p.d||1)),h=p.h+angle(q.h-p.h)*f;
 const x=lerp(p.x,q.x,f),z=lerp(p.z,q.z,f);
 return {...xy({x,z,h},0,right),h};
}
export function station(w,u,look=0){
 const g=live(w,u.guide);if(!g)return null;
 const [behind,right]=u.marineSlot||offsetFor(u.form,u.slot,FORM_INTERVAL*u.spacing);
 const tail=u.watch?.tail&&!(w.withdrawal&&u.team===0);
 return wakePoint(g,behind+(tail?146:0)-look,right);
}
export function regroup(w){
 // The next surviving vessel inherits the track and the common route. Followers
 // retain a continuous path instead of turning back toward a disabled flagship.
 for(const u of w.ships){
  if(!u.guide||u.disabled||live(w,u.guide))continue;
  const old=unit(w,u.guide);
  const group=w.ships.filter(v=>v.guide===u.guide&&!v.disabled).sort((a,b)=>a.slot-b.slot);
  const head=group[0];
  if(!head)continue;
  head.path=old.path.map(p=>({...p}));head.auto=old.auto;head.hold=old.hold;head.throttle=old.throttle;head.holdHeading=old.holdHeading;
  if(underSail(w,head)&&head.throttle<0){head.throttle=0;head.hold=true}
  groupSlots(w,group,old.form,old.spacing);
  journal(w,'「'+head.name+'」接替领舰指挥',head.team,head.id);
 }
}
export function setCourse(w,ships,point,{append=false,form='wake',spacing=1}={}){
 if(!ships.length)return;
 if(!append||ships.length===1||ships.some((s,i)=>i>0&&s.guide!==ships[0].id))groupSlots(w,ships,form,spacing);
 const head=ships[0];head.guide=0;
 if(!append)head.path=[];
 if(head.path.length>=24)return;
 const b=w.bound-65;
 const p={x:clamp(point.x,-b,b),z:clamp(point.z,-b,b)};
 if(Number.isFinite(point.h))p.h=angle(point.h);
 head.path.push(p);
 for(const u of ships){
  if(w.rules>=10&&u.charge)endCharge(u,w);
  if(w.rules>=6)releaseHelm(u);
  u.auto=false;u.hold=false;u.escort=0;u.attack=0;u.board=0;
  if(u.throttle===0||w.rules>=6&&u.throttle<0)u.throttle=1;
 }
}
function routeOrder(w,u){
 let p=u.path[0];
 // Sweep through a lost contact's last sighting during the brief search.
 // No live target position is available to the navigator at this point.
 const through=w.rules>=11&&w.officers&&(p.opening||u.watch?.search?.started);
 const d=dist(u,p),next=u.path[1];
 const rad=w.rules>=6?clamp(Math.abs(u.speed)/(maxYaw(u.s)*Math.max(.45,steerage(u,u.s))),34,232):
  clamp(Math.abs(u.speed)/(u.s.turn*D),29,183);
 const dx=direction(u,p);
 const advance=next?clamp(rad*Math.tan(Math.abs(angle(direction(p,next)-dx))*.5),19,rad*.97):0;
 if(d<Math.max(23,advance)||(d<53&&Math.cos(dx-u.h)<-0.13&&u.speed>3)){
  u.path.shift();
  if(next)return routeOrder(w,u);
  u.holdHeading=p.h??u.h;
  u.hold=!u.auto&&!through;
  if(!u.team&&!through)journal(w,'「'+u.name+'」到达航线终点',u.team,u.id);
  return null;
 }
 const diff=Math.abs(angle(dx-u.h));
 const maxSpeed=waterSpeed(w,u)*u.throttle;
 const targetSpeed=next||through?maxSpeed:w.rules>=10?Math.min(maxSpeed,approachSpeed(u,d-9)):w.rules>=6?
  Math.min(maxSpeed,Math.sqrt((d-9)*u.s.speed*.134)):clamp((d-8)*.18,2.9,maxSpeed);
 const capped=underSail(w,u)?maxSpeed:w.rules>=6&&diff>.738?maxSpeed*.76:
  diff>1.71?maxSpeed*.39:diff>.738?maxSpeed*.64:targetSpeed;
 return {h:dx,speed:Math.min(targetSpeed,capped),intent:'沿线航行'};
}
// Rule 6 must be aligned before stopping. Only legacy battles have a helm
// that can finish the turn at rest.
function stopAtStation(w,u,point,intent){
 if(w.rules>=6){
  const plan=dockAt(w,u,point,intent);
  if(w.rules>=12)plan.berth=point;
  return plan;
 }
 const d=dist(u,point);
 if(d<=10)return {h:point.h,speed:0,intent:'保持阵位'};
 const h=direction(u,point),facing=clamp(Math.cos(angle(h-u.h)));
 const braking=Math.sqrt(2*.256*u.s.speed*Math.max(0,d-8));
 return {h,speed:Math.min(waterSpeed(w,u),braking*.74,d*.22)*facing**2,intent};
}
// Correct the two components of a moving station separately. In particular
// a scout ahead AND outboard must not alternate between furling everything
// and racing inwards at full sail as the fore/aft error passes 40 metres.
// Specify way through water, not a velocity change. Traffic, canvas, helm,
// damage and the wind still have the last word.
function joinWing(w,u,lead,point,error,leg){
 const now=lead.speed,top=waterSpeed(w,u);
 const steer=clamp(now*.36,.65,2.8);
 if(leg)return {...leg,speed:Math.min(top,Math.max(steer,leg.speed))};
 const abreast=u.form==='abreast'&&!u.watch.tail;
 const turn=abreast?clamp(-lead.rudder*coords(lead,point).r,-now*.55,now*.55):0;
 const ahead=Math.max(steer,now+turn-error.f*.094);
 const lateral=u.speed*Math.sin(u.h-point.h);
 const cross=error.r+lateral*clamp(10-.7*u.speed,3,9);
 let across=-cross*.075+(lead.leeway||0)-(u.leeway||0);
 // A scout ahead of the flag must not start converging on the inside of
 // a turn. Stay on the old parallel leg until there is room astern.
 const relative=coords(lead,u,point.h);
 if(relative.r*across<0)across*=clamp((abreast?1:0)-relative.f/55);
 // Both wings closing on the same centreline at once would make the
 // bow lookouts call for an emergency stop. Slip in one place at a time
 // as the assigned wake point catches up. Do not widen an existing line.
 if(u.form==='wake'&&error.f>14&&Math.abs(error.r)>14){
  const side=Math.sign(error.r);
  const gap=(width(lead)+width(u)+38)*clamp((error.f-14)/74);
  across=side*Math.max(side*across,(gap-side*cross)*.075);
 }
 const offset=clamp(Math.atan2(across,ahead),-.85,.85);
 return {h:angle(point.h+offset),speed:Math.min(top,ahead/Math.cos(offset)),
  intent:error.f>40?'减速入阵':'跟随 · '+lead.name};
}
function follow(w,u,lead){
 const point=station(w,u),d=dist(u,point),f=coords(point,u),now=lead.speed;
 // A scout cannot converge on a moving slot while the flag is coasting
 // head to wind. Keep her out of the turn instead. A general recall uses
 // the existing escape route and its stopping distance until cancelled.
 const wing=w.rules>=11&&u.watch&&!w.withdrawal&&!lead.hold&&now>=.59&&
  !(underSail(w,lead)&&sailFactor(lead.h,w.wind)===0);
 const clear=clearBow(w,u,lead);
 if(clear)return clear;
 const bend=followBend(w,u,lead,point,FORM_INTERVAL);
 if(bend)return bend;
 if(w.rules>=6&&now<-.12){
  if(underSail(w,u))return stopAtStation(w,u,point,'收帆随队');
  const v=clamp(now-f.f*.14,-u.s.speed*.3,waterSpeed(w,u));
  const h=angle(point.h+clamp(f.r*.014,-.52,.52));
  return {h,speed:v,intent:w.rules>=7?(v<0?commandName(u.s.drive,-1)+'随队':'保持阵位'):'倒车随队'};
 }
 if(w.rules!==1){
  if(w.rules>=10&&lead.hold&&u.form==='wake'&&now>.05){
   // Reducing power at the waypoint leaves several seconds of way.
   // Do not go back to full ahead while waiting for the leader to stop.
   const run=(now/approachSpeed(lead,1))**2;
   return stopAtStation(w,u,station(w,u,Math.min(run,FORM_INTERVAL*.72)),'随队减速');
  }
  // A flag caught head-to-wind cannot overtake a distant scout. Sail
  // back to her actual position instead of waiting for her to pass.
  const becalmed=w.rules>=11&&u.watch&&now<.59&&
   (anchored(lead)||waterSpeed(w,lead)<.59||underSail(w,lead)&&sailFactor(lead.h,w.wind)===0);
  if((lead.hold||becalmed)&&now<.59)return stopAtStation(w,u,point,'回到阵位');
  // A screen is often already in front when the guard pennant goes up.
  // Let the guide pass through, instead of having both scouts make an
  // inward U-turn across the bow to take up their new stations.
  if(!wing&&underSail(w,u)&&u.watch&&f.f>40&&Math.abs(f.r)<141&&
     (d<310||u.watch.tail&&lead.helm&&!lead.hold&&now<u.s.speed*.3)&&
     Math.abs(angle(u.h-point.h))<1.37&&dist(u,lead)<246){
   // A turn toward the screen spends part of the guide's way across,
   // not along, the old course. Do not creep into her turning circle.
   const along=now*Math.max(0,Math.cos(lead.h-point.h));
   return {h:point.h,speed:Math.max(0,along-f.f*.115),intent:'收帆让行'};
  }
  // A manual route ends about 23 m before its final waypoint. Move the
  // wake sample forward by the lead's remaining run, never cut the bend.
  if(u.form==='wake'&&!lead.auto&&lead.path.length===1&&!(w.rules>=11&&w.officers&&lead.path[0].opening)){
   const remaining=dist(lead,lead.path[0]);
   const straight=!underSail(w,u)||!lead.tack&&Math.abs(angle(direction(lead,lead.path[0])-lead.h))<.96;
   // A guide can have a sailable waypoint while her bow is still crossing
   // the wind. Projecting the full remaining run then sends the following
   // ship at her stationary stern. Keep the real wake until she draws again.
   if(remaining<FORM_INTERVAL*1.25&&straight&&
      (w.rules<9||!underSail(w,lead)||sailFactor(lead.h,w.wind)>0)){
    return stopAtStation(w,u,station(w,u,Math.max(0,remaining-21)),'随队减速');
   }
  }
 }
 const gap=Math.max(0,FORM_INTERVAL*u.spacing*(u.form==='wake'?1:.6));
 const speed=clamp(now-f.f*.151+Math.abs(f.r)*.048,0,waterSpeed(w,u));
 let look=clamp(32+now*4.451,18,Math.max(47,gap*.84));
 if(w.rules>=6&&u.form==='wake'&&now>2.6&&u.speed>2.6){
  // The same short sight line that suits a dispatch boat makes a battleship
  // start a bend far too late. Read the leader's existing wake up to our
  // turn radius, without looking past the guide or through an island.
  const radius=Math.max(u.speed,u.s.speed*.68)/maxYaw(u.s);
  const ahead=Math.min(gap*u.slot-12,radius*clamp((maxYaw(lead.s)/maxYaw(u.s)-1)*1.6));
  if(ahead>look&&!reefBetween(w,u,station(w,u,ahead),u.s.beam*.7+8))look=ahead;
 }
 if(wing&&u.form!=='wake')return joinWing(w,u,lead,point,f);
 const target=station(w,u,d>14&&now<2.6?clamp(d*.326,9,25):look);
 if(u.form==='wake'&&underSail(w,u)){
  const leg=sailingWake(w,u,lead,point,target);
  if(leg)return wing?joinWing(w,u,lead,point,f,leg):leg;
 }
 if(wing)return joinWing(w,u,lead,point,f);
 let h=d<5&&now<1?point.h:direction(u,target);
 if(now>2&&f.f>21&&Math.abs(f.r)<12&&Math.abs(angle(u.h-point.h))<.65)h=point.h;
 if(d<12&&now<.59)return {h:point.h,speed:0,intent:'保持阵位'};
 return {h,speed:d>69&&Math.abs(f.r)>49?waterSpeed(w,u):now<1.7&&d>14?clamp(d*.215,2.5,waterSpeed(w,u)):speed,intent:'跟随 · '+lead.name};
}
function ownTarget(w,u){
 const focus=live(w,u.board||u.attack||u.focus);
 if(focus&&focus.team!==u.team&&spotted(w,focus,u.team))return focus;
 const opponents=enemies(w,u).filter(t=>spotted(w,t,u.team));
 return pickBy(opponents,t=>{
  let d=dist(u,t);
  if(t.protected&&u.team)d*=.67;
  if(inArc(u,t)&&canSee(w,u,t))d*=.83;
  return d*(.79+danger(t)*.26);
 });
}
function duel(w,u,t){
 const brg=direction(u,t),d=dist(t,u),rel=angle(brg-u.h),speed=waterSpeed(w,u)*u.throttle;
 const pursuit=u.board===t.id,carrier=['osprey','roost','hive','mortar','gull','lantern','skiff'].includes(u.device);
 const onTarget=f=>clamp(reach(u,f)*(.38+(.128*carrier)+(.081*u.preferred*.4)),104,339);
 const nearSide=sideOf(u,t),targetRange=onTarget(nearSide);
 const ready=Math.min(u.port,u.star);
 if(pursuit&&canBoard(t)){
  const gap=rangeToHull(u,t),p=xy(t,clamp(t.speed*2.91,0,49));
  return {h:gap>12?direction(u,p):t.h,speed:gap>23?speed:clamp(t.speed+gap*.286,.5,speed),intent:'抵近夺舰'};
 }
 const covering=w.rules>=10&&u.watch?.flank?.cover;
 // A guard must not launch a competing ramming run down the lane she
 // has just promised to clear. Complete any committed gun train first.
 if(w.rules>=3&&(!covering||u.chase?.guns.some(g=>!g.fired)||u.siege?.remaining>0)){
  const plan=forwardPlan(w,u,t,speed);
  if(plan)return plan;
 }
 if(w.rules>=10&&u.watch?.flank){
  const lane=flankPlan(w,u,t,speed);
  if(lane)return lane;
 }
 if(w.rules>=12){
  const pass=screenPass(w,u,t,speed);
  if(pass)return pass;
 }
 const ram=!covering&&u.s.ram&&(u.device==='auger'||u.device==='bastion'||engaged(u,'leviathan')||u.fit[3]===3);
 if(ram&&(w.rules<3||!pursuit)&&!u.ramWait&&Math.abs(rel)<.47&&d<203&&d>24&&danger(u)>.36){
  return {h:direction(u,xy(t,dist(u,t)/Math.max(8,speed)*t.speed*.67)),speed,intent:'瞄准撞击'};
 }
 if(t.protected&&u.team&&d>reach(u)*(w.rules>=12&&!ram?1.18:.6))return {h:direction(u,xy(t,69)),speed,intent:'拦截护航目标'};
 if(u.device==='furnace'&&d<382&&((u.cool<3.1&&Math.abs(rel)<1.311)||u.valve)){
  return {h:u.valve?u.h:direction(u,xy(t,t.speed*d/119)),speed:speed*(d<209||u.valve?.277:.991),intent:u.valve?'封锁水道':'舰艏引火'};
 }
 const headGun=w.rules<3&&['lance','manta'].includes(u.device)&&u.cool<2&&d>127;
 if(headGun&&d<(u.device==='lance'?676:459)&&Math.abs(rel)<1.178)return {h:direction(u,xy(t,t.speed*d/218)),speed,intent:'舰艏校射'};
 // Approach the enemy's projected track, then lay the battery on the line.
 // Near a boundary, the inboard tack wins. Cycling through a large helm order
 // is penalised unless the other battery is ready and the near one is empty.
 const aim=direction(u,xy(t,t.speed*clamp(d/65,1.4,7.21)));
 const closing=u.speed*Math.cos(rel)-t.speed*Math.cos(brg-t.h);
 const swing=w.rules>=12&&!ram&&!pursuit?
  clamp(Math.max(0,closing)*Math.max(0,PI*.5-Math.abs(rel))/maxYaw(u.s)*.53,0,reach(u,nearSide)*.48):0;
 let best=Infinity,goal=0,planSpeed=speed;
 for(const side of [-1,1]){
  const want=onTarget(side),advance=clamp((d-want-swing)/Math.max(128,want*1.4),-.764,1);
  const h=aim-side*PI*.5+side*1.351*advance;
  const turn=Math.abs(angle(h-u.h)),eta=turn/(u.s.turn*D);
  const end=xy(u,clamp(speed*13,95,238),0,h),wall=w.bound-Math.max(Math.abs(end.x),Math.abs(end.z));
  const load=side<0?u.port:u.star;
  const collision=reefBetween(w,u,end,width(u)*.74);
  const cost=turn*1.356+(u.s.starboard?clamp((d-reach(u,side))*.017,0,3.954):0)+Math.max(0,load-eta)*.122+(collision?2.33:0)+clamp((133-wall)*.036,0,7)+(side===u.preferred?0:.209);
  const risk=w.rules>=3&&!pursuit?exposure(w,u,t,h,speed)*.82:0;
  if(cost+risk<best){best=cost+risk;goal=h;u.goalSide=side}
 }
 if(d<reach(u,nearSide)*.84&&d>targetRange*.62&&Math.abs(deltaAim(u,t))<arc(u,nearSide)*.72&&ready<1.45){
  goal=aim-sideOf(u,t)*PI*.5;
  planSpeed=speed*(carrier?.42:.696);
 }
 if(d>targetRange*.972&&Math.abs(angle(goal-u.h))>1.271)planSpeed*=.633;
 return {h:goal,speed:planSpeed,intent:d>reach(u,u.goalSide)?'抢占射位':d<targetRange*.69?'转向拉开':'横舷交战'};
}
export function navigation(w,u){
 if(w.rules>=6&&handOn(u)){
  const goal=handGoal(w,u);u.intent=goal.intent;
  return u.goal=goal;
 }
 let aim=w.rules>=10&&u.charge?chargeOrder(w,u):null;
 if(w.bayRun?.skiff===u.id)aim=skiffOrder(w,u);
 const lead=live(w,u.guide);
 if(u.path.length)aim=routeOrder(w,u);
 if(!aim&&lead)aim=follow(w,u,lead);
 if(!aim&&u.hold)aim={h:u.holdHeading??u.h,speed:0,intent:'驻停'};
 if(!aim&&(u.auto||u.attack||u.board)){
  const t=ownTarget(w,u);
  if(t)aim=duel(w,u,t);
  else{
   const mark=w.lastSeen?.[u.team]||{x:0,z:0};
   aim={h:direction(u,mark)+(dist(u,mark)<98?1.38:0),speed:waterSpeed(w,u)*u.throttle,intent:'搜索接敌'};
  }
 }
 if(!aim&&u.escort){
  const t=live(w,u.escort);
  if(t)aim={h:direction(u,xy(t,-75,98)),speed:dist(t,u)>126?waterSpeed(w,u):t.speed,intent:'护航'};
 }
 if(!aim)aim={h:u.holdHeading??u.h,speed:waterSpeed(w,u)*u.throttle,intent:'保持航向'};
 if(!lead&&!u.auto&&aim.speed>.012){
  // Regulate speed in company. A change of wind reaches the tail of the
  // column later. Allow the lagging units to use their remaining headroom.
  const recall=w.withdrawal?.flag===u.id;
  const escorts=w.ships.filter(v=>v.guide===u.id&&!v.disabled&&!anchored(v)&&
   (recall||!v.watch?.falling&&!v.watch?.tail));
  for(const v of escorts){
   const offset=station(w,v),x=coords(offset,v);
   const lag=Math.max(0,-x.f+Math.abs(x.r)*.436);
   const limit=Math.min(waterSpeed(w,v,v.h),waterSpeed(w,v,aim.h)*1.1);
   const pace=limit*clamp(.989-.0035*Math.max(0,lag-12),recall?.39:.681,1.01);
   aim.speed=Math.min(aim.speed,Math.max(4.152,pace));
  }
  if(recall&&w.withdrawal.stragglers)aim.speed=Math.min(aim.speed,Math.max(4,waterSpeed(w,u)*.46));
 }
 if(anchored(u))aim={h:u.h,speed:0,intent:'锚定作业'};
 const berth=w.rules>=12&&lead?aim.berth:null;
 if(underSail(w,u))aim=sailingOrder(w,u,aim,lead);
 let yielding=yieldToHelm(w,u,aim,berth);
 if(yielding!==aim&&w.bayRun?.skiff===u.id)yielding=clearSkiff(w,u,aim,yielding);
 if(yielding!==aim){
  u.intent=yielding.intent;
  return u.goal=yielding;
 }
 u.intent=aim.intent;
 u.goal=avoid(w,u,aim);
 return u.goal;
}
function avoid(w,u,aim){
 if(aim.speed<.33||anchored(u)||diver(u))return aim;
 const s=u.s,gap=Math.max(s.length*.55,27);
 const look=clamp(aim.speed*8+gap,66,215);
 let heading=aim.h,velocity=aim.speed;
 // Project a tangent around the first shoal. Keep the same side until clear.
 const hit=reefBetween(w,u,xy(u,look*1.67,0,heading),width(u)*.61+11);
 if(hit){
  const a=direction(u,hit),r=Math.asin(clamp((hit.r+width(u)*.61+18)/dist(u,hit)));
  const side=u.avoidId===hit.id&&u.avoidSide?u.avoidSide:(Math.sign(angle(u.h-a)+angle(heading-a)*1.91)||1);
  const h=a+side*(r+.272);
  heading=h;u.avoidSide=side;u.avoidId=hit.id;
  if(dist(u,hit)-hit.r<61&&Math.abs(angle(h-u.h))>.68)velocity*=.39;
 }else if(!reefBetween(w,u,xy(u,look*1.8),width(u)+15))u.avoidId=null;
 const future=xy(u,look+42,0,heading),b=w.bound-41;
 if(Math.abs(future.x)>b||Math.abs(future.z)>b){
  const center={x:clamp(u.x,-b+251,b-251),z:clamp(u.z,-b+251,b-251)};
  heading=direction(u,center);
  if(Math.abs(angle(heading-u.h))>1.14)velocity*=.53;
 }
 for(const v of w.ships){
  if(u===v||diver(v)||clearOfWater(w,v)||sqdist(u,v)>(look+v.s.length)**2)continue;
  const friend=u.team===v.team;
  const lane=friend?throughSlip(u,v,heading):null;
  if(lane!==null){heading=lane;continue}
  if(!friend&&!v.disabled&&(u.board===v.id||s.ram||!u.auto||u.charge?.target===v.id))continue;
  const offset=coords(u,v,u.h),delta=angle(v.h-u.h);
  if(offset.f<0||offset.f>look+48)continue;
  const fore=gap+.494*v.s.length*Math.abs(Math.cos(delta)),sep=(width(v)+width(u))*.634+7;
  const perp=offset.r+Math.sin(delta)*v.speed*clamp((offset.f-fore)/(u.speed||1),0,4.17);
  if(Math.abs(perp)>sep+.245*v.s.length*Math.abs(Math.sin(delta)))continue;
  const relative=offset.f-fore;
  if(friend&&wakeHasRoom(w,u,v,velocity))continue;
  if(w.rules>=6&&friend&&v.device==='dock'&&anchored(v)&&width(u)+1>opening(v.s,1)&&
     Math.abs(Math.sin(delta))<.35&&relative<Math.max(30,u.speed*u.speed/(.166*s.speed))){
   // The clear water between the floats can be wider than their collision
   // capsules allow for a safe approach. Ring astern before entering it.
   return {h:u.h,speed:!underSail(w,u)&&u.speed>.7?-.3*s.speed:0};
  }
  if(friend&&!v.disabled&&Math.abs(delta)<.593&&Math.abs(offset.r)<sep){
   velocity=Math.min(velocity,clamp(v.speed+relative*.145-1.21,.022,velocity));
   if(relative>6||v.id===u.guide||v.guide===u.guide)continue;
  }
  if(relative>28&&!v.disabled&&friend&&v.id>u.id&&Math.abs(delta)<2.4)continue;
  const dir=perp>1?-1:perp<-1?1:1;
  if(relative<62){
   heading+=dir*clamp(.72-relative*.009,.296,1.223);
   if(relative<26)velocity*=.519;
  }
 }
 return {h:angle(heading),speed:velocity};
}
export function moveUnit(w,u,dt){
 if(u.disabled){
  u.speed=ease(u.speed,0,.49,dt);u.rudder=0;
 }else if(w.rules>=6){
  driveBattle(w,u,u.goal??navigation(w,u),dt);
 }else{
  const s=u.s,goal=u.goal??navigation(w,u);
  let demand=goal.speed,heading=goal.h;
  const net=u.snare>0?.262:1,drag=engaged(u,'nautilus')?.29:1;
  const boost=engaged(u,'kite')?1.79:engaged(u,'bastion')?1.886:engaged(u,'ray')?1.78:engaged(u,'auger')?1.69:engaged(u,'clipper')?1.78+.675*Math.cos(u.h-w.wind):1;
  if(boost>1)demand=waterSpeed(w,u)*boost;
  if(engaged(u,'vigil'))demand*=.646;
  if(anchored(u))demand=0;
  if(u.stagger>0)demand*=.457;
  const delta=angle(heading-u.h);
  const steerage=(s.split?.926:.384)+.56*clamp(Math.abs(u.speed)/(s.speed*.62));
  let rate=s.turn*D*(.263+.737*u.parts[0])*steerage*net;
  let rudder=clamp(delta*1.241,-rate,rate);
  if(engaged(u,'bastion'))u.rudder=0;
  if(engaged(u,'bastion')||engaged(u,'kite')||engaged(u,'crab')||anchored(u))rudder=0;
  if(u.device==='gyro'&&u.flywheel?.age>=0){
   u.rudder=0;
  }else if(Math.abs(u.turnLeft)>.00001){
   const amount=clamp(u.turnLeft,-dt*1.157,dt*1.157);u.h=angle(u.h+amount);u.turnLeft-=amount;
   u.rudder=0;
   if(Math.abs(u.turnLeft)<.0001)u.holdHeading=u.h;
  }else{
   u.rudder=ease(u.rudder,rudder,2.282,dt);u.h=angle(u.h+u.rudder*dt);
  }
  const top=demand*drag*net*(1-.112*clamp(Math.abs(u.rudder)/(.12)));
  u.speed=approach(u.speed,top,dt*s.speed*(top<u.speed?.256:boost>1?.41:.168));
 }
 if(u.device==='gyro')clutch(w,u,dt);
 if(u.spin){
  u.h=angle(u.h+u.spin*dt);u.spin*=Math.exp(-1.236*dt);
  if(Math.abs(u.spin)<.0002)u.spin=0;
 }
 if(w.rules>=7&&u.disabled&&u.leeway)u.leeway=approach(u.leeway,0,dt);
 const drift=(engaged(u,'crab')?sideways(u):0)+(w.rules>=7?u.leeway||0:0);
 const glide=slip(u);
 u.vx=(glide?.x??Math.cos(u.h))*u.speed+u.slideX-Math.sin(u.h)*drift;
 u.vz=(glide?.z??Math.sin(u.h))*u.speed+u.slideZ+Math.cos(u.h)*drift;
 u.slideX*=Math.exp(-1.239*dt);u.slideZ*=Math.exp(-1.239*dt);
 if(u.mount)payAux(w,u,dt);
 u.x=clamp(u.x+dt*u.vx,-w.bound,w.bound);u.z=clamp(u.z+dt*u.vz,-w.bound,w.bound);
}
export function collide(w,dt){
 for(let i=0;i<w.ships.length;i++){
  const u=w.ships[i];
  if(clearOfWater(w,u))continue;
  let forms=footprints(u);
  for(const h of forms)for(const r of w.reefs){
   if(sqdist(r,u)>(contactHorizon(u.s)+r.r+1)**2)continue;
   if(w.rules>=7&&u.s.lift&&!sharesLayer(u,r,3))continue;
   const p=nearest(r,h.a,h.b),over=r.r+h.r-dist(r,p);
   if(over<=0)continue;
   const a=direction(r,p),speed=w.rules>=9?Math.max(0,-normalSpeed(u,p,Math.cos(a),Math.sin(a))):Math.max(0,-Math.cos(a-u.h)*u.speed);
   const hit=w.rules>=9&&speed>6?xy(r,r.r,0,a):p;
   u.x+=Math.cos(a)*over;u.z+=Math.sin(a)*over;
   const rate=w.rules>=6?.114*clamp(Math.abs(u.speed)/5):.424;
   u.h=angle(u.h+dt*Math.sign(angle(a-u.h))*rate);
   if(speed>6&&u.ramWait<=0){
    const part=w.rules>=9?compartment(u,coords(u,hit).f):4;
    const damage=harm(w,null,u,speed*2.6,{part});u.ramWait=4.1;
    signal(w,'crash',hit,w.rules>=9?{a:u.id,normal:a,closing:speed,reef:true,hitA:damage}:undefined);
   }
   u.speed*=.911;loose(w,u,a,.36);forms=footprints(u);
  }
  if(diver(u))continue;
  for(let j=i+1;j<w.ships.length;j++){
   const v=w.ships[j];
   if(clearOfWater(w,v)||diver(v)||(u.disabled&&v.disabled)||sqdist(v,u)>(contactHorizon(u.s)+contactHorizon(v.s))**2)continue;
   if(w.rules>=7&&(u.s.lift||v.s.lift)&&!sharesLayer(u,v))continue;
   const c=hullContact(w,u,v,forms);
   if(!c)continue;
   if(w.rules>=10){
    if(u.charge)endCharge(u,w);
    if(v.charge)endCharge(v,w);
   }
   const overlap=c.over+.043,a=c.a;
   const nx=Math.cos(a),nz=Math.sin(a);
   const closing=w.rules>=9?normalSpeed(v,c.point,nx,nz)-normalSpeed(u,c.point,nx,nz):
    (v.vx-u.vx)*nx+(v.vz-u.vz)*nz;
   const m=anchored(u)?.039:anchored(v)?.961:v.s.hp/(v.s.hp+u.s.hp);
   u.x+=nx*overlap*m;u.z+=nz*overlap*m;v.x-=nx*overlap*(1-m);v.z-=nz*overlap*(1-m);
   if(closing>2.1){
    const x=Math.max(0,-Math.cos(u.h-a)*(w.rules>=9&&u.speed<0?-1:1));
    const y=Math.max(0,Math.cos(v.h-a)*(w.rules>=9&&v.speed<0?-1:1));
    if(w.rules>=9)hullImpact(w,u,v,c,closing);
    else if(u.team!==v.team&&closing>4.49&&u.ramWait<=0&&v.ramWait<=0)strikeBow(w,u,v,c,closing);
    u.speed*=1-.289*x;v.speed*=1-.289*y;
    loose(w,u,a,closing*m*.491);loose(w,v,a+PI,closing*(1-m)*.491);
    if(w.rules>=6){
     const kick=clamp(closing*.003,.006,.043);
     const arm=p=>clamp(((c.point.x-p.x)*nz-(c.point.z-p.z)*nx)/(.47*p.s.length),-1,1);
     if(!anchored(u))u.spin=(u.spin||0)+arm(u)*kick*m;
     if(!anchored(v))v.spin=(v.spin||0)-arm(v)*kick*(1-m);
    }else{
     if(!anchored(u))u.h=angle(u.h+Math.sign(angle(a-u.h))*.034);
     if(!anchored(v))v.h=angle(v.h+Math.sign(angle(a+PI-v.h))*.034);
    }
   }
   forms=footprints(u);
  }
 }
}
