import test from 'node:test';
import assert from 'node:assert/strict';
import {TYPES} from '../src/game/hulls.js';
import {DRILL_BEARINGS,practiceSpec} from '../src/game/battleRules.js';
import {SCENARIOS,order,replay} from '../src/sim/battle.js';
import {trialSpec,prepareTrial,inspectBridge,press,geometry,observe,compareInput,
 runMatrix,matrixSummary,edgeSweep,layerSweep,screenSweep,diagnosticCases,seedBank,reportPage,SEED} from '../tools/weapon-trials.mjs';

test('同距演练只改变指定的接敌方位，沿用训练场的真实初始条件',()=>{
 const snapshot=structuredClone(SCENARIOS[0]);
 const aspects={bow:[0,0],line:[-90,90],cross:[-90,0],exposed:[0,-90]};
 for(const [bearing,expected] of Object.entries(aspects)){
  const p={type:'lance',bearing,other:'regent',seed:SEED,rules:4};
  const direct=practiceSpec({...snapshot,friends:['lance','winch'],enemies:['regent','freight'],
   goal:'rout',seed:SEED,bearing,rules:4});
  assert.deepEqual(trialSpec(p),direct);
  const w=prepareTrial(p),start=geometry(w);
  assert.equal(start.distance,320);
  assert.deepEqual([start.aspect,start.returnAspect],expected);
  assert.deepEqual(w.ships.map(u=>u.type),['lance','winch','regent','freight']);
  assert.ok(w.ships.slice(0,2).every(u=>!u.fireAtWill&&!u.autoOrders));
  assert.equal(w.ships[0].focus,3);
 }
 assert.deepEqual(SCENARIOS[0],snapshot);
 assert.throws(()=>trialSpec({type:'unknown'}));
 assert.throws(()=>trialSpec({type:'kite',bearing:'unknown'}));
});

// The original trials use one keystroke per order. Rule 13 needs a real
// water pick after Q, covered separately in weapon-bridge110.test.mjs.
const DIRECT_Q=12;
test('桥楼预览只读，按键与直接向模拟下令得到相同的命令、队列和随机进度',()=>{
 for(const [type,bearing,k,cmd,shift] of [
  ['kite','cross','Q','fire'],['kite','bow','Q','fire'],
  ['lance','line','G','skill'],['regent','line','G','skill'],
  ['winch','line','G','skill',true],['roost','bow','B','board']
 ]){
  const w=prepareTrial({type,bearing,...(k==='Q'&&{rules:DIRECT_Q})}),copy=structuredClone(w);
  const ui=inspectBridge(w);
  assert.deepEqual(w,copy);
  const event=press(w,k,{shift});
  const reason=order(copy,[1],cmd,cmd==='skill'?{target:3,right:!!shift}:{target:3});
  assert.equal(event.ok,!reason);
  assert.equal(event.reason,reason);
  assert.equal(event.cmd,cmd);
  if(k==='Q'||k==='G')assert.equal(event.ok,ui[k.toLowerCase()]);
  assert.deepEqual(w,copy);
 }
});

test('规则 12 · 全舰型的四个开局逐一比对 Q、G，检查锁定、自由选敌与立即重按',t=>{
 const rows=runMatrix({rules:DIRECT_Q,paths:false});
 assert.equal(new Set(rows.map(r=>r.type+'/'+r.bearing)).size,TYPES.length*DRILL_BEARINGS.length);
 const s=matrixSummary(rows);
 t.diagnostic(JSON.stringify(s));
 assert.equal(s.types,TYPES.length);assert.equal(s.rows,rows.length);
 for(const r of rows){
  const name=r.type+'/'+r.bearing;
  assert.deepEqual(r.flags,[],name);
  assert.equal(r.start.distance,320,name);
  assert.equal(r.ui.gunsReady,r.Q.input.queued,name);
  assert.equal(r.free.ui.locked,null);
  for(const k of ['Q','G']){
   const x=r[k],available=k.toLowerCase();
   assert.equal(x.input.ok,r.ui[available],name);
   assert.equal(r.free[k].ok,r.free.ui[available],name);
   if(x.input.ok)assert.equal(r.repeat[k].accepted,r.repeat[k].ready,name);
   assert.equal(x.escortShots,0,name);
   assert.equal(x.projectiles,x.score.shots,name);
   assert.equal(x.limitViolations,0,name);
   assert.ok(x.guns.hits<=x.guns.fired,name);
   assert.equal(x.projectiles>0,!!x.first,name);
   assert.equal(x.track,undefined);
  }
  if(r.Q.input.ok){
   assert.equal(r.Q.first.mount,'side',name);
   assert.ok(r.Q.input.queued>0&&r.Q.first.side!==0,name);
  }
  if(['manta','lance','mortar'].includes(r.type)){
   const bow=r.bearing==='bow'||r.bearing==='exposed';
   assert.equal(r.G.input.ok,bow,name);
   if(bow){
    assert.equal(r.G.first.mount,r.type==='mortar'?'mortar':'bow',name);
    assert.equal(r.G.first.side,0,name);
    assert.ok(Math.abs(r.G.first.angle)<=r.ui.arc,name);
    assert.equal(r.G.guns.port+r.G.guns.star,0,name);
   }
  }
 }
 assert.equal(s.issues,0);
 // Guard against a comparison that accidentally uses the display as truth.
 const sample=rows.find(r=>r.Q.input.ok);
 assert.ok(compareInput({...sample.ui,q:false},sample.Q.input,sample.G.input).length);
 assert.ok(compareInput({...sample.ui,hint:'还需左转'},sample.Q.input,sample.G.input).length);
});

