import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,SCENARIOS,order} from '../src/sim/battle.js';
import {DRILL_BEARINGS,practiceSpec} from '../src/game/battleRules.js';
import {TYPES} from '../src/game/hulls.js';
import {bridgeHUD,bridgeSolution} from '../src/ui/bridge.js';
import {bridgeAlarm,bridgeCaptain,bridgeCue,escortWatch} from '../src/ui/bridgeOrders.js';
import {Command} from '../src/ui/command.js';

const drill=(type='manta',bearing='bow',enemy='lance',goal='rout')=>createBattle(
 practiceSpec({...SCENARIOS[0],goal,bearing,friends:[type,'winch'],enemies:[enemy,'freight']}));
function read(w,paused=true){
 const [u,,target]=w.ships,sol=bridgeSolution(w,u,target,target);
 return bridgeCue({paused,tick:w.tick,device:u.device,goal:w.goal},sol,bridgeAlarm(u));
}
function harness(w){
 // Use the real dispatch and selection code, supplying only the outer screen
 // and audio adapters. The browser suite exercises the actual render path.
 const d=Object.create(Command.prototype);
 const dialogs=[],messages=[];
 Object.assign(d,{w,dialogs,messages,view:{distance:921,center:{set(x,y,z){Object.assign(this,{x,y,z})}}},
  a:{options:{},say:t=>messages.push(t),show:(...args)=>dialogs.push(args),audio:{play(){}}},
  pressed:new Set(),rate:1,paused:true,bridge:true,ordersOpen:false,photo:false,
  form:'wake',spacing:1,selection:[1],follow:1,targetId:0,layout(){this.ordersOpen=false},updatePanel(){}});
 return d;
}

function key(d,code,extra={}){
 let prevented=false;
 d.keydown({code,preventDefault(){prevented=true},...extra});
 return prevented;
}

test('紧凑、完整及委任共用一个开战、一个 Q 和一个 G 入口',()=>{
 const w=drill(),d=harness(w);
 w.name='风 & <img onerror=1>';
 for(const full of [undefined,false,true]){
  d.a.options.fullHUD=full;
  const html=bridgeHUD(d);
  for(const id of ['play','fire','skill','menu','bridge','repair','attack','toggle']){
   assert.equal(html.split('data-act="b:'+id+'"').length-1,1,id);
  }
  assert.equal(html.includes('bridgeCompact'),!full);
  assert.equal(html.includes('aria-controls="bridgeOrders"'),!full);
  assert.equal(html.includes('id="bridgeOrders"'),!full);
  assert.ok(!html.includes('<img onerror'));
  assert.match(html,/战术指挥/);
 }
 w.officers={flag:1};
 assert.match(bridgeHUD(d),/分队旗令/);
 assert.match(bridgeHUD(d),/id="signalState"/);
});

test('所有演练舰型 × 四个来向，显示建议不消费随机数、装填或事件',()=>{
 for(const type of TYPES)for(const [bearing] of DRILL_BEARINGS){
  const w=drill(type,bearing),before=structuredClone(w);
  const [u,,t]=w.ships,sol=bridgeSolution(w,u,t,t);
  for(const paused of [true,false]){
   const cue=read(w,paused);
   assert.ok(cue.text&&!/undefined|NaN/.test(cue.text),type+' '+bearing);
   if(cue.key==='Q')assert.ok(sol.ready.length>0);
   if(cue.key==='G')assert.ok(sol.mount.ready&&!sol.mount.risk,type);
  }
  assert.deepEqual(w,before);
 }
});

test('舰桥状态按实际射界、任务和暂停状态选择，舷炮、舰艏、冲角、支援、登舰各自可达',()=>{
 assert.equal(read(drill('kite','line')).key,'Q');
 const shot=drill('kite','line'),cue=read(shot);
 assert.equal(cue.text,'左舷 7 门可射');assert.equal(cue.inline,true);
 assert.deepEqual(read(shot,false),cue);
 assert.equal(read(drill('manta')).key,'G');
 assert.equal(read(drill('lance')).key,'G');
 assert.match(read(drill('mortar')).text,/高抛/);
 assert.match(read(drill('bastion')).text,/冲刺/);
 const aid=drill('ark');aid.ships[1].hull*=.5;
 assert.match(read(aid).text,/支援/);
 const prize=drill('manta','bow','kite','capture');prize.ships[2].crew=.46;
 assert.equal(read(prize).key,'B');
 assert.notEqual(read(drill('kite','exposed')).key,'Q');
 const firing=drill('manta');
 assert.equal(order(firing,[1],'skill',{target:3}),'');
 assert.match(read(firing).text,/瞄准/);
 assert.equal(read(firing).key,'play');
 const load=drill('kite','line','kite');
 assert.equal(order(load,[1],'fire',{target:3}),'');
 assert.equal(read(load).key,'play');assert.equal(read(load).text,'装填中 · 暂停');
 assert.doesNotMatch(read(load,false).text,/暂停/);
});

test('同现的舰艏误伤、起火和夺船，警告可见且没有自动射击或抢修',()=>{
 const w=drill('manta','bow','kite','capture'),[u,f,t]=w.ships;
 for(const [v,x] of [[u,0],[f,145],[t,320]])Object.assign(v,{x,z:0,h:0,vx:0,vz:0,speed:0});
 t.crew=.4;u.fire=8;u.kits=1;
 const before=structuredClone(w),cue=read(w);
 assert.equal(cue.tone,'warning');assert.match(cue.text,/误伤/);assert.ok(cue.text.includes(f.name));
 assert.equal(cue.key,undefined);assert.deepEqual(w,before);
 f.z=100;assert.equal(read(w).key,'T');
 u.kits=0;assert.notEqual(read(w).key,'T');
 u.kits=1;u.repair=2;assert.notEqual(read(w).key,'T');
});

