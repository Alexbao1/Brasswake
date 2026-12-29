import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,order,replay,step,tick} from '../src/sim/battle.js';
import {defeat,spotted} from '../src/sim/world.js';
import {addressees,channel,flagshipId,signalLine} from '../src/sim/officers.js';
import {checkSignalDevice} from '../src/sim/devices.js';
import {gunWindow,gunSight} from '../src/sim/guns.js';
import {clearForAction} from '../src/sim/navalBattery.js';
import {currentGear} from '../src/sim/navalHelm.js';
import {drillCommand} from '../src/game/drillCommand.js';
import {bellSpec} from '../src/game/bellBattle.js';

const berth=(x,z,h=0)=>({x,z,h,vx:0,vz:0,speed:0,shaft:0,path:[],guide:0,hold:true,
 holdHeading:h,auto:false,autoOrders:false,fireAtWill:false});
function book(second='hive',rules=12){
 return drillCommand({rules,friends:['kite',second,'heron','osprey'],enemies:['swift','freight'],
  seed:9188,reefs:[],weather:'fair',ai:'cadet',
  deployment:[berth(0,0),berth(-102,92),berth(-169,-60),berth(-285,96),berth(0,-261),berth(190,-304)]});
}
const signal=(w,arg)=>order(w,[1],'pennant',arg);
const use=(w,ships,target)=>signal(w,{ships,target,tactic:'device'});
const repeat=(w,spec)=>assert.deepEqual(replay(spec,structuredClone(w.commands),w.tick),w);

test('规则 12 · 多选收令按战斗舰号，按各自传令延时执行，有选择地保留站位和舵令',()=>{
 const spec=book(),w=createBattle(spec),[f,a,b,c]=w.ships;
 const ships=[4,2],map={ships,tactic:'focus',target:6};
 assert.deepEqual(addressees(w,map),[a,c]);
 assert.equal(order(w,[1],'gear',{value:2}),'');
 assert.equal(signal(w,map),'');
 const first=a.watch.pending.due,last=c.watch.pending.due;
 assert.equal(first,channel(w,a,'focus').ticks);
 assert.ok(first<last);
 assert.equal(b.watch.pending,null);
 assert.equal(order(w,[1],'fleetForm',{form:'abreast'}),'');
 assert.equal(use(w,ships,5),'');
 assert.ok(a.watch.pendingDevice&&c.watch.pendingDevice);
 assert.equal(b.watch.pendingDevice,null);
 ships.length=0;
 assert.deepEqual(w.commands[1].args.ships,[4,2]);
 step(w,first-1);
 assert.notEqual(a.watch.tactic,'focus');
 assert.equal(a.score.casts,0);
 assert.match(signalLine(w),/待回旗/);
 tick(w);
 assert.equal(a.watch.tactic,'focus');assert.notEqual(c.watch.tactic,'focus');
 assert.equal(a.watch.target,6);assert.equal(a.watch.pendingDevice,null);
 assert.equal(a.score.casts,1);assert.equal(c.score.casts,0);
 assert.ok(w.flights.some(q=>q.owner===2&&q.target===5));
 step(w,last-first);
 assert.equal(c.watch.target,6);assert.equal(c.score.casts,1);
 assert.ok(w.flights.some(q=>q.owner===4&&q.target===5));
 assert.equal(b.watch.tactic,b.watch.standing);
 assert.equal(a.watch.formation,'abreast');assert.equal(b.watch.formation,'abreast');
 assert.equal(currentGear(w,f),2);
 repeat(w,spec);
});

