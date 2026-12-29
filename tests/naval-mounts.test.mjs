import test from 'node:test';
import assert from 'node:assert/strict';
import {D,angle,dist,direction,xy} from '../src/math.js';
import {createBattle,order,replay,step} from '../src/sim/battle.js';
import {device,checkDevice,abilityArc,mountWindow,DEVICE_REACH} from '../src/sim/devices.js';
import {TRAIN,mountOrigin,mountBoundary,mountState} from '../src/sim/navalMounts.js';
import {fireCheck} from '../src/sim/guns.js';
import {STEP,zone,defeat,spotted} from '../src/sim/world.js';
import {deviceSolution} from '../src/ui/tacticalAdvice.js';
const idle={x:0,z:0,h:0,holdHeading:0,speed:0,vx:0,vz:0,guide:0,path:[],hold:true,auto:false,autoOrders:false,fireAtWill:false};
function bench(type='winch',degrees=0,{rules=6,cross=false,range=226}={}){
 const bearing=degrees*D,heading=bearing+(cross?Math.PI/2:0);
 const spec={seed:70655,rules,ai:'cadet',weather:'fair',reefs:[],friends:[type,'regent'],enemies:['regent'],
  deployment:[idle,{...idle,x:-410,z:420},{...idle,h:heading,holdHeading:heading}]};
 const sample=createBattle(spec).ships[0],origin=['winch','mortar'].includes(type)?mountOrigin(sample):sample;
 Object.assign(spec.deployment[2],xy(origin,range,0,bearing));
 const w=createBattle(spec),[u,v,t]=w.ships;
 return {spec,w,u,v,t};
}
const command=(w,t,right=false)=>order(w,[1],'skill',{target:t.id,right});
const launched=w=>w.events.filter(e=>e.kind==='gun'&&e.owner===1);
const close=(x,y,d=1e-6)=>assert.ok(Math.abs(x-y)<d,x+' vs '+y);

