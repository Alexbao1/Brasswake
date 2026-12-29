// Shared low-level drive. Units are metres, seconds and radians. The helmsman
// asks for a direction of yaw (positive = starboard), including when backing.
// Callers choose a command, never a position, acceleration or free pivot.
import {D,angle,clamp,approach} from '../math.js';
import {windAngle,sailFactor,canPivot} from '../game/propulsion.js';
import {sheetPower,propWash,finSpread} from '../game/handling.js';
import {hullResponse} from '../game/shipSize.js';

const telegraph=[-.30,0,.35,.68,1];
export const canSplitDrive=drive=>drive==='paddle'||drive==='twin';
export const toKnots=speed=>speed*1.943844;
export const gearFraction=gear=>telegraph[clamp(Math.round(gear),-1,3)+1];
export const gearFor=n=>n<-.15?-1:n<.175?0:n<.515?1:n<.84?2:3;
export const gearName=n=>['倒车','停车','微速','半速','全速'][n+1];
// Hold loading affects hull inertia, not shaft or wheel travel. Old
// replays carry no lading and keep their original values.
export const carriedMass=s=>1+.34*clamp(s.lading||0);
const inertia=s=>clamp(.78+((s.length||70)-47)*.0066,.78,1.24);

// Flow over a rudder goes to zero at rest. At excessive speed the same
// blade moves a much larger mass of water and the turning circle widens.
export function steerage(u,s,mass=null){
 const v=Math.abs(u.speed);
 if(v<.06)return 0;
 // A shallow, light boat can put the rudder to use sooner. Leave older
 // recorded orders on the original curve, including the zero-speed guard.
 const blade=mass===null?1:clamp(1+.61*(mass-.892),.86,1.135);
 const flow=clamp((v-.06)/(.68*s.speed*blade));
 return flow*(.44+.56*flow)*(u.speed<0?.57:1)/Math.max(1,v/s.speed);
}
export const maxYaw=s=>s.turn*D*.81;
// Turn the wheel back before the requested heading, allowing for its travel
// and the angular momentum the ship is already carrying into the manoeuvre.
// Full rudder is a demand. The water still has to turn the hull. A heavy
// loaded hull keeps rotating longer even after the wheel passes the centre.
export const yawTime=s=>1.45*hullResponse(s)*(1+.24*clamp(s.lading||0));
export function pilotHelm(u,s,h,inertial=false){
 if(inertial){
  const time=yawTime(s),wheel=u.wheel||0;
  const carry=(u.rudder||0)*time+wheel*Math.abs(wheel)*maxYaw(s)*
   steerage(u,s,hullResponse(s))*.56*hullResponse(s);
  return clamp((angle(h-u.h)-carry)/Math.max(.028,maxYaw(s)*time*.83),-1,1);
 }
 const error=angle(h-u.h),time=inertia(s);
 const remaining=error-(u.rudder||0)*time*.83;
 return clamp(remaining/Math.max(.029,maxYaw(s)*time*1.15),-1,1);
}

export const seaHelm=(u,s,h)=>pilotHelm(u,s,h,true);

