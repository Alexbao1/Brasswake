import assert from 'node:assert/strict';
import test from 'node:test';
import {registerHooks} from 'node:module';
import {isDeepStrictEqual} from 'node:util';
import {PerspectiveCamera,Vector3} from 'three';
import {coords,dist,xy,angle,D} from '../src/math.js';
import {TYPES} from '../src/game/hulls.js';
import {batteryAt} from '../src/game/battery.js';
import {DRILL_BEARINGS,BATTLE_RULES} from '../src/game/battleRules.js';
import {drillCommand} from '../src/game/drillCommand.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {createBattle,order,replay,tick} from '../src/sim/battle.js';
import {pointWindow} from '../src/sim/pointGunnery.js';
import {Command} from '../src/ui/command.js';
import {OceanHUD} from '../src/ui/oceanHUD.js';
import {waterPoint,paintPointAim,pointLabel,sightOnWater} from '../src/ui/pointGuns.js';
import {fireWindow,reserveState} from '../src/ui/battleAim.js';
import {gunPress,gunPointer,gunRelease} from '../src/ui/watchAim.js';
import {deckAction,trialPlan,drawTrial,commitTrial} from '../src/ui/watchDeck.js';
import {prepareTrial,trialSpec,geometry,inspectBridge} from '../tools/weapon-trials.mjs';

// Load the real screen and water-ray transforms without constructing a renderer.
const assets=registerHooks({load(url,context,next){
 if(/\.(?:jpg|png|webp|svg)$/.test(url))return {format:'module',shortCircuit:true,source:'export default ""'};
 return next(url,context);
}});
const {SeaView}=await import('../src/view/sea.js').finally(()=>assets.deregister());
const same=(a,b,label)=>assert.ok(isDeepStrictEqual(a,b),label);
const verify=(spec,w,label)=>same(replay(spec,JSON.parse(JSON.stringify(w.commands)),w.tick),w,label);
const left={button:0,pointerId:1},right={...left,button:2};
const start=(type='kite',bearing='line',extra={})=>({type,bearing,rules:13,...extra});

function bridge(w,{mode='chart',width=1280,height=720,lock=true}={}){
 const u=w.ships[0],scale=Math.min(width/1536,height/876);
 const camera=new PerspectiveCamera(46,width/height,.13,15000);
 camera.position.set(u.x-200,1230,u.z+145);
 camera.lookAt(u.x,0,u.z);
 camera.rotateZ(.04);
 camera.updateMatrixWorld(true);
 const view={width,height,camera,canvas:{style:{}},center:new Vector3(u.x,4,u.z),
  screen:SeaView.prototype.screen,ground:SeaView.prototype.ground,yaw:u.h+Math.PI,pitch:.62,distance:510};
 const messages=[],labels=[],lines=[];
 const a={view,scale,W:width/scale,H:height/scale,options:{reduced:true,sensitivity:1},audio:{play(){}},
  say:s=>messages.push(s),show:()=>assert.fail('Unexpected modal')};
 const d=Object.assign(Object.create(Command.prototype),{w,a,view,selection:[w.flag],targetId:lock?w.priority:0,
  bridge:true,paused:true,photo:false,pointAim:false,pointOwner:0,mode,arcs:true,hover:0,pressed:new Set(),
  pointer:{x:-1,y:-1},look:0,tilt:-.07,sweep:0,rate:1,updatePanel(){}});
 const c=new Proxy({measureText:s=>({width:s.length*14}),fillText:s=>labels.push(s),
  lineTo:(x,y)=>lines.push([x,y])},{get:(o,k)=>o[k]??(()=>{})});
 d.hud=Object.assign(Object.create(OceanHUD.prototype),{p:d,c,contact:[],watch:{hide(){}}});
 function pixel(at){
  const p=d.hud.project(at,0),water=waterPoint(view,p,scale);
  assert.ok(p.visible&&water&&dist(water,at)<1e-6,'world → HUD → sea');
  return p;
 }
 function key(code,options={}){d.keydown({code,preventDefault(){},...options})}
 function click(p,e=left){d.move(e,p);d.down(e,p);d.up(e,p)}
 return {d,key,click,pixel,messages,labels,lines};
}

