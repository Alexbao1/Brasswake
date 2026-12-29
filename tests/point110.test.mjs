import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {PI,angle,direction,dist,xy} from '../src/math.js';
import {practiceSpec} from '../src/game/battleRules.js';
import {bellSpec} from '../src/game/bellBattle.js';
import {createBattle,order,step,tick,replay,SCENARIOS} from '../src/sim/battle.js';
import {pointWindow} from '../src/sim/pointGunnery.js';
import {Command} from '../src/ui/command.js';
import {OceanHUD} from '../src/ui/oceanHUD.js';
import {bridgeHUD,bridgeUpdate} from '../src/ui/bridge.js';
import {drawOrders} from '../src/ui/helmUI.js';
import {waterPoint,drawPointGuns,sightOnWater} from '../src/ui/pointGuns.js';
import {paintCorridor} from '../src/ui/fireRing.js';
import {updateSeat} from '../src/ui/battleCamera.js';
import {boardBell} from '../src/ui/prologue.js';
import {makeShip} from '../src/view/ships.js';

// Only resolve asset URLs while importing SeaView. No DOM, image decoder,
// WebGL renderer or full application is constructed for this ray test.
const hook=registerHooks({load(url,ctx,next){
 if(/\.(?:png|webp|jpg|svg)$/.test(url))return {format:'module',source:'export default "";',shortCircuit:true};
 return next(url,ctx);
}});
const {SeaView}=await import('../src/view/sea.js').finally(()=>hook.deregister());
const bell=()=>({...bellSpec(),rules:13});
const exercise=()=>practiceSpec({...SCENARIOS[0],bearing:'cross',rules:13});
const roundTrip=d=>assert.deepEqual(replay(d.spec,JSON.parse(JSON.stringify(d.w.commands)),d.w.tick),d.w);
const fires=d=>d.w.commands.filter(c=>c.key==='fire');
const click={pointerId:4,button:0};
const right={...click,button:2};
function chart(spec=bell(),width=1280,height=720){
 const w=createBattle(spec),[u]=w.ships;
 const scale=Math.min(width/1536,height/876),camera=new T.PerspectiveCamera(38,width/height,.13,15000);
 const view={width,height,camera,scene:new T.Scene(),ships:new Map(),material:new T.MeshStandardMaterial(),
  screen:SeaView.prototype.screen,ground:SeaView.prototype.ground,canvas:{style:{}},pilothouse:{},
  cameraPhase:0,yaw:PI+u.h,pitch:.62,distance:510,center:new T.Vector3(u.x,4,u.z)};
 const messages=[],a={view,scale,W:width/scale,H:height/scale,options:{reduced:true,showNames:true},
  audio:{play(){}},say:m=>messages.push(m),show:()=>assert.fail('Unrequested modal')};
 const d=Object.assign(Object.create(Command.prototype),{spec,w,a,view,messages,mode:'chart',
  look:0,tilt:-.07,sweep:0,distance:view.distance,bridge:true,selection:[u.id],targetId:u.focus||0,hover:0,
  pointAim:false,pointOwner:0,paused:true,rate:1,arcs:true,photo:false,pressed:new Set(),pointer:{x:-1,y:-1},updatePanel(){}});
 const texts=[],lines=[],stack=[];
 const finite=(...v)=>{for(const value of v)assert.ok(Number.isFinite(value))};
 const path=(x,y)=>{finite(x,y);lines.push({x,y})};
 const c=new Proxy({save:()=>stack.push(1),restore:()=>assert.ok(stack.pop()),
  moveTo:path,lineTo:path,fillText(s,...v){texts.push(s);finite(...v)},measureText:t=>({width:t.length*14})
 },{get:(o,key)=>o[key]??(()=>{})});
 const hud=d.hud=Object.assign(Object.create(OceanHUD.prototype),{p:d,c,canvas:{width,height},panels:[],
  texts,lines,scale:1,levels:[],balloons:[],last:0,watch:{hide(){},update(){}},hail(){},edgeWatch(){}});
 d.draw=()=>{
  texts.length=lines.length=0;
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  hud.draw(w.time);
  assert.equal(stack.length,0);
 };
 d.above=(q=u)=>{
  camera.position.set(q.x-325,535,q.z+112);
  camera.lookAt(q.x,0,q.z);camera.rotateZ(.075);
  d.draw();
 };
 d.deck=(mode,t=w.ships[3])=>{
  const model=makeShip(u,view.material,1);
  model.position.set(u.x,0,u.z);model.rotation.set(0,-u.h,0,'YXZ');model.updateMatrixWorld(true);
  view.ships.set(u.id,{model,v:u,s:u.s,h:u.h,length:u.s.length,beam:u.s.beam,lod:1});
  if(mode==='pilot'&&w.bell)boardBell(d);
  else{
   d.changeView(mode);d.targetId=t.id;d.look=angle(direction(u,t)-u.h);d.tilt=-.07;d.lookHold=12;
  }
  updateSeat(d);view.helmCamera.update(view,500);view.cameraPhase=view.helmCamera.phase;d.draw();
 };
 d.pixel=p=>hud.project(p,0);
 d.key=(code,opts={})=>d.keydown({code,preventDefault(){},...opts});
 d.click=(p,e=click)=>{d.move(e,p);d.down(e,p);d.up(e,p)};
 return d;
}