test('空选、重复、越队、混用、失能和旧规则的新指令均不能退回全队广播',()=>{
 const w=createBattle(book());
 for(const ships of [[],[1],[2,2],[3,5],[0],[99],['2'],null,2,[3.5],undefined]){
  assert.ok(signal(w,{tactic:'strike',ships}),'invalid: '+JSON.stringify(ships));
 }
 for(const more of [{ship:2},{division:1}])assert.ok(signal(w,{ships:[2,3],tactic:'strike',...more}));
 assert.ok(order(w,[3],'pennant',{tactic:'strike',ships:[2]}));
 defeat(w,w.ships[2]);assert.ok(use(w,[2,3],5));
 assert.equal(w.commands.length,0);
 assert.ok(w.ships.every(u=>!u.watch?.pending&&!u.watch?.pendingDevice));
 assert.equal(signal(w,{ship:2,tactic:'strike'}),'');
 assert.equal(signal(w,{division:1,tactic:'rear'}),'');
 const old=createBattle(book('hive',11));
 assert.ok(signal(old,{tactic:'strike',ships:[2]}));
 assert.ok(signal(old,{tactic:'device',ship:2,target:5}));
 assert.equal(signal(old,{tactic:'focus',division:1,target:5}),'');
 assert.ok(!('pendingDevice' in old.ships[1].watch));
});
test('只对指定舰发动，重复不延时，改令覆盖旧目标，失败不牵连另一艘',()=>{
 const spec=book(),w=createBattle(spec),[,a,b]=w.ships;
 assert.equal(use(w,[2,3],5),'');
 const first=a.watch.pendingDevice.due,second=b.watch.pendingDevice.due;
 step(w,8);
 assert.ok(use(w,[2,3],5));assert.equal(a.watch.pendingDevice.due,first);
 assert.equal(use(w,[2],6),'');
 assert.ok(a.watch.pendingDevice.due>first);assert.equal(b.watch.pendingDevice.due,second);
 step(w,first-w.tick);assert.equal(a.score.casts,0);
 step(w,20);
 assert.equal(w.flights.length,4);
 assert.ok(w.flights.every(q=>q.target===6));
 assert.ok(w.ships[4].mark>0&&w.ships[5].mark===0);
 assert.equal(a.watch.tactic,'guard');
 assert.ok(use(w,[2],5));
 repeat(w,spec);
});
test('出令与收令都核实视野、装置、范围、舰体与受令身份',()=>{
 for(const failure of ['smoke','sunk','far','cool','disabled','handover']){
  const w=createBattle(book()),[f,a,,,t]=w.ships;
  assert.equal(use(w,[2],5),'');
  const due=a.watch.pendingDevice.due;
  step(w,due-1);
  if(failure==='smoke')w.zones.push({kind:'smoke',x:t.x,z:t.z,r:60,life:3,total:3,owner:5,team:1});
  if(failure==='sunk')defeat(w,t);
  if(failure==='far')t.z=-1010;
  if(failure==='cool')a.cool=8;
  if(failure==='disabled')defeat(w,a);
  if(failure==='handover')defeat(w,f);
  if(failure==='smoke'){assert.equal(spotted(w,t,0),false);assert.ok(use(w,[3],5))}
  tick(w);
  assert.ok(!a.watch?.pendingDevice);
  assert.equal(a.score.casts,0,failure);
  if(failure==='handover'){assert.equal(flagshipId(w),2);assert.equal(a.watch,undefined)}
  else if(failure!=='disabled')assert.match(w.officers.recent.text,/未执行/);
  assert.ok(!w.flights.some(q=>q.owner===2));
  step(w,18);assert.equal(a.score.casts,0);
 }
});
test('指定救援不转给更重伤友舰，不能给敌舰救援或给自己投网',()=>{
 const w=createBattle(book('gull')),[f,a,b]=w.ships;
 f.hull*=.41;b.hull*=.78;
 assert.ok(use(w,[2],5));assert.ok(use(w,[2],2));
 assert.equal(checkSignalDevice(w,a,3),'');
 assert.equal(use(w,[2],3),'');
 step(w,a.watch.pendingDevice.due);
 assert.equal(w.flights.length,2);assert.ok(w.flights.every(q=>q.owner===2&&q.target===3));
 const v=createBattle(book());
 for(const target of [0,1,2,-2,6.4,99,null,'5'])assert.ok(use(v,[2],target));
 v.ships[2].cool=1;
 assert.ok(use(v,[2,3],5));assert.equal(v.ships[1].watch.pendingDevice,null);
 const self=createBattle(book('freight'));
 assert.ok(use(self,[2],5));assert.equal(use(self,[2],0),'');
 step(self,self.ships[1].watch.pendingDevice.due);
 assert.ok(self.zones.some(z=>z.kind==='decoy'&&z.owner===2));
});

