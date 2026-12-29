import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,step,replay,order,tick} from '../src/sim/battle.js';
import {trafficAlert,wakeHasRoom,followBend} from '../src/sim/navalTraffic.js';
import {FORM_INTERVAL} from '../src/sim/helm.js';
import {xy,D} from '../src/math.js';
import {signalLine} from '../src/sim/officers.js';
import {crewLine} from '../src/game/crewVoices.js';
import {NavalCalls,hailPosition} from '../src/ui/navalCalls.js';
import {crossingSpec,crossingTrial} from '../tools/naval-traffic.mjs';
import {fleetSpec} from '../tools/naval-sailing.mjs';
import {chartTrial,turnTrial} from '../tools/naval-watch.mjs';
import {turns,SEEDS} from '../tools/tactics-review.mjs';

test('纵队转弯 · 区分已过弯的前舰和仍会相撞的横穿，不替代真实舵效',()=>{
 const w=createBattle({friends:['heron','bastion','regent'],enemies:['swift'],reefs:[]});
 const [,v,u]=w.ships;
 Object.assign(u,{x:0,z:0,vx:8,vz:0,h:0,speed:8,guide:1,slot:2,form:'wake'});
 Object.assign(v,{x:121,z:10,vx:4,vz:6,h:Math.atan2(6,4),speed:Math.hypot(6,4),guide:1,slot:1,form:'wake'});
 const before=structuredClone(w);
 assert.equal(wakeHasRoom(w,u,v,8),true);
 assert.deepEqual(w,before);
 Object.assign(v,{x:115,z:-47,vx:0,vz:6,h:Math.PI/2,speed:6});
 assert.equal(wakeHasRoom(w,u,v,8),false);
 Object.assign(v,before.ships[1]);v.guide=0;
 assert.equal(wakeHasRoom(w,u,v,8),false);
 assert.equal(wakeHasRoom({...before,rules:6},before.ships[2],before.ships[1],8),false);
});

test('纵队转弯 · 重舰跟轻舰两次过弯后能停稳，包括首舰失能、二号接管的两组斜风',()=>{
 for(const [wind,transfer] of [[67.5,false],[157.5,true],[202.5,true]]){
  const data=turns(SEEDS[1],['swift','heron','bastion','regent'],wind*Math.PI/180,transfer,
   {seconds:330,route:[[120,101],[120,610],[655,610]]});
  assert.equal(data.near,0);
  if(transfer)assert.ok(data.inherit.copied);
  const after=data.samples.filter(q=>q.time>=data.time+40);
  assert.ok(after.length>5);
  assert.ok(after.every(q=>q.gap<=32&&Math.abs(q.last.speed)<=.15));
 }
});

