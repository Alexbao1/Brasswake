import test from 'node:test';
import assert from 'node:assert/strict';
import {openWaterScale as scale} from '../src/game/world/bluewater.js';
import {coastClearance} from '../src/game/world/coasts.js';
import {shoalHeads} from '../src/game/world/shoalField.js';
import {berths,bounds,islands,shores} from '../src/game/archipelago.js';
import {mealSite} from '../src/game/mealSite.js';
import {cacheAt,caches,clear,patrolAt,raiders} from '../src/game/pilotage.js';
import {PATROL_ROUTES} from '../src/game/patrolRoutes.js';
import {fronts,movingFront} from '../src/game/weather.js';

// No Convoy, campaign, UI, clock driver or save creation in these fixtures.
const ocean={x:-15000,z:-80000};
const east=(p,d)=>({x:p.x+d,z:p.z});
function sample(p=ocean){
 const lead={x:p.x,z:p.z};
 const n={underway:true,fleet:[lead],time:0,anchor:'up',path:[],respite:{},collected:[]};
 return {c:{day:1},n,lead,info:[{length:64,beam:11.5}],weather:''};
}
test('berths, quays, work boat, opening cargo and the chart edge retain real metres',()=>{
 for(const p of [...berths,...shores.map(q=>q.quay),mealSite,{x:18700,z:-21600},
  cacheAt({passage:{}},0),{x:bounds.left+80,z:-15000}])assert.equal(scale(sample(p)),1);
 const v=sample();
 for(const state of [{anchor:'down'},{lines:true},{report:{id:0}},{job:{kind:'lift'}},{underway:false}])
  assert.equal(scale({...v,n:{...v.n,...state}}),1);
 assert.equal(scale(sample({x:NaN,z:0})),1);
});
test('actual mainland, island perimeters, reef teeth, tidal throats and accompanying hulls',()=>{
 const salt={x:-57000,z:-77555};
 assert.ok(Math.abs(coastClearance(salt)-1054.17)<.01);
 assert.equal(scale(sample(salt)),1);
 for(const b of islands)assert.equal(scale(sample(east(b,b.r+1040))),1);
 assert.ok(shoalHeads.length>0);
 for(const {teeth} of shoalHeads)for(const b of teeth)assert.equal(scale(sample(east(b,1040))),1);
 for(const p of [{x:20000,z:-12800},{x:99000,z:-5000}])assert.equal(scale(sample(p)),1);
 const v=sample({x:-46000,z:-63150});
 assert.ok(scale(v)>1&&scale(v)<16);
 v.n.fleet.push({x:-46000,z:-63400});
 assert.equal(scale(v),1);
 const wing=sample(east(shoalHeads[0],1500));
 wing.n.fleet.push(east(shoalHeads[0],100));
 assert.equal(scale(wing),1);
});
test('escort detours protect their next turn until they expire and a tug keeps real distances',()=>{
 const v=sample();
 v.n.fleet.push(east(ocean,170));
 v.detours=[null,{path:[east(ocean,900)],expires:18}];
 assert.equal(scale(v),1);
 v.n.time=19;
 assert.equal(scale(v),16);
 v.n.fleet[1].warp=1;
 assert.equal(scale(v),1);
});
test('unpassed turns and pencil targets slow smoothly, without following the wake or disclosing a fix',()=>{
 const v=sample();
 v.path=[{...ocean}];
 v.n.path=[east(ocean,6000),east(ocean,80)];
 assert.equal(scale(v),1);
 v.n.path=[];
 assert.equal(scale(v),16);
 v.n.plot=east(ocean,6000);
 v.n.mark=ocean;
 assert.equal(scale(v),16);
 v.n.mark=east(v.n.plot,7);
 assert.equal(scale(v),1);
 v.n.mark=null;
 let prior=1;
 for(let d=0;d<=4500;d+=10){
  v.n.path=[east(ocean,d)];
  const f=scale(v);
  assert.ok(f>=prior&&f<=16&&f-prior<.087);
  prior=f;
 }
 assert.equal(prior,16);
});
test('drift replaces nominal cargo, only remaining spoils count, reads are side-effect free',()=>{
 const v=sample(caches[1]);
 assert.equal(scale(v),1);
 v.n.floats={1:{...ocean}};
 assert.equal(scale(v),16);
 Object.assign(v.lead,ocean);
 assert.equal(scale(v),1);
 v.n.collected.push(1);
 assert.equal(scale(v),16);
 v.n.floats[8]={...ocean,left:1};
 assert.equal(scale(v),1);
 delete v.n.floats[8];
 v.n.plot={x:47,z:22};
 const before=structuredClone(v);
 assert.equal(scale(v),16);
 assert.deepEqual(v,before);
});
test('patrol phase, pursuit beyond the circuit, respite and an exposed wing ship',()=>{
 const v=sample(),id=2,phase=PATROL_ROUTES[id].period*.5;
 Object.assign(v.lead,patrolAt({time:phase},raiders[id]));
 assert.equal(scale(v),16);
 v.n.patrolPhase={[id]:phase};
 assert.equal(scale(v),1);
 v.n.respite[id]=2;
 assert.equal(scale(v),16);
 const w=sample();
 w.n.pursuit={0:east(ocean,2160)};
 assert.ok(scale(w)>1);
 w.n.fleet.push(east(ocean,840));
 assert.equal(scale(w),1);
 w.n.respite[0]=2;
 assert.equal(scale(w),16);
});
test('squalls, fog, moving fronts, gradients and the fleet edge all override a clear lead',()=>{
 for(const weather of ['wind','fog','mist','squall','set'])assert.equal(scale({...sample(),weather}),1);
 assert.equal(scale({...sample(),cloud:{kind:'wind',range:580}}),1);
 for(const front of fronts){
  const v=sample(),t=937;
  v.n.time=t;
  const b=movingFront(front,1,t);
  Object.assign(v.lead,east(b,b.r+310));
  assert.equal(scale(v),1);
 }
 const w=sample();
 w.n.exerciseFront={...east(ocean,2000),r:900,kind:'wind'};
 assert.ok(scale(w)>1);
 w.n.fleet.push(east(ocean,470));
 assert.equal(scale(w),1);
});

