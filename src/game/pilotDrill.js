// Rehearse a handover without advancing the shipowner's campaign. Only
// initial conditions are supplied here. Convoy drives the entire exercise.
import {angle,direction,D} from '../math.js';
import {coastRun} from './maneuver.js';
import {gearFor,gearFraction} from '../sim/navalMotion.js';
import {shores,globalPoint,QUAY_EDGE} from './archipelago.js';
import {skyAt} from './atlas.js';
import {addShip,group} from './company.js';
import {newCampaign} from './campaign.js';
import {stats} from './hulls.js';
import {caches,raiders} from './pilotage.js';
import {Convoy} from './voyage.js';
import {limitingVelocity} from './pilot.js';
import {sailFactor,commandName,helmKeys} from './propulsion.js';
import {crossCurrent} from './shiphandling.js';
import {fixShip} from './reckoning.js';
import {approachPier} from './roadstead.js';

// The loan boats share one light escort, an empty hold and the same
// departure clock. Their registration, log and discoveries live only in
// this throw-away company. A regular rehearsal uses the owner's real fit.
export const trialBoats={
 sail:{type:'kite',title:'鸢尾型 · 纯帆',tip:'P 调后帆，留意船头偏转。'},
 paddle:{type:'swift',title:'雨燕型 · 明轮',tip:'X 停轮，再按 2、3 回转。'},
 twin:{type:'kite',title:'鸢尾型 · 双轴',tip:'1 / 2 左车　3 / 4 右车'},
 screw:{type:'freight',title:'驮鲸型 · 单桨',tip:'低速打舵，短暂进车。'},
 living:{type:'ray',title:'飞鳐型 · 鳍尾',tip:'X 收力，趁余速打舵展鳍。'},
 vector:{type:'gyro',title:'陀螺型 · 全向',tip:'Shift + A / D 横移靠岸。'}
};
function loanFleet(c,drive){
 const loan=newCampaign({company:c.company,founder:{},lead:'kite',seed:711});
 loan.at=c.at;loan.day=c.day;
 if(c.at!==0)loan.visited.push(c.at);
 if(drive!=='sail'){
  const boat=addShip(loan,trialBoats[drive].type,'本港试船',{join:false});
  loan.fleet[0]=boat.id;
 }
 // A fresh exercise gets its local daylight below. If a sea clock
 // exists, prime the practice convoy with that same departure instant.
 if(c.cruise)loan.cruise={v:2,underway:false,time:c.cruise.time,form:'screen',
  collected:[],respite:{},won:[],guide:false,sailed:0};
 return loan;
}
export function makePilotDrill(c,drive=true){
 const practice=Object.hasOwn(trialBoats,drive)?loanFleet(c,drive):structuredClone(c);
 const port=practice.at,land=shores[port];
 if(!land||!practice.fleet?.length)throw new Error('请先选好练习港与旗舰');
 practice.battle=null;practice.encounter=null;
 // Let the normal departure code refresh the hull list and the saved
 // station board, including a just-changed flagship or a legacy save.
 if(practice.cruise)practice.cruise.underway=false;
 delete practice.openingLetter;
 if(practice.cruise)delete practice.cruise.passage;
 const convoy=new Convoy(practice),{n,lead,info,wind}=convoy;
 if(!c.cruise){
  // Pre-voyage saves only have a sky preset. Match its daylight where
  // available, using the 07:30 epoch and 375 s/hour of skyPosition.
  const sky=skyAt(c.day,port);
  const hour=sky==='sunset'?17.5:sky==='dusk'?18.1:sky==='fair'?12:7.5;
  n.time=(hour-7.5)*375;
 }
 Object.assign(n,{
  approach:{port,side:-1,stage:'helm',time:n.time},route:'p'+port,
  gear:1,anchor:'up',lines:false,tiedAt:null,guide:false,viewMode:'chart',
  // No salvage or patrols in this copy. The career clock stays at this day.
  collected:caches.map(p=>p.id),cacheRest:{},pursuit:{},
  respite:Object.fromEntries(raiders.map(p=>[p.id,practice.day+1]))
 });
 // The centre of the two leading lights and the same six-metre target
 // gap shown by the helmsman's guide. Currents remain the pilot's problem.
 const start=globalPoint(land,-420,land.r+82);
 const aim=globalPoint(land,0,land.r+QUAY_EDGE+info[0].beam*.5+6);
 Object.assign(lead,start,{h:direction(start,aim)});
 const current=crossCurrent(lead,n.time,wind);
 for(const [i,u] of n.fleet.entries()){
  // The regular inshore station rules keep escorts outside the quay.
  if(i)Object.assign(u,convoy.station(i));
  const s=info[i];
  u.anchored=false;
  const fraction=gearFraction(n.gear);
  let speed;
  if(s.drive==='sail'){
   // The reefed area and actual speed through water are different.
   // At the pilot lights the harbour launch can tow a becalmed ship.
   u.gear=n.gear;u.canvas=fraction;
   const order=s.speed*fraction;
   speed=Math.max(Math.min(order,2.5),order*sailFactor(u.h,wind));
   if(i)speed=Math.min(lead.speed,speed);
  }else{
   u.canvas=fraction*1.18;
   const cap=limitingVelocity(convoy,i);
   speed=i?Math.min(lead.speed,cap):cap*fraction;
   u.gear=i?gearFor(speed/s.speed):n.gear;
   u.canvas=Math.min(1,speed/s.speed*1.18);
  }
  u.speed=u.shaft=speed;
  u.vx=speed*Math.cos(u.h)+current.x;
  u.vz=speed*Math.sin(u.h)+current.z;
 }
 fixShip(n);
 return practice;
}

