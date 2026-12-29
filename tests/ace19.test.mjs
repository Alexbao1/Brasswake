import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,order,step,tick,replay,SCENARIOS} from '../src/sim/battle.js';
import {aceOf,checkAce,aceRun,useAce} from '../src/sim/ultimate.js';
import {checkDevice} from '../src/sim/devices.js';
import {drillCommand} from '../src/game/drillCommand.js';
import {bellSpec} from '../src/game/bellBattle.js';
import {HULLS,vessel} from '../src/game/hulls.js';
import {edition} from '../src/game/keel.js';
import {coords,dist,xy} from '../src/math.js';
import {spotted,zone} from '../src/sim/world.js';
import {flagshipId} from '../src/sim/officers.js';
import {hiveDeck} from '../src/game/flightDeck.js';

const bell=()=>createBattle(bellSpec());
const roundTrip=(spec,w)=>{
 const data=JSON.parse(JSON.stringify({spec,commands:w.commands,tick:w.tick}));
 const restored=replay(data.spec,data.commands,data.tick);
 assert.deepEqual(restored,w);
 return restored;
};
const cast=(w,j=true,target=4)=>order(w,[1],j?'ultimate':'skill',{target});
const still=(x,z,h=0,extra={})=>({x,z,h,speed:0,vx:0,vz:0,shaft:0,hold:true,holdHeading:h,
 path:[],guide:0,throttle:0,auto:false,autoOrders:false,fireAtWill:false,...extra});
const arena=(type='hive',foes=[still(420,0)],allies=[],extra={})=>({
 rules:12,seed:1708,setup:'meeting',friends:[type,...allies.map(a=>a.type??'kite')],
 enemies:foes.map(a=>a.type??'freight'),ai:'cadet',weather:'fair',wind:0,reefs:[],
 deployment:[still(0,0),...allies,...foes].map(({type,...p})=>p),...extra
});

test('断钟夜 · 无人代放，G 投网独用仍能救出满仓',()=>{
 const none=step(bell(),1440),net=bell();
 assert.equal(cast(net,false),'');step(net,1440);
 assert.deepEqual(none.outcome.bell,{cargo:2,hull:0,nets:0,saved:false});
 assert.equal(none.tick,1116);assert.equal(net.tick,1260);
 assert.equal(net.outcome.bell.nets,1);assert.ok(net.outcome.bell.saved);
 assert.ok(Math.abs(net.outcome.bell.hull-278.4487487052893)<1e-7);
 for(const w of [none,net]){
  assert.ok(!w.ships.some(s=>s.aceUsed));
  assert.ok(!w.commands.some(c=>c.key==='ultimate'));
 }
});

test('瞄准与拒发 · 错号、多选、暗处、失能、过近、远距及岩壁均无副作用',()=>{
 const w=bell(),u=w.ships[0];
 const before=structuredClone(w);
 for(const n of [null,NaN,Infinity,-2,1,2,3,4.1,0,'4',999]){
  assert.ok(checkAce(w,u,n));assert.equal(aceRun(w,u,n),null);
  assert.ok(cast(w,true,n));
 }
 assert.ok(order(w,[1,2],'ultimate',{target:4}));
 assert.ok(order(w,[1,1],'ultimate',{target:4}));
 assert.ok(order(w,[2],'ultimate',{target:4}));
 assert.ok(aceRun(w,u,4));assert.deepEqual(w,before);
 for(const [p,extra] of [
  [still(100,0)],[still(821,0)],[still(350,0,0,{disabled:true})],
  [still(310,0),{reefs:[{x:46,z:0,height:58,r:7}]}],
  [still(310,0),{weather:'mist',reefs:[{x:224,z:0,height:140,r:28}]}]
 ]){
  const x=createBattle(arena('hive',[p],[],extra));
  if(p.x===310&&extra?.reefs[0].x===46)x.ships[1].mark=1;
  const save=structuredClone(x);
  assert.ok(cast(x,true,2));assert.deepEqual(x,save);
 }
});