test('旧战手舵横穿 · 两舷三种动力各四档起步距离，僚舰减速让行后重新通过',()=>{
 for(const rules of [7,8,9])for(const drive of [0,2,'steam'])for(const side of [-1,1])for(const seconds of [7,10,14,18]){
  const row=crossingTrial({rules,drive,side,seconds});
  assert.equal(row.spin,false);
  assert.ok(row.clearance>2&&row.finish>0&&row.speed>0);
  assert.equal(row.flagTurn,0);
 }
});
test('惯性横穿 · 纯帆留 10、14、18 秒，两种轮机另有 7 秒倒车余地',()=>{
 for(const drive of [0,2,'steam'])for(const side of [-1,1])for(const seconds of (drive?[7,10,14,18]:[10,14,18])){
  const row=crossingTrial({drive,side,seconds});
  assert.ok(!row.spin&&row.clearance>2&&row.finish>0&&row.speed>0,JSON.stringify([drive,side,seconds,row.clearance]));
  assert.equal(row.flagTurn,0);
 }
});
test('纯帆 7 秒横穿 · 初始即预警，收帆避让仍有惯性碰损，远轻于双方不让行',()=>{
 for(const side of [-1,1]){
  const spec=crossingSpec({drive:0,side,seconds:7});
  const w=createBattle(spec),[f,u]=w.ships;
  assert.equal(trafficAlert(w,f)?.ship,u);
  assert.equal(new NavalCalls().sample(w,f)?.kind,'crossing');
  tick(w);assert.equal(u.intent,'避让友舰');assert.equal(u.goal.speed,0);
  assert.ok(u.speed>8&&u.speed<8.6);
  const manual=createBattle(spec);
  assert.equal(order(manual,[2],'helm',{value:0}),'');
  step(w,149);step(manual,150);
  const crash=v=>v.events.find(e=>e.kind==='crash');
  const hit=crash(w),hard=crash(manual);
  assert.ok(hit?.friendly&&hit.hitA>0&&hit.hitB>0&&hard?.friendly);
  assert.ok(hit.t>hard.t&&hit.closing<hard.closing*.5);
  assert.ok(hit.hitA+hit.hitB<.15*(hard.hitA+hard.hitB));
  assert.equal(u.score.damage+f.score.damage,0);
  assert.deepEqual(w,replay(spec,w.commands,w.tick));
  step(w,450);assert.ok(u.z*side>0&&u.speed>0);
 }
});
test('会遇提醒只读真实接近速度，不向敌舰、平行舰或同速拖带舰发话',()=>{
 const w=createBattle(crossingSpec({seconds:8})),[u,v]=w.ships;
 const before=structuredClone(w);
 assert.equal(trafficAlert(w,u).ship,v);
 const voice=new NavalCalls();
 const reply=voice.sample(w,u);
 assert.equal(reply.kind,'crossing');assert.equal(reply.id,v.id);
 assert.deepEqual(voice.sample(w,u,4),reply);
 assert.deepEqual(w,before);
 for(const change of [
  {team:1},{vx:u.vx,vz:u.vz,h:u.h},{vx:2*u.vx,vz:-v.vz},
  {defeat:'escaped'}
 ]){
  const q=structuredClone(before);Object.assign(q.ships[1],change);
  assert.equal(trafficAlert(q,q.ships[0]),undefined);
 }
 w.cables=[{owner:1,target:2,tow:true}];
 assert.equal(trafficAlert(w,u),undefined);
 const old=createBattle(crossingSpec({seconds:8,rules:6,drive:'steam'}));
 assert.equal(trafficAlert(old,old.ships[0]),undefined);
});
test('同舰限频 · 旗令未送达不发话，已有回旗不补播，显示和重放不改世界',()=>{
 const spec={...fleetSpec({wind:90}),officers:{v:1,posts:[{serial:2,tactic:'guard',captain:'yan'}]}};
 const w=createBattle(spec),[flag,mate]=w.ships;
 const lines=[],speak=(text,opts)=>lines.push({text,...opts});
 const voice=new NavalCalls(speak),hear=()=>voice.sample(w,flag);
 assert.equal(hear(),null);
 assert.equal(order(w,[1],'pennant',{tactic:'rear',ship:2}),'');
 const due=mate.watch.pending.due;
 step(w,due-1);assert.equal(hear(),null);
 assert.deepEqual(lines,[]);
 step(w,1);const saved=structuredClone(w);
 const response=hear();
 assert.equal(response.id,mate.id);assert.equal(response.kind,'signal');
 assert.equal(response.text,crewLine(mate.watch.captain,mate.watch.tactic));
 assert.ok(response.text.trim()&&response.until>voice.clock);
 assert.equal(mate.watch.tactic,'rear');assert.equal(mate.watch.pending,null);
 assert.equal(w.officers.recent.tick,due);assert.equal(signalLine(w),w.officers.recent.text);
 assert.notEqual(signalLine(w,true),signalLine(w));assert.equal(signalLine(w,true),'后卫 1 · 护卫 1');
 assert.deepEqual(w,saved);
 assert.equal(new NavalCalls(speak).sample(w,flag),null);
 for(let i=0;i<90;i++)assert.equal(hear(),response);
 assert.equal(lines.length,1);
 assert.equal(lines[0].text,response.text);
 assert.equal(lines[0].speaker,'yan');assert.equal(lines[0].mood,'urgent');
 assert.equal(order(w,[1],'pennant',{ship:2,tactic:'guard'}),'');
 step(w,100);assert.equal(mate.officerLog.orders,2);assert.equal(hear(),null);
 assert.deepEqual(replay(spec,w.commands,w.tick),w);
 step(w,160);hear();
 assert.equal(order(w,[1],'pennant',{ship:2,tactic:'rear'}),'');
 step(w,mate.watch.pending.due-w.tick);
 assert.equal(hear()?.id,2);
 assert.equal(lines.length,2);assert.notEqual(lines[0].key,lines[1].key);
});

