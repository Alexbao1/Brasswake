import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,step} from '../src/sim/battle.js';
import {device} from '../src/sim/devices.js';
import {collide} from '../src/sim/helm.js';
import {registerBoard} from '../src/sim/world.js';
import {HULLS} from '../src/game/hulls.js';
import {AIR_SLOTS,rendezvous} from '../src/game/flightDeck.js';
import {AIR_RULES,AIR_FRAMES,carrierProfile,flightDeckError,liftEnvelope,
 elevationOf,occupiedHeight,sharesLayer,crossingFraction,heightStation,
 advanceHeight,boardingHeightOK,canRecoverFlight,airborneStep} from '../src/game/airspace.js';

const still={x:0,z:0,h:0,auto:false,hold:true,guide:0,holdHeading:0,path:[],speed:0,fireAtWill:false,autoOrders:false};
const lift={kind:'airship',min:24,cruise:60,max:140,rise:6,fall:5,below:10,above:15};
const airship=(elevation=60)=>({...still,elevation,s:{length:30,beam:8,deck:5,lift}});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);
function sortie(type='osprey',{rules=AIR_RULES,reefs=[],raised=0,yaw=0,moving=false}={}){
 const w=createBattle({rules,friends:[type,'tug'],enemies:['regent','tug'],reefs,
  wind:.18,strength:.91,deployment:[
   moving?{...still,hold:false,speed:9,path:[{x:156,z:139},{x:431,z:140}]}:{...still,h:yaw},
   {...still,x:570,z:type==='gull'?0:-220},
   {...still,x:570,z:type==='gull'?200:0},{...still,x:985,z:-728}]});
 const [u,friend,target]=w.ships;
 // Inject only into this battle's copy. No production hull can levitate.
 if(raised){u.elevation=raised;u.s={...u.s,lift:{...lift,above:35}}}
 target.hull*=.671;target.mark=91;friend.hull*=.21;friend.fire=5;
 return {w,u,target,friend};
}

test('甲板身份来自舰体和装置，载机资格不授予舰体浮力',()=>{
 assert.equal(AIR_RULES,7);
 const ships=Object.values(HULLS).map(s=>({s,elevation:71}));
 assert.deepEqual(ships.map(carrierProfile).filter(Boolean).map(a=>a.frame).sort(),Object.keys(AIR_SLOTS).sort());
 for(const u of ships){
  assert.equal(liftEnvelope(u),null);
  assert.equal(elevationOf(u),0);
  assert.equal(advanceHeight(u,50,1),false);
 }
 const {w,u,target}=sortie();
 u.elevation=71;
 assert.equal(device(w,u,target),'');
 for(const q of w.flights)close(q.y,q.attachment.p[1]);
 step(w,450);
 assert.equal(w.flights.length,0);
 assert.equal(carrierProfile({device:'osprey',s:HULLS.tug}),null);
 assert.equal(carrierProfile({device:'hive',s:HULLS.osprey}),null);
 assert.equal(liftEnvelope({s:{lift:{...lift,rise:Infinity}}}),null);
 assert.equal(liftEnvelope({s:{lift:{...lift,min:9}}}),null);
 assert.equal(liftEnvelope({s:{lift:{...lift,kind:'balloon'}}}),null);
});