// Equal-distance midpoint quadrature, constant speed through a hypothetical
// clear straight. The second scenario keeps actual moving fronts and patrol
// schedules, but no reactive pursuit, rudder, leeway or time-speed ramp.
function trial(step,speed,clearSky){
 const [a,b]=berths,v=sample(a),n=v.n;
 const metres=Math.hypot(b.x-a.x,b.z-a.z),count=Math.ceil(metres/step),dx=metres/count;
 n.collected=[0];n.route='p1';n.path=[b];
 if(clearSky){
  n.exerciseFront={...ocean,r:500,kind:'fog'};
  n.respite=Object.fromEntries(raiders.map(p=>[p.id,2]));
 }
 let natural=0,full=0,last=0;
 for(let i=0;i<count;i++){
  const t=(i+.5)/count;
  v.lead.x=a.x+(b.x-a.x)*t;v.lead.z=a.z+(b.z-a.z)*t;
  const k=scale(v);
  assert.ok(k>=1&&k<=16);
  if(k===1)natural+=dx;
  if(k===16)full+=dx;
  last=k;
  n.time+=dx/(speed+Math.min(10/.05,speed*(k-1)));
 }
 assert.equal(last,1);
 return {speed,clearSky,metres:Math.round(metres),natural:Math.round(natural),full:Math.round(full),
  base:metres/speed/8,seconds:n.time/8};
}
test('White Whale to Red Furnace, constant 8x clock and 10 m extra per 0.05 s limit',t=>{
 assert.ok(clear(berths[0],berths[1],40));
 for(const [speed,clearSky] of [[10,true],[10,false],[13.5,true]]){
  const q=trial(25,speed,clearSky),coarse=trial(50,speed,clearSky);
  assert.ok(Math.abs(q.seconds-coarse.seconds)<.5);
  assert.ok(q.natural>8000&&q.full>9000&&q.seconds>q.base/16&&q.seconds<q.base*.6);
  t.diagnostic(JSON.stringify(q));
 }
});