// Only the new rules pass a wind to the drive. An older replay retains
// its original shaft, wheel and coast regardless of a model's technology.
function prepare(u,s,order,mass,dt,paired){
 const {helm=0,anchor,lock}=order;
 let demand=anchor?0:order.speed,backed=0;
 u.leeway=0;
 if(s.drive==='sail'){
  const press=clamp(demand/s.speed),a=Math.abs(windAngle(u.h,order.wind));
  const across=Math.sin(order.wind-u.h);
  u.canvas=approach(u.canvas||0,press,dt/(mass*(press>(u.canvas||0)?4.8:3.3)));
  const open=clamp(a/Math.PI);
  // The trimmer takes up one mark in about three seconds, longer
  // with a heavy hull. No jump in either the spar or the speed.
  if(u.sheetSet!=null||u.sheet)u.sheet=approach(u.sheet||0,u.sheetSet||0,dt/(3.2*mass));
  const trim=clamp(across*6,-1,1)*(.11+.89*open);
  u.trim=approach(u.trim||0,trim,dt*.49);
  demand=Math.max(0,demand)*sailFactor(u.h,order.wind)*sheetPower(u.sheet,across,order.classicDrive?undefined:a);
  // Only an oared launch in pilotage waters can tow. She cannot pull
  // astern or turn the hull in place. Towing takes no effect above 2.5 m/s.
  const tow=order.launch?Math.min(2.5,order.towSpeed):order.tender?Math.min(2.5,press*s.speed,order.towSpeed??2.5):0;
  u.towing=tow>demand;
  if(u.towing)demand=tow;
  if(!anchor&&!lock){
   // Back the foretriangle to pay off the bow. This needs cloth and
   // a side order, takes time and pushes the hull sideways.
   const active=clamp(press*4)*clamp(u.canvas*5);
   backed=order.bareHelm&&!order.backJib?0:active*clamp((51*D-a)/(14*D))*clamp(1-Math.abs(u.speed)/(s.speed*.45))*(order.backJib?.82:.45);
   const grip=(.072+.23*open)*(1-.17*(u.sheet||0));
   u.leeway=grip*across*u.canvas+backed*(u.wheel||0)*1.72;
  }
 }
 if(!paired){
  const differential=canPivot(s.drive)&&!anchor&&!lock&&Math.abs(demand)<.02;
  const thrust=differential?clamp(helm,-1,1)*clamp(1-Math.abs(u.speed)/2.1):0;
  u.pivot=approach(u.pivot||0,thrust,dt/(mass*2));
  if(anchor||lock)u.pivot=0;
 }
 if(s.drive==='vector'){
  const transverse=anchor||lock?0:clamp(order.side||0,-1,1);
  u.transverse=approach(u.transverse||0,transverse,dt/(mass*2.6));
  u.leeway=anchor?0:u.transverse*s.speed*.29*clamp(1-Math.abs(u.speed)/s.speed);
 }
 return {demand,backed};
}

// The shaft is expressed as an equivalent speed through the water. It can
// reverse under a coasting hull. Crossing neutral consumes travel on both the
// telegraph and the shaft, so an opposite order does not flip velocity.
function spin(old,demand,mass,boost,travelSpeed){
 const reversing=old*demand<0,windUp=!reversing&&Math.abs(demand)>Math.abs(old);
 const travel=mass*(windUp?(boost?1.97:3.25):1.56);
 return approach(old,reversing?0:demand,travelSpeed/travel);
}

// The helm's automatic low-speed manoeuvre already implies opposite
// shaft speeds. Pick up those speeds if the captain takes over mid-turn.
export const pivotFraction=.427;
function spinPair(u,s,order,demand,mass,dt,old){
 const {anchor,lock,boost}=order,split=!anchor&&!lock?order.split:null;
 const travel=dt*s.speed,offset=(u.pivot||0)*s.speed*pivotFraction;
 const port=spin(u.portShaft??old+offset,split?.port??demand,mass,boost,travel);
 const starboard=spin(u.starboardShaft??old-offset,split?.starboard??demand,mass,boost,travel);
 u.shaft=(port+starboard)*.5;
 // Port running ahead swings the bow to starboard. Actual thrust, not
 // telegraph position, controls the sign while the shafts reverse.
 u.pivot=anchor||lock?0:clamp((port-starboard)*.5/(s.speed*pivotFraction),-1,1);
 if(!split&&port===starboard){
  u.portShaft=u.starboardShaft=null;
 }else{
  u.portShaft=port;u.starboardShaft=starboard;
 }
}