for(const firstJ of [true,false])test('共享甲板 · '+(firstJ?'J 后 G':'G 后 J')+' 不等整群回舰，不穿插回收，不吞指令',()=>{
 const spec=bellSpec(),w=createBattle(spec),u=w.ships[0],t=w.ships[3];
 const line=aceRun(w,u,4);
 assert.equal(cast(w,firstJ),'');
 assert.equal(w.flights.length,firstJ?3:4);
 assert.ok(firstJ?checkDevice(w,u,t):checkAce(w,u,4));
 if(!firstJ){
  const before=structuredClone(w);
  assert.ok(cast(w));assert.deepEqual(w,before);
 }
 const takeoff=new Set(),landed=new Set(),released=new Set(),away=new Set(),catches=new Set();
 let lastRail=0,firstDrop=0,lastLatch=0;
 const groups=new Map();
 for(let i=0;i<500;i++){
  if(i===80){
   assert.equal(takeoff.size,firstJ?3:4);
   assert.ok(w.flights.every(q=>q.flightPhase==='away'));
   const g=[u.cool,u.effect,u.lastCast,u.castAge];
   assert.equal(cast(w,!firstJ),'');
   if(!firstJ)assert.deepEqual([u.cool,u.effect,u.lastCast,u.castAge],g);
   assert.equal(w.flights.length,7);assert.equal(u.score.casts,2);
   assert.equal(u.aceUsed,true);
   const copy=structuredClone(w);
   assert.ok(cast(w));assert.deepEqual(w,copy);
  }
  if(i===53||i===152||i===248)roundTrip(spec,w);
  const previous=[...w.flights];
  tick(w);
  const occupying=w.flights.filter(q=>q.flightPhase!=='away');
  assert.ok(new Set(occupying.map(q=>q.type)).size<=1);
  for(const q of previous){
   if(q.strike){
    assert.equal(q.type,'osprey');
    if(firstJ)assert.deepEqual(q.line,line);
   }else assert.equal(q.type,'hive');
   if(q.flightPhase==='away'){
    assert.equal(q.attachment,null);
    if(!takeoff.has(q.id)){lastRail=w.time;takeoff.add(q.id)}
    if(q.home)away.add(q.id);
   }else{
    // At the handover tick the approach spline starts at q.catch.
    const slot=q.attachment??(q.run===0?q.catch:null);
    assert.ok(slot&&q.y>=hiveDeck(u.s)-.01);
    const [f,y,r]=slot.p;
    assert.ok(dist(xy(u,f,r),q)<1e-6&&Math.abs(y-q.y)<1e-6);
    if(q.flightPhase==='berthing')catches.add(q.id);
   }
   if(!w.flights.includes(q)){
    assert.equal(q.flightPhase,'berthing');assert.ok(q.run>=q.duration);
    landed.add(q.id);lastLatch=w.time;
    if(q.strike)assert.equal(q.dropped,2);
   }
  }
  for(const s of w.shots.filter(q=>q.strike)){
   if(!released.has(s.id)){
    const pilot=w.flights.find(q=>q.id===s.carrierPlane);
    assert.ok(pilot?.strike&&pilot.flightPhase==='away');
    assert.equal(dist(s,pilot),0);assert.equal(s.startY,pilot.y);
    firstDrop||=w.time;released.add(s.id);
   }
   const height=groups.get(s.id);
   if(height!==undefined)assert.ok(s.y<height);
   groups.set(s.id,s.y);
  }
 }
 assert.equal(released.size,6);assert.equal(landed.size,7);
 for(const set of [takeoff,away,catches])assert.deepEqual(set,landed);
 assert.ok(firstDrop>3&&firstDrop<10&&lastRail<8);
 assert.ok(lastLatch>13&&lastLatch<25);
 assert.equal(w.flights.length,0);assert.equal(w.bell.nets,1);
 assert.ok(u.score.damage>0&&u.cool>0);
 roundTrip(spec,w);
});

