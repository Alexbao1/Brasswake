// Sail back from Red Furnace on the standard port route. When the ship's
// *paper* position approaches the west passage, estimate the course using
// the cook's pencilled area. The true hull is only used as a range check
// after the normal sighting and to measure the outcome for the report.
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy,berths,sailTo,holdCourse,drive,changeTack} from '../src/game/voyage.js';
import {mealSite} from '../src/game/mealSite.js';
import {bargeSearch,keepDepartureTip} from '../src/game/bargeRumour.js';
import {serviceable,sightBarge,requestMeal} from '../src/game/shoreMeal.js';
import {windAngle} from '../src/game/propulsion.js';
import {paperLog} from '../src/game/paperLog.js';
import {beginSight} from '../src/game/reckoning.js';
import {fogAt} from '../src/game/lookout.js';
import {D,angle,dist,direction,heading} from '../src/math.js';
const r=n=>Math.round(n*10)/10;
const leadType=process.argv.find(a=>a.startsWith('--lead='))?.slice(7)||'kite';
const noAvoid=process.argv.includes('--no-avoid');
const careful=process.argv.includes('--coast-watch');
const patient=careful||process.argv.includes('--patient');
const fast=process.argv.includes('--accelerate');
// Alternative reading schedule, not altered physics. Compare at 1x first.
// A fast run counts nominal 30 Hz input frames, not measured wall time.
function run(day){
 const c=newCampaign({founder:{},lead:leadType,seed:42});
 Object.assign(c,{day,at:1,visited:[0,1]});
 const v=new Convoy(c),{lead,n}=v;
 assert(sailTo(n,berths[0]));
 const actions=[],fixes=[],result={day,ship:v.info[0].name,actions,fixes};
 let frames=0,normalUntil=0;
 if(patient)result.watch=careful?'coast-watch':'patient';
 let note,t=0,change=0,read=-1,best=Infinity,aim,seen=false;
 let closest=Infinity,detour=0;
 const update=()=>{
  if(v.observed&&fixes.length)fixes.at(-1).fixed=true;
  v.observed=v.foundRoad=false;v.hail=v.weatherNotice=v.forecast=v.discovery=null;
 };
 while(n.time<15800&&v.forced==null){
  if(n.report){result.outcome='reported';break}
  if(fast){
   // After a warning or a change of orders, leave two real seconds at
   // normal speed. In sight request 16x at most. The regular convoy
   // restrictions on tacks, anchor work, squalls and fog still apply.
   const ratio=frames<normalUntil?1:seen?16:t?64:256;
   v.advance(1/30,ratio);frames++;
   if(v.forecast||v.discovery||v.foundRoad||v.weatherNotice||v.alert)normalUntil=frames+60;
  }else v.advance(.25,1);
  update();
  if(!note&&keepDepartureTip(c)){
   note=bargeSearch(c);
   assert(note);
  }
  if(!note)continue;
  if(n.impacts){result.outcome='impact';break}
  if(seen){
   if(serviceable(c)&&!n.job&&!n.mess?.packed)assert.equal(requestMeal(c),'');
   if(n.mess?.packed){result.outcome='served';result.atAnchorM=Math.round(dist(lead,mealSite));break}
   if(n.time-result.seenAt>900){result.outcome='approach stalled';break}
   continue;
  }
  if(sightBarge(n,fogAt(c))){
   seen=true;
   if(fast){result.toSightingSec=r(frames/30);normalUntil=frames+60}
   result.seenAt=r(n.time);result.sightGap=Math.round(dist(lead,mealSite));
   assert(sailTo(n,{...mealSite,inSight:true}));n.route=mealSite.key;n.mark=null;continue;
  }
  if(n.time<read)continue;
  read=n.time+5;
  const estimate=paperLog(n),p=estimate.center,d=dist(p,note.gate);
  // A coarse search radius is a poor guide near rocks. On entering
  // three miles of the pencilled area, use the error ring and ask for
  // an earlier fix if the previous attempt was blocked by cloud.
  const inshore=careful&&dist(p,note.center)<3*1852;
  const retry=inshore&&estimate.radius>900&&!fixes.at(-1)?.fixed;
  if(!t&&d>7200)continue;
  if(!n.sight&&(!fixes.length||n.time-fixes.at(-1).time>(retry?125:patient?600:360))){
   const error=beginSight(v);
   fixes.push({time:Math.round(n.time),asked:error||'yes'});
   if(!error)continue;
  }
  if(!t){
   if(d<best)best=d;
   if(d>950&&d<best+270)continue;
   t=n.time;
   if(fast)result.toTurnSec=r(frames/30);
   result.turnAt=r(t);result.gateGapM=Math.round(d);
   result.wind=heading(v.wind);
   assert.equal(drive(n,3),'');
  }
  closest=Math.min(closest,dist(lead,mealSite));
  if(v.bank&&v.bank.metres<130) {result.hazard={...v.bank};result.outcome='obstacle ahead';break}
  // Respond to the spoken relative bearing just as a helmsman can.
  // Do not inspect the reef coordinates, the barge or the pilot route.
  if(!noAvoid&&v.bank&&n.time>=detour){
   const away=v.bank.side.startsWith('右')?-1:1;
   const h=angle(lead.h+away*48*D);
   assert.equal(drive(n,2),'');
   const tack=Math.abs(windAngle(h,v.wind))<53*D&&Math.sign(windAngle(lead.h,v.wind))===-away;
   if(tack)assert.equal(changeTack(v),'');else assert(holdCourse(n,h));
   actions.push([Math.round(n.time-t),tack?'避让换舷 K':'避让',heading(n.hold),v.bank.side+v.bank.kind,v.bank.metres]);
   detour=change=n.time+105;aim=null;normalUntil=frames+60;continue;
  }
  if(detour&&n.time>=detour){assert.equal(drive(n,3),'');detour=0}
  if(n.time-t>3100){result.outcome='lost';break}
  // Match a human reading a pencilled ruler, not a controller that
  // applies a new heading every frame. Give a tack time to draw.
  if(n.time<change)continue;
  const h=direction(p,note.center),err=windAngle(h,v.wind);
  const pinched=Math.abs(err)<51*D;
  let side=Math.sign(err)||-1;
  if(pinched){
   if(aim?.side&&Math.abs(err)<33*D)side=aim.side;
   if(Math.abs(angle(v.wind-Math.PI/2))<20*D){
    // In a northerly keep west of the cliff. Between the lamp and
    // the passage, the chart leaves room on the eastern shoulder.
    if(p.x>note.center.x+740)side=-1;
    if(p.x<note.center.x-1350)side=1;
   }
  }
  const next=pinched?angle(v.wind+Math.PI+side*57*D):Math.round(h/(2*D))*2*D;
  if(aim&&Math.abs(angle(next-aim.h))<(patient&&!inshore?16:8)*D)continue;
  let key='定向';
  const opposite=side*Math.sign(windAngle(lead.h,v.wind))<0;
  if(pinched&&opposite){assert.equal(changeTack(v),'');key='K'}
  else{
   assert(holdCourse(n,next));
   n.route='';n.mark={x:p.x+2400*Math.cos(next),z:p.z+2400*Math.sin(next)};
  }
  aim={side:pinched?side:0,h:n.hold};change=n.time+(patient&&!inshore?185:85);normalUntil=frames+60;
  actions.push([Math.round(n.time-t),key,heading(n.hold),Math.round(p.x),Math.round(p.z)]);
 }
 if(fast)result.frameSec=r(frames/30);
 return {...result,outcome:result.outcome||'no turn',seconds:r(n.time),beforeSightingM:r(closest),collisions:n.impacts};
}
const days=process.argv.slice(2).filter(s=>!s.startsWith('--')).map(Number);
const rows=[];
for(const day of days.length?days:Array.from({length:12},(_,i)=>i+1)){
 const q=run(day);rows.push(q);
 console.error(day,q.outcome,q.wind,q.actions.length,q.atAnchorM??q.beforeSightingM);
}
console.log(JSON.stringify(rows,null,2));