test('高度岗相对旗舰定向，水面僚舰留在海面，垂直重叠的岗位拒绝占用',()=>{
 const flag={...still,h:Math.PI/2,x:10,z:20,s:{length:50,beam:10,airDraft:30}},escort=airship();
 const goal=heightStation(flag,escort,{forward:80,right:-20,above:82});
 close(goal.x,30);close(goal.z,100);assert.equal(goal.elevation,82);
 assert.deepEqual(heightStation(flag,escort,{above:82}),{x:10,z:20,elevation:82});
 assert.equal(heightStation(flag,escort,{above:46}),null);
 assert.equal(heightStation(flag,escort,{above:141}),null);
 assert.equal(heightStation(flag,flag,{forward:200,above:15}),null);
 assert.equal(heightStation(escort,flag,{forward:80}).elevation,0);
 const reserved=[{...escort,...goal}];
 assert.equal(heightStation(flag,escort,{forward:80,right:-20,above:100},reserved),null);
 assert.equal(heightStation(flag,escort,{forward:80,right:-20,above:120},reserved).elevation,120);
 assert.equal(escort.elevation,60);
 assert.ok(advanceHeight(escort,82,1));assert.equal(escort.elevation,66);
 assert.ok(advanceHeight(escort,24,.5));assert.equal(escort.elevation,63.5);
 assert.equal(advanceHeight(escort,23,1),false);
 assert.equal(advanceHeight(escort,140,12,[airship(100)]),false);
 assert.equal(advanceHeight(escort,24,12,[{x:0,z:0,r:15,height:20}]),false);
 assert.equal(escort.elevation,63.5);
});

test('平面和垂直包络在同一瞬间相交才算穿越障碍',()=>{
 const a={...airship(80),x:-10,s:{length:2,deck:1,lift:{...lift,below:5}}};
 const reef={x:0,z:0,r:1,height:55};
 assert.deepEqual(occupiedHeight(a),{bottom:75,top:95});
 assert.equal(sharesLayer(a,reef),false);
 assert.equal(sharesLayer(a,reef,20),true);
 close(crossingFraction(a,{x:10,z:0,elevation:40},reef),.5);
 assert.equal(crossingFraction(a,{x:10,z:0,elevation:50},reef),Infinity);
 const b={...a,x:0,z:-10};
 assert.ok(crossingFraction(a,{x:10,z:0},b,{x:0,z:10})<.5);
 assert.equal(crossingFraction(a,{x:10,z:0},b,{x:0,z:-1}),Infinity);
});

test('实战错层通行、触礁净空和接舷只在规则 7 生效',()=>{
 for(const rules of [6,7]){
  const {w,u,target}=sortie('tug',{rules,raised:90});
  target.x=0;target.z=2;
  collide(w,.05);
  assert.equal(u.x===0&&u.z===0,rules===7);
  registerBoard(w,u,target,.11);
  assert.equal(target.surrender,rules===7?0:.11);
  const isolated=sortie('tug',{rules,raised:90,reefs:[{id:1,x:0,z:1,r:9,height:55}]});
  collide(isolated.w,.05);
  assert.equal(isolated.u.z===0,rules===7);
  if(rules===7){
   isolated.w.reefs[0].height=77;collide(isolated.w,.05);
   assert.notEqual(isolated.u.z,0);
   u.elevation=24;collide(w,.05);
   assert.notEqual(u.z,0);
  }
 }
});

test('空投要求已离架的候鸟在绳长以内，直接接舷检查甲板高度',()=>{
 const a=airship(),b=airship(63);
 assert.ok(boardingHeightOK(a,b));
 b.elevation=64;assert.equal(boardingHeightOK(a,b),false);
 const target={s:{deck:5}};
 for(const drop of [11,12,46,73,74]){
  const q={air:true,type:'roost',flightPhase:'away',elevation:drop+target.s.deck};
  assert.equal(boardingHeightOK(q,target),drop>=12&&drop<=73);
  assert.equal(boardingHeightOK({...q,home:true},target),false);
  assert.equal(boardingHeightOK({...q,type:'gull'},target),false);
 }
});

