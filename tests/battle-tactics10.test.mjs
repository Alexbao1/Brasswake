import test from 'node:test';
import assert from 'node:assert/strict';
import {vessel} from '../src/game/hulls.js';
import {createBattle,step,order,replay,tick,SCENARIOS} from '../src/sim/battle.js';
import {practiceSpec} from '../src/game/battleRules.js';
import {channel,updateOfficers} from '../src/sim/officers.js';
import {readyToRush,chargeError} from '../src/sim/battleTactics.js';
import {intelLevel} from '../src/sim/battleIntel.js';

import {shotBlocked} from '../src/sim/guns.js';
import {deviceTip,deviceSolution} from '../src/ui/tacticalAdvice.js';
import {bridgeSolution} from '../src/ui/bridge.js';
import {watchNote} from '../src/ui/battleIntel.js';
import {maintain} from '../src/sim/devices.js';
const ship=(type,i,faction='court')=>({...vessel(type,i),faction});
const drill=(type='bastion',same='court',bearing='bow',escort=['kite','kite'])=>practiceSpec({...SCENARIOS[0],
 rules:10,friends:[ship(type,13),...escort.map((s,i)=>ship(s,17+i,same))],form:'wedge',
 enemies:['freight','swift'],officers:{v:1,posts:[]},bearing,reefs:[]});

import {collide} from '../src/sim/helm.js';
import {hullContact,hullImpact} from '../src/sim/ram.js';
import {STEP,defeat} from '../src/sim/world.js';
function touch(type,approachSpeed=14,{rules=10,friendly=false,target='freight',effect=false,offset=0,stern=false,toward=0}={}){
 // Find the first overlap of the real waterline capsules, without
 // assuming a particular beak length or counting tangential velocity.
 const w=createBattle({rules,reefs:[],friends:friendly?[type,target]:[type],enemies:friendly?['swift']:[target]});
 const [f,t,r]=w.ships;if(r)Object.assign(r,{x:550,z:610});
 Object.assign(f,{x:0,z:0,h:stern?Math.PI:0,speed:stern?-approachSpeed:approachSpeed,vx:approachSpeed,vz:0,effect:effect?3:0});
 Object.assign(t,{h:Math.PI/2,speed:0,vx:-toward,vz:0,z:offset});
 let lo=0,hi=190;
 for(let i=0;i<18;i++){t.x=(lo+hi)/2;if(hullContact(w,f,t))lo=t.x;else hi=t.x}
 t.x=lo-.05;
 const c=hullContact(w,f,t);
 collide(w,STEP);const hit=w.events.find(e=>e.kind==='crash');
 return {hit,f,t,w,c};
}

test('实船相撞 · 同一速度和几何，友船照样受伤但不记功，速度翻倍会加剧后果',()=>{
 const a=touch('kite'),b=touch('kite',14,{friendly:true}),old=touch('kite',14,{friendly:true,rules:9});
 for(const k of ['hitA','hitB']){
  assert.equal(a.hit[k],b.hit[k]);
  assert.ok(b.hit[k]>old.hit[k]*2);
 }
 assert.ok(a.hit.hitA>90&&a.hit.hitB>100);
 assert.equal(b.t.score.damage+b.f.score.damage,0);
 assert.equal(a.f.score.damage,a.hit.hitB);
 const slow=touch('swift',8),fast=touch('swift',16);
 assert.ok(fast.hit.hitA>slow.hit.hitA*4);
 assert.ok(!touch('kite',4.4).hit);
 const before=[a.f.hull,a.t.hull];
 hullImpact(a.w,a.t,a.f,a.c,14);
 assert.deepEqual([a.f.hull,a.t.hull],before);
 const third={...a.t,id:3,parts:a.t.parts.slice(),score:{...a.t.score}};
 a.w.ships.push(third);
 hullImpact(a.w,a.f,third,a.c,14);
 assert.ok(a.f.hull<before[0]&&third.hull<before[1]);
});

