import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,step} from '../src/sim/battle.js';
import {device} from '../src/sim/devices.js';
import {HULLS} from '../src/game/hulls.js';
import {coords,angle} from '../src/math.js';
import {AIR_SLOTS,cradle,leaving,landing,trial,lap,rendezvous,landingTime,approachTime,catchFlight} from '../src/game/flightDeck.js';

const gap=(p,q)=>Math.hypot(...p.map((v,j)=>v-q[j]));
const small=(n,e=1e-6)=>assert.ok(Math.abs(n)<e,String(n)+' >= '+e);
for(const [type,n] of Object.entries(AIR_SLOTS)){
 const s=HULLS[type];
 test(s.name+' · 甲板、离舰、回收、港内演示共用同一泊位',()=>{
  for(let i=0;i<n;i++){
   const slot=cradle(s,i);
   const end=landing(s,i,landingTime(type),rendezvous(s,i));
   for(const x of [end,leaving(s,i,0),trial(s,i,lap(type)-.01),trial(s,i,0)]){
    small(gap(x.p,slot.p));small(angle(x.tilt-slot.tilt));small(x.yaw||0);
   }
   let last=slot.p;
   for(let t=0;t<lap(type);t+=.018){
    const x=trial(s,i,t);
    small(gap(last,x.p),s.length*.034);
    assert.ok(Number.isFinite(x.tilt));
    last=x.p;
   }
   for(const yaw of [-Math.PI,-1.54,.02,1.44,Math.PI]){
    const from={p:[.67*s.length*Math.cos(yaw),46,.67*s.length*Math.sin(yaw)],yaw,tilt:.091};
    const t=approachTime(s,i,from);
    const at=catchFlight(s,i,t,from);
    small(gap(at.p,rendezvous(s,i).p));
    small(gap(catchFlight(s,i,t-.0001,from).p,at.p),.021);
    small(gap(catchFlight(s,i,0,from).p,from.p));
    small(gap(catchFlight(s,i,t+landingTime(type),from).p,slot.p));
   }
  }
 });
 for(const rules of [9,10])test(s.name+' · 转弯途中逐次放飞，返航追上移动母舰 · 规则 '+rules,()=>{
  const still={x:0,z:0,h:0,auto:false,hold:true,guide:0,holdHeading:0,path:[],speed:0,fireAtWill:false,autoOrders:false};
  const w=createBattle({rules,friends:[type,'tug'],enemies:['regent','tug'],reefs:[],deployment:[
   {...still,hold:false,speed:9,path:[{x:156,z:139},{x:431,z:140}]},
   {...still,x:259,z:-249},{...still,x:388,z:-176},{...still,x:845,z:-685}
  ]});
  const [carrier,friend,target]=w.ships;
  target.hull*=.767;friend.hull*=.171;friend.fire=8;
  assert.equal(device(w,carrier,target),'');
  assert.equal(w.flights.length,n);
  const got=new Set(),phases=new Set(),previous=new Map();
  let extinguished=0,damage=0;
  for(let i=0;i<1150&&w.flights.length;i++){
   const burning=friend.fire>0;
   step(w,1);
   if(burning){damage+=.05*(3.71+.00271*friend.s.hp);if(friend.fire===0)extinguished=w.time}
   for(const f of w.flights){
    phases.add(f.flightPhase);
    const p=coords(carrier,f),pos=[p.f,f.y,p.r];
    if(f.flightPhase==='rail'&&f.delay>0)small(gap(pos,cradle(s,f.i).p));
    if(f.attachment)small(gap(pos,f.attachment.p));
    if(previous.has(f.i))small(gap(previous.get(f.i),pos),10);
    previous.set(f.i,pos);
    if(f.flightPhase==='berthing'&&f.duration-f.run<.061){
     got.add(f.i);small(gap(pos,cradle(s,f.i).p),.454);
    }
   }
  }
  if(rules===10&&type==='osprey'){
   // The inertial turn carries 116.5 m forward and 28.1 m across at
   // recovery. Verify the actual turn and travelled distance as well.
   assert.ok(carrier.x>110&&carrier.z>27&&carrier.h>.54);
   assert.ok(Math.hypot(carrier.x,carrier.z)>118);
  }else assert.ok(carrier.x>63&&carrier.z>29);
  assert.deepEqual([...phases].sort(),['away','berthing','rail']);
  assert.equal(got.size,n);
  if(type==='gull'){
   const repaired=friend.s.hp*.27;
   assert.ok(extinguished>0&&extinguished<8);
   small(carrier.score.repairs-repaired);
   small(friend.hull-(friend.s.hp*.171-damage+repaired));
  }
  if(type==='osprey')assert.ok(carrier.score.shots>=3);
 });
}
