// Close-quarters prediction for friendly ships. Intersect the time windows
// of both oriented hull boxes, projected onto each longitudinal and beam
// axis. It is a warning for constant courses, never a collision verdict.
import {PI,D,angle,clamp,coords,sqdist,xy} from '../math.js';
import {clearOfWater,diver,width,reefBetween,anchored,waterSpeed,canSee} from './world.js';
import {throughSlip} from './cradle.js';
import {handOn} from './navalHelm.js';
import {maxYaw} from './navalMotion.js';
import {underSail,sideCanvasRatio} from './navalSail.js';
import {CLOSE_HAUL,sailingAim,windAngle,sailFactor} from '../game/propulsion.js';

const bowRoom=175;

// A scout left ahead of a turning flagship needs a head start. Waiting for
// a linear collision prediction leaves no time to get canvas up. Keep
// clear through the turn, even as the flagship accelerates out of the
// wind. Take the nearest sailable course clear of her
// turning bow, then resume the captain's existing order.
export function clearBow(w,u,flag){
 if(!underSail(w,u)||!u.watch||!handOn(flag)||!flag.helm||flag.throttle<=0)return;
 const p=coords(flag,u);
 // Carry the helm through the wind even if the flag has just swung
 // across the bearing. Stowing the jib at this point strands the scout.
 if(w.rules>=10&&p.f>96&&Math.abs(p.r)<65&&Math.abs(windAngle(u.h,w.wind))<CLOSE_HAUL&&
    windAngle(u.h,w.wind)*flag.helm>0&&Math.abs(angle(u.h-flag.h))<.75){
  const h=sailingAim(u.h,w.wind,flag.helm);
  if(!reefBetween(w,u,xy(u,120,0,h),width(u)+12))return {h,speed:waterSpeed(w,u)*.64,intent:'迎风转出'};
 }
 if(p.f<0||p.f>170||flag.helm*p.r<0||Math.abs(p.r)>145||sqdist(u,flag)>bowRoom**2)return;
 // With way on the flagship, only sail across if already well ahead.
 // Otherwise a ship in the wake can find the flag abeam for a moment,
 // accelerate and drive into the inside of the turn.
 const room=.22*(u.s.length+flag.s.length)+3*Math.max(0,flag.speed-u.speed);
 if(flag.speed>flag.s.speed*.45&&coords(u,flag).f> -room)return;
 const toWind=windAngle(u.h,w.wind);
 // When the flag is putting the bow through the wind and the scout has
 // ample sea room, take the new tack with her. Running on the old tack
 // leaves a fast scout several hundred metres from her assigned station.
 const tacking=w.rules>=10&&p.f>room+48&&toWind*flag.helm<0&&
  Math.abs(toWind)<CLOSE_HAUL&&Math.abs(windAngle(flag.h,w.wind))<CLOSE_HAUL&&!meet(w,u,flag,12);
 const h=sailingAim(u.h,w.wind,tacking?flag.helm:Math.abs(toWind)<.18?flag.helm:Math.sign(toWind));
 const end=xy(u,147,0,h);
 if(Math.max(Math.abs(end.x),Math.abs(end.z))>w.bound-65||reefBetween(w,u,end,width(u)+13))return;
 return {h,speed:u.s.speed,intent:'避让友舰'};
}

