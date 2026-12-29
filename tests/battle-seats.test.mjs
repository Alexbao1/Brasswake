import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {vessel} from '../src/game/hulls.js';
import {createBattle,SCENARIOS} from '../src/sim/battle.js';
import {practiceSpec} from '../src/game/battleRules.js';
import {makeShip} from '../src/view/ships.js';
import {Command} from '../src/ui/command.js';
import {BattleTools} from '../src/ui/battleTools.js';
import {bridgeHUD} from '../src/ui/bridge.js';
import {dollyBattle,nextRate,updateSeat,destroySeats} from '../src/ui/battleCamera.js';
import {nearRange,scopeFov} from '../src/ui/freeLook.js';
import {angle} from '../src/math.js';
import {newCampaign,engagePatrol} from '../src/game/campaign.js';
import {Convoy,targetOf} from '../src/game/voyage.js';
import {patrolPose} from '../src/game/pilotage.js';
import {reconcileWatch} from '../src/game/captains.js';
function mock(type='kite',reduced=false){
 const flag={...vessel(type,19),drivetrain:'sail'};
 const spec=practiceSpec({...SCENARIOS[0],friends:[flag,'winch'],bearing:'bow'});
 const w=createBattle(spec),[u]=w.ships;
 const view={camera:new T.PerspectiveCamera(38,16/9,.13,15000),center:new T.Vector3(u.x,4,u.z),
  ships:new Map(),scene:new T.Scene(),material:new T.MeshStandardMaterial(),sunDir:new T.Vector3(0,1,0),
  yaw:u.h+Math.PI,pitch:.74,distance:415,canvas:{style:{}},ground:(x,z)=>({x,z})};
 const d=Object.assign(Object.create(Command.prototype),{a:{view,options:{sensitivity:1,reduced},audio:{play(){}},say(){},scale:1},
  w,spec,view,selection:[1],bridge:true,paused:true,rate:.5,mode:'chart',look:0,tilt:-.093,pressed:new Set(),hud:{hit(){}},
  sweep:0,distance:view.distance,updatePanel(){},layout(){},closeMap:Command.prototype.closeMap});
 return d;
}
function station(d,id){
 const u=d.w.ships[id-1],v=d.view,s=u.s;
 const model=makeShip(u,v.material,1);
 model.position.set(u.x,.6,u.z);
 model.rotation.set(0,-u.h,0,'YXZ');model.updateMatrixWorld(true);
 const item={s,v:u,model,h:u.h,length:s.length,beam:s.beam,lod:1};
 v.ships.set(id,item);v.scene.add(model);
 return item;
}
function press(d,code,shiftKey=false,repeat=false){
 let consumed=false;d.keydown({code,shiftKey,repeat,preventDefault(){consumed=true}});
 return consumed;
}
function render(d,now){
 d.camera(.015);updateSeat(d);
 const v=d.view,h=v.helmCamera;
 h?.update(v,now);v.camera.updateProjectionMatrix();v.camera.updateMatrixWorld(true);
 v.pilothouse?.update(h?.cabin??v.eye,d.w.time,h?.booth,h?.open,h?.peek.value);
 return h;
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);

test('海上接战 · 外景沿用船体坐标，瞄准与转舵不拉镜头，回中才恢复战斗构图',()=>{
 const d=mock(),q={mode:'chart',distance:188,pitch:.48,sweep:2.07,raise:.14,f:9,r:-15,phase:0};
 assert.equal(d.takeWatch(q),false);
 d.spec.cruise=true;d.a.c={battle:{record:{at:0}}};
 assert.equal(d.takeWatch(q),false);
 delete d.a.c.battle.record;
 d.opening={distance:590};d.targetId=3;d.ordersOpen=true;
 assert.ok(d.takeWatch(q));assert.equal(d.opening,null);assert.equal(d.targetId,3);assert.ok(d.ordersOpen);
 for(const h of [-2.9,.65,2.9]){
  Object.assign(d.leader,{h,x:h*500,z:700});
  d.camera(.06);
  const result=d.leaveWatch();
  for(const key of ['distance','pitch','sweep','raise','f','r','phase'])close(result[key],q[key]);
 }
 assert.equal(d.w.commands.length,0);assert.equal(d.paused,true);
 press(d,'KeyF');assert.equal(d.watchFrame,null);assert.equal(d.sweep,0);
});

