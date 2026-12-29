import {leaveSupply} from './roadsteadCall.js';
// Voyage coordinator. All important state lives in c.cruise, including
// partially completed deck jobs, motion, orders, sightings and the chart fix.
import {clamp,dist} from '../math.js';
import {group,lading} from './company.js';
import {logSeaHands} from './deckCrew.js';
import {feelBottom,escortRelease} from './world/shoals.js';
import {stats} from './hulls.js';
import {launchFleet} from './seaLog.js';
import {berths} from './archipelago.js';
import {stationAt,formationReport} from './seaOrders.js';
import {orderLead} from './pilot.js';
import {orderEscort} from './stationKeeping.js';
import {crossCurrent,steerShip,resolvePair,keepOff} from './shiphandling.js';
import {bumpCargo} from './flotsam.js';
import {detailStep,detailOrder} from './seaDetail.js';
import {workAnchor,workDeck} from './roadstead.js';
import {watchNets} from './shoreMeal.js';
import {heavyWeather,weatherField,waterWeather,seaWind} from './weather.js';
import {gearFor} from '../sim/navalMotion.js';
import {runDeck,deckOrder,afterWheel} from './watchDeck.js';
import {stepPatch} from './fieldRepair.js';
import {scanCoves} from './coveEvents.js';
import {watchForShips,readWeather} from './lookout.js';
import {checkStragglers} from './rightOfWay.js';
import {enteredRoads} from './openingPassage.js';
import {landWatch} from './landWatch.js';
import {traverse,rateLimit} from './reckoning.js';
import {updateSurvey} from './survey.js';
import {offshoreRun} from './longWatch.js';
import {markWake} from './seamanship.js';
export {berths,bounds,islands} from './archipelago.js';
export {launchFleet,checkCruise} from './seaLog.js';
export {formations,formationReport} from './seaOrders.js';
export {caches,raiders,chartObjects,targetOf,nearby,radius,safePoint,patrolAt,patrolPoint,patrolPose,planCourse} from './pilotage.js';
export {stopCourse,warpOff,drive,splitDrive,brake,sailTo,toggleAnchor,holdCourse,changeTack} from './pilot.js';
export {takeCache,startSalvage} from './roadstead.js';

// Both the helm and the fleet regrouping after a patrol sample this field.
// The day is the one at sea, before any end-of-action campaign settlement.
export function localFlow(o,time,day,weather){
 // Keep old callers passing a weather name, but sample the gradient on
 // both sides of the edge. Wind points downwind in world X,Z.
 const field=weather&&typeof weather==='object'?weather:waterWeather(o,time,day);
 const pressure=field.pressure||(weather==='wind'?1:0);
 const wind=seaWind(day,time,pressure);
 const current=crossCurrent(o,time,wind);
 if(field.tide||weather==='set'){
  const factor=1+1.6*(1-pressure);
  current.x*=factor;current.z*=factor;
 }
 if(pressure){current.x+=Math.cos(wind)*.48*pressure;current.z+=Math.sin(wind)*.48*pressure}
 return {wind,current,pressure};
}

