import {angle,D,PI,clamp,dist} from '../math.js';
import {radius} from './pilotage.js';
import {still} from './roadstead.js';
import {sailFactor,CLOSE_HAUL,windAngle} from './propulsion.js';
import {daylightLine} from './openingPassage.js';
import {observedLocally} from './chartPosition.js';

// The tabletop uses the same no-go zone and sail polar as the flagship.
// A player can try either side, but the second leg has to cross the wind.
export function tackTrial(boat={degrees:0},input=''){
 let {degrees,first=0,done=false}=boat;
 if(input==='tack'&&first)degrees=-first*Math.round(CLOSE_HAUL/D);
 else degrees=clamp(degrees+(input==='left'?-15:input==='right'?15:0),-75,75);
 const reaches=Math.abs(degrees*D)>=CLOSE_HAUL;
 if(reaches&&!first)first=Math.sign(degrees);
 if(reaches&&first&&Math.sign(degrees)!==first)done=true;
 return {degrees,first,done,drive:sailFactor(degrees*D,PI)};
}
export const firstBearing=angle(daylightLine+11*D);
export function offsetError(q){
 if(!q?.slip?.fisher)return 0;
 return Math.round(angle((q.slip.bearing??firstBearing)-q.slip.course-q.trim)/D);
}
export function learnPhase(c){
 const f=c.firstRun,n=c.cruise;
 if(!f||!n||!n.underway||c.battle||n.report)return '';
 if(f.crew!=='done'&&f.crew!=='away')return f.crew;
 if(f.crew==='done'||f.lesson==='done'||f.lesson==='skip')return '';
 return f.lesson;
}
export const anchorLesson=p=>['letter','sight','wind','weigh','sail','hail','post','place','hoist','reply'].includes(p);
export function suggestReentry(c){
 const f=c.firstRun,n=c.cruise;
 if(!f||!n||!n.underway||n.report||n.job||c.battle)return '';
 if(f.ship||c.trips||c.at!==0||!n.passage||n.fleet[0].drive!=='sail')return 'review';
 if(n.collected?.includes(0))return 'review';
 if(n.survey?.finds.includes(0))return 'lift';
 if(n.anchor!=='down'||n.legMiles||n.path.length||n.mark||n.route)return 'cruise';
 return n.hold==null?'letter':'wind';
}

// Keep guidance off a vessel in trouble. The helm and damage control
// always take priority, even when a save resumes on an earlier step.
export function safeToTeach(v){
 const {convoy:q,n}=v;
 return !v.drill&&!n.report&&!q.contact&&!q.threat&&!q.bank&&!q.obstructed&&!n.approach&&
   !v.photo&&!v.scope&&!v.waterWatch&&!v.panel&&!v.a.modal;
}

export function watchLesson(v){
 const {n,c,lead}=v,run=c.firstRun;
 if(!run||v.drill||n.report)return;
 const {lesson,crew}=run;
 if(crew!=='away'){
  if(crew==='done'||crew==='hail')return;
  const ship=c.watch.posts[run.ship];
  if(n.anchor!=='down'||!ship||ship.captain!=='maeve'||c.fleet[1]!==run.ship||c.fleet.length!==2||n.form==='custom')run.crew='done';
  else if(n.signal?.form==='custom')run.crew='reply';
  else if(crew==='reply')run.crew='hoist';
  return;
 }
 if(lesson==='done'||lesson==='skip')return;
 if(c.at!==0||c.trips||n.collected?.includes(0)||!n.passage||lead.drive!=='sail'){run.lesson='done';return}
 if(n.survey?.finds.includes(0)||n.job?.kind==='lift'){run.lesson='lift';return}
 if(n.path.length||n.approach||n.legMiles>10&&n.anchor==='down'||n.gear>0&&n.anchor==='up'){
  run.lesson='cruise';return;
 }
 if(lesson==='cruise'||lesson==='lift')return;
 if(n.anchor==='weigh'||n.anchor==='up'){run.lesson='sail';return}
 if(n.hold!=null&&['letter','sight'].includes(lesson))run.lesson='wind';
 else if(n.hold==null&&lesson==='sight'&&!v.instrument)run.lesson='letter';
 else if(v.instrument&&lesson==='letter')run.lesson='sight';
}

// Dropping canvas at the edge of the workboat's range leaves the player
// room to drift. A reefed starter still carries way after the sail comes in.
// Don't ask for a new sail order while the ship is still coasting in.
export function salvageStep(n,box){
 if(n.job?.kind==='lift')return 'working';
 if(box?.kind!=='cache')return '';
 const l=n.fleet[0],gap=dist(l,box)-radius(box);
 if(n.anchor==='drop'||n.anchor==='weigh'||n.anchor==='down'&&!still(n))return 'chain';
 if(n.anchor==='down')return gap<=0?'lift':'weigh';
 if(gap<=0){
  if(n.gear)return 'stop';
  return Math.abs(l.speed)<=1.65?'anchor':'coast';
 }
 if(!n.gear)return gap<25&&!still(n)?'coast':'ahead';
 return n.gear>1?'reef':'watch';
}

// A bearing hold tracks a compass angle, never a moving crate. The mate
// can judge a likely miss by eye only while this particular float is visible.
export function passByCrates(n,box,fog=false){
 if(box?.kind!=='cache'||!n.survey?.finds?.includes(box.id)||n.path.length||
    n.job||!observedLocally(n,box,fog))return '';
 const l=n.fleet[0],h=n.hold??l.h,x=box.x-l.x,z=box.z-l.z;
 if(x*Math.cos(h)+z*Math.sin(h)<=0)return 'past';
 const cross=z*Math.cos(h)-x*Math.sin(h);
 if(Math.abs(cross)<=radius(box)*.8)return 'alongside';
 return cross>0?'right':'left';
}

export const closeWind=v=>Math.abs(windAngle(v.lead.h,v.convoy.wind))<CLOSE_HAUL;