export function advanceDrive(u,s,order,dt){
 const {helm=0,steer=1,boost=false,anchor=false,lock=false}=order;
 const marine=Number.isFinite(order.wind),sail=marine&&s.drive==='sail';
 const mass=marine?hullResponse(s):inertia(s),old=u.shaft??u.speed;
 const paired=marine&&canSplitDrive(s.drive)&&(order.split||u.portShaft!=null);
 const {demand,backed}=marine?prepare(u,s,order,mass,dt,paired):{demand:anchor?0:order.speed};
 if(paired)spinPair(u,s,order,demand,mass,dt,old);
 else u.shaft=spin(old,demand,mass,boost,dt*s.speed);

 const helmGoal=lock||anchor?0:clamp(helm,-1,1);
 const centring=!helmGoal||helmGoal*(u.wheel||0)<0;
 u.wheel=approach(u.wheel||0,helmGoal,dt/(mass*(centring?1.12:1.56)));
 // A loaded hull has less yaw authority at the same water speed. Only
 // limiting angular acceleration was masked by the wheel's own travel.
 const load=marine?clamp(s.lading||0):0;
 const authority=maxYaw(s)*(order.differential?3.24:1)*(1-.09*load);
 let flow=steerage(u,s,marine?mass:null),pivot=0;
 const modern=marine&&!order.classicDrive&&!anchor&&!lock;
 const spread=modern?finSpread(u,s):0;
 if(marine){
  if(sail)flow=Math.max(flow,backed,u.towing?.65*clamp(Math.abs(u.speed)/2.3):0);
  if(s.drive==='living')flow=Math.max(flow,.67*clamp((Math.abs(u.speed)-.08)/2.9))+.72*spread;
  if(modern&&s.drive==='screw')flow+=.53*propWash(u,s);
  pivot=u.pivot*(s.drive==='paddle'?.66:s.drive==='vector'?.75:.52);
  if(paired)pivot*=1-.55*clamp(Math.abs(u.speed)/s.speed);
 }
 const rate=authority*clamp(steer)*(flow+Math.abs(pivot));
 const want=marine?authority*clamp(steer)*((u.wheel+(order.yawLoad||0))*flow+pivot):u.wheel*rate;
 const glideTurn=marine&&order.inertial;
 const before=u.rudder||0;
 const yaw=glideTurn?before+(want-before)*(-Math.expm1(-dt/yawTime(s))):
  approach(before,want,authority*dt/(mass*.92*(1+.17*clamp(s.lading||0))));
 u.rudder=lock||anchor?0:clamp(yaw,-rate,rate);
 if(u.rudder)u.h=angle(u.h+dt*u.rudder);

 const drag=.145*clamp(Math.abs(u.rudder)/maxYaw(s));
 const target=u.shaft*(1-drag),v=Math.abs(u.speed)/s.speed;
 const brake=u.speed*target<0;
 const accelerating=!brake&&Math.abs(target)>Math.abs(u.speed);
 const thrust=boost?.209:.099;
 // Carry way through the eye of the wind during a tack. Furling or
 // holding the helm amidships sheds this advantage.
 const carrying=sail&&order.speed>0&&Math.abs(u.wheel)>.18&&!u.towing;
 // Rolling resistance acts even with a bare mast. Water drag climbs
 // roughly with speed squared. A hard turn bleeds speed, while a ship
 // with canvas still set can carry way through the eye of the wind.
 const freeRun=.014+.012*v+.010*v*v+.008*clamp(Math.abs(u.rudder)/maxYaw(s));
 const coast=glideTurn?freeRun*(carrying?.86:1):carrying?.017+.016*v:.066+.066*v;
 const limit=anchor?.305:brake?.159:accelerating?thrust*(.53+.47*clamp(Math.abs(u.shaft)/s.speed*2.42)):coast;
 // Spreading a fin also presents more area to the water. With the
 // tail still and the helm amidships the body is free to glide.
 const glide=modern&&s.drive==='living'&&u.speed>0&&!brake&&!accelerating&&
  Math.abs(u.shaft)<.001;
 const dragScale=glide?.81+.62*spread:1;
 u.speed=approach(u.speed,brake?0:target,dt*s.speed*limit*dragScale/mass/(anchor?1:carriedMass(s)));
 return u;
}