test('投弹线 · 不跟踪，不穿岩，同线第二舰和无辜友舰也在打击带内',()=>{
 for(const ally of [false,true]){
  const x=still(500,0);
  const spec=arena('hive',ally?[still(420,0)]:[still(420,0),x],ally?[x]:[]);
  const w=createBattle(spec),u=w.ships[0],target=ally?3:2;
  const line=aceRun(w,u,target);
  assert.equal(cast(w,true,target),'');
  const landings=new Map();
  for(let i=0;i<350;i++){
   tick(w);
   for(const s of w.shots.filter(s=>s.strike)){
    const p=xy({x:s.startX,z:s.startZ,h:s.h},s.range);
    const e=coords(line.a,p,line.h);
    assert.ok(e.f>=-.1&&e.f<dist(line.a,line.b)+5&&Math.abs(e.r)<line.radius);
    if(landings.has(s.id))assert.deepEqual(landings.get(s.id),p);
    landings.set(s.id,p);
   }
  }
  assert.equal(landings.size,6);
  assert.equal(u.score.shots,6);
  assert.ok(w.ships[target-1].score.taken>100);
  const collateral=w.ships[ally?1:2].score.taken;
  assert.ok(ally?collateral>0&&collateral<40:collateral>100);
  roundTrip(spec,w);
 }
 // A marked target beyond the carrier's own sight can be designated,
 // but the load must never explode under a promontory.
 const rock={x:434,z:0,r:31,height:42};
 const w=createBattle(arena('hive',[still(520,0)],[],{reefs:[rock]}));
 w.ships[1].mark=1;
 assert.equal(cast(w,true,2),'');
 step(w,400);
 assert.ok(w.events.some(e=>e.kind==='splash'&&dist(e,rock)<rock.r+2));
 assert.ok(!w.events.some(e=>e.kind==='detonate'&&dist(e,rock)<rock.r));
});

test('雨燕实舵规避 · 敌机观察一次，不会锁着转向的目标补算落点',()=>{
 const trials=[0,-1,1].map(helm=>{
  const spec=arena('swift',[still(700,0,Math.PI,{type:'hive'})]);
  Object.assign(spec.deployment[0],{h:Math.PI/2,vz:15,speed:15,shaft:15,hold:false,throttle:1,holdHeading:Math.PI/2});
  const w=createBattle(spec),u=w.ships[0],carrier=w.ships[1];
  assert.equal(useAce(w,carrier,1),'');
  const line=structuredClone(w.flights[0].line);
  assert.equal(order(w,[1],'gear',{value:3}),'');
  assert.equal(order(w,[1],'helm',{value:helm}),'');
  step(w,400);assert.equal(carrier.score.shots,6);
  return {line,damage:u.score.taken};
 });
 assert.ok(trials[0].damage>0);
 for(const q of trials.slice(1)){
  assert.deepEqual(q.line,trials[0].line);
  assert.equal(q.damage,0);
 }
});

test('目标被烟遮没后固定翼沿原线投弹，不会转投新目标',()=>{
 const w=createBattle(arena('hive',[still(468,0),still(0,297)])),u=w.ships[0];
 const q=aceRun(w,u,2);
 assert.equal(cast(w,true,2),'');step(w,61);
 zone(w,'smoke',{x:399,z:0},90,24,u);
 assert.equal(spotted(w,w.ships[1],0),false);
 order(w,[1],'focus',{target:3});
 for(let i=0;i<255;i++){
  tick(w);for(const plane of w.flights)assert.deepEqual(plane.line,q);
 }
 assert.ok(w.ships[1].score.taken>80&&w.ships[2].score.taken===0);
});

test('首航驮鲸和常备舰没有绝技，规则 1–11 无法用新指令刷次数',()=>{
 const roster=Object.values(HULLS),cap=roster.filter(s=>edition(s)==='capital'),rare=roster.filter(s=>edition(s)==='heritage');
 assert.deepEqual([cap.length,rare.length],[7,28]);
 assert.equal(aceOf('freight'),null);
 for(const s of roster){
  const u=createBattle(arena(s.key)).ships[0];
  assert.deepEqual(aceOf(u),aceOf(s.key));
  assert.equal(!!aceOf(s),edition(s)!=='line',s.key);
  if(aceOf(u))assert.ok(aceOf(u).name&&aceOf(u).hint);
 }
 for(let version=1;version<=11;version++){
  const w=createBattle(arena('hive',undefined,[],{rules:version})),copy=structuredClone(w);
  assert.ok(cast(w,true,2));assert.deepEqual(w,copy);
 }
});

