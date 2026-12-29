import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {angle,direction,dist,xy} from '../src/math.js';
import {boardBell} from '../src/ui/prologue.js';
import {bellSpec} from '../src/game/bellBattle.js';
import {drillCommand} from '../src/game/drillCommand.js';
import {createBattle,replay,step,tick,order,SCENARIOS} from '../src/sim/battle.js';
import {intelLevel} from '../src/sim/battleIntel.js';
import {gunSight,gunWindow} from '../src/sim/guns.js';
import {clearForAction} from '../src/sim/navalBattery.js';
import {aceRun} from '../src/sim/ultimate.js';
import {makeShip} from '../src/view/ships.js';
import {Command} from '../src/ui/command.js';
import {OceanHUD} from '../src/ui/oceanHUD.js';
import {updateSeat} from '../src/ui/battleCamera.js';
import {bridgeHUD,bridgeUpdate} from '../src/ui/bridge.js';
import {drawOrders} from '../src/ui/helmUI.js';
import {watchNote} from '../src/ui/battleIntel.js';
import {alongRuler,bombing,reserveState,strikeRisk} from '../src/ui/battleAim.js';
import {shotFootprint} from '../src/ui/fireRing.js';
import {friendlyPlan} from '../src/ui/signalPlans.js';
import {boardAction} from '../src/ui/signalBoard.js';

// No browser or profile. Feed the actual hold/release and keyboard handlers
// the same virtual pixels as the desktop. Only canvas strokes are recorded.
function station(spec=bellSpec(),pixels=[1280,720]){
 const w=createBattle(spec),[u]=w.ships,notes=[],dialogs=[],[width,height]=pixels;
 const scale=Math.min(width/1536,height/876);
 const camera=new T.PerspectiveCamera(38,width/height,.13,15000);
 const view={camera,material:new T.MeshStandardMaterial(),ships:new Map(),pilothouse:{},
  scene:new T.Scene(),cameraPhase:0,canvas:{style:{}},yaw:Math.PI+u.h,pitch:.68,distance:505,
  ground:(x,z)=>({x,z}),center:new T.Vector3(u.x,4,u.z),
  screen(x,y,z){
   const q=new T.Vector3(x,y,z).project(camera);
   return {x:(1+q.x)*width/2,y:(1-q.y)*height/2,visible:Math.abs(q.z)<=1};
  }};
 const a={scale,W:width/scale,H:height/scale,view,options:{showNames:true,sensitivity:1,reduced:true},
  audio:{play(){}},say:text=>notes.push(text),show:(...args)=>dialogs.push(args)};
 const d=Object.assign(Object.create(Command.prototype),{a,spec,w,view,notes,dialogs,selection:[u.id],targetId:u.focus||0,
  hover:0,paused:true,bridge:true,mode:'chart',rate:1,arcs:true,pointer:{x:-1,y:-1},pressed:new Set(),
  sweep:0,look:0,tilt:-.07,updatePanel(){},refresh:0,distance:view.distance});
 const paths=[],texts=[],stack=[];
 const c=new Proxy({
  save(){stack.push(1)},restore(){assert.ok(stack.pop())},
  measureText(s){return {width:s.length*14}},moveTo:finite,lineTo:finite,
  fillText(s,...args){texts.push(s);finite(...args)}
 },{get:(o,k)=>o[k]??(()=>{})});
 function finite(...nums){for(const n of nums)assert.ok(Number.isFinite(n))}
 const h=d.hud=Object.assign(Object.create(OceanHUD.prototype),{p:d,c,paths,texts,panels:[],levels:[],scale:1,
  canvas:{width,height},watch:{hide(){},update(){}},hail(){},edgeWatch(){},balloons:[],last:0,
  curve(ps,color,...args){paths.push({ps,color});OceanHUD.prototype.curve.call(this,ps,color,...args)}});
 d.draw=()=>{
  paths.length=texts.length=0;
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);h.draw(w.time);
  assert.equal(stack.length,0);
 };
 d.find=id=>h.contact.find(i=>i.u.id===id);
 d.above=(center=u)=>{
  camera.position.set(center.x-260,414,center.z+165);
  camera.lookAt(center.x,2,center.z);d.draw();
 };
 d.moveTo=p=>d.move({pointerId:7},p);
 d.click=(p,button=0,extra={})=>{
  const e={button,pointerId:7,...extra};
  d.moveTo(p);d.down(e,p);d.up(e,p);
 };
 d.key=(code,extra={})=>{
  let consumed=false;
  d.keydown({code,preventDefault(){consumed=true},...extra});
  return consumed;
 };
 d.seat=(mode='pilot')=>{
  if(!view.ships.has(u.id)){
   const model=makeShip(u,view.material,1);
   model.position.set(u.x,0,u.z);model.rotation.set(0,-u.h,0,'YXZ');model.updateMatrixWorld(true);
   view.ships.set(u.id,{model,v:u,s:u.s,h:u.h,length:u.s.length,beam:u.s.beam,lod:1});
  }
  // Use the actual aft bridge on the prologue's opening shot.
  if(mode==='pilot'&&w.bell)boardBell(d);
  else{
   d.changeView(mode);
   d.look=angle(direction(u,w.ships[3])-u.h);d.tilt=-.07;d.lookHold=12;
   d.targetId=4;d.paused=true;
  }
  updateSeat(d);view.helmCamera.update(view,500);
  view.cameraPhase=view.helmCamera.phase;d.draw();
 };
 return d;
}
const log=d=>d.w.commands.map(q=>q.key);
const sameReplay=d=>assert.deepEqual(replay(d.spec,structuredClone(d.w.commands),d.w.tick),d.w);
const point=(item,s=0)=>({x:item.q.x+s*item.ruler.span*item.ruler.dx,y:item.q.y+s*item.ruler.span*item.ruler.dy});