test('射击修正沿目标船首，预览和实际偏转一致，零修正不改变默认开炮',()=>{
 const spec=book(),w=createBattle(spec),[u,,,,t]=w.ships;
 const before=structuredClone(w),line=gunSight(w,u,t,-1);
 const out=gunSight(w,u,t,-1,55),back=gunSight(w,u,t,-1,-55);
 assert.equal(out.lead.x-line.lead.x,55);assert.equal(out.lead.z,line.lead.z);
 assert.equal(back.lead.x-line.lead.x,-55);assert.deepEqual(w,before);
 const salvo=(trim,s=spec)=>{
  const v=createBattle(s);
  assert.equal(order(v,[1],'fire',{target:5,...(trim==null?{}:{trim})}),'');
  const headings=v.pending.map(p=>p.h);
  step(v,62);repeat(v,s);
  return {headings,hits:v.ships[0].score.hits};
 };
 const normal=salvo(),front=salvo(80),rear=salvo(-80);
 assert.deepEqual(salvo(0),normal);
 assert.ok(front.headings.every((h,i)=>h>normal.headings[i]));
 assert.ok(rear.headings.every((h,i)=>h<normal.headings[i]));
 assert.ok(normal.hits>front.hits&&normal.hits>rear.hits);
 assert.deepEqual(salvo(-50,book('hive',11)),salvo(0,book('hive',11)));
 const bell=createBattle(bellSpec()),[h,,,r]=bell.ships;
 const p=gunSight(bell,h,r,-1,12).lead,q=gunSight(bell,h,r,-1).lead;
 assert.ok(Math.abs(p.x-q.x-12*Math.cos(r.h))<1e-7);
 assert.ok(Math.abs(p.z-q.z-12*Math.sin(r.h))<1e-7);
});

test('超距修正、不可见敌舰、失效锁定与修正后友军挡线不空耗炮弹',()=>{
 const w=createBattle(book()),[u,a,,,t]=w.ships;
 const seed=w.seed;
 for(const trim of [81,-80.001,Infinity,NaN,null,'3',{}]){
  assert.ok(gunWindow(w,u,t,-1,trim).error);
  assert.ok(order(w,[1],'fire',{target:5,trim}));
 }
 for(const target of [1,2,99,-1,'5'])assert.ok(order(w,[1],'fire',{target,trim:0}));
 assert.ok(order(w,[1],'fire',{trim:2}));
 Object.assign(a,berth(41,-143,Math.PI/2));
 assert.equal(gunWindow(w,u,t,-1).error,'');
 assert.match(gunWindow(w,u,t,-1,74).error,/遮挡/);
 assert.ok(order(w,[1],'fire',{target:5,trim:74}));
 defeat(w,t);
 assert.ok(order(w,[1],'skill',{target:5}));
 assert.ok(order(w,[1],'fire',{target:5}));
 assert.equal(w.seed,seed);assert.equal(u.port,0);assert.equal(w.pending.length,0);
});
test('海上交战解缆预令保留修正量，炮位就绪时目标离开则撤销',()=>{
 for(const lost of [false,true]){
  const w=createBattle(book()),[u,,,,t]=w.ships;
  w.marine=true;clearForAction(w,u);
  assert.equal(order(w,[1],'fire',{target:5,trim:62}),'');
  assert.equal(u.unlash.port.trim,62);
  const at=u.unlash.port.at;
  step(w,at-1);
  if(lost)defeat(w,t);
  tick(w);
  const shots=w.pending.filter(p=>p.owner===1);
  if(lost){assert.equal(u.port,0);assert.equal(shots.length,0)}
  else{assert.ok(shots.length>0);assert.ok(shots.every(p=>p.h>-Math.PI/2))}
 }
});
test('分层齐射的指定目标收到旗前驶出炮界，不能改打仍在射界内的一艘',()=>{
 const spec=book('regent');
 spec.deployment[1]=berth(-85,119);
 spec.deployment[2]=berth(164,50);
 spec.deployment[4]=berth(-80,-185);
 spec.deployment[5]=berth(-177,-210);
 const w=createBattle(spec),[,a,,,b,c]=w.ships;
 assert.equal(use(w,[2],6),'');
 step(w,a.watch.pendingDevice.due-1);
 c.x=690;
 assert.equal(checkSignalDevice(w,a,b.id),'');
 assert.ok(checkSignalDevice(w,a,c.id));
 tick(w);assert.equal(a.score.casts,0);assert.equal(a.cool,0);
 assert.equal(a.watch.pendingDevice,null);
 assert.ok(!w.pending.some(p=>p.owner===a.id));
 assert.equal(use(w,[2],5),'');
 step(w,a.watch.pendingDevice.due-w.tick);
 assert.equal(a.score.casts,1);
 assert.ok(w.pending.some(p=>p.owner===a.id));
});