test('断钟夜 · 驾驶台、船首和斜俯视在三个窗口都可从真实投影拾取水面，Q 和按钮只进模式',()=>{
 for(const size of [[1024,768],[1280,720],[1920,1080]])for(const mode of ['pilot','bow','chart']){
  const d=chart(bell(),...size),{leader:u,w,hud}=d,t=w.ships[3];
  if(mode==='chart')d.above(xy(t,0,25));else d.deck(mode);
  const aim=xy(t,15),p=d.pixel(aim);
  assert.ok(p.visible&&p.x>0&&p.x<d.a.W&&p.y>0&&p.y<d.a.H);
  assert.ok(dist(aim,waterPoint(d.view,p,d.a.scale))<1e-6);
  const start=structuredClone(w);
  if(mode==='bow')d.command(['fire']);else d.key('KeyQ');
  assert.ok(d.paused&&d.pointAim);
  assert.deepEqual(w,start);
  d.move(click,p);d.draw();
  assert.ok(hud.texts.some(s=>/左舷.*门.*米.*秒/.test(s)));
  assert.equal(sightOnWater(d,p).ready,6);
  assert.equal(hud.contact.some(i=>i.ruler||i.zero),false);
  d.click(p);
  assert.equal(fires(d).length,1);
  const {point}=fires(d)[0].args;
  assert.deepEqual(Object.keys(fires(d)[0].args),['point']);
  assert.ok(dist(aim,point)<1e-6);
  assert.ok(!d.paused&&d.pointAim&&u.port>0&&u.star===0);
  assert.equal(d.targetId,t.id);
  assert.equal(u.score.shots,0);
  step(w,76);
  assert.ok(u.score.shots===6&&u.score.hits>0);
  roundTrip(d);
 }
});

test('选敌与瞄准分开 · 点击敌舰和舰名只选舰，G 和 J 仍能分别给指定目标派飞机',()=>{
 for(const key of ['KeyG','KeyJ']){
  const d=chart(),t=d.w.ships[3];
  d.above(t);
  const it=d.hud.contact.find(i=>i.u===t);
  assert.ok(it);d.targetId=0;
  d.click(it.q);
  assert.equal(d.targetId,t.id);assert.equal(fires(d).length,0);
  d.click(it.label||it.q,right);
  assert.equal(d.targetId,t.id);assert.equal(fires(d).length,0);
  d.key('KeyQ');d.key(key);
  const last=d.w.commands.at(-1);
  assert.equal(last.key,key==='KeyG'?'skill':'ultimate');assert.equal(last.args.target,t.id);
  assert.equal(d.pointAim,false);assert.equal(fires(d).length,0);
  step(d.w,140);
  assert.ok(d.w.flights.some(f=>f.owner===1&&!!f.strike===(key==='KeyJ')));
  roundTrip(d);
 }
});

