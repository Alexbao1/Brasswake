// The optical sight, the time stop and the pencil mark are separate.
// A failed reading, new target or discarded sketch must leave no fix.
import {D,angle,clamp,dist,direction,xy} from '../math.js';
import {roadsteads,roadsteadVisible} from './world/roadsteads.js';
import {inSight} from './lights.js';
import {beaconGlass,beaconCode} from './beaconGeometry.js';
import {reduceSight,skyIsClear} from './almanac.js';
import {logSight,skyPosition} from './reckoning.js';
import {compensate} from './shiphandling.js';
import {measuredSet} from './seamanship.js';
import {windAngle,CLOSE_HAUL} from './propulsion.js';
import {tackHeading} from './sailing.js';

export const capture=.28;
export const inTolerance=error=>Math.abs(error)<=capture+1e-10;
export function instruments(n,weather){
 const fog=weather==='fog'||weather==='wind',lamp=inSight(n,fog);
 const list=lamp?['lamp'+lamp.number]:[];
 if(n.ember)for(const s of roadsteads){
  if(lamp&&s.islet===lamp.id)continue;
  if(roadsteadVisible(s,n.fleet[0],weather))list.push('lamp:'+s.id);
 }
 if(fog)return list;
 const sky=skyPosition(n,n.fleet[0]);
 if(skyIsClear(sky,weather,true))list.push('star');
 if(skyIsClear(sky,weather))list.push(sky.night?'moon':'sun');
 return list;
}
export function sightLine(n,weather,kind,eye){
 const boat=n.fleet[0],sky=skyPosition(n,boat);
 if(kind.startsWith('lamp:')){
  const s=n.ember&&roadsteads.find(p=>p.id===kind.slice(5));
  if(!s||!roadsteadVisible(s,boat,weather))return null;
  const top=s.lamp,from=eye||{x:boat.x,z:boat.z,y:8};
  const height=top.y-from.y,range=dist(from,top);
  if(height<.1||range<1)return null;
  return {kind,clock:sky.clock,name:s.name,code:s.signal,top,from:{x:from.x,z:from.z,y:from.y},
   height,bearing:direction(from,top),altitude:Math.atan2(height,range)};
 }
 if(kind.startsWith('lamp')){
  const lamp=inSight(n,weather==='fog'||weather==='wind',Number(kind.slice(4)));
  if(!lamp)return null;
  const top=beaconGlass(lamp),from=eye||{x:boat.x,z:boat.z,y:8};
  const height=top.y-from.y,range=dist(from,top);
  if(height<.1||range<1)return null;
  return {kind,clock:sky.clock,name:lamp.name,code:beaconCode(lamp),
   top,from:{x:from.x,z:from.z,y:from.y},number:lamp.number,height,
   bearing:direction(from,top),altitude:Math.atan2(height,range)};
 }
 if(weather==='fog'||weather==='wind')return null;
 const polar=kind==='star';
 if(!skyIsClear(sky,weather,polar)||!polar&&kind!==(sky.night?'moon':'sun'))return null;
 return {kind,name:polar?'北辰':sky.night?'月亮':'太阳',clock:sky.clock,sky,
  bearing:polar?sky.star.bearing:sky.bearing,altitude:polar?sky.star.altitude:sky.altitude};
}
export function setIndex(line,previous){
 const degrees=line.altitude/D;
 // Reuse the actual last index at a nearby sight. Otherwise the mate
 // presets the nearest five-degree graduation, leaving the drum to you.
 if(Number.isFinite(previous)&&Math.abs(degrees-previous)<5.5)return previous;
 return clamp(Math.round(degrees/5)*5,0,89);
}
export function sightError(line,index){return line.altitude/D-index}
export function takeSight(n,line,index){
 if(!line||!Number.isFinite(index)||!inTolerance(sightError(line,index)))return null;
 // The coarse drum is deliberately forgiving. The mate reads a vernier,
 // leaving a signed residual instead of snapping every accepted shot to
 // the perfect altitude. Reduce amplification near the horizon.
 const delta=index-line.altitude/D;
 const gain=line.top?.18:line.kind==='star'?.006:.009*Math.sin(line.altitude);
 const fine=line.altitude/D+gain*delta;
 const precision=line.top?35+Math.round(90*Math.abs(delta)):55+Math.round(710*Math.abs(delta));
 let point,additional;
 if(line.top){
  // Translate the rail sight back to the vessel's reference point.
  const range=line.height/Math.tan(fine*D),lead=n.fleet[0];
  const p=xy(line.top,-range,0,line.bearing);
  point={x:p.x+lead.x-line.from.x,z:p.z+lead.z-line.from.z};
  additional={light:line.number,range};
 }else point=reduceSight(line.sky,fine*D,line.kind==='star');
 if(!point||![point.x,point.z].every(Number.isFinite))return null;
 return {point,at:n.time,read:index,extra:{...additional,kind:line.kind,altitude:fine,precision,bearingRead:line.bearing}};
}

// Instrument calibration and offline seamanship tests can log a verified
// sight directly. The interactive sequence only commits with a paper mark.
export function transitFix(n,line,index){
 const shot=takeSight(n,line,index);
 return shot&&logSight(n,shot.point,shot.extra);
}

// Deliberately a single course to steer. No route search, hidden reef
// inspection, unseen current field or automatic tack is used here.
export function courseSlip(v,goal,fix=v.n.lastFix){
 const {n,wind,lead}=v;
 if(!goal||!fix||n.path.length||n.approach||n.job||goal.kind==='enemy')return null;
 const range=dist(n.plot,goal);
 if(range<900)return null;
 const bearing=direction(n.plot,goal);
 const speed=Math.abs(lead.speed);
 // A low-speed turn or anchorage is not a safe basis for extrapolation.
 const drift=measuredSet(n,lead,fix);
 let course=drift?compensate(lead,bearing,speed,drift):bearing;
 const correction=angle(course-bearing);
 const tack=v.sailSpeed>0&&Math.abs(windAngle(course,wind))<CLOSE_HAUL;
 if(tack)course=tackHeading(lead,wind,Math.sign(windAngle(course,wind))||1);
 return {course,bearing,correction,tack,drift,range};
}
