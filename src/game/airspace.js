// Tactical distances use x,z in metres and a positive elevation above sea
// level. q.y mirrors elevation for the existing renderer and projectile code.
// Cradle transforms remain deck-local in flightDeck.js.
import {approach,angle,clamp,coords,direction,dist,ease,xy} from '../math.js';
import {AIR_SLOTS,approachTime,catchFlight,cradle,landing,landingTime,leaving,launchingTime,rendezvous} from './flightDeck.js';

export const AIR_RULES=7;
const profile=(min,cruise,max,rise,fall,below,above,receive,release)=>Object.freeze({
 min,cruise,max,rise,fall,below,above,receive,release,
 spacing:below+above+3
});
export const AIR_FRAMES=Object.freeze({
 osprey:profile(15,44,168,24,21,1.5,2,36,84),
 gull:profile(12,42,164,22,20,2,2,29,58),
 roost:profile(27,56,170,12,11,9,9,52,73),
 hive:profile(13,33,166,20,18,2,2,36,65)
});
const aircraft=q=>!q?.s&&q?.air===true&&Object.hasOwn(AIR_FRAMES,q.type)?AIR_FRAMES[q.type]:null;
const fittings={osprey:['runway','net'],gull:['rail','water'],roost:['mooring','mooring'],hive:['hatch','pad']};
export function carrierProfile(ship){
 const frame=ship?.s?.frame;
 if(!Object.hasOwn(AIR_SLOTS,frame)||ship.device&&ship.device!==frame)return null;
 const [launch,recovery]=fittings[frame];
 return {frame,slots:AIR_SLOTS[frame],launch,recovery};
}
const topOf=r=>Math.max(0,r.height??r.peak??(r.r||0)*.72);
function deckPoint(u,p){
 return {...xy(u,p[0],p[2]),elevation:elevationOf(u)+p[1]};
}
// Sample each curved segment separately and sweep the whole interval between
// samples. The water lane extends beyond the bow and the blimps swing wide
// astern. Checking only the runway or final rendezvous misses both turns.
const nearShore=(w,u)=>w.reefs?.some(r=>dist(u,r)<r.r+u.s.length*1.5+3);
function blockedLane(w,u,i,path,duration){
 const type=u.s.frame,spec=AIR_FRAMES[type],l=cradle(u.s,i).l;
 let from={air:true,type,l,...deckPoint(u,path(0).p)};
 const steps=Math.max(10,Math.ceil(duration*8));
 for(let j=1;j<=steps;j++){
  const next=deckPoint(u,path(duration*j/steps).p);
  if(next.elevation>spec.max)return true;
  for(const rock of w.reefs||[])if(crossingFraction(from,next,rock,rock,3)<=1)return true;
  Object.assign(from,next);
 }
 return false;
}
function blockedLanding(w,u,i){
 const to=rendezvous(u.s,i);
 // A returning pilot must be able to straighten up before the latch.
 // Reserve the final tangent of the approach curve even before takeoff.
 const {p,yaw}=to,lead=.16*u.s.length;
 const point={air:true,type:u.s.frame,l:cradle(u.s,i).l,...deckPoint(u,p)};
 const start=deckPoint(u,[p[0]-lead*Math.cos(yaw),p[1],p[2]-lead*Math.sin(yaw)]);
 if(w.reefs?.some(r=>crossingFraction(point,start,r,r,3)<=1))return true;
 return blockedLane(w,u,i,t=>landing(u.s,i,t,to),landingTime(u.s.frame));
}
export function flightDeckError(w,u){
 if(w.rules<AIR_RULES)return '';
 const match=carrierProfile(u);
 if(!match||u.disabled)return '没有可用的飞行甲板';
 if(w.flights?.some(q=>q.owner===u.id))return '等待上批艇队返航';
 const {frame,slots}=match,spec=AIR_FRAMES[frame];
 const altitude=elevationOf(u),launch=launchingTime(frame),near=nearShore(w,u);
 for(let i=0;i<slots;i++){
  const approachPeak=Math.max(u.s.deck+spec.receive,rendezvous(u.s,i).p[1])+.112*u.s.length;
  if(altitude+approachPeak>spec.max)return '母舰高度超过本机回收上限';
  if(altitude+leaving(u.s,i,launch).p[1]>spec.max)return '母舰高度超过本机放飞上限';
  if(!near)continue;
  if(blockedLane(w,u,i,t=>leaving(u.s,i,t),launch))return '岛礁侵入放飞通道，转向或驶离后再放飞';
  if(blockedLanding(w,u,i))return '岛礁侵入回收通道，转向或驶离后再放飞';
 }
 return '';
}
const slotOK=(q,carrier)=>!!aircraft(q)&&carrier&&!carrier.disabled&&carrier.id===q.owner&&
 carrier.team===q.team&&carrierProfile(carrier)?.frame===q.type&&Number.isInteger(q.i)&&q.i>=0&&q.i<AIR_SLOTS[q.type];