// A ship clearing the bow can be well ahead of her assigned place on
// the OLD wake. During a hard turn, holding there can leave her becalmed
// and facing the wrong way for the next leg. Start the same turn in open
// water. Retain the wake and serial turns in company or near the bow.
export function followBend(w,u,flag,point,interval){
 if(!underSail(w,u)||!u.watch||u.watch.falling||!handOn(flag)||
    flag.hold||flag.throttle<=0||w.withdrawal)return;
 const bend=angle(flag.h-point.h);
 const quarter=w.rules>=10&&u.watch.tail&&Math.abs(bend)>65*D&&
  Math.abs(coords(flag,u).r)>Math.max(65,2*(width(flag)+width(u)))&&!meet(w,u,flag,12);
 if(Math.abs(bend)<42*D||!quarter&&Math.abs(angle(flag.h-u.h))<21*D)return;
 if(!quarter&&sqdist(u,flag)<Math.max(bowRoom,u.s.length+flag.s.length)**2)return;
 const lane=(2*interval)**2;
 for(const v of w.ships){
  if(v===u||v===flag||v.team!==u.team||clearOfWater(w,v)||diver(v))continue;
  if(sqdist(u,v)<lane||sqdist(flag,v)<lane)return;
 }
 // In irons, start falling off on the side the flagship is turning to.
 // Keep some way for the helm. Ask for full speed only when astern.
 let h=angle(flag.h);
 if(Math.abs(windAngle(h,w.wind))<=CLOSE_HAUL)h=angle(w.wind+PI+Math.sign(bend)*(CLOSE_HAUL+D));
 const speed=waterSpeed(w,u)*clamp(.5-coords(flag,u).f/180,.5,1);
 return {h,speed,intent:'跟随转向'};
}

function meet(w,u,v,seconds,surge=0,opposing=false,course=u.h){
 if(u===v||!opposing&&u.team!==v.team||clearOfWater(w,v)||diver(v)||diver(u))return;
 const dx=v.x-u.x,dz=v.z-u.z;
 const cx=Math.cos(u.h),cz=Math.sin(u.h);
 const vx=v.vx-u.vx-(course===u.h?cx:Math.cos(course))*surge;
 const vz=v.vz-u.vz-(course===u.h?cz:Math.sin(course))*surge;
 const dv=vx*vx+vz*vz;
 if(dv<.64||dx*vx+dz*vz>=0)return;
 const l=u.s.length*.48,r=width(u)*.49,L=v.s.length*.48,R=width(v)*.49;
 if(sqdist(u,v)>(seconds*Math.sqrt(dv)+l+L+12)**2)return;
 const delta=angle(v.h-u.h),s=Math.abs(Math.sin(delta)),c=Math.abs(Math.cos(delta));
 let first=0,last=seconds;
 function project(x,z,span){
  const d=dx*x+dz*z,speed=vx*x+vz*z,limit=span+4;
  if(Math.abs(speed)<1e-5)return Math.abs(d)<=limit;
  const middle=-d/speed,half=limit/Math.abs(speed);
  first=Math.max(first,middle-half);last=Math.min(last,middle+half);
  return first<last;
 }
 const ax=Math.cos(v.h),az=Math.sin(v.h);
 if(!project(cx,cz,l+c*L+s*R)||!project(-cz,cx,r+c*R+s*L)||
    !project(ax,az,L+c*l+s*r)||!project(-az,ax,R+c*r+s*l))return;
 if(throughSlip(u,v,u.h)!=null||throughSlip(v,u,v.h)!=null)return;
 if(w.cables.some(q=>q.tow&&(q.owner===u.id&&q.target===v.id||q.owner===v.id&&q.target===u.id)))return;
 return {ship:v,seconds:first};
}

// A line ahead bends in sequence. An escort in front may be presenting
// a broadside while clearing the bend. Do not counter-steer a heavy hull
// away from her own wake unless the projected hulls actually converge.
export function wakeHasRoom(w,u,v,speed){
 if(w.rules<7||!u.guide||u.form!=='wake'||u.team!==v.team||v.disabled||
   (v.id!==u.guide&&(v.guide!==u.guide||v.slot>=u.slot))||
   u.speed<2.6||v.speed<2.6||underSail(w,u))return false;
 const diff=Math.abs(angle(v.h-u.h));
 if(diff<.593||diff>Math.PI/2)return false;
 const room=(Math.hypot(u.s.length,width(u))+Math.hypot(v.s.length,width(v)))*.5;
 if(sqdist(u,v)<(room+4)**2)return false;
 const rush=Math.max(0,Math.min(u.s.speed,speed)-u.speed);
 return !meet(w,u,v,10)&&!(rush>.1&&meet(w,u,v,10,rush));
}

export function trafficAlert(w,u){
 if(w.rules<7||u.disabled)return;
 let next;
 for(const v of w.ships){
  const risk=meet(w,u,v,6);
  if(risk&&(!next||risk.seconds<next.seconds))next=risk;
 }
 return next;
}

