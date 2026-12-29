import {blindRun,useBattleSight} from './battleNavigation.js';
import {fleetStats} from './company.js';
import {waterWeather} from './weather.js';
import {fixShip} from './reckoning.js';
import {clearanceAt} from './shiphandling.js';
import {localFlow} from './voyage.js';

// Return the task force to its station offsets around the end of the
// flagship's run. The contact plane is in metres with the same world axes.
function drift(c,seconds,run){
 const n=c.cruise,lead=n.fleet[0],x=lead.x,z=lead.z;
 // Enclose each rounded keel at any heading. Allow for the flat quay
 // between its round pilings and leave sea room rather than risk a grounding.
 const radii=fleetStats(c).map(s=>Math.max(s.length,s.beam)*.5+18);
 // Normally <=420 one-second samples. Bound work even on a damaged old log.
 const count=Math.min(4096,Math.max(Math.ceil(seconds),run?Math.ceil(Math.hypot(run.x,run.z)/6):1)),dt=seconds/count;
 const east=(run?.x||0)/count,south=(run?.z||0)/count;
 for(let i=0;i<count;i++){
  const at=n.time+(i+.5)*dt;
  const {current}=localFlow(lead,at,c.day,waterWeather(lead,at,c.day,n.exerciseFront));
  const dx=east+current.x*dt,dz=south+current.z*dt,step=Math.hypot(dx,dz);
  // Clearance at the start must contain the entire swept segment, for
  // every ship. If one can't follow, the whole formation holds here.
  if(!(step<100)||n.fleet.some((p,j)=>clearanceAt(p)<=radii[j]+step))break;
  for(const p of n.fleet){p.x+=dx;p.z+=dz}
 }
 // Near a reef keep the previous heading if the reformed flagship
 // would sweep an obstruction. Never translate through a headland.
 if(run&&clearanceAt(lead)>radii[0])lead.h=run.h;
 const dx=lead.x-x,dz=lead.z-z;
 if(!dx&&!dz)return;
 // Wake is the leader's track for the trailing column, not a chart mark.
 // Discard the tail if its translated track would send an escort inland.
 for(const [i,p] of (n.wake??[]).entries()){
  p.x+=dx;p.z+=dz;
  if(clearanceAt(p)<=radii[0]){n.wake.length=i;break}
 }
}

export function afterActionPlot(c,spec,result,observation=null){
 const n=c.cruise;
 const limit=Number.isFinite(spec.limit)?Math.max(0,spec.limit):420;
 const seconds=Number.isFinite(result.time)?Math.max(0,Math.min(result.time,limit)):0;
 let unobserved=seconds;
 n.sight=0;delete n.sightingLight;
 // Version 1 has a compressed chart. Its next launch will migrate and fix it.
 if(n.v===2){
  if(!n.plot)fixShip(n);
  const r=result.atSea;
  const measured=seconds&&spec.seaTrack&&r&&[r.x,r.z,r.h,r.run,r.turn].every(Number.isFinite)&&
   r.run>=0&&r.turn>=0&&Math.hypot(r.x,r.z)<=Math.min(4100,r.run+.1)&&r.run<=seconds*85+100;
  if(seconds)drift(c,seconds,measured?r:null);
  const tail=measured?useBattleSight(n,observation,seconds,r):null;
  if(tail!=null)unobserved=tail;
  else if(measured){
   // The deck log has engine time and turns, not the battle's exact
   // displacement. Even a circle can leave a large plotting uncertainty.
   const allowance=blindRun(r.run,r.turn);
   if(allowance)n.plot.unlogged=Math.hypot(n.plot.unlogged||0,allowance);
  }
 }
 // Don't integrate unobserved current into the navigator's dead reckoning
 // or award miles. The watch still ran when crews had to hold off a reef.
 if(n.plot){
  n.plot.afloat=(n.plot.afloat??Math.max(0,n.time-n.plot.at))+unobserved;
  n.plot.battleAt=n.time+seconds;
 }
 n.time+=seconds;
}
