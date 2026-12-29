import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,order,step,replay} from '../src/sim/battle.js';
import {defeat,smokeBetween} from '../src/sim/world.js';
import {RAIN,fountain,drop} from '../src/game/condensers.js';
const idle={x:0,z:0,h:0,path:[],hold:true,holdHeading:0,speed:0,auto:false,autoOrders:false,fireAtWill:false,guide:0};
const base={ai:'cadet',weather:'fair',friends:['fog','swift'],enemies:['manta'],wind:0,strength:0,reefs:[],deployment:[idle,{...idle,x:-283},{...idle,x:314}]};
const cloud=w=>w.zones.filter(z=>z.cold);
function run(cfg=base){
 const w=createBattle(cfg);
 assert.equal(order(w,[1],'skill'),'');return w;
}
test('山岚 · 雾墙从舰旁向远处生长，在溅落前可以透光，十八处落点与船体喷口共用一条轨迹',()=>{
 const w=run();
 step(w,15);assert.equal(cloud(w).length,0);
 step(w,23);assert.ok(cloud(w).length>=4);
 const through=z=>smokeBetween(w,{x:-109,z},{x:110,z});
 assert.ok(through(0));assert.ok(!through(178));step(w,105);
 assert.equal(cloud(w).length,18);
 for(let i=-5;i<=5;i++)assert.ok(through(i*51));
 for(const z of cloud(w)){
  const p=drop(fountain(idle,w.ships[0].s,z.tank,z.wing),1);
  assert.ok(Math.hypot(z.x-p.x,z.z-p.z)<1e-4);
 }
 step(w,521);assert.equal(cloud(w).length,0);
});
test('山岚 · 礁岩挡住一侧水柱，另一舷照常排雾',()=>{
 const w=run({...base,reefs:[{id:4,x:-2,z:101,r:34}]});step(w,127);
 assert.equal(cloud(w).filter(z=>z.wing<0).length,9);
 assert.ok(cloud(w).some(z=>z.z>0));assert.ok(!cloud(w).some(z=>z.z>104));
});
test('山岚 · 瘫痪切断后续阀门，已射出的水仍会成雾',()=>{
 const w=run();step(w,39);
 const shots=w.zones.find(z=>z.kind==='curtain').jets.length;
 assert.ok(shots>cloud(w).length&&shots<18);
 defeat(w,w.ships[0]);step(w,105);
 assert.equal(cloud(w).length,shots);
});
test('山岚 · 逆风移动，转向布雾及中途存档结果一致',()=>{
 const spec={...base,strength:1.23,wind:Math.PI};
 const w=createBattle(spec);
 // Build steerage before opening the condensers. A stationary ship
 // cannot swing a mist fan across the sea by turning in place.
 order(w,[1],'sail',{h:.68});step(w,32);
 assert.equal(order(w,[1],'skill'),'');step(w,36);
 const restored=JSON.parse(JSON.stringify(w));
 step(w,167);step(restored,167);
 assert.deepEqual(restored.zones,w.zones);
 assert.deepEqual(replay(spec,w.commands,w.tick).zones,w.zones);
 const before=cloud(restored)[0].x;
 const elapsed=restored.time;
 step(restored,20);
 const moved=cloud(restored)[0].x-before;
 assert.ok(Math.abs(moved+3.11*spec.strength*(restored.time-elapsed))<1e-6);
 const last=cloud(w).filter(z=>z.tank===8);
 assert.ok(Math.abs(last[0].x-last[1].x)>23);
});
