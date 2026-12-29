// A player following the cook's note can only see a bearing to the old
// lift in good light. Take the same unmodified fleet up to that point.
// Compare two helm orders from the very same log. No secret locator, idle
// steering bonus, invented line of sight or teleport into an anchorage.
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy,berths,sailTo,holdCourse,drive} from '../src/game/voyage.js';
import {headmarks} from '../src/game/world/cliffRelief.js';
import {visibleMark,liftBeaconVisible} from '../src/game/world/story.js';
import {keepDepartureTip} from '../src/game/bargeRumour.js';
import {mealSite} from '../src/game/mealSite.js';
import {serviceable,sightBarge,requestMeal} from '../src/game/shoreMeal.js';
import {fogAt,acknowledge} from '../src/game/lookout.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {D,angle,dist,direction,heading} from '../src/math.js';

const lit=process.argv.includes('--lit');
const lift=headmarks.find(m=>m.id==='lift'),r=x=>Math.round(x*10)/10;
function outward(day){
 const c=newCampaign({founder:{},lead:'kite',seed:42});
 Object.assign(c,{day,at:1,visited:[0,1]});
 const v=new Convoy(c),{lead,n}=v;
 assert(sailTo(n,berths[0]));
 const summary={day,cut:false,stripes:false,order:null};
 let last=null;
 while(n.time<15000&&v.forced==null){
  if(n.report)acknowledge(n);
  v.advance(.25,1);
  keepDepartureTip(c);
  if(n.legMiles<22000)continue;
  const bearing=direction(lead,lift),gap=dist(lead,lift);
  if(gap>7200){
   if(last||dist(lead,berths[0])<12000)break;
   continue;
  }
  const view={weather:v.weather,cloud:v.cloud,bearing};
  const cut=visibleMark(c,'cut',view),rim=visibleMark(c,'rim',view);
  const lamp=lit&&liftBeaconVisible(c,view);
  if(cut)summary.cut=true;
  if(rim)summary.stripes=true;
  const offset=Math.abs(angle(bearing-45*D))/D;
  if(offset<1){
   last??={seconds:r(n.time),awayM:Math.round(gap),weather:v.weather,ladder:cut,white:rim};
   if(lit)last.lamp=lamp;
   if(!cut&&!lamp)continue;
   last.ladder=cut;
   const raw=serialized(c);
   return {...summary,at:last,order:[0,352].map(h=>run(raw,h))};
  }
  if(last&&offset>2)break;
 }
 return {...summary,at:last};
}
function run(raw,bearing){
 const c=parseArchive(raw),v=new Convoy(c),{n,lead}=v;
 const t=n.time,log=n.plot.miles,wind=heading(v.wind),start=heading(lead.h);
 assert(holdCourse(n,(bearing-90)*D));
 assert.equal(drive(n,3),'');
 let min=Infinity,detected=null,outcome='turn back',near=null;
 while(n.time-t<2050){
  v.observed=v.foundRoad=false;v.hail=v.weatherNotice=v.forecast=v.discovery=null;
  if(n.report||v.forced!=null){outcome='report';break}
  v.advance(.25,1);
  if(n.impacts){outcome='impact';break}
  const miles=(n.plot.miles-log)/1852;
  min=Math.min(min,dist(lead,mealSite));
  if(!detected&&sightBarge(n,fogAt(c))){
   detected={seconds:r(n.time-t),logNm:r(miles),offM:Math.round(dist(lead,mealSite)),fog:fogAt(c)};
   if(!sailTo(n,{...mealSite,inSight:true})){outcome='unable to approach';break}
  }
  if(!detected&&v.bank&&v.bank.metres<150){outcome='shore ahead';break}
  if(!detected&&miles>5.8)break;
  if(detected&&serviceable(c)&&!n.job&&!n.mess?.packed){
   near=Math.round(dist(lead,mealSite));
   assert.equal(requestMeal(c),'');
  }
  if(n.mess?.packed){outcome='served';break}
 }
 return {bearing,start,wind,detected,outcome,near,closestM:Math.round(min),seconds:r(n.time-t),logNm:r((n.plot.miles-log)/1852),collisions:n.impacts};
}
const result=[];
for(let day=1;day<=12;day++){
 const q=outward(day);result.push(q);
 console.error(day,q.at?.seconds,q.order?.map(t=>t.outcome).join(' | ')||'no visual fix');
}
console.log(JSON.stringify(result,null,2));