// Only archived rule 12 uses a hull-anchored ruler and immediate Q fire.
// Leave the other scenarios on their own rules, including the live prologue.
function station12(pixels){
 const d=station({...bellSpec(),rules:12},pixels);
 assert.equal(d.w.rules,12);
 return d;
}

test('断钟夜 · 实际驾驶台、船首和外景用同一门炮，按中心点击与 Q 一致',()=>{
 for(const pair of [[1024,768],[1280,720],[1920,1080]]){
  const d=station12(pair);
  for(const mode of ['bow','pilot']){
   d.seat(mode);
   const item=d.find(4);
   assert.equal(item.bank.side,-1);
   assert.equal(item.bank.ready,6);
   assert.ok(item.ruler);
   assert.ok(Math.abs(item.q.x-d.a.W/2)<110&&item.q.y>135&&item.q.y<d.a.H-299);
   assert.ok(d.hud.texts.some(s=>s.includes('敌 · 破堤')));
   assert.ok(d.hud.paths.some(s=>s.ps.length===33&&s.color==='#fff2b4bd'));
   assert.ok(!d.find(1)&&!d.find(6));
   assert.equal(d.hud.hit(item.q).id,4);
   assert.ok(item.solution.picture.advance>16&&item.solution.picture.advance<18);
   assert.equal(item.solution.trim,0);
   if(process.env.AIM_REPORT)console.log(pair.join('x'),mode,'design',d.a.W,d.a.H,item.q,'aim',item.ruler.span);
  }
  const initial=structuredClone(d.w);
  d.draw();assert.deepEqual(d.w,initial);
  d.click(d.find(4).q);
  assert.equal(d.paused,false);
  assert.deepEqual(log(d),['fire']);
  assert.deepEqual(d.w.commands[0].args,{target:4,trim:0});
  assert.equal(d.w.pending.length,6);
  assert.ok(d.w.ships[0].port>0&&!d.w.ships[0].star);
  const key=station12();key.above(key.w.ships[3]);key.key('KeyQ');
  assert.deepEqual(key.w.pending,d.w.pending);
  step(d.w,55);sameReplay(d);
 }
});