function inside(plan,point){
 const {along,across,bearing}=plan.spread,{f,r}=coords(plan.point,point,bearing);
 return Math.hypot(f/along,r/across)<=1+1e-7;
}
function checkQueued(w,plan,label){
 const pending=w.pending.filter(g=>g.owner===1);
 assert.equal(pending.length,plan.ready,label);
 for(const q of pending){
  assert.equal(q.side,plan.side,label);
  assert.ok(inside(plan,q.at)&&dist(w.ships[0],q.at)<=plan.range,label);
 }
 return pending;
}
function observeLaunch(w,queued,label){
 const flown=new Map(),u=w.ships[0];
 for(let i=0;i<22;i++){
  tick(w);
  for(const q of w.shots){
   if(q.team!==0||flown.has(q.id))continue;
   assert.equal(q.owner,1,label);
   const loaded=queued.find(g=>g.index===q.station&&g.side===q.side);
   assert.deepEqual(q.waterPoint,loaded?.at,label);
   assert.ok(Math.abs(angle(q.h-u.h-q.side*Math.PI/2))<=batteryAt(u.s,q.side).arc*D+1e-6,label);
   flown.set(q.id,q.station);
  }
 }
 assert.equal(flown.size,queued.length,label);
 return flown.size;
}

test('规则 13 · 48 舰四方位，锁定和不锁定，Q 与按钮只瞄准，海面点击逐炮交叉核验',t=>{
 assert.equal(BATTLE_RULES,13);
 const results={cases:0,accepted:0,rejected:0,shots:0,replays:0};
 for(const type of TYPES)for(const [bearing] of DRILL_BEARINGS)for(const lock of [true,false]){
  const p=start(type,bearing,{lock}),label=[type,bearing,lock].join('/');
  const w=prepareTrial(p),[u,,enemy]=w.ships,ref=structuredClone(w);
  const {d,key,click,pixel,labels,lines}=bridge(w,{lock});
  assert.equal(geometry(w).distance,320);
  assert.equal(d.target?.id??0,lock?3:0);
  const at=pixel(enemy);
  // A projected ship is deliberately under the cursor. Hit-testing must
  // not inject a target id, even if it is already selected.
  d.hud.contact=[{u:enemy,a:at,b:at,q:at,r:24}];
  if(lock)key('KeyQ');else d.command(['fire']);
  assert.ok(d.pointAim&&d.pointOwner===1&&d.paused,label);
  d.move(left,at);
  const plan=sightOnWater(d,at),window=fireWindow(w,u,enemy);
  paintPointAim(d.hud);
  assert.equal(labels.at(-1),pointLabel(plan),label);
  assert.equal(window.ready,plan.ready,label);
  if(plan.ready)assert.ok(lines.length>48&&lines.flat().every(Number.isFinite),label);
  same(w,ref,label);
  const point=waterPoint(d.view,at,d.a.scale);
  const denied=order(ref,[1],'fire',{point});
  click(at);
  same(w,ref,label);
  assert.equal(d.paused,!!denied,label);
  assert.equal(!!plan.ready,!denied,label);
  const queued=checkQueued(w,plan,label);
  results.cases++;
  if(denied){results.rejected++;continue}
  results.accepted++;
  assert.deepEqual(w.commands.at(-1).args,{point},label);
  assert.ok(d.pointAim);
  click(at); // Reloading never consumes a second spread draw.
  same(w,ref,label+' repeat');
  results.shots+=observeLaunch(w,queued,label);
  verify(trialSpec(p),w,label);
  results.replays++;
 }
 assert.equal(results.cases,TYPES.length*DRILL_BEARINGS.length*2);
 assert.ok(results.shots>=results.accepted&&results.accepted&&results.rejected);
 t.diagnostic(JSON.stringify(results));
});