test('相撞预警只出声一次，后续改口让行、重绘和读档不重放',()=>{
 const w=createBattle(crossingSpec({seconds:8})),[u,v]=w.ships,lines=[];
 const speak=(text,opts)=>lines.push({text,...opts});
 const voice=new NavalCalls(speak);
 const first=voice.sample(w,u);
 assert.equal(first.kind,'crossing');
 assert.equal(lines[0].speaker,'wing');
 step(w,1);
 assert.equal(new NavalCalls(speak).sample(w,u)?.kind,'crossing');
 v.intent='避让友舰';v.vx=u.vx;v.vz=u.vz;
 w.tick++;w.time+=.05;
 assert.equal(voice.sample(w,u)?.kind,'yield');
 assert.equal(lines.length,1);assert.equal(lines[0].text,first.text);
});

test('同舰遇险 · 刚报告让路的僚舰仍可发一次紧急碰撞警告',()=>{
 const w=createBattle(crossingSpec({seconds:8})),[f,v]=w.ships,spoken=[];
 const voice=new NavalCalls((text,opts)=>spoken.push({text,key:opts.key}));
 const velocity={vx:v.vx,vz:v.vz};
 Object.assign(v,{vx:f.vx,vz:f.vz,intent:'避让友舰'});
 const yieldCall=voice.sample(w,f);
 assert.equal(yieldCall.kind,'yield');assert.equal(yieldCall.id,v.id);
 assert.deepEqual(spoken.map(x=>x.text),[yieldCall.text]);
 let warning;
 Object.assign(v,velocity);
 for(let i=1;i<=120;i++){
  w.tick=i;w.time=i*.05;
  const call=voice.sample(w,f);assert.equal(voice.sample(w,f),call);
  if(call?.kind==='crossing')warning??=call;
  if(i<30)assert.equal(spoken.length,1);
 }
 assert.ok(warning&&warning.id===v.id&&warning.priority>yieldCall.priority);
 assert.ok(warning.until>yieldCall.until&&warning.text.trim()&&yieldCall.text.trim());
 assert.deepEqual(spoken.map(v=>v.text),[yieldCall.text,warning.text]);
 assert.notEqual(spoken[0].text,spoken[1].text);
 assert.notEqual(spoken[0].key,spoken[1].key);
});

test('实距接战 · 单艘左前哨沿本舷等候入位，右舷来舰与双翼各保留原侧',()=>{
 for(const mirror of [false,true]){
  const spec=chartTrial('swift',90,'screen',true);
  if(mirror)spec.approach.stations[1].dz*=-1;
  const w=createBattle(spec),[f,u]=w.ships;
  assert.equal(w.marine,true);
  step(w,1);assert.equal(u.slot,mirror?1:2);assert.equal(u.guide,f.id);
  assert.equal(order(w,[1],'helm',{value:mirror?1:-1}),'');
  step(w,130);assert.equal(u.slot,mirror?1:2);
  assert.deepEqual(w,replay(spec,w.commands,w.tick));
 }
 const w=createBattle(chartTrial('swift',90,'wedge'));
 step(w,1);assert.deepEqual(w.ships.slice(1,3).map(v=>v.slot),[2,1]);
});

test('双舰 · 左前方的拾潮不抢穿内弯，顶风时收到后卫令也等旗舰先转出',()=>{
 for(const [type,wind,side,signal] of [['swift',90,-1,false],['swift',-90,-1,false],
  ['kite',-135,-1,true],['winch',67.5,-1,true],['freight',0,1,true]]){
  const q=turnTrial({type,wind,side,signal,style:'screen',chart:true,duo:true});
  assert.ok(!q.impact&&q.turn>0,JSON.stringify(q));
  if(signal)assert.ok(q.receipt===q.pending&&q.receipt>0);
 }
});