test('标尺沿目标艏向平移，舷侧、端射、标签与中央死区不把自动提前量再加一次',()=>{
 for(const mode of ['pilot','chart'])for(const sign of [-1,1]){
  const d=station12(),[u,,,t]=d.w.ships;
  if(mode==='pilot')d.seat();else d.above(t);
  const it=d.find(t.id),zero=gunSight(d.w,u,t);
  const base=point(it),p=point(it,sign*.67);
  assert.equal(alongRuler(it,base),0);
  if(it.label)assert.equal(alongRuler(it,it.label),null);
  d.moveTo(base);d.draw();d.moveTo(p);d.draw();
  const s=d.find(4).solution,requested=alongRuler(it,p);
  assert.ok(requested*sign>0&&Math.abs(requested)<=80);
  assert.equal(s.trim,requested);
  assert.ok(dist(s.picture.lead,xy(zero.lead,requested,0,t.h))<1e-6);
  assert.equal(d.hud.hit(p),t);
  const raw=shotFootprint(d.w,u,t,zero),after=shotFootprint(d.w,u,t,s.picture);
  for(const [ring,center] of [[raw,zero.lead],[after,s.picture.lead]]){
   assert.ok(dist(ring[0],ring.at(-1))<1e-6);
   for(let i=0;i<16;i++)assert.ok(dist({x:(ring[i].x+ring[i+16].x)/2,z:(ring[i].z+ring[i+16].z)/2},center)<1e-6);
  }
  const baseline=createBattle(d.spec);
  assert.equal(order(baseline,[1],'fire',{target:4,trim:requested}),'');
  if(sign>0)d.click(p);else d.key('KeyQ');
  assert.equal(d.w.commands.at(-1).args.trim,requested);
  assert.deepEqual(baseline.pending,d.w.pending);
  assert.ok(d.w.pending.length);
  step(d.w,26);sameReplay(d);
 }
});
test('右击与 Shift 左击只改选，射界外不发炮，旗舰的 G 可接收另一个指定目标',()=>{
 for(const [button,shiftKey] of [[2,false],[0,true],[0,false]]){
  const d=station12(),t=d.w.ships[4];
  d.above(t);
  assert.equal(d.find(5).bank.ready,0);
  d.click(d.find(5).q,button,{shiftKey});
  assert.equal(d.targetId,5);
  assert.deepEqual(log(d),['focus']);assert.equal(d.paused,true);
  assert.equal(d.w.pending.length,0);
  d.key('KeyG');assert.equal(d.w.flights.length,4);
  assert.ok(d.w.flights.every(q=>q.target===5&&q.type==='hive'));
  assert.equal(d.paused,false);
  step(d.w,3);sameReplay(d);
 }
 const d=station12();d.seat();
 d.click(d.find(4).q,2);d.click(d.find(4).q,0,{shiftKey:true});
 assert.deepEqual(log(d),[]);assert.equal(d.paused,true);
 d.key('KeyG');assert.ok(d.w.flights.every(q=>q.target===4));
});
test('环视拖回原点也不误射，错指针、工具、按住时失去目击或按下时尚未就绪都不代发',()=>{
 for(const mode of ['pilot','chart']){
  const d=station12();
  if(mode==='pilot')d.seat();else d.above(d.w.ships[3]);
  const p=d.find(4).q,e={pointerId:7,button:0},held={...p,x:p.x+23};
  d.down(e,p);d.move(e,held);assert.ok(d.drag.moved);
  d.move(e,p);d.up(e,p);assert.deepEqual(log(d),[]);
  d.down(e,p);d.up({pointerId:81},p);assert.ok(d.drag);
  d.up(e,{x:p.x+30,y:p.y+9});assert.deepEqual(log(d),[]);
  d.tools={active:true,key:()=>false};
  d.click(p);d.key('KeyJ');d.key('KeyQ');
  assert.equal(d.w.commands.length,0);d.tools=null;
  const u=d.leader;
  u.port=.06;d.down(e,p);u.port=0;d.up(e,p);
  assert.deepEqual(log(d),[]);
  d.down(e,p);d.w.zones.push({kind:'smoke',life:12,x:d.w.ships[3].x,z:d.w.ships[3].z,r:58});
  d.up(e,p);
  assert.equal(intelLevel(d.w,d.w.ships[3]),'unknown');
  d.key('KeyG');d.key('KeyJ');
  assert.equal(d.w.commands.length,0);assert.equal(d.w.flights.length,0);assert.ok(!u.aceUsed);
 }
});
test('真实蜂房首令 G/J 都可在左舷驾驶台发出，共用甲板、不同机群、一次消耗和重放',()=>{
 for(const first of ['skill','ultimate']){
  const d=station();d.seat();
  const key=first==='skill'?'KeyG':'KeyJ',other=first==='skill'?'ultimate':'skill';
  const u=d.leader,t=d.w.ships[3],predicted=aceRun(d.w,u,t.id);
  const html=bridgeHUD(d);
  assert.match(html,/data-act="b:ultimate"[^>]*>.*?<kbd>J<\/kbd>穿阵轰炸/);
  assert.match(html,/data-act="b:skill"/);assert.match(html,/data-act="b:fire"/);
  assert.ok(reserveState(d).warning.includes('友舰'));
  assert.ok(d.hud.paths.some(path=>path.ps.length===22&&path.color==='#ffba6ba5'));
  assert.ok(d.key(key));assert.equal(d.paused,false);
  assert.equal(d.w.commands[0].args.target,4);
  assert.equal(d.w.flights.length,first==='skill'?4:3);
  d.key(key,{repeat:true});d.command([other]);
  // G is also a group order. The kernel records attempts so that partial
  // success can be replayed. J is a single-ship order, recorded on success.
  const attempts=other==='skill'?[first,'skill']:[first];
  assert.deepEqual(log(d),attempts);assert.match(d.notes.at(-1),/甲板/);
  assert.equal(u.score.casts,1);
  if(other==='skill')assert.equal(u.cool,0);
  assert.equal(!!u.aceUsed,first==='ultimate');
  if(first==='ultimate'){
   assert.deepEqual(d.w.flights[0].line,predicted);
   assert.ok(d.w.flights.every(q=>q.strike&&q.type==='osprey'));
  }
  step(d.w,80);assert.ok(d.w.flights.every(q=>q.flightPhase==='away'));
  d.command([other]);assert.deepEqual(log(d),[...attempts,other]);
  assert.equal(d.w.flights.length,7);
  assert.equal(d.w.flights.filter(q=>q.strike).length,3);
  assert.equal(d.w.flights.filter(q=>q.type==='hive').length,4);
  d.key('KeyJ');assert.equal(log(d).length,attempts.length+1);assert.ok(u.aceUsed);
  assert.equal(u.score.casts,2);
  step(d.w,52);sameReplay(d);
 }
});