test('规则 13 · 全舰型 G / J 保持独立目标，检验有无锁定、不可用、冷却和再次按下',t=>{
 const counts={G:0,J:0,noJ:0,Gaccepted:0,Jaccepted:0};
 for(const type of TYPES)for(const [bearing] of DRILL_BEARINGS)for(const lock of [true,false]){
  const p=start(type,bearing,{lock}),base=prepareTrial(p);
  const preview=inspectBridge(base,lock);
  for(const k of ['G','J']){
   const w=structuredClone(base),{d,key}=bridge(w,{lock}),label=[type,bearing,lock,k].join('/');
   const ref=structuredClone(w),ace=reserveState(d);
   key('KeyQ');assert.ok(d.pointAim,label);
   key('Key'+k);
   if(k==='J'&&!ace){
    counts.noJ++;
    same(w,ref,label);
    assert.ok(d.pointAim&&d.paused,label);
    continue;
   }
   counts[k]++;
   const cmd=k==='G'?'skill':'ultimate';
   const args=k==='G'?{target:lock?3:0,right:false}:{target:ace.card.aim==='enemy'&&lock?3:0};
   const denied=order(ref,[1],cmd,args);
   assert.equal(!denied,k==='G'?preview.g:!ace.error,label);
   same(w,ref,label);
   assert.equal(d.pointAim,false,label);
   assert.equal(d.paused,!!denied,label);
   if(denied)continue;
   counts[k+'accepted']++;
   assert.equal(w.commands.at(-1).key,cmd,label);
   const next=k==='G'?inspectBridge(w,lock).g:!reserveState(d).error;
   const blocked=order(ref,[1],cmd,args);
   key('Key'+k);
   assert.equal(next,!blocked,label+' repeat');
   same(w,ref,label+' repeat');
  }
 }
 assert.equal(counts.G,TYPES.length*DRILL_BEARINGS.length*2);
 assert.equal(counts.J+counts.noJ,counts.G);
 assert.ok(counts.Gaccepted&&counts.Jaccepted&&counts.noJ);
 t.diagnostic(JSON.stringify(counts));
});

test('规则 13 · 两舷射界内外逐门复测，原方位不动，点击实际世界米坐标',t=>{
 const counts={tested:0,accepted:0,partial:0,rejected:0};
 for(const type of TYPES)for(const bearing of ['line','cross']){
  const base=prepareTrial(start(type,bearing,{other:'swift'}));
  // At only 190 m, even three degrees inboard leaves the end guns out
  // of arc. Include ten degrees either side as full and empty controls.
  for(const side of [-1,1])for(const sign of [-1,1])for(const inset of [-10,-1,0,1,3,10]){
   const w=structuredClone(base),u=w.ships[0],ref=structuredClone(w);
   const {d,key,pixel,click}=bridge(w);
   const limit=batteryAt(u.s,side).arc;
   const at=pixel(xy(u,190,0,u.h+side*Math.PI/2+sign*(limit-inset)*D));
   const label=[type,bearing,side,sign,inset].join('/');
   key('KeyQ');
   const point=waterPoint(d.view,at,d.a.scale),plan=sightOnWater(d,at);
   assert.equal(plan.side,side,label);
   const denied=order(ref,[1],'fire',{point});
   click(at);
   assert.equal(!!denied,!plan.ready,label);
   same(w,ref,label);
   checkQueued(w,plan,label);
   counts.tested++;
   if(!plan.ready){counts.rejected++;continue}
   assert.ok(inset>=0,label);
   counts.accepted++;
   if(plan.ready<plan.total)counts.partial++;
  }
 }
 assert.equal(counts.tested,TYPES.length*48);
 assert.ok(counts.partial>0&&counts.accepted>counts.partial&&counts.rejected>=counts.tested/4);
 t.diagnostic(JSON.stringify(counts));
});

test('规则 13 · 混装舷炮各守射程，紧贴边界一厘米，隔船、礁石和浓烟均不浪费装填',()=>{
 const spec=start('kite','line',{mixed:true});
 const base=prepareTrial(spec),{left:port,right:star}=geometry(base);
 assert.ok(star.range<320&&port.range>320);
 for(const side of [-1,1]){
  const range=side<0?port.range:star.range;
  for(const distance of [range-.01,range+.01,320]){
   const w=structuredClone(base),{d,key,pixel,click}=bridge(w);
   const at=pixel(xy(d.leader,0,side*distance));
   key('KeyQ');
   const plan=sightOnWater(d,at);
   assert.equal(plan.range,range);
   assert.equal(!!plan.ready,distance<range);
   click(at);
   if(distance>range){same(w,base,'out of range');continue}
   const loaded=checkQueued(w,plan,'mixed');
   assert.ok(loaded.every(q=>q.side===side));
   observeLaunch(w,loaded,'mixed');
   verify(trialSpec(spec),w,'mixed');
  }
 }
 for(const [extra,reason] of [[{screen:153},/友舰/],[{reef:true},/岛礁/],[{smoke:true},/视线受阻/]]){
  const w=prepareTrial({...spec,...extra});
  // The legacy screen helper parks the escort along +X. In this broadside
  // exercise the line between the two hulls runs along -Z instead.
  if(extra.screen)Object.assign(w.ships[1],xy(w.ships[0],0,-extra.screen));
  const before=structuredClone(w);
  const {d,key,pixel,click,messages}=bridge(w);
  const at=pixel(w.ships[2]);
  key('KeyQ');click(at);
  assert.match(messages.at(-1),reason);
  same(w,before,'blocked');
  assert.ok(d.paused&&d.pointAim);
 }
});

