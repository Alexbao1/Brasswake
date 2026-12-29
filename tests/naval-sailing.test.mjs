import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,order,step,replay} from '../src/sim/battle.js';
import {waterSpeed} from '../src/sim/world.js';
import {currentGear} from '../src/sim/navalHelm.js';
import {splitDrive,underSail} from '../src/sim/navalSail.js';
import {checkDevice} from '../src/sim/devices.js';
import {sailFactor,NO_GO} from '../src/game/propulsion.js';
import {BATTLE_RULES} from '../src/game/battleRules.js';
import {newCampaign} from '../src/game/campaign.js';
import {stats} from '../src/game/hulls.js';
import {D} from '../src/math.js';
import {helmLabels} from '../src/ui/bridgeOrders.js';
import {bridgeSolution} from '../src/ui/bridge.js';
import {drill,still,fitted,fleetTrial} from '../tools/naval-sailing.mjs';

const types=['kite','swift','winch','freight'];
const gear=(w,value)=>assert.equal(order(w,[1],'gear',{value}),'');
const helm=(w,value)=>assert.equal(order(w,[1],'helm',{value}),'');
const cast=w=>assert.equal(order(w,[1],'skill'),'');
const close=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,x+' ≠ '+y);
const lead=w=>w.ships[0];

test('预置演练 · 有初速的帆船和轮船以对应帆面和轴速出场，显式停车部署不被覆盖',()=>{
 const spec={friends:[fitted('kite'),fitted('winch',2,1)],enemies:['freight'],reefs:[]};
 const w=createBattle(spec),[flag,mate]=w.ships;
 assert.ok(flag.speed>0&&mate.speed>0);
 close(flag.canvas,flag.speed/flag.s.speed);close(mate.shaft,mate.speed);
 const explicit=createBattle({...spec,deployment:[{...still,canvas:0},{...still,shaft:-2}]});
 close(explicit.ships[0].canvas,0);close(explicit.ships[1].shaft,-2);
});

test('四种新档旗舰只带一艘拾潮出港，原船加装机组可拆回，旧型号沿用机械动力',()=>{
 assert.ok(BATTLE_RULES>=7);
 for(const type of types){
  const c=newCampaign({founder:{},lead:type});
  const group=c.fleet.map(id=>c.ships.find(v=>v.id===id));
  assert.deepEqual(group.map(v=>v.type),[type,'swift']);
  assert.deepEqual(c.fleet,[1,4]);
  assert.equal(c.watch.posts[4].captain,'maeve');
  assert.ok(c.watch.names.includes('yan')&&!Object.values(c.watch.posts).some(p=>p.captain==='yan'));
  assert.ok(group.every(v=>v.drivetrain==='sail'&&stats(v).drive==='sail'));
 }
 for(const type of types){
  const ship=fitted(type);
  for(const fit of [0,1,2,3,1,0]){
   ship.fit[1]=fit;
   const spec=drill(type,fit),w=createBattle(spec),u=lead(w);
   const sail=fit===0||fit===3;
   assert.equal(underSail(w,u),sail);assert.equal(stats(ship).drive,u.s.drive);
   const drive=sail?'sail':type==='swift'?'paddle':type==='kite'||fit===2?'twin':'screw';
   assert.equal(u.s.drive,drive);
   const {more,less,stop}=helmLabels(w,u);
   assert.deepEqual([more,less,stop],sail?['展帆','收帆','全收帆']:
    drive==='paddle'?['加轮速','减轮速','停轮']:['进一挡','退一挡','停车']);
   assert.equal(ship.drivetrain,'sail');
  }
  const old=createBattle({...drill(type),friends:[type],rules:6});
  assert.equal(underSail(old,lead(old)),false);
  assert.equal(splitDrive(old,lead(old)),false);
  gear(old,-1);assert.equal(currentGear(old,lead(old)),-1);
 }
});