test('移动过准星后拖回、右键、Esc、切镜、切船和取消指针均不发炮、不设航线',()=>{
 for(const action of ['drag','right','escape','Q','menu','release','wheel','switch','key','other','button','tools']){
  const d=chart(),t=d.w.ships[3];d.above(t);
  const p=d.pixel(t),m={x:p.x+24,y:p.y+11};
  d.key('KeyQ');d.key('KeyQ',{repeat:true});assert.ok(d.pointAim);
  d.move(click,p);d.down(click,p);
  if(action==='drag'){d.move(click,m);d.move(click,p)}
  if(action==='right')d.click(p,right);
  if(action==='escape')d.key('Escape');
  if(action==='Q')d.key('KeyQ');
  if(action==='menu')d.resetInput();
  if(action==='release')d.leaveWater();
  if(action==='wheel')d.wheel(100);
  if(action==='switch')d.command(['view']);
  if(action==='key')d.command(['ammo','chain']);
  if(action==='other')d.up({...click,pointerId:99},p);
  if(action==='button')d.up(right,p);
  if(action==='tools'){d.tools={active:true};d.up(click,p);d.resetInput()}
  if(!['other','button'].includes(action))d.up(click,p);
  assert.equal(fires(d).length,0,action);
  assert.equal(d.w.pending.length,0,action);assert.equal(d.w.commands.some(c=>c.key==='course'),false);
  assert.equal(d.leader.port+d.leader.star,0);
  if(['right','escape','Q','menu','switch'].includes(action))assert.equal(d.pointAim,false);
 }
});

test('准星的落点与船名无关，换舷和连续射击都要独立装填，C 可交还炮手',()=>{
 const d=chart(exercise()),{w,leader:u}=d;
 d.above(u);
 const a=xy(u,38,169),b=xy(u,11,-153);
 assert.ok(u.fireAtWill);d.key('KeyQ');
 assert.ok(!u.fireAtWill&&d.paused&&d.pointAim);
 assert.deepEqual(w.commands.map(c=>c.key),['toggle']);
 const p=d.pixel(a);
 d.hud.hit=()=>assert.fail('free aim consulted a target');
 d.click(p);d.click(p);d.click(d.pixel(b));d.click(d.pixel(b));
 assert.equal(fires(d).length,2);assert.ok(u.star>0&&u.port>0&&d.pointAim);
 assert.ok(dist(fires(d)[0].args.point,a)<1e-7);
 assert.ok(dist(fires(d)[1].args.point,b)<1e-7);
 roundTrip(d);
 d.key('KeyC');assert.equal(d.pointAim,false);assert.equal(u.fireAtWill,true);
});
 
test('按下与松开分别核对射界、遮挡、旗舰、观察模式和装填',()=>{
 for(const change of ['ally','reef','unload','shade','newFlag','lost','scope','changing','cursor','locked']){
  const d=chart(),{w,leader:u}=d,t=w.ships[3];
  d.above(t);
  const p=d.pixel(t);
  d.key('KeyQ');d.move(click,p);
  if(change==='unload')u.port=.025;
  if(change==='changing')d.view.cameraMoving=true;
  d.down(click,p);
  const mid={x:(u.x+t.x)/2,z:(u.z+t.z)/2};
  switch(change){
   case 'ally':Object.assign(w.ships[1],mid);break;
   case 'reef':w.reefs.push({...mid,r:20});break;
   case 'shade':w.zones.push({...mid,r:24,kind:'smoke',life:12});break;
   case 'newFlag':w.officers.flag=2;break;
   case 'lost':u.disabled=true;break;
   case 'unload':u.port=0;break;
   case 'changing':d.view.cameraMoving=false;break;
   case 'cursor':d.pointerOnWater=false;break;
   case 'scope':d.scope={power:2};break;
   case 'locked':u.blind=2;break;
  }
  d.up(click,p);
  assert.equal(fires(d).length,0,change);
  assert.equal(w.pending.length,0,change);
 }
});

test('战术俯视 · 只由选中船发射，切船、框选、多选、按住拖动与取消不会误下移动或齐射令',()=>{
 const d=chart(exercise()),u=d.leader;
 d.bridge=false;d.above(u);
 const p=d.pixel(xy(u,7,105));
 d.key('KeyQ');d.down(click,p);d.select([2]);d.up(click,p);
 assert.equal(d.pointAim,false);assert.equal(fires(d).length,0);
 d.select([1,2]);d.key('KeyQ');assert.ok(!d.pointAim);
 d.select([1]);d.key('KeyQ');assert.equal(d.pointAim,true);
 d.down(click,p);d.move(click,{x:p.x+46,y:p.y+11});d.up(click,p);
 assert.deepEqual(d.selection,[1]);assert.equal(fires(d).length,0);
 d.above(u);d.click(p);
 assert.equal(fires(d).length,1);assert.deepEqual(fires(d)[0].ids,[1]);
 assert.ok(d.leader.star>0);
 assert.ok(!d.w.commands.some(c=>c.key==='course'));
 assert.ok(d.cancelPointAim());assert.equal(d.cancelPointAim(),false);
 d.key('Space');step(d.w,72);
 assert.ok(u.score.shots>0);
 roundTrip(d);
});

