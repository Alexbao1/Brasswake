// Reproducible tests on shared drive physics. No campaign save or
// distribution directory is opened. Run node tools/handling-study.mjs.
import {pathToFileURL} from 'node:url';
import {D,angle,dist} from '../src/math.js';
import {stats,vessel} from '../src/game/hulls.js';
import {steerShip} from '../src/game/shiphandling.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy,holdCourse,drive} from '../src/game/voyage.js';
import {fixShip} from '../src/game/reckoning.js';
import {setSheet} from '../src/game/seamanship.js';
import {sightLine,transitFix} from '../src/game/sextant.js';
import {finSpread,propWash} from '../src/game/handling.js';
import {gearFraction} from '../src/sim/navalMotion.js';

const still={x:0,z:0};
const measure=v=>Math.round(v*100)/100;
export function manoeuvre(type,plan,opts={}){
 const {classicDrive=false,sail=false,seconds=12,initial=0,shaft=initial,
  wind=90,dt=.025,load=0,notch=0}=opts;
 const ship=vessel(type,1);
 if(sail)ship.drivetrain='sail';
 const s=stats(ship);
 s.lading=load;
 const u={x:0,z:0,h:0,shaft,speed:initial,wheel:0,drive:s.drive,anchored:false};
 if(sail)setSheet(u,notch);
 let stopped=0,distance=0,peak=0;
 for(let i=0;i<Math.round(seconds/dt);i++){
  const {helm=0,gear=0,port,starboard,side=0}=plan(i*dt,u);
  const order={speed:gearFraction(gear)*s.speed,helm,side,wind:Math.PI+wind*D,classicDrive};
  if(port!=null)order.split={port:s.speed*gearFraction(port),starboard:s.speed*gearFraction(starboard)};
  const x=u.x,z=u.z;
  // Calm test range. No swell, tide, helm hold, traffic or instant rotation.
  steerShip(u,s,order,dt,still);
  distance+=Math.hypot(u.x-x,u.z-z);
  if(Math.abs(u.speed)>.05)stopped=(i+1)*dt;
  if(!classicDrive)peak=Math.max(peak,finSpread(u,s),propWash(u,s));
 }
 return {type,drive:s.drive,wind,sheet:u.sheet||0,x:measure(u.x),z:measure(u.z),metres:measure(distance),
  yaw:measure(u.h/D),endSpeed:measure(u.speed),movingUntil:measure(stopped),peak:measure(peak)};
}

export function sailRun(type,wind,notch,classicDrive=false){
 return manoeuvre(type,()=>({gear:3}),{sail:true,wind,notch,seconds:55,classicDrive});
}
export const kick=(type='freight',duration=1.8,classicDrive=false,seconds=12)=>manoeuvre(type,
 t=>({gear:t<duration?1:0,helm:1}),{initial:.5,shaft:0,classicDrive,seconds});
export const glide=(type='ray',wait=0,classicDrive=false)=>manoeuvre(type,
 t=>({helm:t>=wait?1:0}),{initial:stats(vessel(type,1)).speed*.68,classicDrive,seconds:100});

export function crossing(type,notch,held,seconds=600){
 const c=newCampaign({lead:type,founder:{},openingLetter:true,seed:4105});
 const v=new Convoy(c),{n,lead}=v,h=.06;
 Object.assign(n,{time:440,anchor:'up',lines:false,guide:false});
 Object.assign(lead,{x:-57000,z:-77555});
 n.fleet.forEach((o,i)=>Object.assign(o,i?v.station(i):{},{h,anchored:false,speed:6,gear:3,shaft:6,canvas:1}));
 fixShip(n);drive(n,3);setSheet(lead,notch);
 if(held)holdCourse(n,h);
 let maxGap=0,yaw=0;
 for(let i=0;i<Math.round(seconds/.15);i++){
  if(v.tick(.15,0)||n.report||v.forced!=null)throw Error(type+' trial interrupted');
  maxGap=Math.max(maxGap,v.formation.worst);
  yaw=Math.max(yaw,Math.abs(angle(lead.h-h)/D));
 }
 const endGap=v.formation.worst,log=measure(n.plot.miles),miss=measure(dist(n.plot,lead));
 const line=sightLine(n,v.weather,'sun');
 const fix=line&&transitFix(n,line,Math.round(line.altitude/D*10)/10);
 return {type,notch,held,seconds,log,yaw:measure(yaw),endYaw:measure(angle(lead.h-h)/D),
  maxGap:measure(maxGap),endGap:measure(endGap),impacts:n.impacts,
  escortSheet:n.fleet[1].sheet||0,miss,afterFix:fix?measure(dist(n.plot,lead)):null};
}

export function overview(){
 const angles=[57,90,132,170],marks=[-1,0,1,2];
 const table=classic=>angles.map(w=>[w,...marks.map(k=>sailRun('kite',w,k,classic).endSpeed)]);
 const rows={};
 for(const type of ['swift','kite']){
  const common={seconds:8};
  rows[type]=[manoeuvre(type,()=>({gear:1}),common),
   manoeuvre(type,()=>({port:1,starboard:-1}),common)];
 }
 return {units:'metres, seconds, degrees, metres/second through water',
  sail:{hull:'kite',columns:['off bow',...marks],v7:table(true),v8:table(false)},
  single:{v7:kick('freight',1.8,true),v8:kick(),long:kick('freight',3)},
  fish:{v7:glide('ray',0,true),coast:glide('ray',20),brake:glide(),late:glide('ray',2)},
  twin:rows,vector:[0,1].map(side=>manoeuvre('gyro',()=>({side}),{seconds:6})),
  convoy:['kite','winch','freight','swift'].flatMap(type=>[0,1].map(k=>crossing(type,k,true))),
  free:marks.map(k=>crossing('kite',k,false))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log(JSON.stringify(overview(),null,2));
}
