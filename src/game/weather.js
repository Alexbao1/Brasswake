import {D,angle,clamp,dist,direction,xy,smooth} from '../math.js';
import {windAt} from './atlas.js';
import {berths} from './archipelago.js';
// Front ids are serialized. Later mainland charts must not renumber the
// original weather tracks just because one path now passes over a cape.
import {rockOpen as open} from './pilotage.js';

// The sea chart prints no weather circles. A cloud's azimuth and apparent
// width are calculated from the same travelling front that affects the helm.
export const fronts=[];
for(const a of berths)for(const b of berths)if(a.id<b.id){
 const fraction=.33+.057*((a.id*17+b.id*13)%7);
 const point=xy(a,dist(a,b)*fraction,0,direction(a,b));
 if(open(point,530))fronts.push({...point,id:fronts.length,a:a.id,b:b.id,r:1510+260*((a.id+b.id)%5)});
}
// A crossing of the prevailing wind before the long run of strong tide.
// The home roads, the fishing grounds and the whole first patrol stay clear.
fronts.push({x:18144,z:-10915,id:fronts.length,a:0,b:1,r:1880,outer:true});
export const phenomenon=(id,day)=>fronts[id]?.outer?'wind':['set','fog','wind'][(id+Math.floor(day/2))%3];
export const poorVisibility=w=>w==='fog'||w==='wind';
export const horizon=5000;
export function movingFront(zone,day,time){
 const kind=phenomenon(zone.id,day);
 if(kind==='set')return {x:zone.x,z:zone.z,r:zone.r,kind,id:zone.id};
 const t=time*.00137+zone.id*1.31+day*2.41;
 return {x:zone.x+480*Math.cos(t),z:zone.z+610*Math.sin(t*.96),r:zone.r+95*Math.sin(t*2.21),kind,id:zone.id};
}