test('薄雾、天际线和贴边投影 · 闭合水面圈随斜视压缩，移出画面不能得到反向射点',()=>{
 const d=chart(),t=d.w.ships[3],{hud,view,a}=d;
 d.deck('pilot');d.key('KeyQ');
 const p=d.pixel(t),plan=sightOnWater(d,p);
 assert.equal(waterPoint(view,{x:p.x,y:1},a.scale),null);
 for(const bad of [null,{x:Infinity,y:1},{x:-1,y:3},{x:1,y:a.H+12}])assert.equal(waterPoint(view,bad,a.scale),null);
 assert.equal(waterPoint(view,p,NaN),null);
 const ring=()=>{
  hud.lines.length=0;
  drawPointGuns(hud.c,view,a.W,a.H,d.pixel(t),plan);
  const samples=hud.lines.slice(0,49);
  assert.equal(samples.length,49);
  assert.ok(samples.every(q=>q.x>=0&&q.x<=a.W&&q.y>=0&&q.y<=a.H));
  return Math.max(...samples.map(q=>q.y))-Math.min(...samples.map(q=>q.y));
 };
 const low=ring();
 d.above(t);
 const high=ring();assert.ok(high>low*2&&low>1,JSON.stringify({low,high}));
 const mid={x:(d.leader.x+t.x)/2,z:(d.leader.z+t.z)/2};
 d.w.zones.push({...mid,kind:'smoke',life:9,r:73});
 d.move(click,d.pixel(t));d.draw();
 assert.equal(sightOnWater(d,d.pixel(t)).error,'看不清这片海面');
 assert.ok(hud.texts.includes('视线受阻'));
 d.click(d.pixel(t));assert.equal(fires(d).length,0);
 assert.equal(d.messages.at(-1),'视线受阻');
});

test('首航手操 · 从备炮到两轮命中均由 Q 进模式后真实按点，未使用目标对象、自动瞄准或自动开火',()=>{
 const [old]=JSON.parse(readFileSync(new URL('../qa/Windows-1.9/inlet/skiffs.json',import.meta.url)));
 const d=chart({...old,rules:13}),[u,t]=d.w.ships;
 d.above();d.key('KeyQ');assert.ok(d.paused&&d.pointAim);
 d.key('Space');
 for(let n=0;n<2;n++){
  while(!pointWindow(d.w,u,t).ready&&d.w.time<44)tick(d.w);
  step(d.w,60);
  d.above(u);const p=d.pixel(xy(t,4));
  d.click(p);assert.equal(fires(d).length,n+1);
  assert.equal(d.targetId,0);assert.ok(!u.fireAtWill);
  assert.ok(!('target' in fires(d)[n].args));
  assert.equal(d.w.bayRun.rounds,n);
  step(d.w,45);assert.equal(d.w.bayRun.rounds,n+1);
 }
 assert.equal(d.w.bayRun.exit,'beat');roundTrip(d);
});

test('暂停时旧规则 12 仍保留瞄准标尺、Q 直接目标齐射和历史重放',()=>{
 for(const input of ['click','key']){
  const d=chart({...bell(),rules:12}),t=d.w.ships[3];d.above(t);
  const item=d.hud.contact.find(k=>k.u===t);
  assert.ok(item.ruler&&item.bank.ready);
  if(input==='key')d.key('KeyQ');else d.click(item.q);
  assert.equal(d.pointAim,false);
  assert.equal(fires(d).length,1);assert.equal(fires(d)[0].args.target,t.id);
  assert.ok(!('point' in fires(d)[0].args));
  step(d.w,62);roundTrip(d);
 }
});
function bridgeFields(fn){
 const saved=globalThis.document,fields=new Map();
 function field(k){
  if(['.windRose','.windRose svg','.logSpeed','.powerFace small','.wingPanel'].includes(k))return null;
  if(fields.has(k))return fields.get(k);
  const keys=new Set();
  const e={dataset:{},style:{setProperty(){}},classList:{contains:x=>keys.has(x),toggle(n,b){if(b)keys.add(n);else keys.delete(n)}},
   append(v){v.parentElement=this},setAttribute(k,v){this[k]=v},querySelector:field,querySelectorAll:()=>[]};
  fields.set(k,e);return e;
 }
 globalThis.document={querySelector:field,getElementById:k=>field('#'+k)};
 try{fn(field)}finally{if(saved)globalThis.document=saved;else delete globalThis.document}
}