test('投弹带按照指令冻结，失去目击不跟着敌船；不开飞机时不画敌情，友军预警来自实测水线',()=>{
 const d=station(),w=d.w,[u,cargo,wing,t]=w.ships;
 d.above(t);
 const line=aceRun(w,u,t.id);
 assert.ok(Math.abs(dist(line.a,line.b)-170)<1e-9);assert.equal(line.radius,32);
 assert.equal(strikeRisk(w,u,line),null);
 assert.equal(bombing(w,u,t).risk,null);
 const initialSpeed=cargo.vx;
 // Current position clear, predicted arrival under the first bomb.
 cargo.vx=(line.a.x-cargo.x)/(4.3+dist(u,line.a)/69);
 assert.equal(bombing(w,u,t).risk,cargo);
 cargo.vx=initialSpeed;
 const fromAway=structuredClone(line);
 d.key('KeyJ');
 assert.equal(reserveState(d).used,true);
 const fog={kind:'smoke',life:11,x:t.x,z:t.z,r:101};
 w.zones.push(fog);t.x+=44;t.z+=61;
 assert.equal(d.target,null);
 assert.deepEqual(bombing(w,u,null).line,fromAway);
 d.draw();assert.ok(!d.find(t.id));
 assert.ok(!d.hud.texts.some(x=>x.includes('破堤')));
 Object.assign(wing,line.b);
 assert.equal(strikeRisk(w,u,line),wing);
 wing.disabled=true;assert.equal(strikeRisk(w,u,line),null);
 for(const q of w.flights)q.passed=2;
 assert.equal(bombing(w,u,null),null);
 const e=station();e.above(e.w.ships[3]);
 e.w.zones.push(fog);e.draw();
 assert.equal(bombing(e.w,e.leader,e.target),null);
 assert.equal(e.hud.paths.filter(p=>p.ps.length===22&&['#ff8965ed','#ffba6ba5'].includes(p.color)).length,0);
});
test('远望与迷雾只保留粗略舰影，不显示真名、提前量、精确弹着框与投弹线',()=>{
 const d=station(),w=d.w,[u,,,t]=w.ships;
 w.zones.push({kind:'smoke',x:t.x,z:t.z,r:78,life:8});
 t.flash=3;d.above(t);
 const it=d.find(t.id);
 assert.equal(it.level,'silhouette');
 assert.ok(!it.bank&&!it.ruler&&!it.solution);
 assert.equal(bombing(w,u,t),null);
 assert.equal(d.hud.texts.some(s=>s.includes(t.name)),false);
 const note=watchNote(w,t,u,it.level),copy=structuredClone(note);
 d.hud.decorateNote(note,t,it);assert.deepEqual(note,copy);
 d.click(it.q);assert.ok(!w.pending.length&&d.paused);
 t.flash=0;d.draw();assert.ok(!d.find(t.id));
 d.click(it.q,2);
 assert.ok(!w.pending.length&&!w.flights.length);
});
test('海面指同行到指定船，旗板选二艘发令，未选者不受令，等待和返阵均读友舰实际计划',()=>{
 const berth=(x,z)=>({x,z,h:0,vx:0,vz:0,speed:0,shaft:0,path:[],guide:0,hold:true,
  holdHeading:0,auto:false,autoOrders:false,fireAtWill:false});
 const spec=drillCommand({rules:12,friends:['kite','hive','heron','osprey'],enemies:['swift','freight'],
  seed:9188,reefs:[],weather:'fair',ai:'cadet',
  deployment:[berth(0,0),berth(-102,92),berth(-169,-60),berth(-285,96),berth(0,-261),berth(190,-304)]});
 const d=station(spec),w=d.w,[u,a,b,c]=w.ships;
 d.above(a);
 assert.ok(d.hud.texts.some(s=>s.startsWith('友 · ')));
 d.click(d.find(a.id).q);
 assert.deepEqual(d.dialogs,[['signals',2]]);
 assert.equal(d.paused,true);assert.deepEqual(log(d),[]);
 const app={d,modal:{arg:2},storeScroll(){},renderModal(){},say:assert.fail};
 const issue=args=>d.send('pennant',args);
 boardAction(app,'pick','4',null,issue);
 boardAction(app,'aim','5',null,issue);
 assert.ok(boardAction(app,'send','device','5',issue));
 assert.equal(a.watch.pendingDevice.target,5);assert.equal(c.watch.pendingDevice.target,5);
 assert.equal(b.watch.pendingDevice,null);
 assert.deepEqual(d.selection,[1]);assert.equal(d.paused,true);
 const note=watchNote(w,a,u);
 d.hud.decorateNote(note,a,d.find(2));
 assert.match(note.order,/待传达/);assert.match(note.hull,/艏向/);
 assert.match(friendlyPlan(w,a),/待传达/);
 step(w,Math.max(a.watch.pendingDevice.due,c.watch.pendingDevice.due)+1);
 assert.equal(a.score.casts,1);assert.equal(c.score.casts,1);assert.equal(b.score.casts,0);
 sameReplay(d);
 const first=station(),v=first.w.ships[1],plan=watchNote(first.w,v,first.leader);
 first.hud.decorateNote(plan,v,{level:'identified'});
 assert.match(plan.order,/后卫/);assert.match(plan.hull,/下个航点 868 米/);
});
test('首战之外 · 碎日贯星有 J，驮鲸没有，白昼瞄敌，原地绝技传 0，多选不吞掉',()=>{
 const d=station(drillCommand(SCENARIOS[1]));
 assert.equal(d.leader.device,'lance');
 assert.match(bridgeHUD(d),/data-act="b:ultimate"/);
 const merchant=station(drillCommand({...SCENARIOS[0],friends:['freight','swift']}));
 assert.equal(reserveState(merchant),null);
 assert.doesNotMatch(bridgeHUD(merchant),/data-act="b:ultimate"/);
 assert.equal(merchant.key('KeyJ'),false);assert.deepEqual(log(merchant),[]);
 const self=station(drillCommand({...SCENARIOS[0],friends:['choir','kite']},true));
 self.targetId=3;
 self.selection=[1,2];self.key('KeyJ');
 assert.deepEqual(log(self),[]);assert.ok(!self.leader.aceUsed);
 self.selection=[1];self.command(['ultimate']);
 assert.deepEqual(self.w.commands.at(-1)?.args,{target:0});assert.ok(self.leader.aceUsed);
 sameReplay(self);
 const v=station(drillCommand({...SCENARIOS[0],friends:['dawn','swift']}));
 v.command(['ultimate']);assert.ok(!v.leader.aceUsed);
 v.targetId=3;v.command(['ultimate']);
 assert.equal(v.w.commands.at(-1)?.args.target,3);
 sameReplay(v);
});
test('规则 1 至 11 只选舰，原右键追击和 Q 保留原命令，没有 J 和任何新投弹提示',()=>{
 for(let rules=1;rules<=11;rules++){
  const spec={...SCENARIOS[0],rules,friends:['hive','swift']};
  const d=station(spec),t=d.w.ships[2];
  d.above(t);
  assert.ok(!d.find(t.id).bank);assert.ok(!reserveState(d));
  assert.equal(d.key('KeyJ'),false);
  d.click(d.find(t.id).q);
  assert.deepEqual(log(d),['focus']);
  assert.equal(d.paused,true);
  d.key('KeyQ');
  assert.deepEqual(d.w.commands.at(-1).args,{target:t.id});
  d.click(d.find(t.id).q,2);assert.equal(log(d).at(-1),'attack');
  step(d.w,7);sameReplay(d);
 }
});
test('备炮只下真实预令并保留修正，装填时点击不导致其他炮位误射',()=>{
 const d=station12(),w=d.w,u=d.leader;
 w.marine=true;clearForAction(w,u);d.above(w.ships[3]);
 const item=d.find(4),at=u.unlash.port.at;
 assert.ok(item.solution.opening>0);
 d.moveTo(item.q);d.click(point(item,.48));
 assert.ok(u.unlash.port.trim>0);
 assert.equal(u.unlash.port.target,4);assert.equal(w.pending.length,0);
 step(w,at+1);assert.ok(u.port>0);d.draw();
 const orders=log(d).length;
 d.click(d.find(4).q);
 assert.equal(log(d).length,orders);assert.ok(!u.star);
});