const level=q=>q.elevation??q.y??0;

// A vessel needs a certified hull profile. An altitude in a save, a captain,
// a carrier deck, or the presence of a balloon does not confer flight.
const finite=Number.isFinite;
export function liftEnvelope(u){
 const a=u?.s?.lift;
 if(a?.kind!=='airship'||![a.min,a.cruise,a.max,a.rise,a.fall,a.below,a.above].every(finite))return null;
 if(a.min<=a.below||a.min>a.cruise||a.max<a.cruise||a.below<0||a.above<=0||a.rise<=0||a.fall<=0)return null;
 return a;
}
export function elevationOf(u){
 if(aircraft(u))return Math.max(0,level(u));
 return liftEnvelope(u)&&finite(u.elevation)?Math.max(0,u.elevation):0;
}
function extent(u){
 const spec=aircraft(u)||liftEnvelope(u);
 if(spec)return spec;
 if(!u?.s)return {above:topOf(u),below:0};
 const s=u.s;
 return {below:0,above:s.airDraft??(s.deck||0)+(s.length||0)*(.26+.38*(s.sail||0))};
}
export function occupiedHeight(u){
 const h=elevationOf(u),span=extent(u);
 return {bottom:h-span.below,top:h+span.above};
}
export function sharesLayer(a,b,clearance=0){
 const m=occupiedHeight(a),n=occupiedHeight(b);
 return Math.max(m.bottom,n.bottom)<=Math.min(m.top,n.top)+Math.max(clearance,0);
}
const radius=u=>Math.max(0,u.s?Math.hypot(u.s.length||0,u.s.beam||0)*.5:aircraft(u)?(u.l||8)*.5:u.r||0);

// Sweep the two plan-view discs and their vertical intervals over the SAME
// time parameter. Two tracks crossing at different times do not collide.
// Vessels may subsequently refine the horizontal broad phase with hull tests.
export function crossingFraction(a,to,b,end=b,pad=0){
 const x=a.x-b.x,z=a.z-b.z;
 const dx=to.x-end.x-x,dz=to.z-end.z-z;
 const r=radius(a)+radius(b)+pad,v=dx*dx+dz*dz;
 const gap=x*x+z*z-r*r;
 let enter=0,leave=1;
 if(v>1e-10){
  const dot=x*dx+z*dz,d=dot*dot-v*gap;
  if(d<0)return Infinity;
  const root=Math.sqrt(d);
  enter=Math.max(0,(-dot-root)/v);
  leave=Math.min(1,(-dot+root)/v);
 }else if(gap>0)return Infinity;
 if(leave<enter)return Infinity;
 const delta=(u,p)=>finite(p.elevation)&&(aircraft(u)||liftEnvelope(u))?p.elevation-elevationOf(u):0;
 const dh=delta(a,to)-delta(b,end),m=occupiedHeight(a),n=occupiedHeight(b);
 const lo=n.bottom-m.top-pad,hi=n.top-m.bottom+pad;
 if(Math.abs(dh)<1e-10)return lo<=0&&hi>=0?enter:Infinity;
 const t0=lo/dh,t1=hi/dh;
 enter=Math.max(enter,Math.min(t0,t1));
 return enter<=Math.min(leave,Math.max(t0,t1))?enter:Infinity;
}

