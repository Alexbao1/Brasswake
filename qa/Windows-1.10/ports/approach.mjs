// A repeatable last-leg trial. No auto-steer to a hidden coordinate.
// On the basic run the helm only receives a rounded bearing to the lamp.
// A separate paper-chart run adds the printed offset to a rounded observation.
import assert from 'node:assert/strict';
import {clear,open,within} from '../../../src/game/pilotage.js';
import {D,dist,angle,xy} from '../../../src/math.js';
import {startCareer} from '../../../src/game/campaign.js';
import {Convoy,holdCourse,drive,brake,toggleAnchor} from '../../../src/game/voyage.js';
import {roadsteads} from '../../../src/game/world/roadsteads.js';
import {supplyAt,takeFilms,sightSupply} from '../../../src/game/roadsteadCall.js';
import {instruments,sightLine} from '../../../src/game/sextant.js';
import {expose} from '../../../src/game/emberLens.js';
import {starMenu,reading,doublePrint} from '../../../src/game/skyLines.js';
import {serialized,parseArchive} from '../../../src/ui/archive.js';
import {seaWind,waterWeather} from '../../../src/game/weather.js';

const reach=process.argv.includes('--reach');
const cadence=reach&&!process.argv.includes('--half-minute')?60:30;
const paper=reach&&process.argv.includes('--chart');
// Printed light-to-anchor vector read to 50 m. Invert the angular height
// using the in-game drum precision and round the resulting range to 10 m.
// No reference to the vessel position or its error is available to this rule.
function aiming(s,lamp,correct){
 const degrees=Math.round(lamp.bearing/D);
 if(!paper||!correct)return degrees;
 const printed=d=>Math.round(d/50)*50;
 const alt=lamp.altitude/D,index=Math.round(alt*10)/10;
 const distance=10*Math.round(lamp.height/Math.tan((alt+.18*(index-alt))*D)/10);
 const dx=distance*Math.cos(degrees*D)+printed(s.x-s.lamp.x);
 const dz=distance*Math.sin(degrees*D)+printed(s.z-s.lamp.z);
 return Math.round(Math.atan2(dz,dx)/D);
}
function boat(s){
 const c=startCareer({lead:'freight',seed:47,bonus:true,emberKit:true});
 c.firstRun.lesson='skip';
 const {n}=new Convoy(c),u=n.fleet[0],h=s.h;
 let distance=reach?Math.min(4800,s.range-780):530;
 let start=xy(s,distance,0,h);
 while(!within(start)||!open(start,100)||!clear(start,s,100)){
  distance-=200;assert.ok(distance>=530,s.name+' blocked');
  start=xy(s,distance,0,h);
 }
 Object.assign(u,{x:start.x,z:start.z,h:angle(h+Math.PI),anchored:true,speed:0});
 Object.assign(n,{anchor:'down',gear:0,lines:false,cleared:true,guide:false});
 // A short, fair-weather reach rather than an upwind tacking trial.
 const day=Array.from({length:60},(_,i)=>i+1).find(d=>{
  const near=Math.abs(angle(seaWind(d,0,0)-u.h))/D;
  return near>50&&near<95&&[0,100,200,300].every(t=>!waterWeather(u,t,d)?.zone);
 });
 assert.ok(day,s.name+' needs a fair wind');
 c.day=day;n.wind=seaWind(day,n.time,0);
 for(let i=0;i<3;i++){
  const a=starMenu(n,'fair',null)[0],b=starMenu(n,'fair',null,a)[0];
  assert.ok(expose(n.ember,doublePrint(n,reading(a,a.altitude/D),reading(b,b.altitude/D))));
  n.time++;
 }
 assert.equal(n.ember.left,0);
 return new Convoy(c);
}
function sail(s,correct){
 const v=boat(s),{n,c,lead:l}=v,from={...l};
 assert.equal(sightSupply(v),s,s.id);
 assert.equal(toggleAnchor(n),'');
 let elapsed=0,at=null,anchor=null,first=null,turns=0,last=null,why='';
 const dt=reach ? .25 : .1;
 let minLamp=Infinity;
 for(let tick=0;tick<(reach?7200:3600);tick++){
  if(v.forced!=null||n.report||v.contact||v.threat){why='encounter';break}
  if(n.anchor==='up'&&at==null){
   if(!n.gear)assert.equal(drive(n,reach?2:1),'');
   if(last==null||correct&&tick%Math.round(cadence/dt)===0){
    const kind=instruments(n,v.weather).find(k=>k==='lamp:'+s.id||s.id==='r33'&&k==='lamp5');
    const lamp=kind&&sightLine(n,v.weather,kind);
    if(!lamp){why='no bearing';break}
    const heading=aiming(s,lamp,correct);
    first??=heading;
    if(heading!==last){holdCourse(n,heading*D);last=heading;turns++}
   }
   if(supplyAt(n)===s){at=elapsed;brake(n)}
   // In the long runs stop a failed attempt before going into the rocks.
   // Never change heading based on the measured clearance.
   if(reach&&tick%4===0){
    const range=dist(l,s.lamp);
    if(at==null&&(range<425||range>minLamp+100)){why='passed or too close to rocks';break}
    minLamp=Math.min(minLamp,range);
   }
  }
  if(at!=null&&n.anchor==='up'&&l.speed<=1.6){assert.equal(toggleAnchor(n),'');anchor=elapsed}
  if(anchor!=null&&n.anchor==='down'&&Math.abs(l.speed)<.25)break;
  v.step(dt);elapsed=(tick+1)*dt;
  if(n.impacts){why='impact';break}
 }
 const arrival=takeFilms(v,s.id);
 let duplicate;
 if(!arrival.error){
  const q=new Convoy(parseArchive(serialized(c)));
  assert.equal(q.n.ember.left,3);
  assert.equal(q.n.ember.prints.length,3);
  assert.equal(q.n.ember.call,s.id);
  duplicate=takeFilms(q,s.id).error;
  assert.equal(duplicate,'已靠泊');
 }
 return {id:s.id,port:s.name,start:Math.round(dist(from,s)),day:c.day,correct,chart:paper&&correct,every:correct?cadence:0,first,orders:turns,elapsed,brake:at,anchor,offset:Math.round(dist(l,s)),radius:s.reach,
  moved:Math.round(dist(l,from)),impacts:n.impacts,reason:why||arrival.error||'',filled:arrival.count||0,duplicate};
}
const trials=roadsteads.flatMap(s=>[sail(s,false),sail(s,true)]);
console.log(JSON.stringify(trials,null,1));
assert.equal(trials.length,24);
assert.ok(trials.every(r=>!r.impacts&&r.moved>300));
for(const r of trials){
 if(!reach||r.chart)assert.equal(r.filled,3,r.port);
 if(r.filled)assert.ok(r.offset<=r.radius&&r.anchor!=null&&r.brake!=null&&r.duplicate==='已靠泊');
}
