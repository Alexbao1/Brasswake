import test from 'node:test';
import assert from 'node:assert/strict';
import {sessionSample} from '../qa/Windows-1.5/sea-session.mjs';
import {Convoy} from '../src/game/voyage.js';
import {fixShip} from '../src/game/reckoning.js';
import {open} from '../src/game/pilotage.js';
import {practiceVolley} from '../src/game/watchDeck.js';
import {viewBank,gunOrigin} from '../src/game/battery.js';
import {gunMounts} from '../src/game/structure.js';
import {angle,direction,dist} from '../src/math.js';
import {serialized,parseArchive} from '../src/ui/archive.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' / '+b);
const width=values=>Math.max(...values)-Math.min(...values);

function salvo(){
 // Keep the historical seed, guns, heading, time and relative stations.
 // The old anchorage is inland on the new survey. Shift both ships south.
 const c=sessionSample('salvo'),n=c.cruise,dz=56445-n.fleet[0].z;
 for(const p of n.fleet){
  p.z+=dz;
  assert.ok(open(p,900));
 }
 fixShip(n);
 return c;
}

function fire(c,side=1,gunnery=0){
 const v=new Convoy(c),seed=c.seed;
 const bank=viewBank(v.info[0],side),guns=gunMounts(bank);
 if(gunnery)v.vessels[0].hands={gunnery,seamanship:0,repair:0,signals:0,at:0,battle:0};
 const shot=practiceVolley(v,side);
 assert.equal(shot.error,undefined);
 assert.equal(shot.rounds.length,guns.length);
 assert.equal(c.seed,seed);
 assert.equal(v.n.deck[shot.side],bank.reload);
 const scale=1-.3*gunnery/1000;
 const ranges=[],angles=[];
 for(const [i,r] of shot.rounds.entries()){
  const origin=gunOrigin(v.lead,guns[i],side),end={x:r.tx,z:r.tz};
  assert.deepEqual([r.x,r.y,r.z],[origin.x,guns[i].y,origin.z]);
  assert.equal(r.land,false);
  const range=dist(origin,end),bearing=angle(direction(origin,end)-v.lead.h-side*Math.PI/2);
  assert.ok(Math.abs(bearing)<=.026*scale+1e-9);
  assert.ok(Math.abs(range-bank.range*.69)<=bank.range*.052*scale+1e-9);
  near(r.flight,range/bank.velocity);
  angles.push(bearing);ranges.push(range);
 }
 return {shot,angles,ranges};
}

test('晴天右舷七发按各自炮口测距，纵深有错落，满级逐炮将角度与距离偏差缩小三成',()=>{
 const c=salvo(),v=new Convoy(c);
 assert.equal(v.weather,'');
 const rookie=fire(structuredClone(c)),expert=fire(structuredClone(c),1,1000);
 const centre=viewBank(v.info[0],1).range*.69;
 assert.equal(rookie.ranges.length,7);
 assert.ok(width(rookie.ranges)>30);
 assert.ok(Math.min(...rookie.ranges)<centre&&Math.max(...rookie.ranges)>centre);
 for(const q of [rookie,expert]){
  assert.equal(new Set(q.shot.rounds.map(p=>p.flight.toFixed(4))).size,7);
 }
 for(let i=0;i<7;i++){
  near(expert.ranges[i]-centre,(rookie.ranges[i]-centre)*.7);
  near(expert.angles[i],rookie.angles[i]*.7);
 }
});

test('同一轮试射读档可逐发复现，不消费生涯随机数，换舷、换海钟或换航程会变',()=>{
 const c=salvo(),before=serialized(c);
 const a=fire(c),b=fire(parseArchive(before));
 assert.deepEqual(a,b);
 const fresh=()=>parseArchive(before),port=fire(fresh(),-1);
 const later=fresh();later.cruise.time+=10;
 const other=fresh();other.birthSeed++;
 for(const q of [port,fire(later),fire(other)]){
  assert.notDeepEqual(a.ranges,q.ranges);
  assert.notDeepEqual(a.angles,q.angles);
 }
});

test('两舷各六十四轮不再因炮号相邻而使落距挤成一线',()=>{
 const c=salvo();
 for(const side of [-1,1]){
  let depth=0,span=0;
  for(let i=0;i<64;i++){
   const copy=structuredClone(c);
   copy.cruise.time+=i*10;
   const {ranges,angles}=fire(copy,side);
   depth+=width(ranges);span+=width(angles);
  }
  assert.ok(depth/64>25&&depth/64<38);
  assert.ok(span/64>.03&&span/64<.047);
 }
});