// Exercise the real UI updaters with a small DOM double. No synthetic
// geometry assertions are inferred from this object; those use the camera.
function withDeck(fn){
 const prev=globalThis.document,fields=new Map();
 const field=k=>{
  if(['.windRose','.windRose svg','.logSpeed','.powerFace small','.wingPanel'].includes(k))return null;
  if(!fields.has(k)){
   const classes=new Set();
   const el={dataset:{},style:{setProperty(){}},classList:{
    contains:n=>classes.has(n),toggle(n,b){if(b)classes.add(n);else classes.delete(n)}
   },setAttribute(k,v){this[k]=v},append(child){child.parentElement=this},querySelector:field,querySelectorAll:()=>[]};
   fields.set(k,el);
  }
  return fields.get(k);
 };
 globalThis.document={querySelector:field,getElementById:k=>field('#'+k)};
 try{return fn(field)}finally{
  if(prev)globalThis.document=prev;else delete globalThis.document;
 }
}

test('首屏左击/右击和误伤风险明确，J 开始、禁用与 G 冷却显示互不混淆',()=>withDeck(el=>{
 const d=station12();
 d.seat();
 const ace=el('[data-act="b:ultimate"]'),net=el('[data-act="b:skill"]');
 const line=el('#fireSolution');
 bridgeUpdate(d);
 assert.match(line.innerHTML,/左键 开火 · 右键 选舰/);
 assert.match(line.innerHTML,/投弹 · 友舰误伤风险/);
 assert.equal(d.w.commands.length,0);
 assert.doesNotMatch(line.innerHTML,/满仓.*可能进入投弹带/);
 assert.match(net.innerHTML,/<kbd>G<\/kbd>/);
 assert.match(ace.innerHTML,/<kbd>J<\/kbd>穿阵轰炸/);
 const cargo=d.w.ships[1],original={x:cargo.x,z:cargo.z};
 Object.assign(cargo,aceRun(d.w,d.leader,4).a);
 bridgeUpdate(d);d.draw();
 assert.match(line.innerHTML,/满仓.*可能进入投弹带/);
 assert.ok(d.hud.paths.some(p=>p.ps.length===22&&p.color==='#ff8965ed'));
 assert.ok(ace.classList.contains('danger')&&!ace.disabled);
 Object.assign(cargo,original);
 d.inspectUltimate=true;bridgeUpdate(d);
 assert.match(line.innerHTML,/J 穿阵轰炸/);
 d.command(['ultimate']);d.inspectUltimate=false;bridgeUpdate(d);
 assert.match(ace.innerHTML,/已用/);
 assert.match(line.innerHTML,/起降甲板正忙/);
 assert.equal(ace.disabled,true);
 step(d.w,80);bridgeUpdate(d);
 assert.equal(ace.disabled,true);
 assert.doesNotMatch(line.innerHTML,/起降甲板正忙/);
 d.key('KeyG');assert.equal(d.w.flights.length,7);
 d.a.options.fullHUD=true;
 const html=bridgeHUD(d);
 assert.match(html,/bridgeFull/);assert.equal(html.match(/data-act="b:ultimate"/g).length,1);
 d.bridge=false;drawOrders(d);
 const deck=el('.orderDeck').innerHTML;
 for(const key of ['skill','ultimate','fire'])assert.equal(deck.split('data-act="b:'+key+'"').length,2);
}));

