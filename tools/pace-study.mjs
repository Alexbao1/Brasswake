// One mixed convoy at several telegraph settings. Both the observation
// and the error are reported. Only the observation exists on the dial.
import {pathToFileURL} from 'node:url';
import {D,angle} from '../src/math.js';
import {newCampaign,validateState} from '../src/game/campaign.js';
import {reconcileWatch,assignCaptain} from '../src/game/captains.js';
import {addShip} from '../src/game/company.js';
import {Convoy,holdCourse,drive} from '../src/game/voyage.js';
import {fixShip} from '../src/game/reckoning.js';
import {setPace,paceReading} from '../src/game/cruisePace.js';

const dp=x=>Math.round(x*100)/100;
export function range(type='swift',wing='freight',heading=.06,start={x:-57000,z:-77555}){
 const c=newCampaign({lead:'kite',founder:{},seed:4105});
 if(type!=='sail')c.fleet[0]=addShip(c,type,'试船',{join:false}).id;
 if(wing)c.fleet[1]=addShip(c,wing,'同行',{join:false}).id;
 reconcileWatch(c,1);
 const err=assignCaptain(c,c.fleet[1],'maeve','guard',1);
 if(err)throw Error(err);
 const v=new Convoy(c),{n,lead}=v;
 Object.assign(n,{time:440,anchor:'up',lines:false,guide:false});
 Object.assign(lead,start,{h:heading});
 n.fleet.forEach((o,i)=>Object.assign(o,i?v.station(i):{},{h:heading,anchored:false,speed:6,gear:1,shaft:6,canvas:1}));
 fixShip(n);drive(n,1);holdCourse(n,heading);validateState(c);
 return v;
}
function order(n,pct){
 if(pct===68)drive(n,2);
 else if(!setPace(n,pct))throw Error('调速失败');
}
export function leg(v,seconds=600){
 const {n}=v,mark=paceReading(v).limit,start=n.plot.miles;
 let max=0,out=0;
 for(let i=0;i<Math.round(seconds/.15);i++){
  if(v.tick(.15,0)||n.impacts||n.report||v.forced!=null||v.weather)throw Error('试航被打断');
  const q=v.formation;max=Math.max(max,q.worst);if(q.out)out++;
 }
 return {request:paceReading(v).setting,estimate:mark,endEstimate:paceReading(v).limit,
  log:dp(n.plot.miles-start),endGap:dp(v.formation.worst),peakGap:dp(max),
  outSeconds:dp(out*.15),impacts:n.impacts};
}
export function trade(type,pct){
 const v=range(type);order(v.n,pct);return leg(v);
}
// A sailing escort can keep up on a reach and lose ground on the next
// leg. The engine order does not follow the changing needle by itself.
export function mixed(turnOrder,recover=null){
 const v=range('ray',null,Math.PI/4,{x:-34000,z:-52000}),{n}=v;
 order(n,80);const across=leg(v,150);
 holdCourse(n,angle(v.wind+Math.PI-57*D));
 if(turnOrder!=null)order(n,turnOrder);
 const turn=leg(v,45);
 if(recover!=null)order(n,recover);
 const close=leg(v,255);
 return {turnOrder,recover,across,turn,close};
}
export function comparePace(){
 const powered=['swift','ray','kite','winch','gyro'];
 return {units:'s, metres through water, % of current capacity, metres from formation station',
  conditions:'day 1, seed 4105, t=440 s, first course .06 rad, start 6 m/s, step .15 s, clear, compass hold, empty holds',
  escort:'freight',runs:powered.map(type=>{
   const v=range(type);
   return {type,drive:v.lead.drive,rated:v.info.map(s=>dp(s.speed)),
    pressure:[20,25,30,35,40,45,50,55,60,65,68,70,75,80,85,90,95,100].map(pct=>trade(type,pct))};
  }),changeOfWind:{escort:'swift under sail',heading:'90 to 57 degrees off the wind',cases:[null,75,70,65,60].map(q=>mixed(q)).concat(mixed(60,75))}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log(JSON.stringify(comparePace(),null,2));
}