test('遇险舰摘要只挑在役友舰，无事时不铺开逐舰列表',()=>{
 const w=drill(),[u,f,t]=w.ships;
 t.hull*=.1;assert.equal(escortWatch(w.ships,u).count,0);
 f.parts[2]=.22;assert.equal(escortWatch(w.ships,u).first,f);
 f.disabled=true;assert.equal(escortWatch(w.ships,u).count,0);
 u.parts[0]=.16;assert.match(bridgeAlarm(u).reason,/舵舱/);
 u.parts[0]=1;u.hull*=.46;assert.match(bridgeAlarm(u).reason,/舰体/);
});

test('收展舰令与 Tab 不写战斗记录，折叠时快捷键仍可下达实际指令',()=>{
 const w=drill(),d=harness(w),before=structuredClone(w);
 assert.ok(key(d,'KeyO'));assert.equal(d.ordersOpen,true);
 key(d,'KeyO',{repeat:true});assert.equal(d.ordersOpen,true);
 d.command(['orders']);assert.equal(d.ordersOpen,false);
 assert.deepEqual(w,before);assert.equal(d.paused,true);
 key(d,'KeyO');key(d,'Tab');
 assert.equal(d.bridge,false);assert.equal(d.ordersOpen,false);
 d.command(['all']);assert.deepEqual(d.selection,[1,2]);
 d.command(['bridge']);assert.deepEqual(d.selection,[1]);
 key(d,'Tab');assert.deepEqual(d.selection,[1,2]);key(d,'Tab');
 assert.deepEqual(w,before);
 const start=d.leader.fireAtWill;
 key(d,'KeyC');assert.notEqual(d.leader.fireAtWill,start);assert.equal(d.paused,true);
 key(d,'KeyE');assert.ok(d.leader.attack);assert.equal(d.paused,false);
 key(d,'KeyW');assert.equal(d.leader.auto,false);
 d.a.options.fullHUD=true;key(d,'KeyO');assert.equal(d.ordersOpen,false);
 assert.deepEqual(w.commands.map(c=>c.key),['toggle','attack','gear']);
});

test('委任战锁定当前旗舰，恢复旧选择、分队、Ctrl+A 和摄影模式均不越权',()=>{
 const w=drill(),d=harness(w);w.officers={flag:1};
 const before=structuredClone(w);
 d.select([1,2],true,true);assert.deepEqual(d.selection,[1]);
 for(const k of ['all','select','cycle','group','forms','form','space','division']){
  d.command([k,'2'],{ctrlKey:true});
 }
 assert.ok(key(d,'KeyA',{ctrlKey:true}));key(d,'Digit2',{ctrlKey:true});
 key(d,'Backquote');key(d,'KeyO');key(d,'Tab');
 assert.equal(d.bridge,true);assert.equal(d.paused,true);
 assert.deepEqual(d.dialogs,[['signals']]);assert.equal(d.ordersOpen,false);
 d.paused=false;d.command(['bridge']);assert.equal(d.paused,false);
 key(d,'F9');assert.equal(d.photo,true);
 key(d,'Digit1');key(d,'Digit2');key(d,'KeyA',{metaKey:true});key(d,'Backquote');key(d,'Tab');
 assert.equal(d.photo,false);assert.equal(d.bridge,true);assert.equal(d.paused,false);
 assert.deepEqual(d.selection,[1]);assert.equal(d.rate,1);
 assert.equal(d.dialogs.length,3);assert.equal(d.pressed.size,0);
 assert.deepEqual(w,before);
});

test('委任战单击友舰送出该舰旗令入口，拖选不会切换舰船或写入航点',()=>{
 const w=drill(),d=harness(w);w.officers={flag:1};d.hud={hit:()=>w.ships[1]};d.worldPoint=()=>({x:4,z:5});
 const mouse={button:0},p={x:16,y:25};
 d.down(mouse,p);d.up(mouse,p);
 assert.deepEqual(d.dialogs,[['signals',2]]);
 d.down(mouse,p);d.up(mouse,{x:150,y:260});
 assert.equal(d.dialogs.length,1);assert.deepEqual(d.selection,[1]);assert.deepEqual(w.commands,[]);
});

test('接替清掉旧舵令，后续操舵指向接管舰，全部瘫痪时不借用敌舰',()=>{
 const w=drill(),d=harness(w);w.officers={flag:1};
 d.ordersOpen=true;d.targetId=3;d.pressed.add('KeyD');d.turning=true;
 w.ships[0].disabled=true;w.officers.flag=2;
 assert.equal(bridgeCaptain(w),w.ships[1]);
 d.alignCaptain();assert.deepEqual(d.selection,[2]);assert.equal(d.follow,2);
 assert.equal(d.pressed.size,0);assert.equal(d.turning,false);assert.equal(d.targetId,0);
 assert.equal(d.ordersOpen,false);assert.deepEqual(w.commands,[]);
 d.selection=[1,2,3];key(d,'KeyW');
 assert.deepEqual(w.commands.at(-1).ids,[2]);
 w.ships[1].disabled=true;w.officers.flag=3;
 d.alignCaptain();assert.deepEqual(d.selection,[]);assert.equal(bridgeCaptain(w),null);
});
