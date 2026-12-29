import test from 'node:test';
import assert from 'node:assert/strict';
import {BATTLE_RULES,practiceSpec} from '../src/game/battleRules.js';
import {vessel} from '../src/game/hulls.js';
import {coords,dist,D} from '../src/math.js';
import {createBattle,order,tick,step,replay} from '../src/sim/battle.js';
import {addressees,changeBridge,channel,flagshipId,signalLine} from '../src/sim/officers.js';
import {STEP,defeat,spotted,waterSpeed,zone} from '../src/sim/world.js';
import {station} from '../src/sim/helm.js';
import {WITHDRAW} from '../src/sim/navalWithdrawal.js';

const boats=(types,sail=true)=>types.map((k,i)=>({
 ...vessel(k,i+1),...sail&&{drivetrain:'sail'}
}));
function fleet({rules=11,types=['kite','swift','swift'],sail=true,captains=['yan','maeve'],tactics=[],...extra}={}){
 const friends=boats(types,sail);
 const posts=friends.slice(1).map((u,i)=>({serial:u.id,captain:captains[i]||'',tactic:tactics[i]||'guard'}));
 return {rules,setup:'meeting',wind:Math.PI/2,weather:'fair',reefs:[],seed:441,
  friends,officers:{v:1,posts},enemies:['swift','freight'],...extra};
}
const drill=(rules=11)=>practiceSpec(fleet({rules,id:'training',setup:'cross',bearing:'bow'}));
const idle=(x,z)=>({x,z,h:0,vx:0,vz:0,speed:0,throttle:0,guide:0,released:true,path:[],hold:true,auto:false,autoOrders:false,fireAtWill:false});
// Fixed wind, no islands. The other side is parked outside sight to
// isolate station keeping; every friendly starts through deployContact.
function passage({rules=11,side=[[0,0],[-96,63],[-96,-63]],v=6,gear=2,wind=Math.PI/2,sail=true,...other}={}){
 const stations=side.map(([dx,dz,h=0,speed=v],i)=>({serial:i+1,dx,dz,h,speed}));
 return fleet({rules,sail,wind,cruise:true,form:'wedge',weather:'mist',bound:3200,
  approach:{lesson:false,marine:true,heading:0,speed:v,gear,stations,dx:0,dz:750,enemyHeading:Math.PI},
  enemies:['freight'],deployment:[null,null,null,idle(-900,2225)],...other});
}
const flag=(w,key,args)=>assert.equal(order(w,[flagshipId(w)],key,args),'');
const shape=(w,form)=>flag(w,'fleetForm',{form});
const send=(w,tactic,args={})=>flag(w,'pennant',{tactic,...args});
const verify=(s,w)=>assert.deepEqual(replay(s,JSON.parse(JSON.stringify(w.commands)),w.tick),w);
const read=u=>[u.throttle,u.helm,u.hold,u.speed,u.x,u.z,u.h,u.rudder,u.canvas,u.shaft];

for(const rules of [11,12,13])test('规则 '+rules+' · 全队旗令只交给委任战斗的现任旗舰；单舰仍可撤离',()=>{
 assert.equal(BATTLE_RULES,13);
 for(const spec of [fleet({rules:10}),fleet({rules,officers:undefined}),fleet({rules,types:['kite']})]){
  const w=createBattle(spec),before=structuredClone(w);
  assert.ok(order(w,[1],'fleetForm',{form:'wake'}));
  assert.deepEqual(w,before);
  if(spec.friends.length===1){
   assert.ok(order(w,[1],'pennant',{tactic:'strike'}));
   flag(w,'retreat',{});assert.ok(w.withdrawal);assert.equal(w.outcome,null);
  }
 }
 const w=createBattle(fleet({rules})),before=structuredClone(w);
 assert.equal(w.rules,rules);
 for(const args of [null,{}, {form:'stagger'},{form:'wake',ship:2},{form:'__proto__'}])
  assert.ok(order(w,[1],'fleetForm',args));
 for(const ids of [[2],[1,2],[],[4]])assert.ok(order(w,ids,'fleetForm',{form:'wake'}));
 assert.ok(order(w,[2],'gear',{value:0}));
 assert.deepEqual(w,before);
});