test('六类实船 · 舵台增减和归零键随动力变化，旧战局保留原车钟',()=>{
 for(const [type,drive,more,less,stop] of [
  ['swift','paddle','加轮速','减轮速','停轮'],
  ['kite','twin','进一挡','退一挡','停车'],
  ['winch','screw','进一挡','退一挡','停车'],
  ['dawn','living','加力','收力','停游'],
  ['gyro','vector','加推力','减推力','停推'],
  [fitted('swift'),'sail','展帆','收帆','全收帆']
 ]){
  const w=createBattle({...drill(),friends:[type]}),u=lead(w);
  assert.equal(u.s.drive,drive);
  const labels=helmLabels(w,u);
  assert.deepEqual([labels.more,labels.less,labels.stop],[more,less,stop]);
  const old=helmLabels({...w,rules:6},u);
  assert.deepEqual([old.more,old.less,old.stop],['进一挡','退一挡','车钟停车']);
 }
});

test('收帆停稳压舵没有偏航，拒绝倒车不夺权、不撤回航线、不删除撤离令',()=>{
 for(const type of types){
  const w=createBattle(drill(type)),u=lead(w);
  helm(w,1);step(w,120);
  close(u.speed,0);close(u.h,0);close(u.x,0);close(u.z,0);
  assert.equal(order(w,[],'retreat'),'');
  const state=structuredClone(w);
  assert.match(order(w,[1],'gear',{value:-1}),/不能倒车/);
  assert.deepEqual(w,state);
  assert.equal(currentGear(w,u),0);
  assert.equal(order(w,[],'retreat',{cancel:true}),'');
  close(u.throttle,0);
 }
});

test('正顶风无舵令不自转，四型展帆后可分别向两侧飘落出风',()=>{
 for(const type of types)for(const side of [-1,1]){
  const w=createBattle(drill(type)),u=lead(w);
  gear(w,3);step(w,120);
  close(u.speed,0);close(u.h,0);assert.ok(u.canvas>.95);
  helm(w,side);step(w,80);
  assert.ok(side*u.h>0&&side*u.leeway>0&&side*u.z>0);
  assert.equal(u.speed,0);
  step(w,510);
  assert.ok(side*u.h>NO_GO&&u.speed>1,type+' '+side);
  const before=u.speed;
  gear(w,0);assert.equal(u.speed,before);helm(w,0);
  step(w,650);
  close(u.speed,0);close(u.canvas,0);close(u.leeway,0);close(u.shaft,0);
 }
});

test('帆力按损伤和风向各计一次，横风漂移随舷侧反向，逆风低速有代价',()=>{
 for(const deg of [0,51,90,180,-90]){
  const w=createBattle(drill('kite',0,Math.PI+deg*D)),u=lead(w);
  u.rig=.75;u.parts[2]=.74;u.crew=.93;
  const top=u.s.speed*.75*(.44+.56*.74)*(.72+.28*.93);
  close(waterSpeed(w,u),top);
  gear(w,3);step(w,420);
  close(u.speed,top*sailFactor(0,w.wind));close(u.vx,u.speed);close(u.vz,u.leeway);
  if(Math.abs(deg)===90)assert.ok(u.z*deg<0&&u.trim*deg<0);
 }
});

test('差动限定为分轴、明轮、全向，单桨只在获得水流后压舵，倒车需过渡',()=>{
 for(const [type,fit,split] of [['winch',1,false],['winch',2,true],['swift',1,true],['kite',1,true],['freight',1,false],['freight',2,true]]){
  const w=createBattle(drill(type,fit)),u=lead(w);
  helm(w,1);step(w,100);
  assert.equal(splitDrive(w,u),split);assert.equal(u.speed,0);
  assert.equal(u.h>.04,split);assert.equal(u.pivot>.1,split);
  helm(w,0);gear(w,3);step(w,280);
  const forward=u.speed;gear(w,-1);step(w,1);
  assert.ok(u.speed>0&&u.speed<=forward);
  step(w,500);assert.ok(u.speed<0);
 }
 const w=createBattle({...drill(),friends:['gyro']});
 helm(w,-1);step(w,120);assert.ok(lead(w).h<0);
});