test('横穿靶的自动提前菱形已在舰艏之外，直接点落点仍开炮，不会误下移舰令',()=>{
 const d=station12(),[u,,,t]=d.w.ships;
 // Synthetic isolated geometry to separate the hull and intercept. The
 // held lever and weapon still go through normal ballistic checks.
 Object.assign(t,{h:0,x:u.x,z:u.z-325,vx:23,vz:0});
 d.above(t);
 const item=d.find(4),p=item.zero;
 assert.ok(p?.visible);
 assert.ok(Math.hypot(item.q.x-p.x,item.q.y-p.y)>item.r);
 assert.equal(d.hud.hit(p),t);
 d.click(p);assert.deepEqual(log(d),['fire']);
 assert.equal(d.w.commands[0].args.trim,0);
});

test('发炮前最后一刻友舰横过，撤销原先绿灯；不切到别的敌舰，也不耗弹',()=>{
 const d=station12(),[u,v,,t]=d.w.ships;
 d.above(t);
 const item=d.find(4),e={button:0,pointerId:7};
 d.down(e,item.q);
 assert.ok(d.drag.aim.ready);
 Object.assign(v,{x:(t.x+u.x)*.5,z:(t.z+u.z)*.5});
 assert.match(gunWindow(d.w,u,t).error,/遮挡/);
 d.up(e,item.q);
 assert.ok(!d.w.pending.length&&!log(d).length&&!u.port&&d.paused);
 assert.match(d.notes.at(-1),/遮挡/);
});