test('各舰独立收两道旗；全队进攻不接管旗舰，改阵不刷车令或延后旧旗',()=>{
 const s=passage({side:[[0,0],[-205,-188],[-94,185]]}),w=createBattle(s),[f,a,b]=w.ships;
 assert.ok(w.marine);
 const members=[a,b],telegraph=w.ships.map(read);
 send(w,'strike');
 const pending=members.map(u=>structuredClone(u.watch.pending));
 shape(w,'abreast');
 assert.deepEqual(w.ships.map(read),telegraph);
 const [late,early]=members.map(u=>u.watch.pendingForm.due);
 assert.ok(late>early&&early>0);
 for(const [i,u] of members.entries()){
  assert.equal(u.watch.tactic,'guard');assert.equal(u.watch.formation,'wedge');
  assert.deepEqual(u.watch.pending,pending[i]);
  assert.deepEqual(u.watch.pendingForm,{form:'abreast',due:channel(w,u,'guard').ticks});
 }
 assert.match(signalLine(w),/^2 艘待回旗/);
 step(w,4);
 assert.ok(order(w,[1],'fleetForm',{form:'abreast'}));assert.equal(w.commands.length,2);
 flag(w,'helm',{value:1});step(w,early-5);
 assert.equal(b.watch.formation,'wedge');assert.ok(f.h>0&&f.helm===1);
 assert.equal(a.watch.pendingForm.due,late);
 verify(s,w);
 tick(w);
 assert.equal(b.watch.formation,'abreast');assert.equal(b.watch.tactic,'strike');
 assert.equal(b.watch.pendingForm,null);assert.equal(a.watch.tactic,'guard');
 assert.equal(a.watch.formation,'wedge');assert.match(signalLine(w),/^1 艘待回旗/);
 step(w,late-early);
 assert.equal(f.helm,1);assert.equal(f.throttle,telegraph[0][0]);
 for(const u of members){
  assert.equal(u.watch.formation,'abreast');assert.equal(u.form,'abreast');
  assert.equal(u.throttle,telegraph[u.id-1][0]);assert.equal(u.watch.tactic,'strike');
  assert.equal(u.officerLog.orders,1);assert.equal(u.watch.pending,null);
 }
 verify(s,w);
});

test('快换令不倒灌，恢复各自常令不会冲掉阵形',()=>{
 const s=passage({tactics:['guard','rear']}),w=createBattle(s),[,a,b]=w.ships;
 shape(w,'wake');send(w,'strike');step(w,5);
 const oldDue=Math.max(a.watch.pending.due,b.watch.pendingForm.due);
 shape(w,'abreast');send(w,'guard');step(w,oldDue-w.tick);
 for(const u of [a,b]){
  assert.equal(u.watch.formation,'wedge');assert.equal(u.officerLog.orders,0);
  assert.ok(u.watch.pending&&u.watch.pendingForm);
 }
 step(w,10);
 for(const u of [a,b]){
  assert.equal(u.watch.tactic,'guard');assert.equal(u.watch.formation,'abreast');
  assert.equal(u.officerLog.orders,1);
 }
 send(w,'resume');step(w,140);
 assert.deepEqual([a.watch.tactic,b.watch.tactic],['guard','rear']);
 assert.ok(b.watch.tail);assert.equal(b.watch.formation,'abreast');
 assert.equal(w.journal.filter(j=>j.message.includes('单纵列已收令')).length,0);
 verify(s,w);
});

test('实距先哨等候慢速旗舰，不在收尽和满帆之间来回切换',t=>{
 for(const rules of [10,11]){
  const s=passage({rules,side:[[0,0],[72,160],[72,-160]],gear:1}),w=createBattle(s);
  const wing=addressees(w),stilled=[0,0],minimum=[20,20];
  for(let i=0;i<2400;i++){
   tick(w);
   wing.forEach((u,j)=>{
    stilled[j]+=Number(Math.abs(u.speed)<.3);
    minimum[j]=Math.min(u.speed,minimum[j]);
   });
  }
  const gaps=wing.map(u=>dist(u,station(w,u)));
  t.diagnostic(JSON.stringify({rules,idleSeconds:stilled.map(n=>n*STEP),minimum,gaps}));
  if(rules===10)assert.ok(stilled.every(n=>n*STEP>15)&&gaps.every(m=>m>60));
  else assert.ok(minimum.every(v=>v>1)&&gaps.every(m=>m<6));
  assert.ok(wing.every(u=>!u.hold&&!u.score.taken&&!u.attack&&!u.focus));
 }
});