test('冲角看实际接触处 · 艏撞对准中段可伤轮机，偏心推转，艉撞和泊定的钻头不触发',()=>{
 const nose=touch('bastion',9,{effect:true}),bare=touch('bastion',9),off=touch('bastion',9,{effect:true,offset:12});
 assert.ok(nose.hit.pointA);assert.match(nose.hit.actionA,/轮机/);
 assert.ok(nose.t.parts[2]<bare.t.parts[2]*.25);
 assert.equal(nose.hit.hitB,bare.hit.hitB);
 assert.ok(Math.abs(off.t.spin)>.06);assert.match(off.hit.actionA,/撞偏/);
 assert.ok(nose.hit.hitB>nose.hit.hitA*3);
 const reverse=touch('bastion',9,{effect:true,stern:true});
 assert.ok(!reverse.hit.pointA);assert.ok(reverse.hit.hitA>nose.hit.hitA);
 const drill=touch('auger',9,{effect:true});
 assert.equal(drill.t.coiled,6);assert.equal(drill.t.coilSource,drill.f.id);
 const still=touch('auger',0,{effect:true,toward:9});
 assert.ok(!still.hit.pointA);assert.equal(still.t.coiled,0);
 const ally=touch('auger',9,{effect:true,friendly:true});
 const hull=ally.t.hull;
 maintain(ally.w,ally.t,.05);
 assert.ok(ally.t.coiled>0&&ally.t.hull<hull);
 assert.equal(ally.f.score.damage,0);
 assert.match(deviceTip(nose.f,nose.w),/7 秒内锁舵/);
 assert.match(deviceTip(drill.f,drill.w),/10 秒.*修正航向/);
});

test('冲撞令 · 选定单舰且确有视野才执行，烟、礁、失能和撤离均可打断',()=>{
 const spec=drill();delete spec.officers;
 const w=createBattle(spec),[f,,,t]=w.ships;
 assert.ok(order(w,[1,2],'ram',{target:t.id}));assert.ok(order(w,[1],'ram'));
 assert.ok(order(w,[1],'ram',{target:2}));
 const mid={x:0,z:0,r:80};
 w.reefs=[mid];assert.match(chargeError(w,f,t),/看得见|礁石/);w.reefs=[];
 w.zones=[{kind:'smoke',life:8,...mid}];t.flash=1;
 assert.equal(intelLevel(w,t),'silhouette');
 assert.ok(order(w,[1],'ram',{target:t.id}));assert.equal(w.commands.length,0);
 w.zones=[];assert.equal(order(w,[1],'ram',{target:t.id}),'');
 assert.ok(f.charge);w.zones=[{kind:'smoke',life:8,...mid}];step(w,5);
 assert.ok(!f.charge&&!f.attack&&!f.auto);
 w.zones=[];assert.equal(order(w,[1],'ram',{target:t.id}),'');
 assert.equal(order(w,[1],'retreat'),'');assert.ok(!f.charge&&w.withdrawal);
 const back=createBattle(spec);
 assert.equal(order(back,[1],'ram',{target:t.id}),'');defeat(back,back.ships[0],back.ships[3]);
 assert.ok(!back.ships[0].charge);
 const old=createBattle({...spec,rules:9});
 assert.match(order(old,[1],'ram',{target:t.id}),/旧战局/);
 assert.equal(old.commands.length,0);
});

