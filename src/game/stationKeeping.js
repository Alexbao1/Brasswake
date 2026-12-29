// The captain follows a predicted *bearing*, never a moving transform.
// A telegraph order can demand no more than this ship could deliver alone.
import {xy,angle,dist,direction,coords,clamp} from '../math.js';
import {seaHelm as pilotHelm,gearFor} from '../sim/navalMotion.js';
import {limitingVelocity,steeringLimit} from './pilot.js';
import {localLand,clearanceAt} from './shiphandling.js';
import {clear,planCourse,open,safePoint} from './pilotage.js';
import {keepClear} from './rightOfWay.js';
import {stationAt} from './seaOrders.js';
import {rigLimit,pilotage,setCanvas,reach,escortSheet} from './sailing.js';
import {setSheet} from './seamanship.js';
import {sailingAim,windAngle,CLOSE_HAUL} from './propulsion.js';
import {waitInPool,roundQuay,freeBow} from './escortShore.js';

function detour(v,i,mark){
 const p=v.n.fleet[i],s=v.info[i],radius=s.beam*.59+8;
 const steering=steeringLimit(s);
 if(!localLand(p).length&&!localLand(mark).length)return mark;
 if(!open(mark,radius+40)){
  const alt=safePoint(mark,radius+40);mark={...alt,h:mark.h};
 }
 if(clear(p,mark,radius+18)){v.detours[i]=null;return mark}
 let info=v.detours[i];
 if(!info||dist(mark,info.to)>175||info.expires<v.n.time){
  const margin=Math.max(radius+1,Math.min(steering+47,clearanceAt(p)-2,clearanceAt(mark)-3));
  const path=planCourse(p,mark,margin);
  info=v.detours[i]={to:mark,path,expires:v.n.time+18};
 }
 while(info.path.length>1&&dist(p,info.path[0])<steering*.87)info.path.shift();
 return info.path[0]?{...info.path[0],h:direction(p,info.path[0])}:mark;
}
function avoidLand(p,s,aim,speed,info){
 const guard=s.beam*.66+5;
 const u=Math.cos(p.h),w=Math.sin(p.h);
 const range=steeringLimit(s)+.38*s.length+20;
 let nearest=Infinity,course=aim;
 for(const b of localLand(p)){
  const x=b.x-p.x,z=b.z-p.z,r=b.r+guard;
  if(Math.abs(x)>r+range||Math.abs(z)>r+range)continue;
  const ahead=x*u+z*w,side=z*u-x*w;
  if(ahead<0||Math.abs(side)>r+10)continue;
  const line=ahead-Math.sqrt(Math.max(0,r*r-side*side));
  if(line>range||line>nearest)continue;
  nearest=line;
  const away=side<0?1:-1;
  course=p.h+away*clamp((range-line)/range,.09,.97);
 }
 if(!Number.isFinite(nearest))return;
 info.aim=course;
 // Keep enough prop wash to round the cape, brake when there is no
 // remaining turning room. An isolated ship may have to back clear.
 if(nearest<.36*s.length&&Math.abs(p.speed)<1.1)info.back=true;
 else info.speed=Math.min(speed,s.speed*.67);
}
function neighbours(v,i,p,s,info,mark){
 // Test closest approach using actual ground velocities. The burdened
 // vessel first eases her engines, then turns to starboard if necessary.
 const {n,info:hulls}=v;
 for(let j=0;j<n.fleet.length;j++){
  if(j>=i)continue;
  const other=n.fleet[j],target=hulls[j];
  const dx=other.x-p.x,dz=other.z-p.z;
  if(Math.abs(dx)>245||Math.abs(dz)>245)continue;
  const rel=coords(p,other);
  // A turn of the guide can move an escort's mark across the bow.
  // Leave the other ship room along her *whole* keel. A vessel just
  // abaft our beam is still a danger while the two hulls overlap.
  const length=(s.length+target.length)*.5;
  if(j===0&&other.speed>1.5&&Math.cos(p.h-other.h)>.56){
   const us=coords(other,p),desired=coords(other,mark);
   if(us.f>-length-27&&us.f<length+25&&us.r*desired.r<0&&
      Math.abs(desired.r)>18&&Math.abs(us.r)<125){
    // Pass astern. Match the guide's course first and let her overtake,
    // then the ordinary station controller can cross the wake.
    const margin=(s.beam+target.beam)*2.2;
    info.speed=Math.min(info.speed,other.speed*.61);
    info.aim=other.h+Math.sign(us.r)*clamp((margin-Math.abs(us.r))*.009,-.11,.29);
    continue;
   }
  }
  if(rel.f<-length-4)continue;
  // At a standstill both holding the other's water would deadlock the
  // entire column. The lower numbered vessel stands on. The manoeuvre
  // forecast below still checks every close pair at the point of danger.
  if(Math.abs(other.speed)+Math.abs(p.speed)<1.2)continue;
  const vx=(other.vx||0)-(p.vx||0),vz=(other.vz||0)-(p.vz||0);
  const t=clamp(-(dx*vx+dz*vz)/(vx*vx+vz*vz||1),0,12+3*(s.lading||0));
  const closest=Math.hypot(dx+vx*t,dz+vz*t);
  const parallel=Math.abs(Math.sin(p.h-other.h))<.26;
  const safe=parallel&&Math.abs(rel.r)>(s.beam+target.beam)*1.55?
   (s.beam+target.beam)*1.2:(s.length+target.length)*.46+12;
  if(closest>=safe)continue;
  const same=Math.cos(p.h-other.h)>.72;
  if(rel.f>0)info.speed=Math.min(info.speed,same?Math.max(0,other.speed*.78):s.speed*.32);
  const turn=same&&rel.r>0?-1:1;
  // When overtaking at a shallow crossing angle, a near-parallel
  // assumption until the last beam's width leaves no rudder travel.
  if(!same||Math.abs(rel.r)<(s.beam+target.beam)*1.35||Math.abs(Math.sin(p.h-other.h))>.29){
   info.aim=p.h+turn*(t>6?.24:.53);
  }
  if(t<4&&rel.f>0)info.speed=0;
 }
}
function course(v,i){
 const {n,lead:o,info}=v,s=info[i],p=n.fleet[i],sail=s.drive==='sail';
 const limit=sail?rigLimit(v,i):limitingVelocity(v,i);
 const stopped=n.anchor!=='up'||(!n.gear&&Math.abs(o.speed)<1.5);
 if(stopped)return {speed:0,helm:0,anchor:n.anchor!=='up'&&Math.abs(p.speed)<1};
 let desired=stationAt(n,i);
 if(waitInPool(v,i,desired))return {speed:0,helm:0};
 // A forward screen can sweep across a jetty on the final turn. Start
 // bending its approach before reaching the end of the breakwater.
 if(n.path.length===1&&n.going.startsWith('p')&&!n.approach){
  const reach=dist(o,n.path[0]),front=coords(o,desired);
  if(front.f>40&&reach<630){
   const progress=clamp((630-reach)/330);
   desired={...xy(desired,-progress*Math.min(24,front.f*.2),-progress*front.r*.3),h:desired.h};
  }
 }
 if(n.approach&&n.path.length<=2&&Math.cos(p.h-desired.h)>.76&&coords(p,desired).f<-1.4*s.length){
  // Wait for the guide to clear the crossing before shifting to the
  // offshore side of the harbour. Swinging immediately cuts across her bow.
  return {speed:0,helm:0};
 }
 const mark=detour(v,i,desired);
 const rel=coords(mark,p),gap=dist(p,mark);
 const base=Math.max(0,o.speed*.72+(o.shaft||0)*.28);
 const horizon=clamp(55+base*6,60,145);
 const bearing=angle(direction(p,xy(mark,horizon))-p.h);
 const ahead=-rel.f,side=Math.abs(rel.r);
 // Full cloth can make slightly more than the base polar on a reach.
 // Only the water-speed request changes. setCanvas still caps the cloth.
 const top=sail&&p.sheet?Math.max(limit,reach(v,i,p.h)):limit;
 let speed=clamp(base+ahead*.112+side*.014,0,top);
 let aim=mark.h;
 if(ahead<-horizon*.7&&side<60&&Math.cos(mark.h-p.h)>.2){
  // Ahead of station: let the convoy catch up without trying to turn
  // around and steam backwards through the formation.
  speed=0;
 }else{
  aim=angle(p.h+bearing);
  if(Math.abs(bearing)>.37)speed=Math.min(limit*.72,Math.max(speed,limit*.57));
  if(gap>285&&Math.abs(bearing)<.18)speed=top;
 }
 // If late to a turn, never stop in the path of the next rank. Ease
 // out of that file and let it overtake, then slide back in behind it.
 if(ahead< -s.length&&side<63&&Math.cos(mark.h-p.h)>.18){
  const behind=n.fleet.some((ship,j)=>{
   if(j===i)return false;
   const q=coords(p,ship,mark.h);
   return q.f<0&&q.f>-(s.length+info[j].length)*.5-165&&Math.abs(q.r)<43&&ship.speed>.3;
  });
  if(behind||p.giveWay>n.time){
   if(behind&&side<42)p.giveWay=n.time+7;
   const out=rel.r<-6?-1:rel.r>6?1:i%2?-1:1;
   aim=angle(mark.h+out*.71);
   speed=limit*.54;
  }
 }
 const request={speed,aim};
 neighbours(v,i,p,s,request,mark);
 if(localLand(p).length){
  avoidLand(p,s,request.aim,request.speed,request);
  roundQuay(v,i,request);
 }
 const tender=sail&&pilotage(v,i);
 if(sail&&!tender&&request.speed>0&&Math.abs(windAngle(request.aim,v.wind))<CLOSE_HAUL){
  // Do not chase a station directly into the eye of the wind. Stay on
  // the guide's tack until the station opens up on the other bow.
  const side=Math.sign(windAngle(o.h,v.wind))||1;
  request.aim=sailingAim(request.aim,v.wind,gap<302?side:0);
 }
 if(request.back&&!p.backUntil&&!sail)p.backUntil=n.time+12;
 if(p.backUntil){
  if(n.time<p.backUntil)request.speed=-limit*.23;
  else p.backUntil=0;
 }
 const order=setCanvas(v,i,request.speed,pilotHelm(p,s,request.aim),tender);
 order.aim=request.aim;
 if(request.quaySide)order.quaySide=request.quaySide;
 return order;
}
// Reconsider the after sheet on a helm order, never every physics tick.
// Leave a passing or evasive manoeuvre on the trim it was forecast with.
function trimEscort(v,i,order){
 const {n,lead,wind}=v,p=n.fleet[i],old=p.sheetSet||0,guide=lead.sheetSet||0;
 if(p.drive!=='sail'||v.avoid[i]||order.pass||order.lock||order.quaySide)return;
 if(!old&&!guide&&n.hold==null)return;
 if(n.anchor!=='up'||!n.gear||order.tender||n.job){
  if(old)setSheet(p,0);
  return;
 }
 if(Math.abs((p.sheet||0)-old)>1e-6||!Number.isFinite(order.aim)||
    Math.abs(angle(p.h-order.aim))>.2||Math.abs(angle(p.h-lead.h))>.28||Math.abs(lead.rudder)>.014)return;
 // Faster ships regulate speed with ordinary canvas. A late ship on a
 // held heading can make up ground even after the flagship eases off.
 // Keep hauling until nearly back in place or there is canvas to spare.
 const full=order.speed>=rigLimit(v,i)*(old?.9:.985);
 const late=!guide&&full&&n.hold!=null&&-coords(stationAt(n,i),p).f>n.pitch*(old?.06:.75);
 const next=full&&(guide||late)?escortSheet(p,wind,guide):0;
 if(next!==old)setSheet(p,next);
}
export function orderEscort(v,i){
 const p=v.n.fleet[i];
 let cached=v.orders[i];
 if(!cached||cached.until<=v.n.time||cached.form!==v.n.form||cached.anchorState!==v.n.anchor){
  const order=keepClear(v,i,course(v,i));
  cached=v.orders[i]={...freeBow(v,i,order,cached),until:v.n.time+.33,form:v.n.form,anchorState:v.n.anchor};
  trimEscort(v,i,cached);
  p.gear=gearFor(cached.speed/v.info[i].speed);
 }
 return cached;
}
