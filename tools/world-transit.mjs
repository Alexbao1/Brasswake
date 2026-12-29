// Campaign-free benchmark of the same 1x convoy ticks as the live helm.
// Only the starting formation is placed. From then on, every metre is sailed.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {dist,direction,heading} from '../src/math.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy,sailTo,berths,bounds} from '../src/game/voyage.js';
import {open,within,clear,planCourse} from '../src/game/pilotage.js';
import {fixShip} from '../src/game/reckoning.js';
import {acknowledge} from '../src/game/lookout.js';
import {legInfo} from '../src/game/routes.js';
import {requestMeal} from '../src/game/shoreMeal.js';
import {mealSite} from '../src/game/mealSite.js';

const r2=x=>Math.round(x*100)/100;
const gate=(x,z)=>({x,z,kind:'mark'});
const west=gate(bounds.left+400,0),east=gate(bounds.right-400,-33100);
const north=gate(0,bounds.top+400),south=gate(18000,bounds.bottom-400);
export const courses={
 east:[west,east],west:[east,west],south:[north,south],north:[south,north],
 forge:[berths[0],berths[1]],home:[berths[1],berths[0]],
 coast:[berths[1],berths[0],['A2','lamp0']],
 lee:[berths[1],berths[0],['A2','lamp0','A3','westOfHome']]
};
export function benchmark(id,day=1){
 const [a,b,via=[]]=courses[id];
 const sites=via.length?JSON.parse(readFileSync(new URL('../qa/world/story-sites.json',import.meta.url),'utf8')):[];
 const stops=via.map(key=>{
  // A hand-set pencil point. A2 marks open water beside a real barge.
  const q=key==='westOfHome'?{x:-1600,z:-3400,name:'湾西水面'}:sites.find(site=>site.id===key);
  assert.ok(q&&open(q,40),'Invalid water waypoint '+key);
  return {...gate(q.x,q.z),name:q.name,site:key};
 });
 const calls=[];
 const c=newCampaign({lead:'kite',founder:{},seed:42});
 c.at=a.id??0;c.day=day;
 const v=new Convoy(c),{n,lead}=v;
 assert.equal(n.fleet.length,2);
 const edge=a.kind==='mark';
 const path=[];
 let legStart=a;
 for(const point of [...stops,b]){
  const leg=planCourse(legStart,point,edge?460:40);
  assert.ok(leg.length&&dist(leg.at(-1),point)<.01);
  path.push(...leg);legStart=point;
 }
 let p=a,planned=0;
 for(const q of path){
  assert.ok(within(q)&&clear(p,q,edge?460:40));
  planned+=dist(p,q);p=q;
 }
 assert.ok(dist(p,b)<.01);
 if(edge){
  Object.assign(lead,{x:a.x,z:a.z,h:direction(a,path[0])});
  for(let i=1;i<n.fleet.length;i++)Object.assign(n.fleet[i],v.station(i),{h:lead.h});
  for(const ship of n.fleet)assert.ok(open(ship,70)&&within(ship));
  fixShip(n);
 }
 const trade=edge?null:legInfo(c,a.id,b.id);
 assert.ok(sailTo(n,stops[0]??b),'No sailing route for '+id);
 const pilot=n.path.map(q=>[Math.round(q.x),Math.round(q.z)]);
 const step=.05,limit=14*3600,range=edge?90:100;
 const trace=[],reports=[],sightings={};
 let bad=0,adrift=0,alarm=0,peak=0,near=0,lastAdvance=0,best=Infinity,legs=n.path.length;
 let reason='timeout';
 for(let i=0;i<limit/step;i++){
  if(!stops.length&&dist(lead,b)<=range){reason='arrived';break}
  // Stop at A2, lower the anchor and wait for the launch. The other
  // points are passes. A supply order goes through the normal deck tick.
  const stop=stops[0],moored=stop?.site==='A2';
  const reached=stop&&dist(lead,stop)<=80&&(!moored||n.anchor==='down'&&Math.abs(lead.speed)<.25);
  if(reached&&moored&&!n.mess?.packed&&!n.job&&!n.report)assert.equal(requestMeal(c),'');
  if(reached&&(!moored||n.mess?.packed)){
   const at=stops.shift();
   const call={site:at.site,anchor:n.anchor,seconds:Math.round(n.time),distance:Math.round(dist(lead,at)),speedKn:r2(lead.speed*3.6/1.852)};
   if(moored){
    assert.equal(v.action?.kind,'barge');v.action=null;
    const quote=legInfo(c,a.id,b.id);
    assert.ok(quote.provisions>0&&trade.cost-quote.cost===quote.provisions);
    Object.assign(call,{news:n.mess.news,provisions:quote.provisions,bargeM:r2(dist(lead,mealSite))});
   }
   calls.push(call);
   assert.ok(sailTo(n,stops[0]??b),'Could not leave '+at.name);
   pilot.push(...n.path.map(q=>[Math.round(q.x),Math.round(q.z)]));
   best=Infinity;lastAdvance=n.time;
  }
  if(v.forced!=null){reason='intercepted';break}
  if(v.contact&&Number.isFinite(v.contact.nearest)){
   const {id,nearest,ship}=v.contact;
   const s=sightings[id]??={first:r2(n.time),closestM:Infinity};
   if(nearest<s.closestM)Object.assign(s,{closestM:r2(nearest),at:r2(n.time),ship});
   s.last=r2(n.time);
  }
  if(n.report){reports.push([n.report.id,Math.round(n.time)]);acknowledge(n)}
  const elapsed=v.advance(step,1);
  assert.ok(Math.abs(elapsed-step)<1e-7,'1× clock stopped or advanced twice');
  const gap=dist(lead,b);
  if(v.weather)bad+=elapsed;
  if(v.threat)alarm+=elapsed;
  if(v.inshore<256)near+=elapsed;
  if(i%20===0){
   const issue=v.formation;
   if(issue.out)adrift++;
   peak=Math.max(peak,issue.worst);
   // A long tack can move away from the final destination for an hour.
   // Measure progress towards the active waypoint, resetting after each leg.
   if(legs!==n.path.length){legs=n.path.length;best=Infinity;lastAdvance=n.time}
   const toMark=n.path[0]?dist(lead,n.path[0]):gap;
   if(toMark<best-8){best=toMark;lastAdvance=n.time}
   if(i%1200===0)trace.push([Math.round(n.time),Math.round(lead.x),Math.round(lead.z),Math.round(gap)]);
   if(n.time-lastAdvance>2400){reason='no progress for 40min';break}
  }
 }
 return {id,day,reason,ships:v.info.map(s=>s.name),rate:1,step,
  start:[a.x,a.z],finish:[b.x,b.z],radius:range,straightKm:r2(dist(a,b)/1000),bearing:heading(direction(a,b)),
  nominalKn:r2(v.cruise*3.6/1.852),clearRouteKm:r2(planned/1e3),stillHours:r2(planned/v.cruise/3600),
  pilot,calls,sailedKm:r2(n.legMiles/1e3),seconds:r2(n.time),hours:r2(n.time/3600),remainingM:Math.round(dist(lead,b)),
  madeGoodKn:r2((dist(a,b)-dist(lead,b))/1852*3600/n.time),weatherSeconds:Math.round(bad),inshoreSeconds:Math.round(near),
  stragglerSeconds:adrift,worstStationM:Math.round(peak),threatSeconds:Math.round(alarm),collisions:n.impacts,
  quote:trade&&{days:trade.days,tradeMiles:trade.miles},reports,sightings,intercept:v.forced,trace};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const names=process.argv.slice(2);
 const result=[];
 for(const name of names.length?names:Object.keys(courses)){
  const [id,day]=name.split('/');
  const sample=benchmark(id,Number(day||1));result.push(sample);
  console.error(name,sample.reason,sample.hours+' h',sample.sailedKm+' km',sample.remainingM+' m left',sample.collisions+' impacts');
 }
 console.log(JSON.stringify(result,null,2));
 if(result.some(q=>q.reason!=='arrived'&&q.reason!=='intercepted'))process.exitCode=1;
}