// Offsets are metres in the flagship frame. Omitted "above" leaves surface
// escorts on the water even if the flagship is a future upper-level craft.
export function heightStation(flag,ship,{forward=0,right=0,above}={},reserved=[]){
 if(!flag?.s||!ship?.s||flag.disabled||ship.disabled||!Array.isArray(reserved))return null;
 if(![forward,right,flag.x,flag.z,flag.h].every(finite)||above!=null&&!finite(above))return null;
 const spec=liftEnvelope(ship);
 const elevation=above==null?(spec?.cruise??0):elevationOf(flag)+above;
 if(spec?elevation<spec.min||elevation>spec.max:elevation!==0)return null;
 const goal={...xy(flag,forward,right),elevation};
 const position={...goal,s:ship.s};
 for(const other of [flag,...reserved]){
  if(dist(position,other)<radius(position)+radius(other)+6&&sharesLayer(position,other,6))return null;
 }
 return goal;
}
// A station is a target. Acknowledging an order must never snap a keel into
// the requested layer. Check a whole vertical sweep before committing.
export function advanceHeight(u,wanted,dt,obstacles=[]){
 const p=liftEnvelope(u);
 if(!p||u.disabled||!finite(wanted)||!finite(dt)||dt<=0||wanted<p.min||wanted>p.max)return false;
 const h=elevationOf(u),next=approach(h,wanted,(wanted>h?p.rise:p.fall)*dt);
 const to={x:u.x,z:u.z,elevation:next};
 if(obstacles.some(o=>o!==u&&crossingFraction(u,to,o,o,2)<=1))return false;
 u.elevation=next;
 return true;
}
const deckHeight=u=>elevationOf(u)+(u.s?.deck||0);
export function boardingHeightOK(a,b){
 if(a.disabled||b.disabled||aircraft(b))return false;
 if(aircraft(a)){
  const drop=elevationOf(a)-deckHeight(b);
  return a.type==='roost'&&a.flightPhase==='away'&&!a.home&&drop>=12&&drop<=AIR_FRAMES.roost.release;
 }
 if(!a.s||!b.s)return false;
 if(!liftEnvelope(a)&&!liftEnvelope(b))return true;
 return Math.abs(deckHeight(a)-deckHeight(b))<=3;
}

const recoveryHeight=(q,carrier)=>deckHeight(carrier)+AIR_FRAMES[q.type].receive;
export function canRecoverFlight(w,q,carrier){
 if(w.rules<AIR_RULES)return true;
 if(!q.home||q.flightPhase!=='away'||!slotOK(q,carrier))return false;
 if(!(dist(q,carrier)<Math.max(26,carrier.s.length*.713)))return false;
 const y=level(q),spec=aircraft(q);
 if(!finite(y)||Math.abs(y-recoveryHeight(q,carrier))>15)return false;
 const peak=Math.max(y,elevationOf(carrier)+rendezvous(carrier.s,q.i).p[1])+.112*carrier.s.length;
 if(peak>spec.max)return false;
 if(!nearShore(w,carrier))return true;
 if(blockedLanding(w,carrier,q.i))return false;
 const {f,r}=coords(carrier,q);
 const from={p:[f,y-elevationOf(carrier),r],yaw:angle(q.h-carrier.h),tilt:q.tilt||0,bank:q.bank||0};
 const duration=approachTime(carrier.s,q.i,from);
 return !blockedLane(w,carrier,q.i,t=>catchFlight(carrier.s,q.i,t,from),duration);
}

// An obstacle above the climb ceiling requires a lateral detour, not a
// permanent climb against the side of a cliff. Change the aim point only.
// The device integrator still limits actual yaw, speed and banking.
function skirtReef(w,q,aim,spec,speed){
 let heading,nearest=Infinity;
 const course=direction(q,aim),x=Math.cos(course),z=Math.sin(course);
 const finish=dist(q,aim);
 for(const rock of w.reefs||[]){
  if(topOf(rock)+spec.below+5<=spec.max)continue;
  const dx=rock.x-q.x,dz=rock.z-q.z,along=dx*x+dz*z,across=dx*z-dz*x;
  const r=rock.r+radius(q)+4+speed*.21;
  if(along<=0||along>=nearest||along>finish+r||Math.abs(across)>=r)continue;
  nearest=along;
  const side=Math.abs(across)<.01?(q.side||1):Math.sign(across);
  const a=Math.asin(clamp(r/Math.max(.01,Math.hypot(dx,dz))));
  heading=direction(q,rock)+side*(a+.053);
 }
 if(heading!=null){
  aim.x=q.x+Math.cos(heading)*100;
  aim.z=q.z+Math.sin(heading)*100;
 }
}

