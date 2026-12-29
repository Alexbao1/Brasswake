import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {SCENARIOS,createBattle,step,tick,order,replay} from '../src/sim/battle.js';
import {STEP,reach,arc,reload,width} from '../src/sim/world.js';
import {clearForAction} from '../src/sim/navalBattery.js';
import {salvo} from '../src/sim/guns.js';
import {practiceSpec} from '../src/game/battleRules.js';
import {angle,direction,xy,dist} from '../src/math.js';
import {BattleFrames} from '../src/view/battleFrames.js';
import {Command} from '../src/ui/command.js';
import {OceanHUD} from '../src/ui/oceanHUD.js';
import {deviceFraction,bankFraction,sweepEdge,clipWater} from '../src/ui/batterySweep.js';
import {aftermathLength} from '../src/ui/battleEnding.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);
const drill=rules=>practiceSpec({...SCENARIOS[0],friends:['kite','swift'],enemies:['kite','freight'],
 bearing:'line',seed:23001,rules});
function fire(rules){
 const spec=drill(rules),w=createBattle(spec);
 assert.equal(order(w,[1],'fire'),'');step(w,7);
 assert.equal(w.shots.length,1);return {spec,w};
}
function command(spec,w,rate=.5){
 const view={ships:new Map(w.ships.map(u=>[u.id,{v:u}])),center:{x:0,z:0,y:0},yaw:0,distance:921,
  render(t,dt){assert.ok(Number.isFinite(t+dt)&&dt>=0);this.rendered=t;this.delta=dt}};
 const frames=view.battleFrame=new BattleFrames(w,view);
 return Object.assign(Object.create(Command.prototype),{w,spec,frames,selection:[1],view,hud:{draw(t){near(t,view.rendered)}},
  a:{audio:{},options:{}},pressed:new Set(),bridge:true,distance:921,refresh:200,targetId:0,
  acc:0,rate,paused:false,shake:0,syncConsole(){}});
}
test('半速 · 实际 Command.frame 在已预热的 60 次绘制中逐次移动，暂停锁定且不污染演算',t=>{
 const {spec,w}=fire(9),d=command(spec,w),u=w.ships[0],q=w.shots[0],samples=[];
 for(let i=0;i<72;i++){
  d.frame(1/60);
  const p=d.view.ships.get(u.id).pose,shot=d.frames.shots.find(o=>o.id===q.id);
  assert.ok(shot);assert.notEqual(p,u);assert.notEqual(shot,q);
  assert.ok(w.time>=d.frames.time&&w.time-d.frames.time<=STEP+1e-8);
  if(i>=12)samples.push([u.x,q.z,p.x,shot.z,p.port,d.frames.time]);
 }
 const counts=samples[0].map((_,i)=>new Set(samples.map(row=>row[i])).size);
 t.diagnostic('原始船位、弹位、显示船位、弹位、余时、时钟不同取值 '+counts);
 assert.ok(counts[0]>=10&&counts[0]<=11&&counts[1]===counts[0]);
 assert.deepEqual(counts.slice(2),[60,60,60,60]);
 for(let i=1;i<samples.length;i++){
  near(samples[i][5]-samples[i-1][5],1/120);
  near(samples[i][3]-samples[i-1][3],q.speed*q.dz/120);
 }
 d.paused=true;
 const before=structuredClone(w),at=d.frames.time;
 for(let i=0;i<6;i++){d.frame(.073);near(d.frames.time,at);near(d.view.delta,0)}
 assert.deepEqual(w,before);assert.deepEqual(w,replay(spec,w.commands,w.tick));
 d.frames.dispose();assert.equal(d.view.battleFrame,undefined);
 assert.ok([...d.view.ships.values()].every(s=>!s.pose));
});
test('四分之一至四倍 · 单帧多步使用最后两帧，跨北转角走短弧',()=>{
 const {spec,w}=fire(8),d=command(spec,w),u=w.ships[0];
 for(const rate of [.25,.5,1,2,4,.5]){
  d.rate=rate;
  for(const dt of [.011,.09,.118,.022]){
   const before=d.frames.time;d.frame(dt);
   assert.ok(d.frames.time>=before-1e-9);
   const previous=replay(spec,w.commands,w.tick-1).ships[0];
   const p=d.frames.pose(u);
   assert.ok(p.x>=Math.min(previous.x,u.x)-1e-7&&p.x<=Math.max(previous.x,u.x)+1e-7);
   assert.ok(d.frames.shots.every(s=>s.travel>=0&&Number.isFinite(s.x+s.y+s.z)));
  }
 }
 assert.deepEqual(w,replay(spec,w.commands,w.tick));
 u.h=Math.PI-.012;d.frames.beforeTick();tick(w);u.h=-Math.PI+.012;
 d.frames.sample(STEP*.5);near(Math.abs(d.frames.pose(u).h),Math.PI);
});
test('炮弹尾段 · 真实触点前继续飞行，越过命中点不残留，未命中只画一次落水',()=>{
 const {w}=fire(9),f=new BattleFrames(w,{ships:new Map()}),q=w.shots[0];
 let hit=0,miss=0;
 for(let i=0;i<69;i++){
  const rounds=w.shots.slice(),origins=rounds.map(o=>({x:o.x,z:o.z}));
  f.beforeTick();tick(w);
  f.sample(0);
  for(const [j,o] of rounds.entries()){
   if(w.shots.includes(o)||o.team)continue;
   const pt=origins[j],distance=dist(pt,o);
   const e=w.events.find(e=>e.t===w.time&&['hit','splash'].includes(e.kind)&&Math.abs(dist(e,pt)+dist(e,o)-distance)<1e-6);
   if(!e)continue;
   if(e.kind==='hit')hit++;else miss++;
   const k=dist(e,pt)/distance;
   if(k>1e-5){
    f.sample(STEP*k/2);
    const shown=f.shots.find(s=>s.id===o.id);assert.ok(shown);
    near(dist(pt,shown),dist(pt,e)/2);
   }
   f.sample(STEP*Math.min(1,k+1e-5));assert.ok(!f.shots.some(s=>s.id===o.id));
  }
 }
 assert.ok(hit>0&&miss>0);assert.ok(!f.shots.some(s=>s.id===q.id));
});
test('四分之一速 · 实弹命中、音效与画面用同一触点，停止和继续不重播',()=>{
 const {spec,w}=fire(9),d=command(spec,w,.25),heard=new Set();
 let early=0,wet=0;
 d.a.audio.battleEvent=e=>{
  if(e.round==null)return;
  const when=d.frames.eventTime(e);
  assert.ok(when<=d.frames.time+1e-8&&when>d.frames.time-1/240-1e-8);
  assert.ok(!heard.has(e.id));heard.add(e.id);
  assert.ok(!d.frames.shots.some(q=>q.id===e.round));
  if(e.entry<1)early++;if(e.kind==='splash')wet++;
 };
 for(let i=0;i<720;i++){
  d.paused=i>=360&&i<368;
  d.frame(1/60);
 }
 assert.ok(early>0&&wet>0);
 const expected=w.events.filter(e=>e.round&&d.frames.eventTime(e)<=d.frames.time&&d.frames.visibleEvent(e));
 assert.deepEqual(heard,new Set(expected.map(e=>e.id)));
 assert.deepEqual(replay(spec,w.commands,w.tick),w);
});
test('装填扇面 · 解缆、左右舷独立、受伤不跳进度、停装与立即复装',()=>{
 const w=createBattle(drill(9)),[u,,enemy]=w.ships;w.marine=true;
 clearForAction(w,u);
 assert.equal(bankFraction(w,u,-1),0);
 w.tick=Math.floor(u.unlash.port.at/2);w.time=w.tick*STEP;
 near(bankFraction(w,u,-1),w.tick/u.unlash.port.at);
 w.tick=Math.max(u.unlash.port.at,u.unlash.star.at);w.time=w.tick*STEP;
 assert.equal(bankFraction(w,u,-1),1);
 assert.equal(salvo(w,u,-1,enemy),true);
 const duration=u.port;assert.ok(duration>0);
 assert.equal(bankFraction(w,u,-1),0);assert.equal(bankFraction(w,u,1),1);
 u.fireAtWill=false;
 step(w,4);near(bankFraction(w,u,-1),.2/duration);
 u.crew=.41;u.parts[1]=.28;assert.ok(reload(u,-1)>duration);
 near(bankFraction(w,u,-1),.2/duration);
 u.blind=3;step(w,3);near(bankFraction(w,u,-1),.2/duration);
 u.port=0;assert.equal(bankFraction(w,u,-1),1);
 u.cool=u.s.trait.cool*.51;near(deviceFraction(u),.49);
});
test('射程边界 · 真实角度与炮位、带透视斜视连续填充，不为敌军展示装填',()=>{
 const {w}=fire(9),u=w.ships[0],enemy=w.ships[2];
 const camera=new T.PerspectiveCamera(38,16/9,.74,15000);
 const curves=[],sweeps=[];
 const hud=Object.assign(Object.create(OceanHUD.prototype),{p:{w,view:{pitch:.46,distance:355,camera}},curve(...args){curves.push(args)},
  sweep(...args){sweeps.push(args);OceanHUD.prototype.sweep.call(this,...args)}});
 hud.firingArc(u);assert.equal(sweeps.length,1);
 const [a,b,edge,f]=sweeps[0];
 near(dist(a,b),u.s.length*.52);near(Math.abs(a.z-u.z),width(u)*.5);
 for(const p of edge)near(dist(u,p),reach(u,-1));
 near(Math.abs(angle(direction(u,edge[0])-u.h+Math.PI/2)),arc(u,-1));
 near(f,bankFraction(w,u,-1));
 for(const r of [0,.3,1]){
  const rim=sweepEdge(a,b,edge,r);
  near(dist(a,rim[0]),dist(a,edge[0])*r);
  near(dist(b,rim.at(-1)),dist(b,edge.at(-1))*r);
 }
 enemy.port=4;enemy.star=5;hud.firingArc(enemy,true);assert.equal(sweeps.length,1);
 for(const pitch of [.46,.91,1.32]){
  camera.position.set(u.x,4+355*Math.sin(pitch),u.z-355*Math.cos(pitch));
  camera.lookAt(u.x,4,u.z);camera.updateMatrixWorld(true);
  const poly=[a,...edge,b],visible=clipWater(poly,camera);
  assert.ok(visible.length>2);
  const ndc=p=>new T.Vector3(p.x,1.42,p.z).project(camera);
  if(pitch===.46)assert.ok(poly.some(p=>ndc(p).z>1));
  assert.ok(visible.every(p=>Math.abs(ndc(p).z)<=1));
 }
});
test('战斗迷雾 · 不显示未定位敌舰的炮口、失能、远方水柱，近身来弹仍可见',()=>{
 const w=createBattle({...drill(9),weather:'mist'}),[u,,enemy]=w.ships;
 const f=new BattleFrames(w,{ships:new Map()});
 enemy.x=850;enemy.z=770;
 assert.equal(f.visibleEvent({kind:'gun',owner:enemy.id}),false);
 assert.equal(f.visibleEvent({kind:'down',target:enemy.id}),false);
 assert.equal(f.visibleEvent({kind:'splash',...enemy}),false);
 const shot={...xy(u,40),y:1,dx:1,dz:0,team:1,travel:1,id:1399};
 w.shots=[shot];f.sample(0);assert.equal(f.shots.length,1);
 Object.assign(shot,{x:enemy.x,z:enemy.z});f.sample(0);assert.equal(f.shots.length,0);
 const cloud={...xy(u,90),kind:'smoke',r:18,life:2};
 w.ships[1].disabled=true;w.zones.push(cloud);
 assert.equal(f.visibleEvent({...xy(u,181),kind:'splash'}),false);
});
function terminal(){
 const host=new EventTarget(),timers=new Map();
 host.setTimeout=fn=>{timers.set(1,fn);return 1};host.clearTimeout=id=>timers.delete(id);
 const ship={x:1,z:4,model:{visible:true},loss:'broken'};
 const view={width:1440,height:900,canvas:{ownerDocument:{defaultView:host}},screen:()=>({x:144,y:90,visible:true}),ships:new Map([[1,ship]]),
  render(t,dt){assert.ok(dt>0);this.times.push(t)},times:[]};
 const d=Object.assign(Object.create(Command.prototype),{view,a:{options:{},audio:{}},w:{time:12,tick:240,ships:[{id:1,disabled:true,defeat:'disabled',outTime:12}]},
  frames:{shots:[{}]},hud:{},finished:true,settled:1});
 return {d,host,ship,timers};
}
test('收尾 · 只对镜内刚失能的船播放，时间和战果不再推进，结束仅回调一次',()=>{
 const {d,ship}=terminal();let reports=0;
 d.afterImpact(()=>reports++);assert.equal(reports,0);assert.deepEqual(d.frames.shots,[]);
 for(let i=0;i<100;i++)d.frame(1/60);
 assert.equal(d.view.times.length,89);assert.equal(reports,1);
 d.ending.finish(true);assert.equal(reports,1);
 assert.deepEqual([d.w.tick,d.w.time,d.settled],[240,12,1]);
 ship.model.visible=false;assert.equal(aftermathLength(d.w,d.view),0);
 ship.model.visible=true;ship.loss='adrift';assert.ok(aftermathLength(d.w,d.view)<1);
 d.w.ships[0].defeat='prize';assert.equal(aftermathLength(d.w,d.view),0);
 const other=terminal().d;other.a.options.reduced=true;other.afterImpact(()=>reports++);assert.equal(reports,2);
});
test('跳过 · 连按、长按和双击不穿透战报，销毁清理输入保护',()=>{
 for(const type of ['pointerdown','keydown']){
  const {d,host,timers}=terminal();let reports=0,continued=0;
  d.afterImpact(()=>reports++);
  host.addEventListener(type,()=>continued++);
  function send(repeat=false){
   const e=Object.assign(new Event(type,{cancelable:true}),{code:'Space',repeat});
   host.dispatchEvent(e);return e.defaultPrevented;
  }
  assert.ok(send());assert.ok(send(true));assert.ok(send());
  assert.equal(reports,1);assert.equal(continued,0);
  const expired=timers.get(1);timers.clear();expired();
  if(type==='keydown'){
   assert.ok(send(true));assert.equal(continued,0);
   host.dispatchEvent(Object.assign(new Event('keyup',{cancelable:true}),{code:'Space'}));
  }
  assert.equal(send(),false);assert.equal(continued,1);
  d.ending.dispose();assert.equal(timers.size,0);
 }
});