test('碎日海峡 · 原艏炮按一条线贯穿，绝技发实物链弹散开，公用炮架不叠发',()=>{
 const spec=drillCommand(SCENARIOS[1]);
 for(const second of [false,true]){
  const w=createBattle(spec),u=w.ships[0];
  assert.equal(u.type,'lance');assert.equal(checkAce(w,u,10),'');
  assert.ok(checkAce(w,u,9));assert.ok(checkAce(w,u,13));
  assert.equal(cast(w,second,10),'');
  assert.ok(cast(w,!second,10));
  step(w,21);assert.equal(u.score.shots,0);
  step(w,7);
  const fired=w.shots.filter(s=>s.owner===1);
  assert.equal(fired.length,second?5:1);
  assert.ok(fired.every(q=>q.kind===(second?'chain':'lance')));
  assert.equal(new Set(fired.map(q=>q.h)).size,fired.length);
  step(w,84);
  assert.ok(u.score.hits>=1);
  assert.equal(w.ships[9].rig<.9,second);
  assert.equal(u.cool>0,!second);
  // The heron's lead point has now passed the slide stop. The adjacent
  // kite has moved into it. Do not relax the mount to keep the old lock.
  if(!second)assert.ok(checkAce(w,u,10));
  assert.equal(cast(w,!second,11),'');
  step(w,47);
  assert.equal(u.score.casts,2);assert.equal(u.score.shots,6);
  assert.deepEqual(w.debriefTrace.forward.map(g=>g.first.action).sort(),['贯穿巨铳','断帆排链'].sort());
  roundTrip(spec,w);
 }
});

function drill(type){
 const bank=['regent','crown','clock','crab'].includes(type);
 const range=type==='cyclone'?131:type==='leviathan'?-150:type==='crab'?115:type==='manta'?198:276;
 const foe=still(bank?0:range,bank?range:0,Math.PI);
 const allies=[];
 if(type==='clock')allies.push(still(71,5,0,{type:'crown'}));
 if(['dock','gull','roost','abbey','ark'].includes(type))allies.push(still(155,36,0,{crew:.5,snare:10,hull:265,kits:0,surrender:.2}));
 if(type==='ark')allies.push(still(-134,-52,0,{kits:0}));
 if(type==='ray')allies.push(still(98,41));
 if(type==='auger')allies.push(still(142,0,0,{type:'layer'}));
 if(type==='dredge'){
  allies.push(still(-38,122,0,{type:'layer'}));
 }
 const spec=arena(type,[foe],allies);
 const lead=spec.deployment[0];
 if(['furnace','auger','vigil','diver','gyro','ray'].includes(type))
  Object.assign(lead,{vx:8,speed:8,shaft:8,throttle:1,hold:false});
 if(type==='mint')lead.surrender=.46;
 if(type==='nautilus')lead.snare=9;
 const w=createBattle(spec),u=w.ships[0],t=w.ships.at(-1),v=w.ships[1];
 if(type==='dredge'||type==='auger'){assert.equal(order(w,[2],'skill',{}),'');step(w,type==='dredge'?69:27)}
 if(['mirror','nautilus','ray','citadel'].includes(type)){
  assert.equal(order(w,[1],'skill',{}),'');
  step(w,type==='mirror'?143:type==='citadel'?55:36);
 }
 const target=aceOf(u).aim==='self'?0:t.id;
 return {spec,w,u,v,t,target};
}

const actions={
 crown:({u})=>u.port>0&&u.star>0&&u.score.shots>u.points.length,
 manta:({u,t,ammo})=>u.score.shots===6&&t.crew<.97&&ammo.has('grape'),
 ark:({u,w,flights})=>flights.size===2&&u.kits===0&&w.ships[1].kits+w.ships[2].kits===4,
 dawn:({u,t,zones})=>u.mark>0&&t.mark>0&&zones.has('flash'),
 regent:({ammo})=>['chain','solid','hot'].every(a=>ammo.has(a)),
 vigil:({u,zones})=>u.smokes===u.s.smokes-1&&zones.has('decoy')&&zones.has('smoke'),
 osprey:({flights,zones})=>flights.size===3&&zones.has('mine'),
 hive:({flights,u,t})=>flights.size===3&&u.score.shots===6&&t.hull<t.startHull,
 gull:({v,flights,zones})=>flights.size===2&&zones.has('smoke')&&v.snare===0,
 cyclone:({t})=>t.x<121,
 roost:({v,flights})=>flights.size===2&&v.crew>.9&&v.surrender===0,
 dock:({u,v,w})=>w.cables.length>0&&u.x>2&&v.x<120,
 dredge:({w,v})=>w.events.some(e=>e.kind==='mine')&&v.score.taken>0,
 weaver:({t})=>t.snare>7,
 diver:({w})=>w.zones.filter(z=>z.kind==='mine'&&z.fuse<=0).length===5,
 organ:({w})=>w.zones.filter(z=>z.kind==='smoke').length===5,
 raft:({w,flights})=>flights.size===2&&w.zones.filter(z=>z.kind==='oil').length===2,
 lance:({u,t})=>u.score.shots===5&&t.rig<1,
 furnace:({w})=>w.zones.filter(z=>z.kind==='oil').length===5,
 prism:({t})=>t.blind>3,
 choir:({u,t})=>t.mark>6&&u.mark>0,
 gyro:({u})=>u.flywheel?.energy<.5&&Math.abs(u.z)>24,
 mirror:({w})=>w.zones.some(z=>z.kind==='smoke')&&!w.zones.some(z=>z.kind==='decoy'&&z.life>0),
 clock:({v,u})=>v.score.shots>0&&u.score.shots===0&&u.mark>0,
 revel:({w})=>w.zones.filter(z=>z.kind==='decoy').length===3,
 forge:({t,zones})=>zones.has('oil')&&t.fire>0,
 mint:({w,u})=>u.surrender===0&&u.mark>0&&w.zones.filter(z=>z.kind==='decoy').length===2,
 skiff:({u,ammo,flights})=>flights.size===2&&u.score.shots===4&&ammo.has('torpedo'),
 abbey:({v})=>v.surrender===0&&v.snare===0,
 nautilus:({u,zones})=>u.effect===0&&u.snare===0&&zones.has('smoke'),
 ray:({v})=>v.z>49,
 auger:({u,w})=>u.stagger>3&&w.zones.filter(z=>z.kind==='mine').length<3,
 crab:({u,t,w})=>w.cables.length===1&&u.z>10&&t.z<105,
 leviathan:({t})=>t.x< -165,
 citadel:({w,u})=>u.effect===0&&w.zones.filter(z=>z.kind==='mine'&&z.fuse<=0).length===4
};