test('雨燕调帆过风在左、右舷均可帮助起步，不预置明轮九十度右旋',()=>{
 for(const side of [-1,1]){
  const spec=drill('swift'),w=createBattle(spec),plain=createBattle(spec),u=lead(w);
  assert.match(checkDevice(w,u),/展帆/);
  for(const v of [plain,w]){gear(v,3);helm(v,side)}
  const g=bridgeSolution(w,u,null,null).mount;
  assert.equal(g.name,'调帆过风');assert.equal(g.ready,true);
  cast(w);step(w,160);step(plain,160);
  assert.ok(u.h*side>lead(plain).h*side&&u.speed>lead(plain).speed);
  close(u.turnLeft,0);assert.equal(u.pivot,0);assert.ok(u.cool>0);
  assert.equal(u.score.casts,1);
  assert.equal(w.events.find(e=>e.kind==='device').label,'调帆过风');
  assert.deepEqual(replay(spec,w.commands,w.tick),w);
 }
 const powered=createBattle(drill('swift',1)),p=lead(powered);
 assert.match(checkDevice(powered,p),/5.9 节/);
 assert.equal(p.s.trait.action,'差动明轮');
});

test('鸢尾张侧帆有风才加速，期间仍可转舵、全收帆，拒绝顶风空耗',()=>{
 const head=createBattle(drill('kite'));gear(head,3);
 assert.match(order(head,[1],'skill'),/顶风/);
 assert.equal(lead(head).score.casts,0);assert.equal(lead(head).cool,0);
 const spec=drill('kite',3,Math.PI/2),w=createBattle(spec),plain=createBattle(spec),u=lead(w);
 gear(w,3);gear(plain,3);cast(w);step(w,70);step(plain,70);
 assert.equal(u.s.trait.action,'张侧帆');assert.ok(u.speed>lead(plain).speed);
 helm(w,1);step(w,37);assert.ok(u.h>.03);
 gear(w,0);step(w,59);assert.ok(u.effect>0&&u.speed>0);close(u.shaft,0);
 assert.deepEqual(replay(spec,w.commands,w.tick),w);
 const fittedKite=createBattle(drill('kite',1));
 assert.equal(lead(fittedKite).s.trait.action,'鼓风冲程');
});

test('鲸钩和驮鲸收帆时仍可用鲸叉转架和浮桶，换装不会移除专用工具',()=>{
 for(const fit of [0,1,2,3]){
  const w=createBattle(drill('winch',fit,Math.PI,{deployment:[still,{...still,x:185,z:55,h:Math.PI,released:true}]}));
  assert.equal(lead(w).s.trait.action,'鲸索绞盘');
  assert.equal(order(w,[1],'skill',{target:2}),'');
  assert.ok(w.cables.some(c=>c.phase==='aim'));
  const q=createBattle(drill('freight',fit));cast(q);
  assert.ok(q.zones.some(z=>z.kind==='decoy'));
 }
});

test('航点领航与僚舰换舷受舵速约束，迎风、横风和顺风都能收拢',()=>{
 for(const type of ['kite','winch','freight'])for(const wind of [0,35,-40,90,180]){
  const r=fleetTrial({lead:type,wind,range:595});
  assert.ok(r.arrival>0&&r.mark<55,type+' '+wind);
  assert.ok(!r.impact&&r.errors.every(n=>n<50)&&r.speeds.every(n=>Math.abs(n)<.15),JSON.stringify(r));
  assert.ok(r.maxStep<1&&r.maxTurn<.4);
  if(wind===0)assert.ok(r.tacks>=1);
 }
});