test('Q 在按钮上触发，鼠标早已离开海面，不能沿用先前悬停的偏移量',()=>{
 const d=station12();d.above(d.w.ships[3]);
 const item=d.find(4);d.moveTo(item.q);d.moveTo(point(item,.6));d.draw();
 assert.ok(d.find(4).solution.trim>0);
 d.leaveWater();d.command(['fire']);
 assert.deepEqual(d.w.commands.at(-1).args,{target:4});
 assert.ok(d.w.pending.length===6);
});

test('不触碰 G 或 J 不会派飞机；只按 G 保全货轮，停表转镜与反复预览不改变结局',()=>{
 for(const useG of [false,true]){
  const d=station(),w=d.w;d.above(w.ships[3]);
  if(useG)d.key('KeyG');else d.key('Space');
  for(let i=0;!w.outcome&&i<1442;i++){
   if(i%60===0){
    d.above(w.ships[3]);reserveState(d);
   }
   tick(w);
  }
  assert.equal(w.outcome.bell.saved,useG);
  assert.deepEqual(log(d),useG?['skill']:[]);
  assert.ok(!w.ships[0].aceUsed);
  if(process.env.AIM_REPORT)console.log(useG?'net':'none',w.tick,w.outcome.bell);
  sameReplay(d);
 }
});