test('舰桥、战术栏与快捷键提示一致，瞄准可由同一按钮退出，收镜时 Q 不消耗炮弹',()=>bridgeFields(el=>{
 const d=chart();
 d.deck('pilot');
 const button=el('[data-act="b:fire"]'),line=el('#fireSolution');
 assert.match(bridgeHUD(d),/瞄准舷炮/);
 bridgeUpdate(d);
 assert.equal(button['aria-pressed'],'false');
 assert.match(button.innerHTML,/瞄准舷炮/);
 assert.match(button.innerHTML,/<kbd>Q<\/kbd>瞄准舷炮/);
 assert.doesNotMatch(line.innerHTML,/点击选舰|瞄准海面/);
 assert.doesNotMatch(line.innerHTML,/左键开炮|右键只选舰/);
 d.tools={active:true,mode:'spy',close(){this.active=false;this.mode=''}};
 d.command(['fire']);bridgeUpdate(d);
 assert.ok(!d.tools.active&&d.pointAim);
 assert.equal(button['aria-pressed'],'true');
 assert.match(button.innerHTML,/退出瞄准/);
 assert.equal(button.dataset.tip,'右键 / Esc');
 assert.match(line.innerHTML,/左键 开火 · 右键 \/ Esc 取消/);
 assert.match(bridgeHUD(d),/退出瞄准/);
 d.command(['fire']);bridgeUpdate(d);
 assert.equal(fires(d).length,0);assert.equal(button['aria-pressed'],'false');
 assert.equal(d.w.pending.length,0);assert.ok(d.paused);
 const x=chart(exercise());x.bridge=false;x.form='wake';x.spacing=1;
 const orders=el('.orderDeck');drawOrders(x);
 assert.match(orders.innerHTML,/瞄准/);
 x.key('KeyQ');drawOrders(x);
 assert.match(orders.innerHTML,/<kbd>左键<\/kbd>开火/);
 assert.match(orders.innerHTML,/<kbd>右键 \/ Esc<\/kbd>取消/);
 assert.match(orders.innerHTML,/退出瞄准/);
}));

test('湾战分开显示舷炮状态和落点操作，按 Q 本身不会开战',()=>bridgeFields(el=>{
 const [s]=JSON.parse(readFileSync(new URL('../qa/Windows-1.9/inlet/skiffs.json',import.meta.url)));
 const d=chart({...s,rules:13}),[u,t]=d.w.ships,card=el('#fireSolution');
 d.above();d.key('KeyQ');bridgeUpdate(d);
 assert.ok(d.paused&&d.pointAim);
 assert.match(card.innerHTML,/左键 开火 · 右键 \/ Esc 取消/);
 assert.match(el('[data-act="b:play"]').innerHTML,/开战<kbd>空格<\/kbd>/);
 while(!pointWindow(d.w,u,t).ready&&d.w.tick<700)tick(d.w);
 step(d.w,60);bridgeUpdate(d);
 assert.ok(pointWindow(d.w,u,t).ready>0);
 assert.match(card.innerHTML,/class="ready">右舷 <strong>\d+ 米/);
 assert.match(card.innerHTML,/左键 开火 · 右键 \/ Esc 取消/);
 assert.equal(fires(d).length,0);
}));
test('蜂房瞄准只收起尚未发令的投弹带，实际飞行中的危险区仍可辨',()=>{
 const d=chart();d.deck('pilot');
 const drawn=[];
 const check=()=>{drawn.length=0;paintCorridor({p:d,curve:points=>drawn.push(points)});return drawn.find(p=>p.length===22)};
 const predicted=check();assert.ok(predicted);
 d.key('KeyQ');assert.equal(check(),undefined);
 d.key('KeyJ');assert.ok(d.leader.aceUsed&&!d.pointAim);
 d.key('KeyQ');assert.ok(d.pointAim);
 assert.deepEqual(check(),predicted);
 assert.equal(fires(d).length,0);roundTrip(d);
});