test('海上接战 · 船首与驾驶台第一帧已就座，无重复飞入，保留偏角与后续手动切镜',()=>{
 for(const mode of ['pilot','bow']){
  const d=mock();d.spec.cruise=true;station(d,1);
  const q={mode,look:-1.43,tilt:.23,sweep:-.78,distance:314,pitch:.54,raise:.01,phase:1};
  assert.ok(d.takeWatch(q));
  close(d.leaveWatch().phase,1);
  const cam=render(d,1000);
  assert.equal(cam.moving,false);assert.equal(cam.mode,mode);
  close(angle(cam.current.bearing-d.leader.h),q.look);
  const result=d.leaveWatch();assert.equal(result.mode,mode);
  for(const key of ['distance','pitch','sweep','look','tilt','phase'])close(result[key],q[key]);
  d.changeView('chart');render(d,1100);assert.ok(cam.moving);
  render(d,2300);close(angle(d.view.yaw-d.leader.h-Math.PI),q.sweep);
  destroySeats(d);
 }
});

test('海上接战 · 半途切镜沿用已走过的比例，减弱动态直接落座',()=>{
 for(const mode of ['chart','pilot','bow'])for(const reduced of [false,true]){
  const d=mock('swift',reduced);d.spec.cruise=true;station(d,1);
  const q={mode,look:-.8,tilt:.1,sweep:.6,phase:.37,station:'pilot'};
  assert.ok(d.takeWatch(q));
  const cam=render(d,1000);
  close(cam?.phase??0,reduced?+(mode!=='chart'):q.phase);
  render(d,1900);close(d.leaveWatch().phase,+(mode!=='chart'));
  destroySeats(d);
 }
});

test('海上接战 · 首次主动实射只开一次，无教学与暂停阻挡，目标保留',()=>{
 const c=newCampaign();c.fleet=[c.ships.find(s=>s.type==='kite').id];reconcileWatch(c);
 const convoy=new Convoy(c),p=patrolPose(targetOf(c,'e0'),1);
 Object.assign(convoy.lead,{x:p.x-142,z:p.z,h:-Math.PI/2});
 assert.equal(engagePatrol(c,0,false,'fire'),'');
 const d=mock();d.a.c=c;d.spec=c.battle.spec;d.w=createBattle(d.spec);d.selection=[d.w.flag];
 assert.equal(d.spec.approach.lesson,false);
 assert.ok(d.takeWatch({mode:'chart',sweep:1.4,distance:223}));
 const target=d.targetId=d.w.ships.filter(u=>u.team===1)[1].id;
 assert.ok(d.send('fire',{target,right:true}));d.camera(.02);
 assert.equal(d.w.commands.length,1);assert.equal(d.leader.unlash.star.target,target);
 assert.equal(d.paused,false);assert.equal(d.targetId,target);close(d.leaveWatch().sweep,1.4);
});

test('战斗环视 · 拖回原点也不误下航行令，跟转保留相对角，F 回中，真正单击仍给航点',()=>{
 const d=mock(),p={x:301,y:240},e={button:0,pointerId:1};
 d.down(e,p);d.move(e,{x:400,y:255});d.up(e,p);
 assert.equal(d.w.commands.length,0);
 d.down(e,p);d.up(e,{x:502,y:301});
 const sweep=d.sweep,yaw=d.view.yaw;
 assert.ok(sweep>.8&&d.view.pitch>.74);
 d.leader.h+=.54;
 for(let i=0;i<120;i++)d.camera(1/60);
 close(angle(d.view.yaw-yaw),.54);
 assert.equal(d.w.commands.length,0);
 press(d,'KeyF');assert.equal(d.sweep,0);
 d.down(e,p);d.up(e,p);
 assert.equal(d.w.commands.length,1);
 assert.equal(d.w.commands[0].key,'course');
});

test('镜头倍率与模拟倍率互不改写，滚轮逐站进退并消除单个残余滚动',()=>{
 const d=mock();
 assert.equal(d.paused,true);assert.equal(d.rate,.5);
 for(const [key,n] of [['BracketLeft',.25],['BracketLeft',.25],['BracketRight',.5],['BracketRight',1],['BracketRight',2],['BracketRight',4],['BracketRight',4]]){
  assert.ok(press(d,key));assert.equal(d.rate,n);assert.equal(d.paused,true);
 }
 assert.equal(nextRate(1,-1),.5);assert.equal(nextRate(1,1),2);
 const min=nearRange(d.leader.s.length);
 d.distance=min;
 dollyBattle(d,-20,1000);assert.equal(d.mode,'chart');
 dollyBattle(d,-40,1090);assert.equal(d.mode,'pilot');
 dollyBattle(d,-20,1100);assert.equal(d.mode,'pilot');
 dollyBattle(d,-70,1610);assert.equal(d.mode,'bow');
 dollyBattle(d,120,2100);assert.equal(d.mode,'pilot');
 dollyBattle(d,120,2220);assert.equal(d.mode,'chart');assert.ok(d.distance>min);
 const before=d.distance;
 d.wheel(100);assert.ok(d.distance>before);
 assert.equal(d.rate,4);assert.equal(d.w.commands.length,0);
 press(d,'Digit0');assert.equal(d.rate,.5);assert.ok(!d.paused);
});

