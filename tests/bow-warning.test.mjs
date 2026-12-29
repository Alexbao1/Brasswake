import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,order,SCENARIOS,tick} from '../src/sim/battle.js';
import {practiceSpec} from '../src/game/battleRules.js';
import {bridgeSolution} from '../src/ui/bridge.js';
import {guns,advanceShots} from '../src/sim/guns.js';
import {STEP} from '../src/sim/world.js';

function run(type,x,z,vz,inspect=false){
 const w=createBattle({friends:[type,'winch'],enemies:['kite'],reefs:[]});
 const [u,f,t]=w.ships;
 for(const [v,s] of [[u,0],[f,x],[t,320]])Object.assign(v,{x:s,z:0,h:0,speed:0,vx:0,vz:0,fireAtWill:false});
 Object.assign(f,{z,vz});
 const before=inspect&&structuredClone(w);
 const d=bridgeSolution(w,u,t,t);
 if(inspect)assert.deepEqual(w,before,'查阅火线不能修改战场');
 const risk=d.mount.risk;
 assert.ok(d.mount.ready);
 assert.equal(d.advice.key,risk?undefined:'G');
 if(risk)assert.ok(d.advice.text.includes(f.name));
 const err=order(w,[u.id],'skill',{target:t.id});
 assert.equal(err,'','警告允许舰长自行决定是否开火');
 const hp=f.hull;
 for(let i=0;i<71;i++){
  w.time+=STEP;f.z+=f.vz*STEP;
  guns(w,STEP);advanceShots(w,STEP);
 }
 return {risk:!!risk,hit:hp>f.hull||Object.values(f.parts).some(v=>v<1)};
}

test('舰艏炮线 · 友方鲸钩、贯穿后排、越顶和正在离开的友舰',()=>{
 const warned={risk:true,hit:true},clear={risk:false,hit:false};
 for(const type of ['manta','lance']){
  assert.deepEqual(run(type,145,0,0,true),warned);
  assert.deepEqual(run(type,175,52,0,true),clear);
  assert.deepEqual(run(type,140,0,28,true),clear);
 }
 assert.deepEqual(run('lance',415,0,0,true),warned);
 assert.deepEqual(run('manta',415,0,0,true),clear);
 assert.deepEqual(run('mortar',145,0,0,true),clear);
});
test('舰艏炮线 · 匀速横穿样本与实际炮弹命中对照',t=>{
 const result={samples:0,hits:0,missed:0,cautions:0};
 for(const type of ['manta','lance'])for(let x=85;x<=615;x+=15){
  for(let z=-60;z<=60;z+=10)for(const vz of [0,16,-16]){
   const trial=run(type,x,z,vz);
   result.samples++;
   if(trial.hit)result.hits++;
   if(trial.hit&&!trial.risk)result.missed++;
   if(trial.risk&&!trial.hit)result.cautions++;
  }
 }
 t.diagnostic(JSON.stringify(result));
 assert.ok(result.hits>0);
 assert.equal(result.missed,0);
 // A warning is deliberately conservative, but blanket warnings are useless.
 assert.ok(result.cautions<result.hits*.12);
});

test('舰艏炮线 · 实际演练中鲸钩横挡在 104 到 232 米，包含 156 米跨甲板临界点',t=>{
 for(const type of ['manta','lance']){
  const data={type,count:0,hits:0,missed:[],cautions:[]};
  for(let screen=104;screen<=232;screen+=2){
   const spec=practiceSpec({...SCENARIOS[0],friends:[type,'winch'],enemies:['regent','freight'],bearing:'bow',seed:2236252006});
   const w=createBattle(spec),[u,f,target]=w.ships;
   Object.assign(f,{x:u.x+screen,z:u.z,h:Math.PI/2,holdHeading:Math.PI/2,guide:0,path:[],auto:false,hold:true,speed:0,vx:0,vz:0});
   f.trail=[{x:f.x,z:f.z,h:f.h,d:0}];
   for(const cmd of ['toggle','abilities'])assert.equal(order(w,[u.id,f.id],cmd,{value:false}),'');
   assert.equal(order(w,[u.id],'focus',{target:target.id}),'');
   const d=bridgeSolution(w,u,target,target);
   assert.equal(order(w,[u.id],'skill',{target:target.id}),'');
   let hit=false;
   for(let i=0;i<100&&!w.outcome;i++){
    tick(w);
    if(w.events.some(e=>e.kind==='hit'&&e.team===0&&e.target===f.id&&e.amount>0))hit=true;
   }
   data.count++;
   if(hit)data.hits++;
   if(hit&&!d.mount.risk)data.missed.push(screen);
   if(!hit&&d.mount.risk)data.cautions.push(screen);
   if(screen===156)assert.ok(hit&&d.mount.risk&&d.advice.key!=='G');
  }
  t.diagnostic(JSON.stringify(data));
  assert.deepEqual(data.missed,[]);
  assert.ok(data.hits>0&&data.cautions.length<4);
 }
});