export function drillFeedback(practice){
 const n=practice.cruise,port=practice.at;
 const ship=stats(group(practice)[0]);
 const low='保持'+commandName(ship.drive,1),{stop}=helmKeys(ship.drive);
 const q=approachPier(practice,port,ship),lead=n.fleet[0];
 const tied=q.tie&&n.lines;
 const title=tied?(n.impacts?'双缆带妥 · 有擦碰':'双缆带妥 · 平稳靠泊'):
  q.moorable?'外锚地停妥 · 未系缆':'尚未完成靠泊';
 const distance=Math.abs(q.x),angleOff=q.along/D;
 const reading='偏离中线 '+distance.toFixed(1)+' 米 · '+q.side+'离岸 '+Math.max(0,q.gap).toFixed(1)+
  ' 米 · 夹角 '+angleOff.toFixed(1)+'° · 碰撞 '+n.impacts+' 次。';
 const remaining=-q.x*Math.cos(q.facing-shores[port].yaw);
 const glide=lead.speed>.25?Math.round(coastRun(ship,lead.speed,lead.shaft).distance):0;
 let hint;
 if(tied){
  if(n.impacts)hint=n.lastImpact?.kind==='船队擦撞'?'提前减速，转向前等僚舰跟上。':'靠近护舷前收小舵角，留出滑行距离。';
  else hint=distance>5?'下次试把中线偏差缩到 5 米内。':'船身顺岸，停在黄标中央。';
 }else if(n.anchor==='up'&&remaining>0&&remaining<=glide+6&&angleOff<=15&&q.gap>=-.6&&q.gap<=14&&glide>8){
  hint=(n.gear?'现在按 X '+stop+'。':'')+'还会滑约 '+glide+' 米。船进黄标，慢到 3.2 节以下再按 Z 抛锚。';
 }else if(q.safe){
  if(n.job?.kind==='lines')hint='水手正在收缆，等尾缆带妥。';
  else if(q.tie)hint='已经停进黄标，按 F 带缆才算完成。';
  else if(n.anchor==='drop'||n.anchor==='down')hint='等锚抓底、船停稳，再按 F 带缆。';
  else hint='已对正黄标，按 X '+stop+'，降至 3.2 节以下按 Z 抛锚。';
 }else if(angleOff>15){
  hint='船身未平行。'+low+'，向'+(angle(q.facing-lead.h)>0?'右':'左')+'修舵，把夹角收至 15° 内。';
 }else if(q.gap>14)hint='离岸偏远。'+low+'，向'+q.side+'靠近，进入 14 米内及时回正。';
 else if(q.gap<-.6)hint='靠得太近。下次提前回正，给护舷留出余量。';
 else if(q.x*Math.cos(q.facing-shores[port].yaw)>40)hint='已越过黄标。下次提早按 X '+stop+'，把滑行距离也算进去。';
 else hint='还没到黄标。'+low+'，留出滑行距离，停在中线前后 40 米内。';
 return {title,text:reading+hint,hint};
}