function lensTest({distance=921,aspect=1.6,pitch=.91,sx=.29,sy=.35}={}){
 const state=terminal(),{d,ship}=state,v=d.view;
 const camera=new T.PerspectiveCamera(38,aspect,.002*distance,15000);
 Object.assign(v,{width:900*aspect,height:900,camera,pitch,distance,yaw:1.78,
  screen(x,y,z){
   const p=new T.Vector3(x,y,z).project(camera);
   return {x:(1+p.x)*this.width/2,y:(1-p.y)*this.height/2,visible:Math.abs(p.z)<=1};
  }});
 camera.position.set(distance*Math.cos(v.yaw)*Math.cos(pitch),3+distance*Math.sin(pitch),distance*Math.sin(v.yaw)*Math.cos(pitch));
 camera.lookAt(0,3,0);camera.updateMatrixWorld(true);
 const pos=new T.Vector3(2*sx-1,1-2*sy,0).unproject(camera),ray=pos.sub(camera.position);
 const target=camera.position.clone().addScaledVector(ray,(3-camera.position.y)/ray.y);
 Object.assign(ship,{h:v.yaw-.24,x:target.x,z:target.z,length:66,level:'class'});
 const frames=[];
 v.render=()=>{
  const p=v.screen(ship.x,3,ship.z);
  frames.push({x:p.x/v.width,y:p.y/v.height,rect:{...camera.view},mag:camera.view?1/camera.view.width:1});
 };
 return {...state,v,frames,camera};
}
test('收尾镜头 · 锁定可见船体，收窄的三维视野不越过原边界，变焦平滑并完整恢复',()=>{
 for(const aspect of [4/3,16/10,16/9,64/27])for(const sx of [.035,.29,.5,.86,.962]){
  const {d,v,frames,camera,ship}=lensTest({aspect,sx});
  const dx=ship.length*.5*Math.cos(ship.h),dz=ship.length*.5*Math.sin(ship.h);
  const a=v.screen(ship.x+dx,3,ship.z+dz),b=v.screen(ship.x-dx,3,ship.z-dz);
  const length=Math.hypot(a.x-b.x,a.y-b.y);
  const proj=camera.projectionMatrix.clone(),eye=camera.matrixWorld.clone(),start=[v.yaw,v.pitch,v.distance];
  let reports=0;
  d.afterImpact(()=>reports++);
  let magnification=1,x=sx,y=.35;
  for(let i=0;i<90;i++){
   d.frame(1/60);
   const p=frames.at(-1),r=p.rect;
   assert.ok(r.enabled&&r.offsetX>=0&&r.offsetY>=0&&r.offsetX+r.width<=1+1e-9&&r.offsetY+r.height<=1+1e-9);
   assert.ok(p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1);
   assert.ok(Math.abs(p.x-.5)<=Math.abs(x-.5)+1e-9&&Math.abs(p.y-.5)<=Math.abs(y-.5)+1e-9);
   assert.ok(p.mag>=magnification-1e-9&&p.mag-magnification<.067);
   if(i===0)assert.ok(p.mag<1.004);
   assert.ok(proj.equals(camera.projectionMatrix)&&eye.equals(camera.matrixWorld));
   assert.equal(camera.view,null);
   x=p.x;y=p.y;magnification=p.mag;
  }
  assert.equal(reports,1);assert.equal(frames.length,89);
  const occupied=length*magnification/v.height;
  assert.ok(frames[27].mag>1.75&&occupied>.19&&occupied<=.2450001&&magnification<3.17,JSON.stringify({aspect,sx,occupied,magnification}));
  assert.deepEqual(frames.at(-1),frames[63]);
  assert.deepEqual([v.yaw,v.pitch,v.distance],start);
 }
});
test('收尾镜头 · 近景、低平角、拍照、普通失能不拉镜，未知方位与剪影不出镜',()=>{
 for(const reason of ['近景','低平角','拍照','漂浮','剪影','未知','镜外','减弱动态']){
  const {d,frames,ship}=lensTest({distance:reason==='近景'?355:921,pitch:reason==='低平角'?.23:.91,sx:reason==='镜外'?1.2:.3});
  d.photo=reason==='拍照';d.a.options.reduced=reason==='减弱动态';
  if(reason==='漂浮')ship.loss='adrift';
  if(reason==='剪影'||reason==='未知'){
   d.w.ships[0].team=1;ship.level=reason==='剪影'?'silhouette':'unknown';
  }
  let reports=0;d.afterImpact(()=>reports++);
  if(['剪影','未知','镜外','减弱动态'].includes(reason)){
   assert.equal(reports,1,reason);assert.ok(!d.ending,reason);
  }else{
   d.frame(.45);assert.equal(frames[0].mag,1,reason);d.ending.finish(true);
  }
  assert.equal(reports,1,reason);
 }
});
test('收尾镜头 · 跳过、同时失能、任意帧长及中途退出不残留临时视野',()=>{
 for(const cancel of [false,true]){
  const {d,v,frames,ship,host,camera}=lensTest();
  d.w.ships.push({...d.w.ships[0],id:2,team:1});v.ships.set(2,{...ship,x:0,z:0});
  d.w.flag=1;
  const initial=camera.projectionMatrix.clone();
  let reports=0;d.afterImpact(()=>reports++);
  for(const dt of [.021,.06,.04,.015,.08,.09,.07,.089])d.frame(dt);
  assert.ok(frames.at(-1).mag>2&&frames.at(-1).x>.37);
  if(cancel)d.ending.dispose();
  else host.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{code:'Escape'}));
  d.frame(.06);assert.equal(reports,cancel?0:1);
  assert.equal(camera.view,null);assert.ok(camera.projectionMatrix.equals(initial));
 }
});
test('收尾镜头 · 绘制异常仍还原共享相机和独立损毁时钟',()=>{
 const {d,v,camera}=lensTest();
 const projection=camera.projectionMatrix.clone();
 const frame=v.battleFrame={lossTime:null};
 d.afterImpact(()=>{throw new Error('unexpected report')});
 v.render=()=>{
  assert.ok(camera.view?.enabled);
  near(frame.lossTime,d.w.time+.38);
  throw new Error('interrupted draw');
 };
 assert.throws(()=>d.frame(.1),/interrupted draw/);
 assert.equal(camera.view,null);
 assert.equal(frame.lossTime,null);
 assert.ok(camera.projectionMatrix.equals(projection));
 d.ending.dispose();
});