test('规则 13 · 进入、反复按键、拖回、越窗、手指换位及取消都不发炮，C 明确交还自动',()=>{
 const p=start('freight','line',{autoFire:true}),w=prepareTrial(p);
 const {d,key,pixel,click}=bridge(w);
 const q=pixel(xy(d.leader,32,-175)),n=w.commands.length;
 key('KeyQ');
 assert.ok(d.paused&&d.pointAim&&!d.leader.fireAtWill);
 assert.deepEqual(w.commands.slice(n).map(o=>[o.key,o.args]),[['toggle',{value:false}]]);
 const before=structuredClone(w);
 key('KeyQ',{repeat:true});key('KeyJ');assert.ok(d.pointAim);
 for(const mod of ['shiftKey','ctrlKey','altKey','metaKey']){
  click(q,{...left,[mod]:true});
  d.down(left,q);d.up({...left,[mod]:true},q);
 }
 d.down(left,q);d.move(left,{x:q.x+24,y:q.y});d.move(left,q);d.up(left,q);
 d.down(left,q);d.leaveWater();d.move(left,q);d.up(left,q);
 d.down(left,q);d.up({...left,pointerId:2},q);
 assert.ok(d.drag);key('Escape');d.up(left,q);
 assert.ok(!d.pointAim&&!d.drag);
 d.command(['fire']);d.down(left,q);d.down(right,q);d.up(left,q);
 assert.ok(!d.pointAim&&!d.drag);
 key('KeyQ');key('KeyQ');assert.equal(d.pointAim,false);
 key('KeyQ');d.down(left,q);d.view.cameraMoving=true;d.up(left,q);d.view.cameraMoving=false;
 assert.ok(d.pointAim&&d.paused&&!d.leader.fireAtWill);
 same(w,before,'misclick');
 d.down(left,q);key('KeyC');d.up(left,q);
 assert.ok(!d.pointAim&&d.leader.fireAtWill&&d.paused);
 assert.deepEqual(w.commands.slice(n).map(o=>o.key),['toggle','toggle']);
 assert.equal(w.pending.length,0);
 verify(trialSpec(p),w,'manual to auto');
});

test('规则 13 · 点船只选目标，蜂房 G 与 J 都能从瞄准切出，甲板占用时不吞第二次发动',()=>{
 for(const first of ['KeyG','KeyJ']){
  const p=start('hive','line',{lock:false}),w=prepareTrial(p);
  const {d,pixel,key,click,messages}=bridge(w,{lock:false}),t=w.ships[2],q=pixel(t);
  const next=first==='KeyG'?'KeyJ':'KeyG';
  d.hud.contact=[{u:t,a:q,b:q,r:20,q}];
  assert.equal(d.target,null);
  click(q);
  assert.equal(d.target,t);
  assert.equal(w.commands.at(-1).key,'focus');
  assert.equal(w.pending.length,0);
  const begin=w.commands.length;
  key('KeyQ');d.down(left,q);key(first);d.up(left,q);
  assert.equal(d.pointAim,false);
  assert.equal(w.flights.length,first==='KeyG'?4:3);
  // The group-capable skill path logs attempts, including deck-busy G.
  // J is checked before logging. Neither can change the actual battle.
  const busy=structuredClone(w);
  if(next==='KeyG')busy.commands.push({tick:0,ids:[1],key:'skill',args:{target:3,right:false}});
  key(next);
  assert.match(messages.at(-1),/甲板正忙/);
  same(w,busy,'busy');
  for(let i=0;i<85;i++)tick(w);
  key('KeyQ');key(next);
  assert.equal(w.flights.filter(q=>q.type==='hive'&&q.target===3).length,4);
  assert.equal(w.flights.filter(q=>q.strike&&q.target===3).length,3);
  assert.ok(w.ships[0].aceUsed);
  const log=w.commands.slice(begin).map(q=>[q.tick,q.key,q.args.target]);
  assert.deepEqual(log,first==='KeyG'?[[0,'skill',3],[85,'ultimate',3]]:
   [[0,'ultimate',3],[0,'skill',3],[85,'skill',3]]);
  assert.ok(!w.commands.some(q=>q.key==='fire'));
  verify(trialSpec(p),w,first);
 }
});

