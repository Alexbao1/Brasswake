import test from 'node:test';
import assert from 'node:assert/strict';
import {approach} from '../tools/naval-trials.mjs';
import {createBattle,step,order,replay,battleReport} from '../src/sim/battle.js';
import {bankOpening} from '../src/sim/navalBattery.js';
import {fireCheck,layeredPlan} from '../src/sim/guns.js';
import {bridgeSolution} from '../src/ui/bridge.js';
import {bridgeCue} from '../src/ui/bridgeOrders.js';
import {battleKnots,logValue,openingScreen} from '../src/ui/tacticalAdvice.js';
import {zone,reload} from '../src/sim/world.js';
const idle={x:0,z:0,h:0,speed:0,vx:0,vz:0,shaft:0,wheel:0,rudder:0,throttle:0,hold:true,auto:false,
 autoOrders:false,guide:0,holdHeading:0,fireAtWill:false,path:[]};
function testbed({rules=6,type='kite',split=false,lesson=false}={}){
 const spec=approach({manual:true,lesson}).battle.spec;
 spec.rules=rules;
 Object.assign(spec.friends[0],{type},split?{starFit:3}:{});
 spec.deployment=[idle,{...idle,x:-321},{...idle,x:-411},{...idle,z:-220},{...idle,z:235}];
 spec.reefs=[];spec.ai='cadet';
 const w=createBattle(spec),[u,v,,l,r]=w.ships;
 return {w,u,v,l,r,spec};
}

test('舰桥航速 · 节与海上同标度，倒车保留负号，读数过零无负零，旧战保留原表',()=>{
 for(const speed of [-5,-.001,0,1,8,12.4,20]){
  assert.equal(battleKnots({rules:6},{speed}),speed*1.943844);
  for(const rules of [3,4,5])assert.equal(battleKnots({rules},{speed}),speed);
 }
 assert.deepEqual([-5,-.001,0,1,8,12.4,20].map(speed=>logValue(battleKnots({rules:6},{speed}))),
  ['-9.7','0.0','0.0','1.9','15.6','24.1','38.9']);
});
test('初轮来火 · 可见敌炮将就位且布烟能遮住时才建议 N，受阻、近身、标记、已有烟幕和无烟均不提示',()=>{
 const {w,u,l}=testbed();w.goal='survive';l.fireAtWill=true;
 assert.equal(openingScreen(w,u),null);
 w.tick=l.unlash.star.at-26;
 const before=structuredClone(w),s=bridgeSolution(w,u,null,l);
 assert.equal(bridgeCue({tick:w.tick,device:u.device,goal:w.goal},s,{}).key,'N');
 assert.ok(s.screen.text.includes(l.name));
 const other=bridgeSolution(w,u,w.ships[4],l);
 assert.equal(other.target.id,w.ships[4].id);
 assert.ok(other.screen.text.includes(l.name));
 assert.deepEqual(before,w);
 for(const [obj,k,val] of [[u,'mark',1],[u,'smokes',0],[l,'h',Math.PI/2],[l,'z',-62],[l,'blind',2],[l,'fireAtWill',false],[l,'star',5],[w,'tick',l.unlash.star.at]]){
  const old=obj[k];obj[k]=val;
  assert.equal(openingScreen(w,u),null,k);
  obj[k]=old;
 }
 zone(w,'smoke',{x:0,z:-80},35,9,u);assert.equal(openingScreen(w,u),null);
 w.zones.length=0;w.reefs.push({x:0,z:-80,r:35});assert.equal(openingScreen(w,u),null);
});

