// Batch rehearsal at the actual handovers. The policies below are only
// comparisons, not part of the game's helm, route planner or indicators.
import {pathToFileURL} from 'node:url';
import {angle,clamp,D,xy} from '../src/math.js';
import {makePilotDrill,trialBoats} from '../src/game/pilotDrill.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy,launchFleet,brake,toggleAnchor,holdCourse} from '../src/game/voyage.js';
import {approachPier,requestLines} from '../src/game/roadstead.js';
import {coastRun} from '../src/game/maneuver.js';
import {hullResponse} from '../src/game/shipSize.js';
import {readBerth} from '../src/game/leadingLine.js';
import {fronts} from '../src/game/weather.js';
import {shores} from '../src/game/archipelago.js';

const round=value=>Math.round(100*value)/100;
export function portOwner(){
 const c=newCampaign({lead:'swift',founder:{},seed:4105});
 launchFleet(c);c.cruise.underway=false;
 return c;
}
export function berthTrial(owner,plant,mode,rain=false){
 const t=makePilotDrill(owner,plant),v=new Convoy(t);
 const {n,info,lead}=v,now=n.time,pulse=1.25*hullResponse(info[0]);
 const read=()=>approachPier(t,t.at,info[0]);
 if(rain)n.exerciseFront={...xy(lead,410,0,lead.h+.22),id:fronts.length-1,r:1850,kind:'wind',stage:'rain'};
 let taps=0;
 if(mode==='compass')holdCourse(n,lead.h);
 for(let i=0;i<112;i++){
  const q=read();if(q.x>=-coastRun(info[0],lead.speed,lead.shaft).distance)break;
  const drift=(mode==='trend'||mode==='compass')?readBerth(v,q)?.drift||0:0;
  // Only local marks, speed through water and successive visual ranges.
  // None of the policies reads the world's wind, tide or current vector.
  const desired=q.facing+Math.atan2(6-q.gap,Math.max(60,-q.x))-
   Math.asin(clamp(drift/Math.max(2.2,lead.speed),-.24,.24));
  if(mode==='compass'){
   const turn=angle(desired-n.hold);
   if(Math.abs(turn)>2.5*D){holdCourse(n,n.hold+Math.sign(turn)*5*D);taps++}
  }else if(mode!=='coast'){
   const turn=angle(desired-lead.h);
   if(Math.abs(turn)>1.4*D){v.step(pulse,Math.sign(turn));taps++}
  }
  v.step(2.4);
 }
 brake(n);
 for(let i=0;i<720&&lead.speed>=1.4;i++)v.step(.1);
 const anchorError=toggleAnchor(n);v.step(4);
 const lineError=requestLines(t,t.at);v.step(5);
 const q=read();
 return {port:t.at,plant,mode,rain,taps,clean:!anchorError&&!lineError&&!!n.lines&&!n.impacts,
  seconds:round(n.time-now),gap:round(q.gap),x:round(q.x),deg:round(q.along/D),impacts:n.impacts};
}
export function berthOverview(time=750){
 const owner=portOwner(),rows=[],summary=[];
 owner.cruise.time=time;
 for(const rain of [false,true])for(const mode of ['coast','gap','trend','compass']){
  const group=[];
  for(const {port} of shores)for(const plant of Object.keys(trialBoats)){
   owner.at=port;
   group.push(berthTrial(owner,plant,mode,rain));
  }
  const counts=group.map(r=>r.taps).sort((a,b)=>a-b),half=Math.floor(counts.length/2);
  summary.push({rain,mode,count:group.length,clean:group.filter(q=>q.clean).length,
   median:(counts[half]+counts[half-1])/2,max:counts.at(-1)});
  rows.push(...group);
 }
 return {day:owner.day,time,summary,rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log(JSON.stringify(berthOverview(Number(process.argv[2]??750)),null,2));
}
