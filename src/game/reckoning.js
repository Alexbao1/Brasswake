import {dist,direction,clamp} from '../math.js';
import {watchSky,skyIsClear,hiddenSky,seaTime} from './almanac.js';
import {bounds} from './archipelago.js';
import {shoreMarks} from './chartPosition.js';
import {commitSurvey} from './survey.js';
import {clearanceAt} from './shiphandling.js';
import {inSight} from './lights.js';
import {airColumn,skyDepth} from './cloudField.js';
import {windAt} from './atlas.js';
import {weatherLimit,poorVisibility,weatherField} from './weather.js';
import {formationReport} from './seaOrders.js';

// A ship's log measures travel through water. When running by compass the
// pencil mark on the chart does not get the current for free.
export const ratios=[1,2,4,8,16,32];
// A remembered *request*, scoped to this helm session. Never restore it
// automatically on dismissing a hail. The actual limit is sampled on
// every physics slice, including the first slice after a manual recall.
export function changeRate(view,step=1){
 const v=view.convoy,n=v.n,recall=step===true;
 if((recall?view.rate===1:step>0)&&(n.report||n.signal||n.job||n.anchor!=='up'||
    n.sight>0||v.handover||v.slow||v.threat||v.forced!=null||v.lead.warp>0||
    n.split&&n.split.port!==n.split.starboard||n.time<v.closeUntil))return false;
 const last=ratios.includes(view.lastRate)&&view.lastRate>1?view.lastRate:16;
 const idx=ratios.indexOf(view.rate);
 const next=recall?(view.rate===1?last:1):ratios[clamp(idx+(step<0?-1:1),0,ratios.length-1)];
 if(next===view.rate)return false;
 if(next>1)view.lastRate=next;
 view.rate=next;view.paused=false;
 return true;
}
export function fixShip(n,point=n.fleet[0]){
 commitSurvey(n);
 const {x,z}=point;
 n.plot={x,z,fixX:x,fixZ:z,at:n.time,miles:0,afloat:0};
 n.sight=0;delete n.sightingLight;
}
export function logSight(n,point,extra={}){
 const p=n.plot;
 const elapsed=p.afloat??Math.max(0,n.time-p.at);
 const error=dist(p,point);
 const bearing=direction(p,point);
 // Estimate set and drift from the discrepancy between successive fixes.
 // Discard short samples and bumps: they do not measure a local current.
 const drift=!p.unlogged&&elapsed>=28&&error/elapsed<3.5&&error>(extra.precision||0)&&!(n.lastImpact?.at>p.at)
  ?{x:(point.x-p.x)/elapsed,z:(point.z-p.z)/elapsed,seconds:elapsed}:null;
 // Preserve what the navigator observed even if a later harbour transit
 // resets the reckoning before anyone opens the chart or reloads the game.
 const paper={x:clamp(point.x,bounds.left,bounds.right),z:clamp(point.z,bounds.top,bounds.bottom)};
 n.lastFix={error,bearing,at:n.time,...(drift?{drift}:{}),...extra,paper};
 fixShip(n,point);
 return n.lastFix;
}
export const requiredSights=3;
export const canHandOff=n=>!n.ember&&(n.sights?.count||0)>=requiredSights;
export function trainNavigator(n){
 if(n.ember||canHandOff(n)||n.sights&&n.time-n.sights.at<30)return false;
 n.sights={count:(n.sights?.count||0)+1,at:n.time};
 return true;
}
export function beginSight(v){
 const n=v.n;
 if(n.ember)return '按 R 举起烬镜。两次读角用一张烬膜。';
 if(n.sight>0)return '航海士正在观测';
 const tower=inSight(n,poorVisibility(v.weather));
 if(!tower){
  const sky=skyPosition(n,n.fleet[0]);
  if(!skyIsClear(sky,v.weather))return hiddenSky(v.weather,sky);
 }
 if(!canHandOff(n))return '先亲手量完三次，再交给航海士。已量 '+(n.sights?.count||0)+' / '+requiredSights+'。';
 if(tower){n.sight=2.5;n.sightingLight=tower.number;return ''}
 n.sight=4;
 return '';
}
export function traverse(v,dt){
 const {n,lead}=v,position=n.plot;
 const step=(lead.speed-(lead.warpSpeed||0))*dt;
 position.x+=Math.cos(lead.h)*step;position.z+=Math.sin(lead.h)*step;
 position.miles+=Math.abs(step);
 position.afloat=(position.afloat??Math.max(0,n.time-dt-position.at))+(n.anchor==='up'?dt:0);
 // On the inner roads the two pier marks supply a new departure point.
 // Do not let an old error suddenly reappear on crossing the breakwater.
 if(shoreMarks(lead)){
  commitSurvey(n);
  position.x=position.fixX=lead.x;position.z=position.fixZ=lead.z;
  position.at=n.time;position.miles=position.afloat=0;
  delete position.battleAt;delete position.unlogged;
 }
 if(n.sight<=0)return;
 if(n.sightingLight!=null){
  if(!inSight(n,poorVisibility(v.weather),n.sightingLight)){
   n.sight=0;delete n.sightingLight;v.hail='灯塔被挡住了，暂时无法校位。';return;
  }
 }else{
  const sky=skyPosition(n,lead);
  if(!skyIsClear(sky,v.weather)){n.sight=0;v.hail=hiddenSky(v.weather,sky);return}
 }
 n.sight=Math.max(0,n.sight-dt);
 if(!n.sight){
  // A tower transit is a close visual fix. At sea an officer reports
  // tenths of a mile, never the ship's coordinates or a live offset.
  const light=n.sightingLight;
  if(light!=null)logSight(n,lead,{light,precision:60});
  else{
   const read=v=>Math.round(v/185.2)*185.2;
   logSight(n,{x:read(lead.x),z:read(lead.z)},{precision:240});
  }
  v.observed=true;
 }
}
// 150 sailing minutes per day. A point is optional so charts and drills
// can compare the same reference-meridian almanac at different ports.
export function skyPosition(n,point,bank=undefined){
 const at=point,t=seaTime(n),day=n.day||1;
 if(!point)return watchSky(t);
 const sky=watchSky(t,at);
 if(bank===undefined)bank=weatherField({cruise:n,day},n.time,at).bank;
 const air=sky.air=airColumn(t,at,windAt(day),bank);
 // The bright solar disc survives a thin bank longer than starlight.
 sky.depth=sky.altitude>0?skyDepth(air,sky):0;
 sky.masked=sky.depth>(sky.night?2.12:2.78);
 sky.star.masked=sky.night&&skyDepth(air,sky.star)>1.02;
 return sky;
}
export function rateLimit(v){
 const {n,lead:o}=v;
 if(n.split&&n.split.port!==n.split.starboard||Math.abs((o.portShaft||0)-(o.starboardShaft||0))>.16)return 1;
 if(n.time<v.closeUntil||n.report||n.job||v.forced!=null||v.threat||n.sight>0||n.signal||n.anchor!=='up'||v.slow)return 1;
 const limit=Math.min(weatherLimit(v),v.contact?.cap||256,v.inshore||256,o.warp>0?4:256);
 let nearest=Infinity;
 for(const ship of n.fleet)nearest=Math.min(nearest,clearanceAt(ship));
 const d=n.path[0]?dist(o,n.path[0]):Infinity;
 const hazard=Math.min(nearest,d);
 if(hazard<168||Math.abs(o.rudder||0)>.059)return Math.min(limit,4);
 if(hazard<450||Math.abs(o.rudder||0)>.016)return Math.min(limit,16);
 if(hazard<990||v.weather==='fog'||formationReport(n).worst>250)return Math.min(limit,64);
 if(hazard<1560||v.weather)return Math.min(limit,128);
 return limit;
}