test('分散后横阵、单纵列、楔阵依次靠实舵入位，保留来舷，不相撞',t=>{
 for(const sail of [true,false]){
  const s=passage({sail,side:[[0,0],[-205,-188],[-94,185]]}),w=createBattle(s);
  const [f,a,b]=w.ships,wing=[a,b],gaps=[];
  let closest=Infinity,slowest=Infinity;
  for(const [form,seconds] of [['abreast',66],['wake',100],['wedge',69]]){
   const before=wing.map(read);shape(w,form);assert.deepEqual(wing.map(read),before);
   for(let n=0;n<seconds/STEP;n++){
    const previous=wing.map(({x,z})=>({x,z}));
    tick(w);
    closest=Math.min(closest,dist(f,a),dist(f,b),dist(a,b));
    slowest=Math.min(slowest,a.speed,b.speed);
    for(const [i,u] of wing.entries())assert.ok(dist(previous[i],u)<=STEP*(u.s.speed*1.25+1));
   }
   assert.deepEqual(wing.map(u=>u.form),[form,form]);
   assert.deepEqual(wing.map(u=>u.slot),form==='wake'?[1,2]:[2,1]);
   if(form==='abreast')assert.ok(coords(f,a).r< -85&&coords(f,b).r>85);
   if(form==='wake')assert.ok(coords(f,b).f< -209&&coords(f,a).f< -102);
   gaps.push(wing.map(u=>dist(u,station(w,u))));
  }
  t.diagnostic(JSON.stringify({sail,gaps,closest,slowest}));
  assert.ok(gaps.flat().every(v=>v<7)&&closest>65&&slowest>1);
  assert.equal(a.score.taken+b.score.taken+f.score.taken,0);
  assert.equal(w.commands.length,3);assert.equal(f.helm,0);
 }
});

test('讲解和演练保留原始射位，三舰不下逐船命令也会实际开火',t=>{
 const lesson=fleet({cruise:true,setup:'cross',approach:{lesson:true,heading:0,enemyHeading:Math.PI,speed:5,dx:0,dz:-140}});
 for(const s of [drill(),lesson]){
  const w=createBattle(s),[f,a,b]=w.ships;
  const old=createBattle({...s,rules:10});
  assert.deepEqual(w.ships.map(read),old.ships.map(read));
  assert.equal(w.contact,s===lesson?'lesson':'drill');
  step(w,1200);
  t.diagnostic(JSON.stringify({scene:w.contact,time:w.time,shots:[f,a,b].map(v=>v.score.shots),hits:[f,a,b].map(v=>v.score.hits)}));
  assert.equal(w.commands.length,0);
  assert.ok(!f.watch&&!f.auto&&!f.autoOrders);
  assert.ok([a,b].every(u=>u.watch&&u.autoOrders&&u.score.shots>0&&u.score.hits>0));
  verify(s,w);
 }
});

test('演练脚本只是初始进场方向，明确的航线终点、停船令和顶风仍有效',t=>{
 for(const rules of [10,11]){
  const s=fleet({rules}),w=createBattle(s),f=w.ships[0];
  step(w,1600);
  t.diagnostic(JSON.stringify({rules,time:w.time,speed:f.speed,hold:f.hold,intent:f.intent}));
  assert.ok(!f.path.length&&!f.disabled&&!f.auto);
  assert.equal(f.hold,rules===10);
  if(rules===11)assert.ok(f.speed>3);
 }
 const manual=createBattle(fleet({officers:undefined}));assert.ok(!manual.ships[0].path[0].opening);
 for(const [key,args] of [['course',{p:{x:220,z:-375}}],['gear',{value:0}],['hold',{}]]){
  const w=createBattle(passage()),[f,a,b]=w.ships;
  flag(w,key,args);step(w,1700);
  assert.ok(f.hold&&!f.path.length&&Math.abs(f.speed)<.1);
  assert.ok([a,b].every(u=>u.guide===f.id&&Math.abs(u.speed)<.3));
  flag(w,'gear',{value:2});step(w,360);
  assert.ok([f,a,b].every(u=>!u.hold&&u.speed>2));
 }
 const irons=createBattle(passage({gear:3,v:0,wind:Math.PI})),[f]=irons.ships;
 step(irons,300);assert.equal(f.speed,0);assert.ok(!f.hold&&f.goal.speed>0);
});

// Isolate one visible, stationary contact. A second contact outside
// sight keeps the battle open without providing the captains a target.
const contact=(meters=440,options={})=>passage({weather:'fair',enemies:['winch','swift'],
 deployment:[null,null,null,idle(meters,-375),idle(0,2100)],...options});
