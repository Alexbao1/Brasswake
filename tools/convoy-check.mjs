// Coarse 80 ms stress steps across every pair. The actual helm uses 1/60 s.
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {berths,Convoy,sailTo,formations} from '../src/game/voyage.js';
import {dist} from '../src/math.js';
import {vessel} from '../src/game/hulls.js';

const reports=[];
for(const count of [3,12])for(const form of Object.keys(formations)){
 const r={count,form,trips:0,closest:Infinity,widestStep:0,arrivalError:0,escortError:0,slowest:0};
 for(const a of berths)for(const b of berths)if(a!==b){
  const c=newCampaign();
  while(c.fleet.length<count){
   const ship=vessel(c.fleet.length%3?'kite':'citadel',c.nextShip++);
   c.ships.push(ship);c.fleet.push(ship.id);
  }
  c.at=a.id;
  const v=new Convoy(c),n=v.n;n.underway=false;n.form=form;
  const fleet=new Convoy(c);
  assert(sailTo(n,b));
  let t=0;
  while(t<4000&&(n.gear||fleet.lead.speed>.1)){
   const old=n.fleet.map(p=>({x:p.x,z:p.z}));
   fleet.step(.08);t++;
   for(let i=0;i<count;i++){
    r.widestStep=Math.max(r.widestStep,dist(old[i],n.fleet[i]));
    if(t%4===0)for(let j=0;j<i;j++)r.closest=Math.min(r.closest,dist(n.fleet[i],n.fleet[j]));
   }
  }
  r.slowest=Math.max(r.slowest,t*.08);r.arrivalError=Math.max(r.arrivalError,dist(b,fleet.lead));
  for(let i=0;i<100;i++)fleet.step(.08);
  r.escortError=Math.max(r.escortError,...n.fleet.map((o,i)=>dist(o,fleet.station(i))));
  r.trips++;
 }
 for(const [k,x] of Object.entries(r))if(typeof x==='number')r[k]=Math.round(x*100)/100;
 console.log(JSON.stringify(r));reports.push(r);
}
for(const r of reports){
 assert.equal(r.trips,56);
 assert.ok(r.arrivalError<16&&r.escortError<200&&r.widestStep<=9.6&&r.closest>=35,JSON.stringify(r));
}