test('演练中的真实按键可以逐步重演，记录航迹、出膛与命中不干预战斗',()=>{
 for(const rules of [2,3,4,DIRECT_Q])for(const p of [
  {type:'regent',key:'G',bearing:'line'},
  {type:'winch',key:'G',bearing:'line',shift:true},
  {type:'manta',key:'Q',bearing:'line',turn:-25,wait:69,other:'swift'},
  {type:'lance',key:'G',bearing:'bow'}
 ]){
  const spec={...p,rules},x=observe({...spec,retainWorld:true});
  const commands=JSON.parse(JSON.stringify(x.commands));
  assert.deepEqual(replay(trialSpec(spec),commands,x.world.tick),x.world);
  const times=x.track.map(a=>a[0]);
  assert.equal(times[0],0);assert.equal(times.at(-1),x.last.at);
  assert.ok(times.every((t,i)=>!i||times[i-1]<t));
  if(x.first)assert.ok(times.includes(x.first.at));
  assert.ok(times.includes(x.input.at));
 }
});

test('跨版本回放保留旧放飞，规则 4 要求目击，标定不改变岛礁和烟幕的弹道约束',()=>{
 const d=diagnosticCases({rules:4});
 const [legacy,now]=d.fog;
 assert.deepEqual(d.problems,[]);
 assert.equal(legacy.visible.length,0);
 assert.ok(legacy.event.ok&&legacy.launched.length>0&&legacy.cool>0);
 assert.equal(now.visible.length,0);
 assert.equal(now.event.ok,false);
 assert.deepEqual([now.casts,now.cool,now.launched.length],[0,0,0]);
 const terrain=(type,mark)=>d.terrain.find(t=>t.type===type&&t.mark===mark);
 for(const r of d.terrain){
  assert.equal(r.ready,r.accepted);
  if(!r.visible.length)assert.equal(r.accepted,false);
  if(!r.accepted)assert.deepEqual([r.cool,r.shots],[0,0]);
 }
 assert.equal(terrain('mortar',false).accepted,false);
 assert.ok(terrain('mortar',true).shots>0);
 assert.ok(terrain('osprey',true).accepted);
 assert.equal(terrain('lance',true).accepted,false);
 assert.equal(terrain('prism',true).accepted,false);
 for(const r of d.moving){
  assert.equal(r.ui.q,r.event.ok);
  assert.equal(r.ui.gunsReady,r.queued);
  if(!r.event.ok)assert.ok(r.sameSeed);
 }
 const l=d.layered;
 assert.equal(l.ui.g,l.event.ok);
 assert.equal(l.event.ok,l.queued.length>0);
 if(!l.event.ok)assert.deepEqual([l.casts,l.cool,l.sameSeed],[0,0,true]);
});

test('接近射界边缘时逐门预瞄，半层炮位与相同战局副本的实际试射相符',t=>{
 const edge=edgeSweep({rules:DIRECT_Q}),layer=layerSweep();
 t.diagnostic(JSON.stringify({edge,layer}));
 assert.ok(edge.tested>0&&edge.partial>0&&edge.accepted<edge.tested);
 assert.equal(edge.issues,0,JSON.stringify(edge.examples));
 assert.equal(layer.ready+layer.empty,layer.tested);
 assert.ok(layer.empty>0&&layer.whileReloading>0);
 assert.equal(layer.issues,0,JSON.stringify(layer.examples));
});