// A boost can lock the helm for nine seconds and carries speed well
// beyond that. Plot the run *before* committing; a follower already in
// her berth has no reason to charge through the ship ahead.
export function clearRun(w,u){
 const turn=u.device==='swift',cloth=underSail(w,u)&&u.device==='kite';
 if(u.hold||u.snare>0||!turn&&(!cloth&&u.guide||u.watch?.falling))return false;
 // A studding sail leaves the helm free and follows the captain's
 // sail setting. It does not impose the steam variant's locked sprint.
 const seconds=turn?6:cloth?9:u.device==='kite'?15:20;
 const ratio=turn?1:cloth?sailFactor(u.h,w.wind)*sideCanvasRatio(u.h,w.wind):
   u.device==='clipper'?1.78+.675*Math.cos(u.h-w.wind):u.device==='ray'?1.78:1.79;
 const requested=cloth?u.goal?.speed??waterSpeed(w,u):waterSpeed(w,u);
 const pace=Math.max(u.speed,requested*ratio),end=xy(u,pace*seconds);
 if(Math.max(Math.abs(end.x),Math.abs(end.z))>w.bound-86||reefBetween(w,u,end,width(u)+19))return false;
 if(!turn&&u.path[0]&&sqdist(u,u.path[0])<(pace*seconds)**2)return false;
 for(const v of w.ships){
  if(v===u||diver(v)||clearOfWater(w,v)||u.team!==v.team&&!canSee(w,u,v))continue;
  const gap=(u.s.length+v.s.length)*.5;
  if(turn){
   if(sqdist(u,v)<(gap+95)**2)return false;
   continue;
  }
  // Protect the entire corridor, including vessels crossing from abeam.
  const dx=v.x-u.x,dz=v.z-u.z;
  const vx=v.vx-pace*Math.cos(u.h),vz=v.vz-pace*Math.sin(u.h);
  const t=clamp(-(vx*dx+vz*dz)/(vx*vx+vz*vz+.01),0,seconds);
  if((dx+t*vx)**2+(dz+t*vz)**2<(gap+(u.team===v.team?34:100))**2)return false;
 }
 return true;
}