test('各舰真实工作量 · 弹种、装备、运动、伤势及物资在单战内确有变化，存取指令可复演',()=>{
 assert.deepEqual(Object.keys(actions).sort(),Object.keys(HULLS).filter(k=>aceOf(k)).sort());
 for(const [name,effect] of Object.entries(actions)){
  const sim=drill(name),{w,u,target,spec}=sim;
  const ammo=new Set(),flights=new Set(),zones=new Set(),sample={...sim,ammo,flights,zones};
  const casts=u.score.casts,oldCool=u.cool,save=structuredClone(w);
  assert.equal(checkAce(w,u,target),'',name);
  const bad=target?0:sim.t.id;
  assert.ok(cast(w,true,bad),name);
  assert.deepEqual(w,save,name);
  assert.equal(cast(w,true,target),'',name);
  assert.equal(u.score.casts,casts+1);assert.equal(u.aceUsed,true);
  assert.equal(u.cool,oldCool,name);
  assert.ok(cast(w,true,target),name);
  assert.equal(w.commands.filter(c=>c.key==='ultimate').length,1);
  let worked=false;
  for(let i=0;i<285&&!w.outcome;i++){
   tick(w);
   for(const f of w.flights)flights.add(f.id);
   for(const a of w.shots)ammo.add(a.kind);
   for(const z of w.zones)zones.add(z.kind);
   worked||=effect(sample);
   assert.ok(w.ships.every(v=>[v.x,v.z,v.h,v.hull,v.crew,v.speed,v.kits].every(Number.isFinite)),name);
   if(i===11)roundTrip(spec,w);
  }
  assert.ok(worked,name+' 没有查到可验证的战术作用');
  roundTrip(spec,w);
  assert.ok(cast(w,true,target),name);
  assert.equal(u.score.casts,casts+1);
 }
});

test('敌舰遵守同一套起飞和选敌条件，友军指挥官及自动接敌都不代按 J',()=>{
 const spec=arena('freight',[still(415,12,Math.PI,{type:'hive',autoOrders:true})],
  [still(40,83,Math.PI,{type:'freight'})],{ai:'line'});
 const w=createBattle(spec),carrier=w.ships[2];
 step(w,300);
 assert.ok(carrier.cool>0&&!carrier.aceUsed);
 assert.ok(w.flights.some(q=>q.owner===3&&q.type==='hive'));
 for(let i=0;i<200&&!carrier.aceUsed;i++){
  const error=checkAce(w,carrier,1);tick(w);
  if(carrier.aceUsed)assert.equal(error,'');
 }
 assert.ok(carrier.aceUsed&&w.flights.filter(q=>q.strike).length===3);
 assert.equal(useAce(w,carrier,1),'本战已用过绝技');
 assert.equal(w.commands.length,0);
 step(w,280);roundTrip(spec,w);
 const strait=drillCommand(SCENARIOS[1]);
 const s=createBattle(strait);
 assert.equal(order(s,[1],'auto',{value:true}),'');
 step(s,1030);
 assert.ok(!s.ships.some(q=>!q.team&&q.aceUsed));
 roundTrip(strait,s);
});