test('同造护卫须等旗号，分两舷让路，在真实冲撞前以现有炮组打伤索具，随后换回原弹种',()=>{
 const spec={...drill('bastion','court','bow',['swift','swift']),form:'abreast'};
 const w=createBattle(spec),[f,x,y,t]=w.ships;
 assert.equal(order(w,[1],'ram',{target:t.id}),'');
 tick(w);
 const due=x.watch.cover.due;
 assert.match(watchNote(w,x,f).order,/等待冲撞旗号/);
 assert.match(watchNote(w,f,f).order,/全速拦撞/);
 assert.equal(due,w.tick+channel(w,x,'focus').ticks);
 step(w,due-w.tick-1);assert.equal(x.ammo,'solid');
 tick(w);assert.equal(x.ammo,'chain');
 step(w,5);assert.ok(x.watch.flank.side*y.watch.flank.side<0);
 assert.ok(x.goal.h*y.goal.h<0);
 assert.match(watchNote(w,x,f).order,/链弹掩护/);
 let rush=0,first=0,damage=0;
 while(w.tick<440&&!w.outcome&&f.charge){
  if(!rush&&readyToRush(w,f,t)){
   assert.equal(order(w,[1],'skill',{target:t.id}),'');
   rush=w.tick;assert.match(deviceSolution(w,f,t).status,/生效中/);
  }
  tick(w);
  if(!first&&w.shots.some(s=>s.kind==='chain'&&(s.owner===x.id||s.owner===y.id)))first=w.tick;
  if(!damage&&t.rig<1)damage=w.tick;
 }
 const hit=w.events.find(e=>e.kind==='crash'&&e.a===1&&e.b===t.id);
 assert.ok(rush&&first&&damage>first&&hit?.pointA&&damage<hit.t/STEP);
 assert.ok(!f.charge&&hit.hitA>0&&hit.hitB>0);
 assert.ok(!w.events.some(e=>e.kind==='crash'&&e.friendly));
 step(w,5);assert.equal(x.ammo,'solid');assert.equal(y.ammo,'solid');
 assert.ok(!x.watch.cover&&!y.watch.cover);
 assert.deepEqual(replay(spec,JSON.parse(JSON.stringify(w.commands)),w.tick),w);
});

test('舰桥区分僚舰报告与本舰目视，冲刺中按实船舵机提示接管',()=>{
 const w=createBattle(drill()),[f,x,,t]=w.ships;
 Object.assign(x,{x:t.x,z:t.z+130});
 const mid={x:(f.x+t.x)/2,z:(f.z+t.z)/2,r:35};
 w.reefs=[mid];
 assert.equal(intelLevel(w,t),'identified');
 assert.match(bridgeSolution(w,f,t,t).advice.text,/礁石/);
 w.reefs=[];w.zones=[{...mid,kind:'smoke',life:5}];
 assert.equal(intelLevel(w,t),'identified');
 assert.match(order(w,[f.id],'ram',{target:t.id}),/本舰看不清/);
 assert.match(bridgeSolution(w,f,t,t).advice.text,/本舰视线受阻/);
 w.zones=[];assert.equal(order(w,[1],'ram',{target:t.id}),'');
 assert.equal(order(w,[1],'skill'),'');
 step(w,26);
 assert.match(bridgeSolution(w,f,t,t).advice.text,/锁舵.*6 秒/);
 // A helm order cancels tracking immediately, but cannot unlock the beak.
 assert.equal(order(w,[1],'helm',{value:1}),'');step(w,3);
 assert.ok(!f.charge&&f.effect>0);assert.equal(f.rudder,0);
 const b=createBattle(drill('auger')),[a,,,q]=b.ships;
 assert.equal(order(b,[1],'ram',{target:q.id}),'');
 assert.equal(order(b,[1],'skill'),'');
 assert.match(bridgeSolution(b,a,q,q).advice.text,/拦撞中/);
 assert.equal(order(b,[1],'helm',{value:1}),'');step(b,3);
 assert.ok(!a.charge&&a.effect>0&&a.rudder>0);
});

test('普通舰也可接管和反悔 · 不同原造、超距、濒危、接到别令、目击中断都不强求协作',()=>{
 for(const faction of ['league','common']){
  const spec=drill('swift',faction);
  if(faction==='common')spec.friends[0].faction='common';
  const w=createBattle(spec);assert.equal(order(w,[1],'ram',{target:4}),'');
  step(w,80);assert.equal(w.ships[1].ammo,'solid');assert.ok(!w.ships[1].watch.cover);
 }
 for(const interrupt of ['gear','helm','pennant','smoke','damage']){
  const w=createBattle(drill('swift')),[f,x,y,t]=w.ships;
  order(w,[1],'ram',{target:t.id});x.ammo='grape';
  step(w,81);assert.equal(x.ammo,'chain');
  if(interrupt==='smoke')w.zones=[{kind:'smoke',x:0,z:0,r:100,life:5}];
  else if(interrupt==='damage')x.hull=x.s.hp*.15;
  else assert.equal(order(w,[1],interrupt,interrupt==='pennant'?{ship:x.id,tactic:'rear'}:{value:1}),'');
  step(w,6);assert.equal(x.ammo,'grape',interrupt);
  if(interrupt==='pennant')assert.equal(y.ammo,'chain');
  if(['gear','helm'].includes(interrupt))assert.ok(!f.attack&&!f.auto&&!f.charge);
 }
 for(const m of [359,361]){
  const w=createBattle(drill('swift')),[f,x,,t]=w.ships;
  x.x=f.x;x.z=f.z+m;
  order(w,[1],'ram',{target:t.id});w.tick=1;updateOfficers(w);
  assert.equal(!!x.watch.cover,m<=360);
 }
});