test('实船取景 · 帆装、蒸汽冲角与飞鳐分别落在驾驶台和船首，重复切换不会叠加材质或改航向',()=>{
 for(const type of ['kite','bastion','ray']){
  const d=mock(type),v=d.view,s=station(d,1),before=structuredClone(d.w);
  assert.equal(press(d,'KeyV'),true);
  const cam=render(d,1000);assert.ok(cam.moving);
  render(d,1950);
  const seat=s.model.userData.helmSeat;
  if(type==='kite'){
   assert.ok(seat?.walk&&seat.shell.visible&&seat.shell.parent===s.model);
   assert.ok(!v.pilothouse.root?.visible);
  }else assert.ok(v.pilothouse.root?.visible);
  const place=()=>s.model.localToWorld(new T.Vector3(...(d.mode==='pilot'&&seat?seat.eye:s.model.userData[d.mode+'Eye'])));
  close(place().distanceTo(v.camera.position),0);
  const material=[];
  s.model.traverse(o=>{if(o.material?.isMeshStandardMaterial)material.push([o.material,o.material.version])});
  assert.ok(material.length&&material.every(([m])=>m.customProgramCacheKey().includes('-helm1')));
  const e={button:0,pointerId:1};
  d.down(e,{x:70,y:40});d.up(e,{x:220,y:88});
  render(d,1970);
  const look=v.camera.getWorldDirection(new T.Vector3());
  close(angle(Math.atan2(look.z,look.x)-s.h),d.look);
  close(Math.asin(look.y),d.tilt);
  const first=v.camera.position.clone();
  press(d,'KeyV');assert.equal(d.mode,'bow');
  render(d,2000);close(first.distanceTo(v.camera.position),0);
  render(d,2710);assert.ok(!v.pilothouse.root?.visible);
  close(place().distanceTo(v.camera.position),0);
  assert.ok(v.camera.position.distanceTo(first)>1);
  press(d,'KeyV');render(d,3000);render(d,3950);render(d,3960);
  assert.equal(d.mode,'chart');assert.equal(cam.sight.value.x,0);assert.equal(v.helmCamera,null);
  press(d,'KeyV');assert.equal(render(d,4000),cam);
  for(const [m,version] of material)assert.equal(m.version,version);
  assert.deepEqual(d.w,before);
  destroySeats(d);assert.equal(v.eye,null);assert.equal(v.pilothouse,null);
  assert.equal(v.scene.children.length,1);
 }
});

test('减弱动态立即换位，仪器按真实光轴取景，换舰关闭原舰开孔，退出不残留驾驶台',()=>{
 const d=mock('swift',true),v=d.view,ship=station(d,1),wing=station(d,2);
 d.changeView('pilot');const first=render(d,100);
 assert.ok(!first.moving&&!v.pilothouse.root?.visible);
 assert.ok(ship.model.userData.helmSeat?.shell.visible);
 close(ship.model.localToWorld(new T.Vector3(...ship.model.userData.helmSeat.eye)).distanceTo(v.camera.position),0);
 assert.equal(first.sight.value.x,0);
 d.scope={power:4};d.look=.7;d.tilt=.42;
 render(d,120);assert.equal(v.eye.observing,true);close(v.camera.fov,scopeFov(4));
 assert.equal(first.sight.value.x,0);assert.ok(!v.pilothouse.root?.visible);
 d.scope=null;d.instrument=true;render(d,145);
 assert.ok(v.eye.instrument);assert.equal(first.ship,ship);
 d.instrument=false;d.selection=[2];
 const next=render(d,188);
 assert.equal(first.sight.value.x,0);assert.equal(next.ship,wing);
 d.changeView('chart');render(d,190);
 assert.equal(v.helmCamera,null);assert.equal(next.sight.value.x,0);
 assert.ok(!v.pilothouse.root?.visible);destroySeats(d);
 assert.equal(d.w.commands.length,0);
});