test('换旗舰 · 受损母舰中弹，尚未弹射的机队随之停工，召回不重发绝技',()=>{
 const spec=arena('hive',[still(0,229,0,{type:'regent',fireAtWill:true})],
  [still(-179,0,0,{type:'dawn'})],{officers:{v:1,posts:[{serial:2,captain:'',tactic:'guard'}]}});
 spec.friends[0]={...vessel('hive',1),health:.15};
 const w=createBattle(spec),[hive,dawn]=w.ships;
 assert.equal(order(w,[1],'ultimate',{target:3}),'');
 assert.equal(w.flights.length,3);
 assert.ok(order(w,[2],'ultimate',{target:3}));
 step(w,66);
 assert.equal(hive.defeat,'disabled');assert.equal(flagshipId(w),2);
 assert.equal(w.flights.length,0);assert.equal(hive.score.shots,0);
 assert.equal(order(w,[2],'ultimate',{target:3}),'');
 assert.equal(order(w,[2],'skill',{}),'');
 assert.ok(hive.recalled&&!hive.disabled&&hive.aceUsed&&dawn.aceUsed);
 assert.equal(useAce(w,hive,3),'本战已用过绝技');
 step(w,163);
 assert.equal(w.commands.filter(c=>c.key==='ultimate').length,2);
 roundTrip(spec,w);
});

test('回收窗口 · 旋翼机正在着舰时拒发，落稳可重试且不花第二次次数',()=>{
 const w=bell();
 assert.equal(cast(w,false),'');
 step(w,200);assert.ok(w.flights.some(f=>f.flightPhase==='berthing'));
 const save=structuredClone(w);
 assert.match(cast(w),/起降/);assert.deepEqual(w,save);
 step(w,76);assert.equal(w.flights.length,0);
 assert.equal(cast(w),'');step(w,440);
 assert.equal(w.flights.length,0);assert.equal(w.ships[0].score.shots,6);
 assert.equal(w.ships[0].score.casts,2);roundTrip(bellSpec(),w);
});

test('占用条件 · 空舱、未展开、意外失去目击以及不成立的炮位不能消耗 J',()=>{
 for(const type of ['mirror','ray','citadel','nautilus','mint','abbey','dock','gull','roost','ark','dredge','leviathan','cyclone','vigil','gyro','furnace','prism','clock','regent','crown']){
  const w=createBattle(arena(type)),u=w.ships[0],target=aceOf(u).aim==='self'?0:2;
  const copy=structuredClone(w);
  assert.ok(checkAce(w,u,target),type);assert.ok(cast(w,true,target),type);
  assert.deepEqual(w,copy,type);
 }
 const w=createBattle(arena()),u=w.ships[0];
 assert.equal(checkAce(w,u,2),'');
 zone(w,'smoke',w.ships[1],45,9,u);
 assert.ok(cast(w,true,2));assert.ok(!u.aceUsed);
 step(w,182);assert.equal(cast(w,true,2),'');
});

test('大雾伏击 · 对方的判断同样受视野约束，不能凭舰号投弹',()=>{
 const w=createBattle(arena('freight',[still(608,0,Math.PI,{type:'hive',autoOrders:true,hull:318})],[],{weather:'mist',ai:'line'}));
 const carrier=w.ships[1];
 assert.equal(spotted(w,w.ships[0],1),false);
 assert.ok(useAce(w,carrier,1));
 step(w,480);
 assert.ok(!carrier.aceUsed);assert.equal(carrier.score.casts,0);
});

test('最外圈 · 音波、镜光和尾浪都能抵达标称边界，越界一米不受影响',()=>{
 for(const [name,edge] of [['choir',445],['prism',535],['leviathan',-(165+.41*108)]]){
  for(const outside of [false,true]){
   const d=edge+(outside?Math.sign(edge):0);
   const w=createBattle(arena(name,[still(d,0,Math.PI)])),t=w.ships[1];
   const why=cast(w,true,name==='prism'?2:0);
   if(name!=='choir'&&outside)assert.ok(why);
   else assert.equal(why,'');
   step(w,77);
   const moved=Math.abs(t.x-d)>.01;
   assert.equal(!!(moved||t.blind||t.mark),!outside,name);
  }
 }
});