test('集火令无需同势力 · 奉令舰在两侧实际转舵，不叠伤害或越过旗号延迟',()=>{
 const spec=drill('kite','league'),w=createBattle(spec),[,a,b,t]=w.ships;
 const before=[a.s.bore,b.s.bore];
 assert.equal(order(w,[1],'pennant',{tactic:'focus',target:t.id}),'');
 assert.ok(a.watch.pending&&b.watch.pending&&!a.watch.flank);
 step(w,100);
 assert.equal(a.watch.flank.side,-b.watch.flank.side);
 assert.ok(a.goal.h*b.goal.h<0&&a.h*b.h<0);
 assert.equal(a.ammo,'solid');assert.equal(b.ammo,'solid');
 assert.deepEqual([a.s.bore,b.s.bore],before);
 assert.deepEqual(replay(spec,w.commands,w.tick),w);
});

test('护卫炮线预测旗舰即将穿过射线，当前无静态遮挡也会留炮',()=>{
 const w=createBattle(drill()),[f,x,y,t]=w.ships;
 order(w,[1],'ram',{target:t.id});step(w,80);
 Object.assign(x,{x:0,z:0,h:0});Object.assign(t,{x:0,z:400,h:0,vx:0,vz:0});
 Object.assign(y,{x:600,z:0});Object.assign(f,{h:0,x:-62,z:207,vx:22,vz:0});
 assert.equal(shotBlocked(w,x,t,1),f);
 f.vx=0;assert.equal(shotBlocked(w,x,t,1),null);
});

test('护卫只能凭自己的视野读旗和认敌，冲角僚舰让路，不能抢占旗舰航线',()=>{
 const spec=drill('bastion','court','bow',['auger','swift']);
 const w=createBattle(spec),[f,x,,t]=w.ships;
 w.weather='mist';
 t.x=f.x+221;
 Object.assign(x,{x:f.x-192,z:f.z});
 assert.equal(intelLevel(w,t),'class');
 assert.equal(order(w,[1],'ram',{target:t.id}),'');
 w.tick=1;updateOfficers(w);
 assert.ok(!x.watch.cover);
 const real=createBattle(spec),[flag,consort,,target]=real.ships;
 assert.equal(order(real,[flag.id],'ram',{target:target.id}),'');
 step(real,121);
 assert.equal(consort.ammo,'chain');
 assert.ok(!readyToRush(real,consort,target));
 assert.equal(consort.score.casts,0);
 assert.match(consort.intent,/让|掩护/);
});

test('主动回旋接管冲撞，G 操作失败不取消原令，帆船的普通帆技也不撤销冲撞',()=>{
 for(const type of ['gyro','swift']){
  const spec=drill(type),w=createBattle(spec),[u,,,t]=w.ships;
  order(w,[1],'ram',{target:t.id});
  u.cool=2;assert.ok(order(w,[1],'skill'));assert.ok(u.charge);
  u.cool=0;assert.equal(order(w,[1],'skill'),'');
  assert.ok(!u.charge&&!u.attack&&u.effect>0);
 }
 const spec=drill('kite');spec.friends[0].drivetrain='sail';spec.wind=Math.PI/2;
 const w=createBattle(spec),[u,,,t]=w.ships;
 assert.equal(order(w,[1],'ram',{target:t.id}),'');
 assert.equal(order(w,[1],'skill'),'');
 assert.ok(u.charge&&u.effect>0);
 assert.match(bridgeSolution(w,u,t,t).advice.text,/拦撞中/);
});