test('实物炮座 · 相同目标上 Q 舷炮、艏铳、鲸叉、高角臼炮遵守各自的限位',()=>{
 const {w,u,t}=bench('winch');
 assert.ok(fireCheck(w,u,t));assert.equal(checkDevice(w,u,t),'');
 for(const type of ['winch','mortar'])for(const side of [-1,1]){
  const arc=type==='winch'?108:79;
  for(const limit of [arc-.05,arc+.25]){
   const {w,u,t}=bench(type,side*limit);
   assert.equal(abilityArc(u,w),arc);
   const p=mountOrigin(u),end=mountBoundary(u,p,DEVICE_REACH[type],side*arc*D);
   close(dist(u,end),DEVICE_REACH[type]);close(angle(direction(p,end)-u.h),side*arc*D);
   const before=structuredClone(w),preview=deviceSolution(w,u,t);
   assert.deepEqual(w,before);assert.equal(preview.turret,true);
   assert.equal(preview.ready,limit<arc);
   if(limit<arc)assert.equal(command(w,t),'');
   else{
    assert.match(command(w,t),/转架限位/);
    assert.equal(w.seed,before.seed);assert.equal(w.entity,before.entity);
    assert.equal(u.cool,0);assert.equal(u.score.casts,0);assert.equal(w.pending.length+w.cables.length,0);
   }
  }
 }
 const bow=bench('lance',70);
 assert.ok(checkDevice(bow.w,bow.u,bow.t));assert.equal(fireCheck(bow.w,bow.u,bow.t),'');
 const old=bench('winch',102,{rules:5});
 assert.equal(abilityArc(old.u,old.w),96);assert.ok(checkDevice(old.w,old.u,old.t));
});
test('鲸叉 · 抬架、有限速旋转、稳定、实际发射、装填、接索和松索是一条连续时序',()=>{
 for(const a of [0,60,108,-108]){
  const {w,u,t,spec}=bench('winch',a);
  const solution=mountWindow(w,u,t);
  assert.equal(command(w,t),'');assert.ok(checkDevice(w,u,t));
  assert.ok(mountState(w,u).pending);
  const cable=w.cables[0];
  while(cable.phase==='aim'&&w.tick<90){
   const old=cable.yaw;step(w);
   assert.ok(Math.abs(cable.yaw-old)<=TRAIN.winch.rate*STEP+1e-8);
   if(w.time<=TRAIN.winch.lift)close(cable.yaw,0);
   if(w.tick===12)assert.deepEqual(replay(spec,w.commands,w.tick),w);
  }
  assert.equal(cable.phase,'cast');assert.equal(launched(w).length,1);
  close(cable.yaw,a*D);close(w.time,Math.ceil((solution.train-1e-8)/STEP)*STEP);
  close(u.cool,u.s.trait.cool);assert.equal(mountState(w,u).status,'鲸叉飞行中');
  assert.ok(checkDevice(w,u,t));step(w,40);
  assert.equal(cable.phase,'bound');assert.equal(checkDevice(w,u,t),'');
  assert.equal(command(w,t),'');assert.equal(w.cables.length,0);assert.ok(u.cool>0);
  assert.deepEqual(replay(spec,w.commands,w.tick),w);
 }
});
test('鲸叉 · 前后舱可达性分开，未手动锁敌时也能解释后舱的可用性',()=>{
 const {w,u,t}=bench('winch',106,{cross:true});
 assert.match(checkDevice(w,u,t),/限位/);assert.equal(checkDevice(w,u,t,1),'');
 const q=deviceSolution(w,u);
 assert.equal(q.ready,false);assert.equal(q.alternate,true);assert.equal(q.target.id,t.id);
 assert.match(order(w,[1],'skill'),/限位/);assert.equal(order(w,[1],'skill',{right:true}),'');
 assert.equal(w.cables[0].side,1);
});
test('鲸叉 · 友舰、残骸、礁石、烟幕挡住直射路径，瞭望舰只提供目击',()=>{
 for(const kind of ['ally','wreck','reef','smoke']){
  const {w,u,v,t}=bench('winch',0);
  const centre={x:124,z:0};
  if(kind==='ally'||kind==='wreck'){
   Object.assign(v,centre);
   if(kind==='wreck')defeat(w,v);
  }else{
   Object.assign(v,{x:245,z:210});
   if(kind==='reef')w.reefs.push({...centre,r:36});
   else zone(w,'smoke',centre,37,10,v);
  }
  assert.equal(spotted(w,t),true);
  const name={ally:'友舰',wreck:'残骸',reef:'岛礁',smoke:'烟幕'}[kind];
  assert.ok(checkDevice(w,u,t).includes(name),kind);
  assert.ok(deviceSolution(w,u).status.includes(name),kind);
  assert.ok(command(w,t));assert.equal(w.cables.length,0);assert.equal(u.cool,0);
  if(kind==='wreck'){
   w.time=15;assert.match(checkDevice(w,u,t),/残骸/);
   w.time=15.01;assert.equal(checkDevice(w,u,t),'');
  }
 }
});
test('鲸叉 · 遮蔽、失明、目标出叉程时延迟，失锁超时收回，不产生离架事件',()=>{
 for(const kind of ['temporary','permanent','blind','range','contact']){
  const {w,u,v,t}=bench('winch');
  assert.equal(command(w,t),'');step(w,7);
  if(kind==='blind')u.blind=5;
  else if(kind==='range')t.x=385;
  else if(kind==='contact')zone(w,'smoke',{x:119,z:0},94,10,v);
  else Object.assign(v,{x:124,z:0});
  step(w,18);assert.equal(w.cables[0]?.phase,'aim',kind);assert.equal(launched(w).length,0);
  assert.ok(mountState(w,u)?.status);
  if(kind==='temporary'){
   v.z=122;
   step(w,2);assert.equal(launched(w).length,0);step(w,4);
   assert.equal(w.cables[0]?.phase,'cast');assert.equal(launched(w).length,1);
  }else{
   step(w,67);assert.equal(w.cables.length,0);assert.equal(launched(w).length,0);
   assert.equal(u.effect,0);assert.ok(u.cool>0&&u.cool<=1.5);
   assert.equal(t.hull,t.s.hp);assert.ok(!w.shots.length);
  }
 }
});
test('量天 · 指令固定预判点，目标变向不会追弹，己舰急转超限时退膛',()=>{
 for(const mode of ['turn','lost','blind','flee']){
  const {w,u,t}=bench('mortar',62,{range:420});
  assert.equal(command(w,t),'');
  const aim=structuredClone(u.siege.aim);step(w,6);
  if(mode==='turn')u.h=u.holdHeading=-90*D;
  else if(mode==='blind')u.blind=6;
  else if(mode==='lost')zone(w,'smoke',xy(u,218,0,62*D),101,10,u);
  else Object.assign(t,{x:-580,z:233});
  step(w,38);
  assert.deepEqual(u.siege.aim,aim);
  if(mode==='turn'||mode==='blind'){
   assert.ok(u.siege.blocked);assert.equal(u.score.shots,0);
   step(w,50);assert.equal(w.pending.length,0);assert.equal(u.score.shots,0);assert.ok(!u.siege);assert.ok(u.cool<=2);
  }else{
   assert.ok(u.siege.kick!=null);assert.equal(u.score.shots,1);
   step(w,100);assert.equal(t.hull<t.s.hp,mode==='lost');
  }
 }
});
test('多炮塔与镜架 · 外堡避开闯入炮线的友军，日珥失去目击只保留最后位置',()=>{
 for(const blocked of [true,false]){
  const {w,u,v,t}=bench('citadel',64);
  if(blocked)Object.assign(v,xy(u,105,0,64*D),{h:154*D,holdHeading:154*D});
  assert.equal(device(w,u,t),'');step(w,115);
  assert.equal(u.score.shots>0,!blocked);
  if(blocked){assert.equal(v.hull,v.s.hp);v.z=460;step(w,120);assert.ok(u.score.shots>0)}
 }
 const {w,u,v,t}=bench('prism');
 Object.assign(v,{x:-320,z:0});
 assert.equal(command(w,t),'');step(w,16);
 const point=structuredClone(u.solar.sight);
 zone(w,'smoke',{x:135,z:0},110,10,v);t.z=75;
 assert.equal(spotted(w,t),false);
 step(w,15);assert.equal(spotted(w,t),false);assert.deepEqual(u.solar.sight,point);assert.equal(t.hull,t.s.hp);
 w.zones=[];step(w,13);close(u.solar.sight.z,t.z);
});