test('末机离开后，仍只标记我方尚未落水的弹，随真实航迹收起，不拿平均时间误报满仓',()=>{
 const d=station(),w=d.w,u=d.leader;
 d.key('KeyJ');step(w,160);
 const tracks=bombing(w,u,d.target);
 assert.equal(tracks.line,undefined);
 assert.equal(tracks.falling.length,3);
 assert.equal(tracks.risk,null);
 d.above(w.ships[3]);
 assert.equal(d.hud.paths.filter(p=>p.ps.length===21&&p.color==='#ffba6be0').length,3);
 assert.equal(reserveState(d).status,'炸弹下落中');
 const marks=tracks.falling.map(v=>({...v}));
 step(w,75);
 assert.equal(bombing(w,u,d.target),null);
 const det=w.events.filter(e=>e.t>8&&e.kind==='detonate');
 for(const q of marks)assert.ok(det.some(p=>dist(p,q)<1e-5));
 assert.equal(w.ships[1].score.taken,0);
 sameReplay(d);
});

test('全程扫过修正尺，零点和自动提前菱形都无需重复预瞄，修正方向不突变',()=>{
 for(const mode of ['chart','pilot']){
  const d=station12(),t=d.w.ships[3];
  if(mode==='pilot')d.seat();else d.above(t);
  const item=d.find(4);
  const raw={...item,label:null};
  let prev=-80;
  for(let i=-100;i<=100;i++){
   const v=alongRuler(raw,point(raw,i/100));
   assert.ok(v>=prev&&v<=80);prev=v;
  }
  assert.equal(alongRuler(raw,point(raw)),0);
  assert.equal(alongRuler(raw,item.zero)??0,0);
 }
});

test('摇晃和减弱动态逐帧独立传给战斗表现层，不在暂停期间推进模拟',()=>{
 const d=station();
 const start=structuredClone(d.w);
 d.frames={sample:()=>0,arrived:[]};
 d.view.render=()=>{};
 d.hud.draw=()=>{};
 d.camera=d.syncConsole=d.syncWheel=()=>{};
 for(const reduced of [false,true])for(const shake of [true,false]){
  Object.assign(d.a.options,{reduced,shake});
  d.frame(.016);
  assert.equal(d.frames.shake,shake);
  assert.equal(d.frames.reduced,reduced);
 }
 assert.deepEqual(d.w,start);
});