// Give a player on the wheel room to cross. Check the planned approach
// as well as the current velocity so a yielding escort does not keep
// reapplying power as soon as she has slowed. Never move a hull by fiat.
export function yieldToHelm(w,u,aim,berth=null){
 if(w.rules<7||u.team&&w.rules<12||handOn(u)||u.speed<-.1||anchored(u)||aim.speed<.1)return aim;
 const captain=w.rules>=12&&(u.auto||u.guide||u.watch||u.team);
 for(const v of w.ships){
  if(u===v||v.disabled||sqdist(u,v)>490**2)continue;
  const friend=v.team===u.team;
  if(friend){
   if(!captain&&!handOn(v)&&!(u.watch&&v.watch))continue;
  }else if(!captain||u.board===v.id||u.charge?.target===v.id||
    u.s.ram&&(!u.ramWait||u.attack===v.id)||!canSee(w,u,v))continue;
  const delta=angle(v.h-u.h),cos=Math.cos(delta);
  const offset=coords(u,v),slow=Math.abs(v.speed)<1.2;
  if(captain&&friend&&cos>.46&&!slow&&offset.f>0&&offset.f<192){
   // The current courses can look parallel while a picket has already
   // put her helm over to cross the leader's stern. Include the requested
   // turn, not just current velocity, before she cuts across that wake.
   const {f,r}=coords(v,u),beam=.5*(width(u)+width(v))+15;
   const closing=Math.max(u.speed,Math.min(aim.speed,u.s.speed))*cos-v.speed;
   const relative=angle(aim.h-v.h),side=r<0?-1:1;
   const lateral=u.speed*Math.sin(-delta)*4+aim.speed*Math.sin(relative)*3;
   if(Math.abs(r)<100&&Math.abs(r)>beam*.65&&lateral*side<0&&
      Math.abs(r)+lateral*side<beam&&f+7*closing>-(u.s.length+v.s.length)*.56-6&&
      (handOn(v)||!wakeHasRoom(w,u,v,aim.speed))){
    // An engine-driven follower decelerating around the same bend
    // must stay on the wake. Turning onto the preceding ship's new
    // heading here cuts across her stern before our own bow is clear.
    if(u.guide&&u.form==='wake'&&!underSail(w,u)&&!handOn(v)&&u.speed>1.3&&
       (v.id===u.guide||v.guide===u.guide&&v.slot<u.slot)&&meet(w,u,v,6.5)){
     return {h:aim.h,speed:-.3*u.s.speed,intent:'避让友舰'};
    }
    const h=angle(v.h+side*.31);
    if(!reefBetween(w,u,xy(u,Math.max(60,u.speed*7),0,h),width(u)+9))
     return {h,speed:Math.min(aim.speed,v.speed),intent:'避让友舰'};
   }
  }
  if(w.rules>=10&&u.watch&&v.watch&&offset.f>0&&offset.f<178&&
     Math.abs(offset.r)<36+u.s.beam&&cos>.25&&u.speed>v.speed+1.8){
   // A consort recovering from a tack can still be nearly broadside when
   // her heading looks safe. Pass abaft her or wait for her to draw ahead.
   const sign=offset.r>0?-1:1;
   const h=angle(u.h+sign*.86);
   if(!reefBetween(w,u,xy(u,Math.max(60,u.speed*8),0,h),width(u)+8))
    return {h,speed:0,intent:'避让友舰'};
  }
  if(cos>.72&&!slow||offset.f< -u.s.length*.16)continue;
  // A finite approach to a stopped station is not a fourteen-second
  // charge down the current heading. Project only the *added* way
  // along the intended leg, limited by the berth and the turn possible
  // by mid-window. Always check the actual velocity independently.
  const approach=w.rules>=12&&berth&&friend&&slow&&!handOn(v)&&u.guide&&
    (u.guide===v.id||u.guide===v.guide);
  const seconds=14;
  const swing=approach?maxYaw(u.s)*seconds*.5:0;
  const course=approach?u.h+clamp(angle(aim.h-u.h),-swing,swing):u.h;
  const run=approach?Math.max(0,coords(u,berth,course).f)/seconds:aim.speed;
  const rush=Math.max(0,Math.min(u.s.speed,aim.speed,run)-u.speed);
  const risk=meet(w,u,v,seconds,0,!friend)||rush>.1&&meet(w,u,v,seconds,rush,!friend,course);
  if(!risk)continue;
  const intent=friend?'避让友舰':'避开敌艏';
  // Braking abreast of a hostile bow makes a perfect stationary target.
  // Keep way on to clear ahead, or turn away from a pursuer. The enemy
  // can still intercept a damaged ship or one committed to a slow turn.
  if(!friend){
   const side=cos<-.8?1:offset.r>0?-1:1;
   const turn=angle(u.h+side*.94),p=xy(u,Math.max(80,u.speed*9),0,turn);
   if(!reefBetween(w,u,p,width(u)+11)&&Math.max(Math.abs(p.x),Math.abs(p.z))<w.bound-34)
    return {h:turn,speed:Math.max(aim.speed,waterSpeed(w,u)*.92),intent};
   continue;
  }
  const ahead=cos<-.8||slow;
  const side=slow?(offset.r>0?-1:1):ahead?1:-Math.sign(Math.sin(delta)*v.speed);
  const turn=angle(u.h+side*(ahead?.86:.38));
  const clear=!reefBetween(w,u,xy(u,Math.max(65,u.speed*8),0,turn),width(u)+11);
  const room=offset.f>(u.s.length+v.s.length)*.6+28;
  if(w.rules>=10&&!ahead&&!underSail(w,u)&&u.speed>1.3&&risk.seconds<6.5)
   return {h:clear?turn:u.h,speed:-.3*u.s.speed,intent};
  return {h:clear?turn:u.h,speed:ahead&&clear&&(!slow||room)?Math.min(aim.speed,u.s.speed*.72):0,intent};
 }
 return aim;
}
