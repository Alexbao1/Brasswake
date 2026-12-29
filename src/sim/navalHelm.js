import {clamp,angle,dist,direction,coords} from '../math.js';
import {waterSpeed,anchored,engaged} from './world.js';
import {advanceDrive,gearFor,gearFraction,gearName,pilotHelm,carriedMass} from './navalMotion.js';
import {hullResponse} from '../game/shipSize.js';
import {commandName,windAngle,CLOSE_HAUL} from '../game/propulsion.js';
import {yawLoad} from '../game/shiphandling.js';
import {underSail,lowestGear,sideCanvasRatio} from './navalSail.js';

export const handOn=u=>u.helm!=null&&!u.path.length&&!u.guide&&!u.auto&&!u.attack&&!u.board;
export const currentGear=(w,u)=>u.hold?0:Math.max(lowestGear(w,u),gearFor(handOn(u)||!u.path.length&&!u.guide&&!u.auto&&!u.attack&&!u.board&&!u.escort?
 u.throttle:(u.goal?.speed??u.speed)/Math.max(.1,waterSpeed(w,u))));

export function releaseHelm(u){
 u.helm=null;
 u.centerAt=0;
}
export function takeHelm(w,u,key,args){
 const value=args.value;
 const gear=key==='gear'?value:currentGear(w,u);
 const helm=key==='helm'?value:u.helm||0;
 // A wheel order takes over a course without ringing full ahead. Steering
 // from rest keeps the shaft in neutral until a gear is explicitly changed.
 Object.assign(u,{path:[],guide:0,auto:false,escort:0,attack:0,board:0,
  hold:gear===0,holdHeading:u.h,throttle:gearFraction(gear),helm,goal:null});
 if(underSail(w,u))delete u.tack;
 if(key==='helm')u.centerAt=helm&&args.pulse?w.tick+14:0;
}
export function handGoal(w,u){
 const throttle=u.throttle;
 const top=throttle<0?u.s.speed*(.44+.56*u.parts[2])*(.72+.28*u.crew):waterSpeed(w,u);
 const gear=gearFor(throttle);
 return {h:u.h,speed:top*throttle,intent:w.rules>=7?commandName(u.s.drive,gear):gearName(gear)};
}

// The after sail is still in the hands of the voyage crew at contact.
// Finish their order, then trim for action after the first six seconds.
// advanceDrive moves the line in both directions and applies its cost once.
function handOverSheet(w,u,order){
 if(w.time>6&&u.sheet===u.sheetSet)u.sheetSet=0;
 // Reconstruct the sea position for the swell phase. The chart current
 // belongs to the voyage plot, never to the combat through-water speed.
 const sea=w.skyOrigin,origin=w.atSea;
 const p=sea&&origin?{x:sea.x+u.x-origin.x,z:sea.z+u.z-origin.z,
  h:u.h,speed:u.speed,canvas:u.canvas,sheet:u.sheet,towing:u.towing}:u;
 const weight=u.sheetSet?1:Math.min(1,Math.abs(u.sheet));
 order.yawLoad=yawLoad(p,u.s,order,(sea?.time??0)+w.time)*weight;
}

export function helmLocked(w,u){
 return engaged(u,'bastion')||!underSail(w,u)&&engaged(u,'kite')||engaged(u,'crab')||
  (u.device==='gyro'&&u.flywheel?.age>=0);
}