// Only the later aircraft changes level at a crossing. Compare relative
// velocity to avoid chasing a neighbour flying parallel in the next lane.
function trafficFloor(w,q,spec,dx,dz,speed){
 let floor=0;
 for(const other of w.flights||[]){
  if(other.id>=q.id||other.flightPhase!=='away'||!aircraft(other))continue;
  const x=other.x-q.x,z=other.z-q.z;
  if(x*x+z*z>260*260)continue;
  const vx=dx*speed-Math.cos(other.h)*other.speed,vz=dz*speed-Math.sin(other.h)*other.speed;
  const t=clamp((x*vx+z*vz)/Math.max(.001,vx*vx+vz*vz),0,1.1);
  const gap=radius(q)+radius(other)+3;
  if((x-vx*t)**2+(z-vz*t)**2>=gap*gap)continue;
  const band=occupiedHeight(other);
  if(level(q)+spec.above+2<=band.bottom)continue;
  floor=Math.max(floor,band.top+spec.below+2);
 }
 return floor;
}

// Return the horizontal speed allowed this tick. Horizontal steering remains
// in the common device integrator so an aircraft cannot turn twice in a tick.
export function airborneStep(w,q,carrier,target,aim,speed,dt){
 const spec=aircraft(q);
 if(w.rules<AIR_RULES||!spec||q.flightPhase!=='away'||dt<=0)return speed;
 const y=level(q),distance=dist(q,target),lane=(q.i||0)*spec.spacing;
 const receive=q.home&&distance<185;
 const cruise=receive?recoveryHeight(q,carrier):elevationOf(target)+spec.cruise+lane;
 // For a very low freeboard the upper assault blimp needs to descend a
 // little before paying out its ropes.
 let wanted=q.home?cruise:Math.min(cruise,deckHeight(target)+spec.release-1);
 skirtReef(w,q,aim,spec,speed);
 const h=q.h+clamp(angle(direction(q,aim)-q.h),-dt*2.83,dt*2.83);
 const dx=Math.cos(h),dz=Math.sin(h);
 // Higher hard limits take precedence over an evasive lane. A craft can
 // trade horizontal progress for climb, never jump to the top of a peak.
 for(const rock of w.reefs||[]){
  const x=rock.x-q.x,z=rock.z-q.z,r=rock.r+radius(q)+2;
  const across=x*dz-z*dx;
  if(Math.abs(across)>r)continue;
  const until=x*dx+z*dz,half=Math.sqrt(Math.max(0,r*r-across*across));
  if(until+half<0)continue;
  const room=Math.max(0,until-half),top=topOf(rock)+spec.below+5;
  if(top>spec.max){
   if(until>0)speed=Math.min(speed,room/Math.max(dt,.23));
   continue;
  }
  if(room>speed*(Math.max(0,top-cruise)/spec.rise+1.3))continue;
  wanted=Math.max(wanted,top);
  if(top>y)speed=Math.min(speed,room/Math.max(dt,(top-y)/spec.rise));
 }
 // Treat masts as obstacles. The owner has a separate, moving deck
 // corridor which is exempt during departure and final recovery.
 for(const ship of w.ships||[]){
  if(ship===carrier||ship.disabled)continue;
  const x=ship.x-q.x,z=ship.z-q.z,reach=radius(ship)+radius(q)+4;
  const f=x*dx+z*dz;
  if(f< -reach||f>speed*1.35+reach||Math.abs(x*dz-z*dx)>reach)continue;
  const body=occupiedHeight(ship);
  if(Math.max(y,wanted)+spec.above+4<body.bottom)continue;
  wanted=Math.max(wanted,body.top+spec.below+4);
 }
 wanted=Math.max(wanted,trafficFloor(w,q,spec,dx,dz,speed));
 const goal=clamp(wanted,spec.min,spec.max);
 const next=approach(y,goal,dt*(goal>y?spec.rise:spec.fall));
 q.y=q.elevation=next;
 q.tilt=ease(q.tilt||0,clamp(Math.atan2(next-y,Math.max(.1,speed*dt)),-.38,.48),3.42,dt);
 const drop=next-deckHeight(target);
 q.flightBlocked=!q.home&&(q.type==='roost'?!boardingHeightOK(q,target):drop<spec.below+2||drop>spec.release);
 return speed;
}