test('通道受阻不花冷却，版本 1 至 6 维持原来的甲板与飞行字段',()=>{
 for(let rules=1;rules<=7;rules++){
  const {w,u,target}=sortie('osprey',{rules,reefs:[{id:1,x:51.1,z:0,r:3,height:70}]});
  const issue=device(w,u,target);
  if(rules<7){
   assert.equal(issue,'');assert.equal(w.flights.length,3);
   step(w,80);
   assert.equal(w.flights.length,3);
   for(const q of w.flights){
    assert.equal(q.flightPhase,'away');assert.equal('elevation' in q,false);
    assert.equal('flightBlocked' in q,false);
   }
  }else{
   assert.match(issue,/岛礁/);assert.equal(u.cool,0);
   assert.equal(w.flights.length,0);assert.equal(u.score.casts,0);
  }
 }
 const {w,u}=sortie('roost',{raised:132});
 assert.match(flightDeckError(w,u),/回收上限/);
});

test('回收需要原母舰、有效机位、相符阵营、距离与高度窗口',()=>{
 const {w,u,target}=sortie();
 assert.equal(device(w,u,target),'');
 assert.match(flightDeckError(w,u),/返航/);
 const q={...w.flights[0],flightPhase:'away',x:-40,z:0,elevation:u.s.deck+AIR_FRAMES.osprey.receive,home:true};
 assert.ok(canRecoverFlight(w,q,u));
 for(const patch of [{owner:-1},{team:3},{i:3},{i:-1},{i:.5},{home:false},{x:90},{elevation:84},{flightPhase:'rail'}]){
  assert.equal(canRecoverFlight(w,{...q,...patch},u),false);
 }
 assert.equal(canRecoverFlight(w,q,{...u,disabled:true}),false);
 assert.equal(canRecoverFlight(w,q,{...u,device:'hive'}),false);
 assert.equal(canRecoverFlight(w,{...q,elevation:NaN},u),false);
 const [x,,z]=rendezvous(u.s,0).p;
 w.reefs.push({x,z,r:4,height:65});
 assert.equal(canRecoverFlight(w,q,u),false);
});

test('交叉时后发机抢先爬升，投放高度失效时不能执行任务',()=>{
 const q={air:true,type:'gull',i:0,flightPhase:'away',x:0,z:0,h:0,speed:72,id:3,elevation:42,y:42};
 const other={...q,id:1,x:36,z:-36,h:Math.PI/2};
 const w={rules:7,flights:[q,other],reefs:[],ships:[]};
 const goal={x:450,z:0,s:{deck:4}};
 airborneStep(w,q,{},goal,{...goal},72,.05);
 close(q.y,43.1);assert.equal(q.elevation,q.y);assert.equal(other.y,42);
 q.y=q.elevation=95;
 airborneStep(w,q,{},goal,{...goal},72,.05);
 assert.equal(q.flightBlocked,true);
});

for(const [type,n] of Object.entries(AIR_SLOTS)){
 test(HULLS[type].name+' · 实战飞越岩峰、绕过高山、继承移动甲板高度并逐架回收',()=>{
  for(const [height,raised] of [[124,0],[240,0],[108,48],[0,48]]){
   const rock={id:1,x:251,z:0,r:91,height};
   const {w,u,target}=sortie(type,{reefs:height?[rock]:[],raised,moving:!height});
   assert.equal(device(w,u,target),'');assert.equal(w.flights.length,n);
   const crossed=new Set(),released=new Set(),recovered=new Set(),net=new Set();
   let surrender=0;
   for(let tick=0;tick<1700&&w.flights.length&&!w.outcome;tick++){
    for(const q of w.flights){
     assert.equal(q.y,q.elevation);
     if(q.attachment)close(q.y,q.attachment.p[1]+raised);
     if(q.flightPhase==='away'){
      if(height&&Math.hypot(q.x-rock.x,q.z-rock.z)<rock.r+q.l/2){
       assert.ok(q.elevation>=height+AIR_FRAMES[type].below);
       crossed.add(q.i);
      }
      if(q.home&&q.life<43)released.add(q.i);
     }
     if(q.flightPhase==='berthing'&&q.duration-q.run<.061)recovered.add(q.i);
    }
    step(w,1);
    surrender=Math.max(surrender,target.surrender);
    for(const z of w.zones)if(z.kind==='net'&&z.owner===u.id)net.add(z.id);
   }
   if(type==='roost')assert.ok(surrender>.7);
   if(type==='gull')assert.ok(u.score.repairs>0);
   if(type==='hive')assert.equal(net.size,n);
   if(type==='osprey')assert.ok(u.score.shots>=n);
   if(!height)assert.ok(u.x>80&&u.z>40);
   assert.equal(crossed.size,height&&height<240?n:0);
   assert.equal(released.size,n);assert.equal(recovered.size,n);
   assert.equal(w.flights.length,0);
  }
 });
}