export function driveBattle(w,u,goal,dt){
 const {s}=u;
 const net=u.snare>0?.262:1;
 const sail=underSail(w,u),sideSail=sail&&engaged(u,'kite'),backJib=sail&&engaged(u,'swift');
 const boost=!sail&&engaged(u,'kite')?1.79:engaged(u,'bastion')?1.886:engaged(u,'ray')?1.78:
  engaged(u,'auger')?1.69:engaged(u,'clipper')?1.78+.675*Math.cos(u.h-w.wind):1;
 let speed=boost>1?waterSpeed(w,u)*boost:goal.speed;
 // Extra canvas enhances the existing order. Furling still cuts all
 // forward thrust, even during the nine seconds of the studding sails.
 if(sail){
  speed=clamp(speed,0,waterSpeed(w,u));
  if(sideSail)speed*=sideCanvasRatio(u.h,w.wind);
 }
 if(engaged(u,'vigil'))speed*=.646;
 if(engaged(u,'nautilus'))speed*=.29;
 if(u.stagger>0)speed*=.457;
 const lock=helmLocked(w,u);
 if(u.centerAt&&w.tick>=u.centerAt){u.centerAt=0;u.helm=0}
 const differential=!sail&&engaged(u,'swift')&&u.turnLeft>.00001;
 const helm=differential?1:handOn(u)?u.helm:pilotHelm(u,s,goal.h,w.rules>=10);
 const before=u.h;
 const order={speed:speed*net,helm,boost:boost>1||sideSail,lock,differential,classicDrive:w.rules<8,inertial:w.rules>=10,
  ...(w.rules>=7?{wind:w.wind,backJib}:{}),
  steer:(.263+.737*u.parts[0])*net,anchor:anchored(u)};
 if(sail&&(u.sheetSet||u.sheet))handOverSheet(w,u,order);
 advanceDrive(u,s,order,dt);
 if(differential){
  u.turnLeft-=angle(u.h-before);
  if(u.turnLeft<=.00001||u.speed<.3||u.effect<=dt){
   if(u.turnLeft<0)u.h=angle(u.h+u.turnLeft);
   u.effect=0;u.turnLeft=0;u.rudder=0;u.wheel=0;u.holdHeading=u.h;u.goal=null;
  }
 }
 if(handOn(u))u.holdHeading=u.h;
}

// At a stopped station, back down the wake if that avoids a full circle.
// Invert an average of the free-run drag over the remaining distance.
// This only requests less power; the same shaft, inertia and wind still
// decide whether we stop short or run past. No drive substeps per pilot.
export function approachSpeed(u,room){
 const s=u.s,v=clamp(Math.abs(u.speed)/s.speed);
 const drag=(.014+.007*v+.004*v*v)*(s.drive==='living'?.84:1);
 return Math.sqrt(2*drag*s.speed*Math.max(0,room)/(hullResponse(s)*carriedMass(s)));
}
// Never use a zero-speed heading change to make a misaligned arrival fit.
export function dockAt(w,u,p,intent){
 const d=dist(u,p),to=direction(u,p);
 // At the last few metres a slow hull has no useful lateral authority.
 // Once within a beam of the track, brake on the remaining fore/aft run.
 // Alternating ahead and astern orders cannot fix an abeam error.
 const local=coords(u,p),along=Math.abs(local.f);
 const lane=Math.abs(local.r)<=u.s.beam&&d<.36*u.s.length;
 if(d<=8||lane&&along<=6)return {h:u.h,speed:0,intent:'保持阵位'};
 // A residual error shorter than a hull can require a complete new tack.
 // Leave room for the next vessel instead of circling a stopped column.
 if(underSail(w,u)&&d<u.s.length&&(local.f<.35*d||
    d<.7*u.s.length&&Math.abs(windAngle(to,w.wind))<CLOSE_HAUL)){
  return {h:u.h,speed:0,intent:'收帆待位'};
 }
 const back=!underSail(w,u)&&(lane?local.f<0:Math.abs(angle(to-u.h))>2.12&&d<167);
 const h=back?angle(to+Math.PI):to;
 const room=Math.max(1,lane?along-4:d-6),brake=w.rules>=10?approachSpeed(u,room):Math.sqrt(.123*u.s.speed*room);
 const speed=Math.min(back?u.s.speed*.30:waterSpeed(w,u),brake,room*.24);
 if(underSail(w,u))return {h,speed,intent,berth:p};
 return {h,speed:(back?-1:1)*speed,intent:back?(w.rules>=7?commandName(u.s.drive,-1):'倒车')+'归位':intent};
}