test('两翼截击同一目标分舷靠近；阵形回旗不打断追击，目标失效后按新阵回位',()=>{
 for(const tactic of ['strike','focus']){
  const s=contact(),w=createBattle(s),[f,a,b,target,hidden]=w.ships;
  send(w,tactic,tactic==='focus'?{target:target.id}:{});
  step(w,100);shape(w,'abreast');step(w,150);
  assert.equal(a.watch.flank.side,-b.watch.flank.side);
  assert.ok(a.h*b.h<0);
  assert.ok([a,b].every(u=>u.attack===target.id&&u.watch.formation==='abreast'&&!u.guide));
  verify(s,w);
  defeat(w,target);tick(w);
  assert.ok(!spotted(w,hidden,0));
  for(const u of [a,b]){
   assert.equal(u.watch.tactic,tactic==='focus'?'guard':'strike');
   assert.ok(!u.auto&&!u.hold&&!u.attack&&!u.focus&&!u.watch.flank);
   assert.equal(u.guide,f.id);assert.equal(u.form,'abreast');
  }
  step(w,720);
  assert.ok([a,b].every(u=>u.speed>4&&dist(u,station(w,u))<10));
 }
});

test('不同追击半径、失去目击和伤损退守；不从烟后取敌船坐标',()=>{
 const w=createBattle(contact(660,{tactics:['strike','strike']})),[f,a,b,t]=w.ships;
 tick(w);
 assert.ok(spotted(w,t,0));assert.equal(a.attack,0);assert.equal(b.attack,t.id);
 zone(w,'smoke',{x:320,z:-375},132,12,f);assert.ok(!spotted(w,t,0));
 tick(w);
 assert.ok([a,b].every(u=>!u.attack&&!u.focus&&u.guide===f.id&&!u.hold));
 assert.ok(order(w,[1],'pennant',{tactic:'focus',target:t.id}));
 // The same hull fraction, but different captains' risk thresholds.
 const close=createBattle(contact(315,{tactics:['strike','strike']})),[,x,y,foe]=close.ships;
 for(const u of [x,y])u.hull=u.s.hp*.32;
 tick(close);
 assert.ok(x.watch.falling&&!x.attack);assert.ok(!y.watch.falling&&y.attack===foe.id);
 // A crew with a kit still uses it. The other ship has chain-shot
 // damage at the ordinary lower limit and must obey the resulting cap.
 const kits=y.kits;
 x.kits=0;x.rig=.1;step(close,5);
 assert.equal(x.rig,.1);assert.ok(waterSpeed(close,x)<=x.s.speed*.1);
 assert.ok(x.goal.speed<=waterSpeed(close,x));assert.equal(y.kits,kits-1);assert.ok(y.repair>0);
});

test('迎面大转弯时前哨不抢过旗舰船头，左右两种横风都留足余地',()=>{
 for(const wind of [Math.PI*.5,Math.PI*1.5]){
  const s=passage({types:['swift','swift'],captains:['maeve'],wind,v:7.2,side:[[0,0],[116,-116]],deployment:[null,null,idle(-900,2225)]});
  s.approach.engines=s.friends.map(()=>({shaft:7.2,wheel:0,rudder:0,canvas:.68}));
  const w=createBattle(s),[f,u]=w.ships;
  flag(w,'gear',{value:3});
  let closest=Infinity,turned=false;
  for(let i=0;i<900;i++){
   if(i===120)flag(w,'helm',{value:-1});
   if(!turned&&f.h<=-122*D){flag(w,'helm',{value:0});turned=true}
   tick(w);closest=Math.min(closest,dist(f,u));
  }
  assert.ok(turned&&closest>70);
  assert.equal(f.score.taken+u.score.taken,0);
 }
});

test('旗舰顶风停住，落在远处的前哨实舵回阵，不会一直等旗舰超船',()=>{
 const w=createBattle(passage()),[f,a,b]=w.ships;
 shape(w,'abreast');step(w,840);flag(w,'helm',{value:-1});
 while(f.h> -1&&w.tick<1400)tick(w);
 flag(w,'helm',{value:0});step(w,1600-w.tick);
 assert.ok(!f.hold&&f.speed<.1&&f.throttle>0);
 assert.ok(dist(b,station(w,b))>200&&b.goal.speed>0);
 step(w,1600);
 assert.ok(!f.hold&&f.speed<.1);
 assert.ok([a,b].every(u=>dist(u,station(w,u))<u.s.length&&Math.abs(u.speed)<.3));
});