test('贴岸回收前检查末段转弯净空，移船后允许重试',()=>{
 for(const [type,x,z] of [['osprey',-65,-24],['gull',72,0],['roost',-65,0],['hive',-38,-24]]){
  const {w,u,target}=sortie(type,{reefs:[{id:1,x,z,r:13,height:92}]});
  assert.match(device(w,u,target),/回收通道/);
  assert.equal(u.cool,0);
  u.z+=180;
  assert.equal(device(w,u,target),'');
 }
});

test('序列化续战保留爬升、返航和回收姿态',()=>{
 const {w,u,target}=sortie('osprey',{reefs:[{id:1,x:251,z:0,r:91,height:124}]});
 assert.equal(device(w,u,target),'');
 step(w,71);
 const resume=JSON.parse(JSON.stringify(w));
 const seen=new Set();
 for(let i=0;i<570&&w.flights.length;i++){
  step(w);step(resume);
  for(const q of w.flights)seen.add(q.flightPhase);
  if(i%13===0)assert.deepEqual(resume.flights,w.flights);
 }
 assert.deepEqual([...seen],['away','berthing']);
 assert.equal(w.flights.length,0);assert.equal(resume.flights.length,0);
 assert.deepEqual(resume.ships[0].score,u.score);
});

// Optional exhaustive check. The normal suite above stays below one second.
if(process.env.BRASSWAKE_AIR_SWEEP==='1')test('1,968 个岛礁方位和来向逐帧检验机腹与回收通道',t=>{
 for(const shore of [false,true]){
  let completed=0,blocked=0;
  for(const type of Object.keys(AIR_SLOTS))
  for(const height of shore?[92,240]:[92,124,240])
  for(const yaw of shore?[0,1.5]:[0,1.5,Math.PI,-1.45])
  for(const z of shore?[-67,-45,-24,0,24,45,67]:[-90,-40,0,40,90])
  for(const x of shore?[-95,-65,-38,-15,0,22,48,72,108]:[132,250,372,445]){
   const r=shore?13:x===132?42:90;
   const {w,u,target}=sortie(type,{yaw,reefs:[{id:1,x,z,r,height}]});
   const issue=device(w,u,target);
   if(issue){assert.match(issue,/岛礁/);assert.equal(u.cool,0);blocked++;continue}
   const returned=new Set(),done=new Set();
   for(let tick=0;tick<1700&&w.flights.length&&!w.outcome;tick++){
    for(const q of w.flights){
     if(Math.hypot(q.x-x,q.z-z)<r+q.l/2)assert.ok(q.y>=height+AIR_FRAMES[type].below,[type,height,yaw,x,z,q.i,q.flightPhase].join(' '));
     if(q.home&&q.life<43)done.add(q.i);
     if(q.flightPhase==='berthing'&&q.duration-q.run<.061)returned.add(q.i);
    }
    step(w,1);
   }
   assert.equal(done.size,AIR_SLOTS[type]);
   assert.equal(returned.size,AIR_SLOTS[type],[type,height,yaw,x,z].join(' '));completed++;
  }
  assert.ok(completed>(shore?650:940));
  t.diagnostic((shore?'贴岸':'航程')+' 完成 '+completed+' 组，预先拒绝 '+blocked+' 组');
 }
});