test('舰上救援、拖带和登舰都有实际对象，接令与成功接管分别记录',()=>{
 const full=observe({type:'ark',key:'G',steps:1});
 assert.equal(full.input.ok,false);
 assert.equal(full.input.cool,0);
 for(const type of ['ark','gull','garden','tug']){
  const x=observe({type,key:'G',wound:'ally'});
  assert.ok(x.input.ok&&x.input.cool>0);
  assert.equal(x.ui.friend,2);
  assert.equal(x.projectiles,0);
  if(type==='tug'){
   assert.ok(x.firstBind.tow);assert.equal(x.firstBind.target,2);
   assert.equal(x.firstCrew,null);
  }else{
   assert.equal(x.firstAir.target,2);
   if(type==='garden')assert.ok(x.crewDelta>0&&x.firstCrew>0);
   else assert.ok(x.firstRepair>0&&x.score.repairs>0);
  }
 }
 const p={type:'roost',other:'freight',goal:'capture',steps:1};
 assert.equal(observe({...p,key:'G'}).input.ok,false);
 for(const key of ['B','G']){
  const x=observe({...p,key,wound:'target'});
  assert.equal(x.input.ok,true);
  assert.equal(x.input.target,3);
  assert.equal(x.score.boarded,0);
  assert.equal(x.firstBoard,null);
 }
});

test('鲸叉和自动侧炮分别记录，混装两舷按各自的射程接令',()=>{
 const p={type:'winch',key:'G',bearing:'line',steps:80};
 const plain=observe(p),aft=observe({...p,shift:true}),both=observe({...p,autoFire:true});
 assert.ok(plain.firstCast&&aft.firstCast&&both.firstCast);
 assert.equal(plain.projectiles,0);
 assert.notEqual(plain.firstCast.yaw,aft.firstCast.yaw);
 assert.equal(both.first.mount,'side');
 assert.ok(both.guns.fired>0);
 const mixed={type:'kite',key:'Q',bearing:'line',mixed:true,rules:DIRECT_Q};
 const a=observe(mixed),b=observe({...mixed,mirror:true});
 const {left,right,distance}=geometry(prepareTrial(mixed));
 assert.notEqual(left.range,right.range);
 assert.equal(a.input.ok,left.range>=distance);
 assert.equal(b.input.ok,right.range>=distance);
 assert.equal(a.ui.q,a.input.ok);assert.equal(b.ui.q,b.input.ok);
});

test('一次贯穿仍是一枚有效弹，对敌直击、爆炸、误伤和碰撞分别计量',()=>{
 const pass=observe({type:'lance',key:'G',steps:100,screen:156});
 assert.equal(pass.guns.hits,1);
 assert.ok(pass.impacts.targets.filter(t=>t.team).length>1);
 assert.ok(pass.impacts.friendly>0&&pass.impacts.direct>0);
 assert.equal(pass.impacts.blast,0);
 assert.ok(Math.abs(pass.score.damage-pass.impacts.enemy-pass.impacts.friendly)<.02);
 for(const {first} of pass.impacts.targets)assert.ok(pass.track.some(row=>row[0]===first));
 const block=observe({type:'manta',key:'G',steps:100,screen:156});
 assert.ok(block.impacts.friendly>0);assert.equal(block.impacts.enemy,0);
 assert.equal(block.guns.hits,0);
 const lob=observe({type:'mortar',key:'G',steps:100});
 assert.ok(lob.impacts.blast>0);assert.equal(lob.impacts.direct,0);
 // The red regent is a manoeuvring opponent. Keep the historical
 // head-on impact and also measure a live intercept under the new helm.
 for(const approach of [{rules:11},{turn:-5,wait:100}]){
  const ram=observe({type:'bastion',key:'G',steps:320,...approach});
  assert.ok(ram.crashes.length>0&&ram.score.damage>0);assert.equal(ram.impacts.enemy,0);
  assert.equal(ram.crashes[0].delta,ram.score.damage);
  assert.equal(ram.guns.hits,0);
 }
});

test('鲸钩静止横挡直射线时，友伤预警仍允许按键且不会推荐冒险发射',()=>{
 for(const s of screenSweep()){
  const f=s.rows.find(r=>r.screen===156);
  assert.ok(f.hurt&&f.warning&&f.ready&&f.accepted,s.type);
  assert.ok(s.rows.every(r=>!r.warning||!r.recommended));
  assert.equal(s.conflicts.length,0);
  assert.equal(s.missed.length,0);
  assert.equal(s.hurt+s.safe.length,s.warned);
 }
});

test('离线报告可恢复原始 JSON，舰名与指令中的尖括号不会结束数据标签',()=>{
 const seeds=seedBank(SEED,12);
 assert.deepEqual(seeds,seedBank(SEED,12));
 assert.equal(new Set(seeds).size,12);assert.equal(seeds[0],SEED);
 for(const n of [0,-1,1.5,33])assert.throws(()=>seedBank(SEED,n));
 const data={sample:'舰名</script> <b> & “鲸钩” $&',seeds};
 const page=reportPage(data);
 const body=page.match(/<script id="samples" type="application\/json">([\s\S]*?)<\/script>/)?.[1];
 assert.ok(body);assert.doesNotMatch(body,/[<>&]/);
 assert.deepEqual(JSON.parse(body),data);
 assert.doesNotMatch(page,/<script[^>]+src\s*=/i);
});