test('旗舰失能后仍按原旗到达时刻回旗，新旗舰保持手舵，失能船撤销在途旗',()=>{
 const w=createBattle(passage()),[f,a,b]=w.ships;
 shape(w,'abreast');send(w,'strike');
 const due=b.watch.pendingForm.due;
 step(w,6);defeat(w,f);changeBridge(w);
 assert.equal(flagshipId(w),a.id);assert.equal(w.flag,f.id);
 assert.ok(!a.watch&&!a.auto&&!a.autoOrders);
 assert.ok(order(w,[f.id],'fleetForm',{form:'wake'}));
 flag(w,'gear',{value:1});flag(w,'helm',{value:-1});
 step(w,due-w.tick-1);
 assert.equal(b.watch.formation,'wedge');tick(w);
 assert.equal(b.watch.formation,'abreast');assert.equal(b.watch.tactic,'strike');
 assert.equal(b.guide,a.id);assert.equal(a.helm,-1);assert.equal(a.throttle,.35);
 shape(w,'wake');send(w,'guard');defeat(w,b);changeBridge(w);
 assert.equal(b.watch.pending,null);assert.equal(b.watch.pendingForm,null);
 assert.equal(addressees(w).length,0);assert.match(signalLine(w),/仅旗舰/);
});

test('撤离必须先收队驶离，取消不复活旧旗；手动接过舵后不抢回',()=>{
 for(const cancel of [true,false]){
  const s=passage(),w=createBattle(s),[f,a,b]=w.ships;
  send(w,'strike');step(w,90);flag(w,'retreat',{});
  assert.ok(!w.outcome&&w.withdrawal.auto&&w.withdrawal.reason==='signals');
  assert.ok([a,b].every(u=>u.watch.pending.tactic==='rear'));
  shape(w,'abreast');assert.ok(w.withdrawal.auto);
  if(cancel){
   step(w,5);flag(w,'gear',{value:1});assert.ok(!w.withdrawal.auto);
   flag(w,'retreat',{cancel:true});step(w,180);
   assert.equal(f.throttle,.35);assert.ok(!w.withdrawal&&!w.outcome);
   assert.ok([a,b].every(u=>u.watch.tactic==='guard'&&u.watch.formation==='abreast'));
  }else{
   step(w,900);
   assert.match(w.outcome?.reason||'',/已收拢/);
   assert.ok(w.withdrawal.travel>=WITHDRAW.travel&&w.withdrawal.clear*STEP>=WITHDRAW.quiet);
   assert.ok([a,b].every(u=>u.watch.tactic==='rear'));
  }
  verify(s,w);
 }
});

test('归航电报救起原旗舰后，由大副接防，玩家仍控制接任的舰桥',()=>{
 const w=createBattle(passage({sail:false,types:['kite','swift','dawn']})),[f,a,b]=w.ships;
 tick(w);defeat(w,f);changeBridge(w);
 flag(w,'gear',{value:1});step(w,160);
 assert.ok(f.recalled&&!f.disabled&&b.score.casts===1);
 assert.equal(flagshipId(w),a.id);assert.equal(a.throttle,.35);
 assert.ok(!a.watch&&f.watch.falling&&f.guide===a.id);
 assert.deepEqual(addressees(w).map(u=>u.id),[1,3]);
 shape(w,'abreast');assert.ok(f.watch.pendingForm);
});

test('旧版 1 至 10 重放仍走旧分支；无委任的手操继续支持多船命令',()=>{
 for(let rules=1;rules<=10;rules++){
  const s=drill(rules),w=createBattle(s);
  assert.ok(!('pendingForm' in w.ships[1].watch)&&!('formation' in w.ships[1].watch));
  if(rules>=4)send(w,'strike');
  step(w,160);
  if(rules>=6)flag(w,'gear',{value:2});
  step(w,440);verify(s,w);
 }
 const direct=rules=>{
  const s={...drill(rules),officers:undefined},w=createBattle(s);
  assert.equal(order(w,[2,3],'form',{form:'abreast'}),'');step(w,60);
  assert.equal(order(w,[2],'gear',{value:0}),'');step(w,360);
  const {rules:version,...result}=w;
  return result;
 };
 assert.deepEqual(direct(11),direct(10));
});