// Pressure builds before the first drops and falls away on the clear
// side. The visible edge still decides rain, sightings and the lookout.
export const seaWind=(day,time,pressure)=>angle(windAt(day)+(pressure?pressure*(.65*Math.sin(time*.029)+.6):0));
const rainAt=range=>smooth((310-range)/650);
export function weatherField(c,time=c.cruise.time,origin=c.cruise.fleet[0]){
 return waterWeather(origin,time,c.day,c.cruise.exerciseFront,true);
}
// Captains need the local front, not the horizon, its bearing or a hail.
// Even in a large fleet only nearby candidates need a moving centre.
export function waterWeather(origin,time,day,exercise,observe=false){
 if(exercise){
  const range=dist(origin,exercise)-exercise.r;
  const pressure=exercise.kind==='wind'?rainAt(range):0;
  return {zone:range<=0?exercise:null,bank:observe?watchBank(origin,exercise,time,range,pressure):null,pressure,tide:false};
 }
 let zone=null,seen=null,nearest=horizon,pressure=0,tide=false;
 for(const source of fronts){
  const reach=source.r+(observe?horizon:310)+710;
  if(Math.abs(origin.x-source.x)>reach||Math.abs(origin.z-source.z)>reach)continue;
  const q=movingFront(source,day,time);
  const edge=dist(origin,q)-q.r;
  // An adjacent bank coming into view mustn't switch off the wind of
  // the bank we're already in. Overlapping gusts don't stack, either.
  if(q.kind==='wind'&&edge<310)pressure=Math.max(pressure,rainAt(edge));
  if(q.kind==='set'&&edge<=0)tide=true;
  if(edge<=0&&(!zone||zone.kind==='set'||q.kind==='wind'))zone=q;
  if(observe&&q.kind!=='set'&&(edge<nearest||zone===q&&q.kind==='wind')){
   seen=q;nearest=edge;
  }
 }
 if(observe&&zone&&zone.kind!=='set'&&zone!==seen){seen=zone;nearest=dist(origin,zone)-zone.r}
 return {zone,bank:seen?watchBank(origin,seen,time,nearest,pressure):null,pressure,tide};
}
function watchBank(o,b,time,range,pressure){
 const d=Math.max(1,b.r+range);
 const strength=rainAt(range);
 return {id:b.id,kind:b.kind,bearing:direction(o,b),spread:Math.asin(Math.min(1,b.r/d)),
  range,r:b.r,strength,pressure,time};
}
export const crossing=b=>b&&b.range>0&&b.range<horizon;
export function cloudCourse(ship,b,course,margin=350){
 if(!b)return null;
 const half=Math.asin(clamp((b.r+margin)/(b.range+b.r)));
 const difference=angle(b.bearing-course),offset=angle(b.bearing-ship.h);
 const near=b.range<=0;
 return {near,offset,half,difference,
  across:near||Math.abs(difference)<half,
  left:angle(b.bearing-half-4*D),right:angle(b.bearing+half+4*D)};
}
export const roundCourse=h=>angle(Math.round(h/D/5)*5*D);
const pressureAt=v=>v.cloud?.pressure??(v.cloud?.kind==='wind'||v.weather==='wind'?v.cloud?.strength??1:0);
const surge=time=>11+1.7*Math.sin(time*.33);
export function windStrength(v){
 return 7+pressureAt(v)*surge(v.n.time);
}
// One hail per approaching bank. Turning parallel and recrossing the
// same band never repeatedly drops a player's selected time scale.
export function advanceWeather(v){
 const {lead,n,c}=v;
 const field=weatherField(c),{zone,bank}=field;
 v.weather=zone?.kind||'';
 v.cloud=bank;
 const course=n.hold??(Math.abs(lead.speed)>1?Math.atan2(lead.vz,lead.vx):lead.h);
 const watch=bank&&cloudCourse(lead,bank,course);
 if(crossing(bank)&&bank.range<=3650&&watch.across&&!n.fronts.includes(bank.id)&&
    !n.forewarned?.includes(bank.id)&&n.anchor==='up'&&!n.job){
  (n.forewarned??=[]).push(bank.id);
  v.forecast=bank.kind;
 }
 if(zone&&!n.fronts.includes(zone.id)){
  n.fronts.push(zone.id);v.weatherNotice=v.weather;
 }
 return field;
}
export function weatherLimit(v){
 if(v.weather==='wind')return 16;
 if(v.weather==='fog')return 32;
 const b=v.cloud;
 if(!crossing(b)||b.range>3500)return 256;
 const h=v.n.hold??v.lead.h;
 if(!cloudCourse(v.lead,b,h).across)return 256;
 return b.range<650?16:b.range<1600?32:64;
}

// Keep the same steering and rig inertia as in clear weather. Gusts
// add a temporary helm load rather than teleporting or damaging the ship.
export function heavyWeather(v,ship,hull,order,rain=pressureAt(v)){
 if(!rain||order.anchor||order.lock)return;
 const pressure=rain*surge(v.n.time)/11;
 const gust=Math.sin(v.n.time*.37+ship.x*.002+ship.z*.001);
 const across=Math.sin((order.wind??v.wind)-ship.h);
 const cloth=hull.drive==='sail';
 // Captains shorten sail progressively. A manual helm, even with a
 // compass hold, keeps the requested cloth and accepts the extra load.
 if(cloth&&(v.n.path.length||v.lead&&ship!==v.lead)&&order.speed>0){
  order.speed=Math.min(order.speed,hull.speed*(1-.35*rain));
 }
 const load=cloth?clamp(((ship.canvas||0)-.54)/.44):.15;
 order.seaForce=pressure*(.12+(cloth?.67:.22)*load);
 const helm=order.helm||0;
 const relief=cloth?Math.max(0,ship.sheet||0):0;
 // A gust heels the hull and tends to round it up into the wind.
 // Easing the after sail relieves the sustained pull, not every wave.
 const windward=-across*(.08+.25*load)*(1-.535*relief)+gust*(.05+.18*load);
 if(relief)order.seaForce*=1-.17*relief;
 order.helm=clamp(helm+pressure*windward*(1-Math.min(.65,Math.abs(helm)*.62)),-1,1);
}
