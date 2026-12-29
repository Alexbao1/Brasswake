import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coords,dist} from '../src/math.js';
import {createBattle,step} from '../src/sim/battle.js';
import {device} from '../src/sim/devices.js';
import {HULLS} from '../src/game/hulls.js';
import {berth,cutterTrial,wellLap} from '../src/game/wellDeck.js';

const still={x:0,z:0,h:0,auto:false,hold:true,guide:0,holdHeading:0,path:[],speed:0,fireAtWill:false,autoOrders:false};
const gap=(p,q)=>Math.hypot(...p.map((v,j)=>v-q[j]));
for(const type of ['garden'])for(const side of [-1,1]){
 const s=HULLS[type],i=side>0?1:0;
 test(s.name+' · '+(side<0?'左':'右')+'艇优先，从母舰垂放、驰援，绕回原位',()=>{
  const slot=berth(s,i);
  let previous=slot;
  for(let t=0;t<wellLap*2;t+=.028){
   const now=cutterTrial(s,i,t);
   assert.ok(gap(now.p,previous.p)<1.11);previous=now;
  }
  const w=createBattle({friends:[s.key,'tug'],enemies:['freight'],reefs:[],deployment:[
   {...still,hold:false,speed:8,path:[{x:100,z:-198},{x:161,z:650}]},
   {...still,x:143,z:side*188},{...still,x:1301,z:-781}
  ]});
  const [ship,t]=w.ships;
  t.hull*=.415;t.crew=.287;t.spirit=.345;
  assert.equal(device(w,ship),'');
  assert.equal(w.flights.length,1);
  const q=w.flights[0];
  assert.equal(q.side,side);
  assert.ok(gap(q.attachment.p,slot.p)<1e-6);
  let got=false,served=false,blocked=false;
  for(let j=0;j<998&&w.flights.length;j++){
   const prev={x:q.x,z:q.z};
   step(w,1);
   const pos=coords(ship,q);
   assert.ok(dist(q,prev)<4.63,'leap '+dist(q,prev)+' at '+w.time+' '+q.phase);
   if(q.home&&!served){
    served=true;assert.ok(dist(q,t)<45);
    assert.ok(t.crew>.747);
   }
   if(q.attachment){
    assert.ok(gap(q.attachment.p,[pos.f,q.y,pos.r])<.98);
   }else if(Math.abs(pos.f)<.411*s.length&&Math.abs(pos.r)<.626*s.beam)blocked=true;
   if(q.phase==='lift'&&q.duration-q.run<.03){
    assert.ok(gap(q.attachment.p,slot.p)<.211);got=true;
   }
  }
  assert.ok(!blocked,'小艇从母舰中央穿过');
  assert.ok(served);
  assert.ok(got,'未回收 '+q.phase+' '+JSON.stringify(coords(ship,q)));
 });
}
