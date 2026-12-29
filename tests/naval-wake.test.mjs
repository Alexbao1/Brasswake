import test from 'node:test';
import assert from 'node:assert/strict';
import {fleetSpec} from '../tools/naval-sailing.mjs';
import {createBattle,tick,order,replay} from '../src/sim/battle.js';
import {STEP} from '../src/sim/world.js';
import {station} from '../src/sim/helm.js';
import {sailFactor} from '../src/game/propulsion.js';
import {dist} from '../src/math.js';

function run(wind,rules){
 const spec={...fleetSpec({lead:'freight',wind}),rules};
 const w=createBattle(spec),boats=w.ships.filter(u=>!u.team),[lead,mate]=boats;
 const p={x:lead.x+595,z:0};
 assert.equal(order(w,boats.map(u=>u.id),'course',{p,form:'wake'}),'');
 let closest=Infinity,firstPush=0,spin=false,rush=0,stalled=0,arrival=0;
 const x=[],z=[];
 for(let i=0;i<6000&&!w.outcome;i++){
  for(const u of boats){x[u.id]=u.x;z[u.id]=u.z}
  tick(w);
  for(const u of boats){
   // Open sea, no boundaries, shots or tethers. Any correction to the
   // integrated velocity detects even a soft contact with no spin or damage.
   const gap=Math.hypot(u.x-(x[u.id]+u.vx*STEP),u.z-(z[u.id]+u.vz*STEP));
   if(gap>1e-7&&!firstPush)firstPush=w.tick;
   if(u.spin)spin=true;
  }
  closest=Math.min(closest,dist(lead,mate));
  if(lead.path.length&&dist(lead,p)<160&&lead.speed===0&&sailFactor(lead.h,w.wind)===0){
   stalled++;
   rush=Math.max(rush,mate.speed);
  }
  if(!lead.path.length&&!arrival)arrival=w.time;
  if(arrival&&w.time>arrival+80)break;
 }
 assert.ok(stalled>100&&arrival>0);
 assert.deepEqual(replay(spec,w.commands,w.tick),w);
 return {w,boats,firstPush,spin,rush,closest};
}

test('末航点 · 规则 8 原记录仍复现换舷擦艉，即使没有偏航或伤害事件',()=>{
 const r=run(35,8);
 assert.equal(r.firstPush,2727);
 assert.ok(!r.spin&&r.rush>10&&r.closest<44);
 assert.ok(r.boats.every(u=>u.hull===u.s.hp));
});

test('末航点 · 双向迎风时，跟船等领舰恢复帆力再前推停车位置，全程无船壳修正',()=>{
 for(const wind of [35,-35]){
  const {w,boats,firstPush,spin,rush,closest}=run(wind,9);
  assert.equal(firstPush,0);assert.equal(spin,false);
  assert.ok(rush<1&&closest>(boats[0].s.length+boats[1].s.length)/2);
  assert.ok(boats.every(u=>Math.abs(u.speed)<.15));
  for(const u of boats.slice(1))assert.ok(dist(u,station(w,u))<50);
 }
});

test('末航点 · 加装轮机的领舰仍能穿过正顶风，尾舰照常跟进',()=>{
 const start=rules=>{
  const w=createBattle({...fleetSpec({lead:'freight',wind:0,fit:1}),rules});
  const [lead,mate]=w.ships;
  assert.equal(order(w,[1,2,3],'course',{p:{x:lead.x+129,z:0},form:'wake'}),'');
  tick(w);
  assert.equal(lead.s.drive,'screw');
  assert.equal(sailFactor(lead.h,w.wind),0);
  assert.ok(lead.speed>0&&mate.goal.speed>0);
  return mate.goal;
 };
 assert.deepEqual(start(9),start(8));
});