test('规则 13 · 委任旗舰驾驶台从真实海平面取点，天空不发，松手时不跟随敌船或转动后的镜头',()=>{
 const s=drillCommand(trialSpec(start())),w=createBattle(s);
 const {d,pixel,key,click,labels}=bridge(w,{mode:'pilot',width:1024,height:768});
 const u=d.leader,view=d.view,at=xy(u,47,-196);
 assert.equal(w.officers.flag,1);
 d.aim(3);
 const before=structuredClone(w);
 assert.ok(order(w,[2],'fire',{point:at}));
 same(w,before,'wrong captain');
 view.camera.position.set(u.x,12,u.z);
 view.camera.lookAt(u.x,0,u.z-210);
 view.camera.rotateZ(.06);
 view.camera.updateMatrixWorld(true);
 key('KeyQ');
 const sky={x:d.a.W/2,y:20};
 assert.equal(waterPoint(view,sky,d.a.scale),null);
 click(sky);
 assert.ok(d.pointAim&&d.paused);
 assert.ok(!w.commands.some(q=>q.key==='fire'));
 const p=pixel(at),plan=pointWindow(w,u,at);
 assert.ok(plan.ready);
 d.move(left,p);paintPointAim(d.hud);
 assert.equal(labels.at(-1),pointLabel(plan));
 d.down(left,p);
 view.camera.rotateY(.04);view.camera.updateMatrixWorld(true);
 assert.ok(dist(waterPoint(view,p,d.a.scale),at)>4);
 for(let i=0;i<4;i++)tick(w);
 const release=pointWindow(w,u,d.drag.sight.point);
 d.up(left,p);
 const cmd=w.commands.at(-1);
 assert.equal(cmd.key,'fire');assert.deepEqual(cmd.ids,[1]);
 assert.ok(dist(cmd.args.point,at)<1e-6&&dist(cmd.args.point,w.ships[2])>100);
 assert.ok(!d.paused&&d.pointAim);
 const loaded=checkQueued(w,release,'pilot');
 observeLaunch(w,loaded,'pilot');
 verify(s,w,'officers');
});

test('规则 13 · 错船、换弹、多人选择、舰位过近和非法世界坐标均不留待发炮令',()=>{
 const w=prepareTrial(start()),{d,pixel,key,click}=bridge(w);
 const u=d.leader,at=xy(u,0,-180),before=structuredClone(w);
 for(const args of [{point:{x:Infinity,z:0}},{point:{x:0,z:NaN}},{point:null},{point:{x:0}},
  {point:{x:w.bound+1,z:0}},{point:at,target:3},{point:{...at,lead:3}},{point:xy(u,0,u.s.beam*.5+3.99)}]){
  assert.ok(order(w,[1],'fire',args));same(w,before,'invalid point');
 }
 d.select([1,2]);key('KeyQ');assert.ok(!d.pointAim);
 d.select([1]);key('KeyQ');
 const p=pixel(at);
 d.down(left,p);d.select([2]);d.up(left,p);
 assert.equal(d.pointAim,false);
 same(w,before,'changed ship');
 d.select([1]);key('KeyQ');
 click(pixel(xy(u,0,u.s.beam*.5+3.99)));
 same(w,before,'near hull');
 d.down(left,p);
 d.command(['ammo','chain']);
 assert.equal(u.ammo,'chain');
 const after=structuredClone(w);
 d.up(left,p);same(w,after,'changed ammunition');
});