test('海图战备 · 预令只登记目标和舷侧，不提前花费炮弹、闪光、装填或随机数',()=>{
 const {w,u,l,spec}=testbed(),before=structuredClone(w);
 const solution=bridgeSolution(w,u,null,l);
 assert.equal(solution.ready.length,2);
 const cue=bridgeCue({paused:true,tick:0,device:u.device},solution,{});
 assert.equal(cue.key,'Q');assert.match(cue.text,/预令/);
 assert.deepEqual(w,before);
 assert.equal(order(w,[1],'fire',{target:l.id}),'');
 assert.equal(u.unlash.port.target,l.id);assert.equal(u.unlash.star.target,0);
 assert.equal(w.pending.length,0);assert.equal(w.seed,before.seed);assert.equal(w.event,before.event);
 assert.equal(u.flash,0);assert.equal(u.port,0);assert.equal(u.star,0);
 const at=u.unlash.port.at;
 step(w,at-1);assert.equal(u.score.shots,0);
 assert.equal(battleReport(w).debrief.port.shots,0);
 assert.deepEqual(replay(spec,w.commands,w.tick),w);
 step(w);
 assert.equal(u.unlash,undefined);assert.ok(w.pending.length>0);assert.equal(u.port,reload(u,-1));assert.equal(u.star,0);
 assert.equal(u.score.shots,0);step(w,24);
 assert.ok(u.score.shots>0);assert.equal(battleReport(w).debrief.port.shots,u.score.shots);
 assert.deepEqual(replay(spec,w.commands,w.tick),w);
});
test('海图战备 · 同一 Q 到两舷，各自以实装炮架周期就位，自动炮与敌舰也守相同规则',()=>{
 for(const manual of [true,false]){
  const {w,u,l,r,spec}=testbed({split:true});
  const a=bankOpening(w,u,-1),b=bankOpening(w,u,1);
  assert.ok(a>b&&b>1);
  if(manual)assert.equal(order(w,[1],'fire'),'');
  else assert.equal(order(w,[1],'toggle',{value:true}),'');
  l.fireAtWill=r.fireAtWill=true;
  spec.deployment[3].fireAtWill=spec.deployment[4].fireAtWill=true;
  const first=u.unlash.star.at,second=u.unlash.port.at;
  while(w.tick<second+15){
   const launching=w.ships.filter(q=>bankOpening(w,q,1)>.055&&bankOpening(w,q,-1)>.055);
   step(w);
   for(const q of launching)assert.equal(q.score.shots,0);
   if(w.tick<first)assert.equal(u.star,0);
   if(w.tick<second)assert.equal(u.port,0);
   if(w.tick===first+12)assert.ok(u.star>0&&u.port===0&&u.score.shots>0);
  }
  assert.ok(u.star>0&&u.port>0);
  assert.deepEqual(replay(spec,w.commands,w.tick),w);
 }
});
test('海图战备 · 校射时再查友舰、烟幕、转向与停火，失效预令不落空炮、不锁装填',()=>{
 for(const obstacle of ['ally','smoke','turn','cease','blind']){
  const {w,u,v,l}=testbed();
  const n=u.unlash.port.at;
  assert.equal(fireCheck(w,u,l),'');
  assert.equal(order(w,[1],'fire',{target:l.id}),'');
  step(w,n-3);
  if(obstacle==='ally')Object.assign(v,{x:0,z:-110});
  if(obstacle==='smoke')zone(w,'smoke',{x:0,z:-110},38,9,v);
  if(obstacle==='turn')u.h=u.holdHeading=Math.PI/2;
  if(obstacle==='cease')order(w,[1],'toggle',{value:false});
  if(obstacle==='blind')u.blind=1;
  step(w,30);
  assert.equal(u.score.shots,0,obstacle);assert.equal(u.flash,0);
  assert.equal(u.port,0);assert.equal(u.star,0);assert.equal(w.pending.length,0);
 }
});
test('海图战备 · 未推到位的分层炮也不可凭 G 先发，旧战与明选教学保留即时开炮',()=>{
 const {w,u}=testbed({type:'regent'});
 assert.match(layeredPlan(w,u).error,/准备/);
 assert.match(order(w,[1],'skill'),/准备/);
 assert.equal(u.cool,0);assert.equal(u.score.casts,0);
 step(w,u.unlash.port.at);
 assert.equal(order(w,[1],'skill'),'');assert.ok(w.pending.length>0);
 for(const opts of [{rules:3},{rules:4},{rules:5},{lesson:true}]){
  const {w,u}=testbed(opts);
  assert.equal(bankOpening(w,u,-1),0);
  assert.equal(order(w,[1],'fire'),'');assert.ok(w.pending.length>0);
 }
});