export class Convoy {
 constructor(c){
  this.c=c;
  this.vessels=group(c);
  this.info=this.vessels.map(stats);this.loadCargo();
  this.n=launchFleet(c,this.info);
  this.lead=this.n.fleet[0];
  this.refreshSpeed();
  // Keep pending orders and avoidance commitments on the log. Otherwise
  // simply reopening a save lets an escort revise her helm a tick early.
  const empty=()=>Array(this.info.length).fill(null);
  const log=this.n.navigation??={orders:empty(),avoid:empty(),detours:empty(),bumps:{},closeUntil:0,roll:null};
  this.orders=log.orders;this.detours=log.detours;this.bumps=log.bumps;
  this.avoid=log.avoid;this.radio=[];this.late=[];this.closeUntil=log.closeUntil;this.roll=log.roll;
  const weather=weatherField(c);
  this.weather=weather.zone?.kind||'';this.cloud=weather.bank;
  if(!this.n.survey||!this.n.legMiles)updateSurvey(this);
  const flow=localFlow(this.lead,this.n.time,c.day,weather);
  // A contact can start before the first tick. Use the same recorded
  // angle at the helm and in the battle request, including in clear air.
  this.n.wind??=flow.wind;
  this.wind=this.n.wind;this.current=flow.current;
  this.suction=0;this.threat=false;this.forced=null;this.obstructed=false;
  this.path=this.n.wake;
  this.envelope={gap:this.n.pitch,radii:this.info.map(s=>s.beam*.5)};
 }
 refreshSpeed(){
  this.cruise=Math.min(...this.info.map((s,i)=>s.speed*(.8+.2*this.vessels[i].health)));
  const cloth=this.info.flatMap((s,i)=>s.drive==='sail'?[s.speed*(.8+.2*this.vessels[i].health)]:[]);
  this.sailSpeed=cloth.length?Math.min(...cloth):0;
 }
 loadCargo(){
  const carried=lading(this.c);
  for(const s of this.info)s.lading=carried;
 }
 station(i){return stationAt(this.n,i)}
 get formation(){return formationReport(this.n)}
 resetWake(){this.path=this.n.wake=[]}
 step(dt,helm=0){
  if(this.c.battle||!this.n.underway||this.n.report||this.forced!=null)return;
  // Coarse ticks only on an open-water straight. Contact, shore checks and
  // watchdogs still run on each tick, even when simulating 256x.
  let rest=dt;
  const step=dt>.15&&!helm?.15:.05;
  while(rest>1e-7){
   const slice=Math.min(step,rest);rest-=slice;
   if(this.tick(slice,helm))break;
  }
 }
 tick(dt,helm){
  const {n,lead:o,info}=this;
  n.time+=dt;
  if(n.ember?.call)leaveSupply(n);
  runDeck(this,dt);
  watchNets(this.c);
  workAnchor(n,dt);detailStep(this);
  this.slow=false;this.threat=false;this.suction=0;
  const field=readWeather(this);
  const {wind,current,pressure}=localFlow(o,n.time,this.c.day,field);
  n.wind=this.wind=wind;this.current=current;
  const x=o.x,z=o.z,assisted=n.path.length>0;
  const order=orderLead(this,helm,current,dt);
  order.wind=this.wind;order.side=this.side||0;
  heavyWeather(this,o,info[0],order,pressure);
  if(pressure&&assisted&&info[0].drive==='sail'&&order.speed>0){
   n.gear=Math.min(n.gear,Math.max(1,gearFor(order.speed/info[0].speed)));
  }
  this.obstructed=false;
  o.gear=n.gear;
  const before=o.h;
  this.lastOrder=deckOrder(this,0,order,dt);
  steerShip(o,info[0],this.lastOrder,dt,current,n.time,this.vessels[0]);
  if(n.turnLeft!=null)afterWheel(this,before,this.lastOrder);
  feelBottom(this,0,dt);
  keepOff(this,0);
  const sailed=Math.hypot(o.x-x,o.z-z);
  n.sailed+=sailed;n.legMiles+=sailed;
  if(!assisted)n.handMiles+=sailed;
  traverse(this,dt);
  markWake(this,dt);
  if(!n.wake.length||dist(o,n.wake[0])>=5){
   n.wake.unshift({x:o.x,z:o.z,h:o.h});if(n.wake.length>360)n.wake.pop();
  }
  for(let i=1;i<n.fleet.length;i++){
   const u=n.fleet[i];
   const air=waterWeather(u,n.time,this.c.day,n.exerciseFront);
   const flow=localFlow(u,n.time,this.c.day,air);
   // Plan a tack or an avoidance manoeuvre in the captain's local
   // wind. The flagship's compass and log always keep her own reading.
   this.wind=flow.wind;this.current=flow.current;
   let planned;
   try{planned=escortRelease(this,i,detailOrder(this,i,orderEscort(this,i)))}
   finally{this.wind=wind;this.current=current}
   planned.wind=flow.wind;
   // Never add a gust to a cached helm order on every short tick.
   const next=flow.pressure?{...planned}:planned;
   heavyWeather(this,u,info[i],next,flow.pressure);
   if(info[i].drive==='sail')u.gear=gearFor(next.speed/info[i].speed);
   steerShip(u,info[i],deckOrder(this,i,next,dt),dt,flow.current,n.time,this.vessels[i]);
   feelBottom(this,i,dt);
   keepOff(this,i);
   for(let j=0;j<i;j++)resolvePair(this,i,j,dt);
  }
  offshoreRun(this,x,z,dt,helm,assisted);
  n.navigation.roll=this.roll;n.navigation.closeUntil=this.closeUntil;
  logSeaHands(this,dt);
  checkStragglers(this);
  bumpCargo(this);updateSurvey(this,dt);enteredRoads(this);scanCoves(this);
  const interrupted=watchForShips(this,dt);
  if(n.patch){
   const note=stepPatch(this,dt);
   if(note){this.refreshSpeed();this.patchNote=note}
  }
  if(interrupted||this.handover)return true;
  landWatch(this);
  if(n.approach?.stage==='helm'&&(n.time>n.approach.time+800||dist(o,berths[n.approach.port])>700))n.approach=null;
  const result=workDeck(this.c,dt);
  if(result){
   if(result.kind==='lift')this.loadCargo();
   this.action=result;return true;
  }
  return false;
 }
 // Return consumed sea seconds. Never carry unspent fast-forward into a
 // new encounter or let a low refresh rate sail through a narrow channel.
 advance(realDt,ratio,helm=0){
  if(this.n.report||this.forced!=null||!this.n.underway||this.c.battle)return 0;
  this.alert=false;this.shiftX=0;this.shiftZ=0;
  let remaining=clamp(realDt,0,.25);
  const before=this.n.time;
  while(remaining>1e-6){
   const rate=this.rate=helm||this.side?1:Math.min(ratio,rateLimit(this));
   const dt=Math.min(remaining*rate,rate>=64?.15:.05);
   remaining-=dt/rate;
   if(this.tick(dt,helm)||this.foundRoad||this.forecast||this.discovery||this.observed||this.weatherNotice||this.slow||this.threat||this.alert)break;
  }
  return this.n.time-before;
 }
}