test('键鼠分发 · Shift+E 需要锁定，WASD 能拿回操纵权，工具操作不改变航向或发射武器',()=>{
 const d=mock();
 assert.ok(press(d,'KeyE',true));assert.ok(!d.leader.charge);
 d.aim(3);
 assert.ok(press(d,'KeyE',true));
 assert.equal(d.w.commands.at(-1).key,'ram');assert.ok(d.leader.charge&&!d.paused);
 press(d,'KeyD');assert.equal(d.w.commands.at(-1).key,'helm');assert.ok(!d.leader.charge);
 d.resetInput();
 const before=structuredClone(d.w),received=[];
 d.tools={active:true,key(e){received.push(e.code);return true},down(){received.push('down')},
  up(){received.push('up')},move(){received.push('move')},wheel(){received.push('wheel')}};
 const p={x:240,y:320};
 d.down({},p);d.move({},p);d.up({},p);d.wheel(120);d.mini({});
 press(d,'KeyQ');press(d,'KeyN');press(d,'KeyR');
 assert.deepEqual(received,['down','move','up','wheel','KeyQ','KeyN','KeyR']);
 assert.deepEqual(d.w,before);
 d.tools={active:false,key(e){return !e.shiftKey&&e.code==='KeyO'}};
 press(d,'KeyO');assert.ok(!d.ordersOpen);press(d,'KeyO',true);assert.ok(d.ordersOpen);
 d.arcs=false;press(d,'KeyV',true);assert.equal(d.arcs,true);assert.equal(d.mode,'chart');
});

test('紧凑和完整布局保留同一组舰令，生涯才显示海图与测位，旧回放没有冲撞令',()=>{
 const d=mock();
 for(const fullHUD of [true,false]){
  d.a.options.fullHUD=fullHUD;
  let html=bridgeHUD(d);
  for(const key of ['b:view','b:tool:spy','b:faster:-1','b:faster:1','b:fire','b:skill','b:ram','b:menu','b:bridge','b:repair'])
   assert.equal(html.split('data-act="'+key+'"').length,2,key);
  assert.doesNotMatch(html,/b:tool:map/);
  d.spec.cruise=true;html=bridgeHUD(d);
  for(const key of ['b:tool:map','b:tool:sight','b:tool:book'])assert.ok(html.includes(key));
  delete d.spec.cruise;
 }
 d.w.rules=9;assert.doesNotMatch(bridgeHUD(d),/b:ram/);
});

test('实接望远镜 · 在试航中拖动调焦，收镜回原视角，误按笔记或测位不消耗烟幕、不直航',()=>{
 const d=mock(),old=globalThis.document;
 Object.assign(d.a,{W:1440,H:900});
 const host={dataset:{},isConnected:true,classList:{add(){},remove(){},toggle(){}},
  style:{setProperty(){}},closest(){return this},replaceChildren(){this.innerHTML=''}};
 const fields=new Map([['battleTools',host]]);
 globalThis.document={getElementById(id){
  if(!fields.has(id))fields.set(id,{...host,dataset:{}});
  return fields.get(id);
 }};
 try{
  d.tools=new BattleTools(d);
  const before=structuredClone(d.w);
  assert.ok(press(d,'KeyN'));assert.ok(press(d,'KeyR'));
  assert.ok(press(d,'KeyO'));assert.ok(d.tools.active);
  assert.equal(d.mode,'bow');assert.equal(d.scope.power,3);
  const from={button:0,clientX:60,clientY:185,pointerId:1},to={...from,clientX:180,clientY:160};
  d.down(from,{});d.move(to,{});d.up(to,{});d.wheel(-120);
  d.tools.update(.12);
  assert.ok(d.scope.power>3&&d.look<0);
  assert.equal(d.tools.desk.drag,null);assert.equal(d.rate,.5);
  assert.ok(press(d,'BracketRight'));assert.equal(d.rate,1);
  assert.ok(press(d,'Escape'));assert.equal(d.scope,null);
  assert.ok(!d.tools.active&&d.paused);
  assert.equal(d.mode,'chart');close(d.look,0);close(d.tilt,-.093);
  assert.deepEqual(d.w,before);
  press(d,'KeyR',true);assert.equal(d.w.commands.at(-1).key,'sail');
  press(d,'KeyN',true);assert.equal(d.w.commands.at(-1).key,'smoke');
  assert.equal(d.lead.smokes,before.ships[0].smokes-1);
  d.spec.cruise=true;
  assert.doesNotMatch(bridgeHUD(d),/b:tool:map/);
 }finally{
  d.tools?.destroy();
  if(old===undefined)delete globalThis.document;else globalThis.document=old;
 }
});
