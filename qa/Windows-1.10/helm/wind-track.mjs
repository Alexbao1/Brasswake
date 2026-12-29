// Separate steerage from the changing no-go sector. Real commands and
// exercise weather run on the game clock, with no repositioning after t=0.
import {strict as assert} from 'node:assert';
import {afloat} from './probe.mjs';
import {changeTack} from '../../../src/game/voyage.js';
import {windAngle} from '../../../src/game/propulsion.js';
import {angle,D} from '../../../src/math.js';

const round=x=>Math.round(x*100)/100;
const run=(type,action,off=0)=>{
 const v=afloat(type,true,1,off),lead=v.lead,head=lead.h,wind=v.wind;
 const samples=[];
 const times={steering:null,makeWay:null,outOfSector:null};
 let firstPush=null;
 if(action==='K')assert.equal(changeTack(v),'');
 for(let i=1;i<=2400;i++){
  const t=i/20;
  v.step(.05,action==='K'?0:action);
  assert.equal(v.weather,'wind');
  assert.equal(!!lead.towing,false);
  assert.equal(v.n.impacts,0);
  const yaw=angle(lead.h-head)/D;
  const shift=angle(v.wind-wind)/D;
  const offWind=windAngle(lead.h,v.wind)/D;
  if(v.lastOrder.foreBack)firstPush??=t;
  if(Math.abs(yaw)>1)times.steering??=t;
  if(lead.speed>=1)times.makeWay??=t;
  if(Math.abs(offWind)>51&&lead.speed>1.4)times.outOfSector??=t;
  if(i%200===0)samples.push([t,yaw,shift,offWind,lead.speed].map(round));
 }
 return {type,action,off,firstPush,...times,samples};
};
const reference=[-1,1,'K',0].map(op=>run('freight',op));
assert.equal(reference[0].outOfSector,103.45);
assert.equal(reference[1].makeWay,reference[2].makeWay);
assert.equal(reference[3].firstPush,null);
const samples=[];
for(const type of ['freight','kite','swift','winch']){
 for(const off of [-12,-6,-3,0,3,6,12]){
  for(const action of [-1,1,'K']){
   const {samples:raw,...r}=run(type,action,off);
   samples.push(r);
  }
 }
}
console.log(JSON.stringify({scenario:'Seed 72; wind exercise; t=60 s; bare initial speed; gear 1',
 columns:['time_s','headingChange_deg','windChange_deg','relativeToHeadwind_deg','speed_m_per_s'],
 reference,samples},null,1));
