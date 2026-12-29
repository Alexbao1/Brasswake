// Staged memory-only fixtures for isolated EXE checks. There is no slot I/O.
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {newCampaign,moor} from '../../src/game/campaign.js';
import {Convoy,launchFleet,berths,caches,startSalvage} from '../../src/game/voyage.js';
import {globalPoint,shores,QUAY_EDGE} from '../../src/game/archipelago.js';
import {HULLS} from '../../src/game/hulls.js';
import {workDeck} from '../../src/game/roadstead.js';
import {trade} from '../../src/game/market.js';
import {addShip} from '../../src/game/company.js';
import {serialized,parseArchive} from '../../src/ui/archive.js';

export function portSample(mode='fleet'){
 const c=newCampaign({seed:42,founder:{},bonus:true});
 const n=launchFleet(c);
 if(mode==='touch'||mode==='hit'){
  // Position the two ships before the pier, then let the normal convoy
  // coast into contact. No fabricated impact, warning or damage records.
  const land=shores[0],h=land.yaw-Math.PI*.5,speed=mode==='touch'?1.3:4;
  Object.assign(n,{anchor:'up',gear:0,lines:false,guide:false,viewMode:'chart',route:''});
  Object.assign(n.fleet[0],globalPoint(land,0,land.r+QUAY_EDGE+HULLS.kite.length*.5+speed*1.5),
   {h,speed,gear:0,vx:speed*Math.cos(h),vz:speed*Math.sin(h),anchored:false});
  Object.assign(n.fleet[1],globalPoint(land,-72,land.r+153),{h,anchored:false});
 }else if(mode==='first'){
  Object.assign(n.fleet[0],{x:caches[0].x,z:caches[0].z});
  assert.equal(startSalvage(c,0),'');assert.equal(workDeck(c,n.job.total).count,12);
  const p=berths[1];Object.assign(n.fleet[0],{x:p.x,z:p.z});n.cleared=true;
  assert.equal(moor(c,1),'');
 }else{
  assert.ok(['pair','fleet'].includes(mode));assert.equal(moor(c,0),'');
  if(mode==='fleet')for(const type of ['freight','dawn','leviathan','skiff','citadel','ray','ark','roost','hive','crab']){
   addShip(c,type,'港湾验收');
  }
  for(const [key,count] of [['copper',3],['silk',4],['dye',5]])assert.equal(trade(c,key,count,true,false),'');
 }
 return parseArchive(serialized(c));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 for(const mode of ['pair','fleet','first']){
  const c=portSample(mode);
  console.log(mode,c.at,c.fleet.length,c.cargo,c.credits);
 }
 for(const mode of ['touch','hit']){
  const q=new Convoy(portSample(mode));
  for(let i=0;i<80&&!q.n.lastImpact;i++)q.step(.05);
  assert.equal(q.n.lastImpact?.kind,'触碰码头');
  assert.equal(q.n.lastImpact.force>=2,mode==='hit');
  console.log(mode,q.n.lastImpact);
 }
}
