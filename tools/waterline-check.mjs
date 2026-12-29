// Test chart-space hulls against the same waterline sections used in combat.
// --quick samples one crossing from each port. --heavy adds oversized flagships.
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {vessel} from '../src/game/hulls.js';
import {berths,Convoy,sailTo,formations,islands} from '../src/game/voyage.js';
import {contact,nearest} from '../src/sim/ram.js';
import {footprints} from '../src/sim/cradle.js';
import {dist,sqdist} from '../src/math.js';

const quick=process.argv.includes('--quick'),heavy=process.argv.includes('--heavy');
const dt=process.argv.includes('--native')?1/60:.08;
const byType=heavy?['citadel','regent','crown','dock','bastion','heron','freight','swift','citadel','auger','osprey','crown']:[];
const create=(size,form,port)=>{
 const c=newCampaign();
 while(c.fleet.length<size){
  const ship=vessel(c.fleet.length%3?'kite':'citadel',c.nextShip++);
  c.ships.push(ship);c.fleet.push(ship.id);
 }
 if(heavy)c.fleet.forEach((id,i)=>{c.ships[c.ships.findIndex(s=>s.id===id)]=vessel(byType[i],id)});
 c.at=port;
 const {n}=new Convoy(c);n.underway=false;n.form=form;
 return new Convoy(c);
};
const rows=[];
for(const size of heavy?[12]:[3,12])for(const form of Object.keys(formations)){
 const r={size,form,trips:0,steps:0,collisions:0,shore:0,spawn:0,stuck:0,maxHull:0,maxLand:0,maxLag:0,settled:0};
 for(const a of berths)for(const b of berths){
  if(a===b||quick&&(a.id+3)%8!==b.id)continue;
  const convoy=create(size,form,a.id),n=convoy.n;
  assert(sailTo(n,b));
  const bodies=n.fleet.map((p,i)=>({...p,s:convoy.info[i],device:convoy.info[i].trait.device,deployment:0}));
  let brake=0,lag=-1;
  const farthest=()=>Math.max(...n.fleet.map((p,i)=>dist(p,convoy.station(i))));
  for(let i=0;i*dt<340;i++){
   if(i)convoy.step(dt);
   if(!n.gear&&convoy.lead.speed<.1){
    brake+=dt;
    if(brake>=8&&lag<0)lag=farthest();
    if(brake>=26)break;
   }
   let hull=0,land=0;
   for(const [j,u] of bodies.entries()){
    Object.assign(u,n.fleet[j]);
    u.forms=footprints(u);
    for(let k=0;k<j;k++){
     const v=bodies[k];
     if(sqdist(u,v)>135**2)continue;
     const overlap=contact(u,v,u.forms,v.forms);
     if(overlap)hull=Math.max(hull,overlap.over);
    }
    for(const p of islands){
     if(sqdist(p,u)>(p.r+76)**2)continue;
     for(const h of u.forms)land=Math.max(land,p.r+h.r-dist(p,nearest(p,h.a,h.b)));
    }
   }
   r.steps++;
   if(hull>.01)r.collisions++;
   if(land>.01)r.shore++;
   if(!i&&(hull>.01||land>.01))r.spawn++;
   r.maxHull=Math.max(r.maxHull,hull);r.maxLand=Math.max(r.maxLand,land);
  }
  if(dist(convoy.lead,b)>16||n.gear)r.stuck++;
  r.maxLag=Math.max(r.maxLag,lag);
  r.settled=Math.max(r.settled,farthest());
  r.trips++;
 }
 for(const key of ['maxHull','maxLand','maxLag','settled'])r[key]=+r[key].toFixed(3);
 console.log(JSON.stringify(r));rows.push(r);
}
if(!process.argv.includes('--observe'))for(const r of rows)assert.ok(!r.collisions&&!r.shore&&!r.stuck&&r.maxLag<200&&r.settled<16,JSON.stringify(r));