test('空水跟转 · 手舵大转弯先出艏前让行区，跨风跟转不抢另一翼的航路',()=>{
 const w=createBattle(chartTrial('swift',-45,'screen',true)),[flag,u]=w.ships;
 step(w,1);
 order(w,[1],'gear',{value:3});order(w,[1],'helm',{value:-1});
 flag.h=-64*D;
 const aim=()=>followBend(w,u,flag,{h:0},FORM_INTERVAL);
 Object.assign(u,xy(flag,-140),{h:0});
 assert.equal(aim(),undefined);
 Object.assign(u,xy(flag,-207));
 const before=structuredClone(w),course=aim();
 assert.ok(course.h<flag.h&&course.speed>0&&course.speed<=u.s.speed);
 assert.deepEqual(w,before);
 assert.equal(followBend(w,u,flag,{h:flag.h},FORM_INTERVAL),undefined);
 for(const [obj,key,value] of [[w,'rules',6],[flag,'auto',true],[flag,'throttle',0],
   [u.watch,'falling',true],[u.s,'drive','screw'],[w,'withdrawal',{flag:flag.id}]]){
  const prev=obj[key];obj[key]=value;assert.equal(aim(),undefined,key);obj[key]=prev;
 }
 const wing={...u,id:99,...xy(flag,0,125)};
 w.ships.push(wing);assert.equal(aim(),undefined);
 Object.assign(wing,xy(u,0,125));assert.equal(aim(),undefined);
});

test('手舵双帆 · 镜像过风 122° 后后卫不在旧航迹长等，旗令与存档保持一致',()=>{
 for(const side of [-1,1]){
  const q=turnTrial({type:'swift',chart:true,duo:true,wind:side*45,side,mirror:side>0,style:'screen',signal:true});
  assert.ok(!q.impact&&q.turn>0&&q.rear<3*FORM_INTERVAL,JSON.stringify(q));
  assert.ok(q.receipt>0&&q.receipt===q.pending);
 }
 const spec=chartTrial('swift',-45,'screen',true),w=createBattle(spec);
 order(w,[1],'gear',{value:3});step(w,120);
 order(w,[1],'helm',{value:-1});step(w,35);
 order(w,[1],'pennant',{tactic:'rear',ship:2});
 while(w.tick<1150&&w.ships[1].intent!=='跟随转向'&&!w.outcome)step(w,1);
 assert.equal(w.ships[1].intent,'跟随转向');
 assert.deepEqual(w,replay(spec,w.commands,w.tick));
});

test('视野内靠舰名排布，不遮控件，空间不足收起，视野外才出简报',()=>{
 const [flag,ship]=createBattle(crossingSpec()).ships;
 const call={id:2,kind:'signal',text:'我到后头守着。'};
 const reserve=[{x:400,y:244,w:175,h:54},{x:387,y:321,w:108,h:56}];
 const p={q:{x:400,y:300,visible:true},a:{x:410,y:278},b:{x:390,y:322},lift:12};
 const show=item=>hailPosition(call,flag,ship,item,reserve,800,600,112);
 const shown=show(p);
 assert.ok(shown.box&&!shown.brief);
 const {x,y,w,h}=shown.box;
 assert.ok(reserve.every(q=>Math.abs(q.x-x)>(q.w+w)/2||Math.abs(q.y-y)>(q.h+h)/2));
 reserve.push({x:400,y:300,w:800,h:600});
 assert.equal(show(p),null);
 for(const hidden of [null,{...p,q:{x:830,y:5,visible:true}},{...p,q:{x:400,y:300,visible:false}}]){
  const result=show(hidden);
  assert.equal(result.box,undefined);
  assert.ok(result.brief.text.includes(ship.name)&&result.brief.text.includes(call.text));
 }
});

test('旗舰持续急转 · 两翼前哨与楔形队列避让，后卫令沿原通道到达',()=>{
 for(const type of ['kite','winch','freight'])for(const side of [1,-1])for(const style of ['ahead','wedge']){
  const row=turnTrial({type,side,style,signal:true,wind:0});
  assert.ok(row.turn>0&&!row.impact);
  assert.ok(row.pending>0&&row.receipt===row.pending);
 }
});