test('海上试射 · 同一海面射线，双舷各三发，错舷、右键及拖动不扣装填',t=>{
 const doc=Object.getOwnPropertyDescriptor(globalThis,'document');
 t.after(()=>{if(doc)Object.defineProperty(globalThis,'document',doc);else delete globalThis.document});
 globalThis.document={getElementById:()=>null};
 const convoy=new Convoy(newCampaign({founder:{},lead:'freight',seed:923}));
 const {lead,n}=convoy;
 Object.assign(lead,{x:-57000,z:-77555,h:0});
 const {d,pixel,labels}=bridge({ships:[lead]});
 const salvos=[];
 const v={a:d.a,view:d.view,lead,n,convoy,drill:true,mode:'chart',ctx:d.hud.c,
  releaseMark(){},seaShots:{fire:salvo=>salvos.push(salvo)}};
 const event=p=>({...left,clientX:p.x*v.a.scale,clientY:p.y*v.a.scale});
 for(const side of [1,-1]){
  const choice=side===1?'star':'port',aim=xy(lead,24,195*side);
  const p=pixel(aim),e=event(p),wrong=event(pixel(xy(lead,24,-195*side)));
  const previous=structuredClone(n.deck),count=salvos.length;
  deckAction(v,'volley',choice);
  assert.equal(v.gunAim.side,side);
  assert.ok(gunPress(v,wrong,trialPlan));gunRelease(v,wrong,commitTrial);
  gunPress(v,e,trialPlan);gunRelease(v,{...e,clientY:e.clientY+19},commitTrial);
  gunPress(v,{...e,button:2},trialPlan);
  assert.equal(v.gunAim,null);
  same(n.deck,previous,'cancel');assert.equal(salvos.length,count);
  deckAction(v,'volley');
  gunPointer(v,e);drawTrial(v);
  const plan=trialPlan(v,p);
  assert.equal(labels.at(-1),pointLabel(plan));
  assert.ok(dist(plan.point,aim)<1e-6&&plan.ready===3);
  gunPress(v,e,trialPlan);
  same(n.deck,previous,'before release');
  gunRelease(v,e,commitTrial);
  assert.equal(salvos.length,count+1);
  assert.ok(n.deck[choice]>0);
  assert.equal(salvos.at(-1).rounds.length,3);
  for(const q of salvos.at(-1).rounds){
   assert.ok(q.flight>0&&!q.land&&inside(plan,{x:q.tx,z:q.tz}));
  }
  gunPress(v,e,trialPlan);gunRelease(v,e,commitTrial);
  assert.equal(salvos.length,count+1);
  gunPress(v,{...e,button:2},trialPlan);
 }
 t.diagnostic(JSON.stringify({deck:n.deck,rounds:salvos.map(q=>q.rounds.length)}));
});
test('规则 13 · 一次进入可连用两舷，装填中拒绝重发，重新装好后仍能按新落点开炮',()=>{
 const p=start('kite','line',{mixed:true,other:'swift'}),w=prepareTrial(p);
 const {d,key,pixel,click,messages}=bridge(w);
 key('KeyQ');
 for(const side of [-1,1])click(pixel(xy(d.leader,20,side*180)));
 assert.deepEqual(w.pending.map(g=>g.side),[...Array(7).fill(-1),...Array(7).fill(1)]);
 assert.ok(d.leader.port>d.leader.star&&d.leader.star>0);
 const busy=structuredClone(w);
 click(pixel(xy(d.leader,20,-180)));
 assert.match(messages.at(-1),/左舷装填/);
 same(w,busy,'pre-reload');
 for(let i=0;i<230;i++)tick(w);
 assert.ok(d.leader&&!d.leader.port&&!d.leader.star&&d.pointAim);
 const at=xy(d.leader,-25,-180);
 click(pixel(at));
 assert.equal(w.pending.filter(g=>g.owner===1&&g.side===-1).length,7);
 const shots=w.commands.filter(c=>c.key==='fire');
 assert.deepEqual(shots.map(c=>c.tick),[0,0,230]);
 assert.ok(dist(shots[2].args.point,at)<1e-6&&dist(shots[0].args.point,at)>50);
 verify(trialSpec(p),w,'reload');
});
