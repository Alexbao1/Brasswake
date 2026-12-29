import {newCampaign} from '../../src/game/campaign.js';
import {addShip} from '../../src/game/company.js';
import {reconcileWatch} from '../../src/game/captains.js';
import {Convoy,localFlow} from '../../src/game/voyage.js';
import {fixShip} from '../../src/game/reckoning.js';
import {instruments,sightLine,takeSight} from '../../src/game/sextant.js';
import {sightSheet,pencil,putSight} from '../../src/game/sightPlot.js';
import {D,angle,xy} from '../../src/math.js';
import {shoalHeads} from '../../src/game/world/shoalField.js';
import {portSample} from '../portlife/sample.mjs';
import {serialized,parseArchive} from '../../src/ui/archive.js';
// Seed earlier entries via real sight reductions and pencil checks only.
// Remaining measurements are made at the keyboard in the installed game.
export function priorSight(v){
 const {n,weather}=v,kind=instruments(n,weather)[0];
 if(!kind)return false;
 const line=sightLine(n,weather,kind);
 if(!line)return false;
 const shot=takeSight(n,line,Math.round(line.altitude/D*10)/10);
 if(!shot)return false;
 const sheet=sightSheet(n,shot);
 pencil(sheet,sheet.course,sheet.range);
 return !!putSight(n,shot,sheet);
}
export function sessionSample(name){
 if(['pair','fleet','first','hit','touch'].includes(name))return portSample(name);
 const c=newCampaign({seed:42,founder:{},lead:'kite'});
 if(name==='relay'){
  const ships=['forge','forge','league'].map(faction=>addShip(c,'kite','船厂',{faction}));
  for(const s of ships)s.drivetrain='sail';
  c.fleet=ships.map(s=>s.id);reconcileWatch(c);
 }
 const v=new Convoy(c),{n,lead}=v;
 Object.assign(n,{time:750,guide:false,viewMode:'chart',gear:0,anchor:'down',lines:false});
 if(name==='patch')c.ships[0].health=.43;
 if(['rifle','wind','shallow','buoy','salvo','relay','almanac'].includes(name)){
  const origin=['salvo','relay','almanac'].includes(name)?{x:-41000,z:54445}:{x:-57000,z:-77555},q=shoalHeads.find(q=>q.source.port===0);
  const wind=localFlow(origin,n.time,c.day,'').wind;
  const shoal=['shallow','buoy'].includes(name),range=name==='buoy'?72:380;
  if(shoal)Object.assign(origin,{x:q.x+range*q.nx,z:q.z+range*q.nz});
  const h=angle(shoal?q.h+Math.PI:wind+Math.PI/2);
  const speed=name==='wind'?13.1:name==='relay'?6:name==='shallow'?12:0;
  Object.assign(n,{viewMode:shoal?'bow':'chart',anchor:speed?'up':'down',gear:speed?3:0,wind,cleared:true});
  for(let [i,o] of n.fleet.entries())Object.assign(o,xy(origin,-114*i,name==='relay'&&i?i===1?-60:60:0,h),{
   h,anchored:!speed,gear:n.gear,canvas:speed?1:0,speed,shaft:speed,vx:speed*Math.cos(h),vz:speed*Math.sin(h)
  });
 }
 fixShip(n);
 if(name==='almanac'){
  for(const t of [670,710]){
   n.time=t;
   if(!priorSight(v))throw Error('未能在外海取得两次测位');
  }
  n.time=750;
  if(n.sights.count!==2)throw Error('本次应由玩家亲手完成第三次测位');
 }
 return parseArchive(serialized(c));
}
