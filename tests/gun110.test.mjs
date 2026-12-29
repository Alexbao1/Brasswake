import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {coords,dist,xy,D,PI} from '../src/math.js';
import {createBattle,order,tick,step,replay,SCENARIOS} from '../src/sim/battle.js';
import {clearForAction,bankOpening} from '../src/sim/navalBattery.js';
import {pointWindow,pointRim} from '../src/sim/pointGunnery.js';
import {sideOf,reach,STEP} from '../src/sim/world.js';
import {practiceSpec,BATTLE_RULES} from '../src/game/battleRules.js';
import {bellSpec} from '../src/game/bellBattle.js';
import {vessel,stats} from '../src/game/hulls.js';
import {fitting} from '../src/game/battery.js';
import {firstFight} from '../src/ui/firstFight.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {practiceAim,practiceVolleyAt,practiceVolley,readyDeck,runDeck,checkOpening} from '../src/game/watchDeck.js';
import {trainingOf} from '../src/game/deckCrew.js';
import {SeaShots} from '../src/view/seaShots.js';
import {PerspectiveCamera,Scene} from 'three';

const duel=(changes={})=>practiceSpec({...SCENARIOS[0],bearing:'cross',friends:['kite'],enemies:['swift'],seed:257,...changes});
const hand=(w,id=1)=>assert.equal(order(w,[id],'toggle',{value:false}),'');
const abeam=(u,d,f=1)=>xy(u,0,d*f);
const clone=q=>JSON.parse(JSON.stringify(q));
function same(spec,w){
 assert.deepEqual(replay(clone(spec),clone(w.commands),w.tick),w);
}
const shot=(w,point,id=1)=>order(w,[id],'fire',{point});
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
function relative(plan,q){
 const {along,across,bearing}=plan.spread,{f,r}=coords(plan.point,q,bearing);
 return Math.hypot(f/along,r/across);
}

test('规则13 · 手操空海射击逐炮从真实炮口飞入同一圈，炮手与原选敌均不替玩家改落点',()=>{
 assert.equal(BATTLE_RULES,13);
 for(const range of [66,181,315])for(const ammo of ['solid','grape','chain','hot']){
  const spec=duel({initialAmmo:ammo});
  const w=createBattle(spec),[u,t]=w.ships;
  assert.equal(order(w,[1],'focus',{target:t.id}),'');
  const point=xy(u,range*.15,range),source={...point},snapshot=structuredClone(w);
  const plan=pointWindow(w,u,point);
  if(dist(u,point)>reach(u,1)){
   assert.match(shot(w,point),/射程/);assert.deepEqual(w,snapshot);continue;
  }
  assert.ok(plan.ready>1,ammo+range+plan.error);
  for(const v of pointRim(plan))near(relative(plan,v),1);
  for(let i=0;i<20;i++)assert.deepEqual(pointWindow(w,u,point),plan);
  assert.deepEqual(w,snapshot);
  assert.equal(shot(w,point),'');
  point.x+=313;
  assert.deepEqual(w.commands.at(-1).args,{point:source});
  assert.equal(u.focus,t.id);assert.equal(u.fireAtWill,false);
  assert.ok(u.star>0&&u.port===0);
  assert.equal(w.shots.length,0);assert.equal(w.pending.length,plan.ready);
  const places=w.pending.map(q=>q.at);
  assert.equal(new Set(places.map(p=>p.x)).size,plan.ready);
  assert.ok(places.every(p=>relative(plan,p)<=1+1e-9));
  step(w,2);assert.equal(u.score.shots,0);
  const ids=new Set();
  while(w.time<6){
   tick(w);
   for(const q of w.shots.filter(s=>s.owner===1)){
    ids.add(q.id);
    assert.ok(q.y>=0&&q.travel>0&&q.travel<=q.range);
    near(q.x+q.dx*(q.range-q.travel),q.waterPoint.x);
    near(q.z+q.dz*(q.range-q.travel),q.waterPoint.z);
   }
  }
  assert.equal(ids.size,plan.ready);
  const ends=w.events.filter(e=>e.kind==='splash'&&ids.has(e.round));
  assert.equal(ends.length,plan.ready);
  for(const e of ends){
   assert.ok(e.entry>0&&e.entry<=1);
   assert.ok(places.some(p=>dist(e,p)<1e-7));
   assert.ok(relative(plan,e)<1.000001);
  }
  assert.equal(u.score.hits,0);
  assert.ok(u.fireControl.groups[0].rounds.every(q=>q.result==='water'));
  same(spec,w);
 }
});

test('指令边界 · 拒绝错误点、越界、遮蔽、友舰和闭锁炮台，未写日志也不消耗随机数',()=>{
 const w=createBattle(duel({friends:['kite','swift']})),[u,ally]=w.ships;
 const p=abeam(u,185);
 const reject=(arg,hint,id=[1])=>{
  const before=structuredClone(w);
  assert.match(order(w,id,'fire',arg),hint);
  assert.deepEqual(w,before);
 };
 for(const point of [undefined,null,{},[],{x:1},{x:Infinity,z:19},{x:0,z:NaN},{x:'21',z:1},{...p,id:3}])
  reject({point},/海面/);
 reject({point:p,target:3},/海面/);
 reject({point:p,trim:0},/海面/);
 reject({point:p},/单选/,[1,2]);
 reject({point:{x:1,z:w.bound+.1}},/战场/);
 reject({point:xy(u,115)},/射界/);
 reject({point:abeam(u,1)},/太近/);
 reject({point:abeam(u,u.s.range+1)},/射程/);
 u.blind=1;reject({point:p},/封闭/);u.blind=0;
 u.star=5;reject({point:p},/装填/);u.star=0;
 w.reefs.push({...abeam(u,85),r:30});reject({point:p},/岛礁/);w.reefs=[];
 w.zones.push({kind:'smoke',...abeam(u,110),r:20,life:10});reject({point:p},/看不清/);w.zones=[];
 Object.assign(ally,abeam(u,116));
 reject({point:p},/友舰/);
 ally.disabled=true;
 reject({point:p},/友舰/);
 ally.outTime=-16;
 assert.ok(pointWindow(w,u,p).ready);
});

test('射程、左右炮座、训练、转舵和风雨都影响真实散布，丧失炮位时不能满射',()=>{
 const a=fitting(vessel('kite',1),0,1,-1);
 const s=fitting(a,0,2,1),w=createBattle(duel({friends:[s]})),[u]=w.ships;
 const far=abeam(u,u.s.range-.1,-1);
 const port=pointWindow(w,u,far);
 assert.ok(port.ready>0);assert.equal(port.range,u.s.range);
 assert.match(shot(w,abeam(u,u.s.range-.1)),/射程/);
 const p=abeam(u,146),normal=pointWindow(w,u,p);
 assert.equal(normal.range,u.s.starboard.range);
 u.training={gunnery:1};
 const trained=pointWindow(w,u,p);
 near(trained.spread.along,normal.spread.along*.7);
 near(trained.spread.across,normal.spread.across*.7);
 w.weather='squall';u.crew=.65;u.rudder=.105;
 const rough=pointWindow(w,u,p);
 assert.ok(rough.spread.along>normal.spread.along&&rough.spread.across>normal.spread.across);
 u.parts[1]=u.parts[3]=.39;
 const damaged=pointWindow(w,u,p);
 assert.ok(damaged.ready>0&&damaged.ready<normal.ready);
 assert.equal(shot(w,p),'');assert.equal(w.pending.length,damaged.ready);
 assert.equal(shot(w,abeam(u,151,-1)),'');
 assert.ok(u.port>u.star&&u.star>0);
});

test('断钟夜 · 指定水面能打中运动舰，点空处实落水，不读取敌人位置来修正',()=>{
 const spec={...bellSpec(),rules:13};
 for(const aim of [15,135]){
  const w=createBattle(spec),[u,,,t]=w.ships;
  const p=xy(t,aim);
  const plan=pointWindow(w,u,p);assert.equal(plan.side,-1);
  assert.equal(shot(w,p),'');
  same(spec,w);step(w,12);same(spec,w);
  assert.ok(w.shots.some(s=>s.owner===1));
  step(w,72);
  const g=u.fireControl.groups[0];
  assert.equal(g.aim,0);assert.equal(g.rounds.length,plan.ready);
  if(aim===15){
   assert.ok(u.score.hits>0&&t.hull<t.startHull);
   assert.ok(g.rounds.some(r=>r.result==='hit'&&r.struck===t.id));
  }else{
   assert.equal(u.score.hits,0);assert.ok(g.rounds.every(r=>!r.struck));
  }
  same(spec,w);
 }
 const w=createBattle(spec),[u,,,t]=w.ships,p=xy(t,12);
 const a=pointWindow(w,u,p);t.x+=90;t.z+=96;t.vx=100;t.flash=12;u.focus=0;
 assert.deepEqual(pointWindow(w,u,p),a);
});

test('解缆备炮 · 等待原舷，重新核对海面，换舷、挡炮和取消均不会改打别处',()=>{
 for(const kind of ['ready','cross','block','cancel']){
  const w=createBattle(duel()),[u]=w.ships;
  w.marine=true;clearForAction(w,u);
  const p=abeam(u,210),seed=w.seed;
  assert.equal(shot(w,p),'');
  const due=u.unlash.star.at;
  assert.ok(bankOpening(w,u,1)>0);assert.equal(w.seed,seed);
  assert.equal(w.pending.length,0);assert.deepEqual(u.unlash.star.point,p);
  assert.match(shot(w,abeam(u,200)),/已接令/);
  if(kind==='cancel')hand(w);
  step(w,due-1);assert.equal(u.score.shots,0);
  if(kind==='cross')u.h+=Math.PI;
  if(kind==='block')w.reefs.push({...abeam(u,85),r:50});
  tick(w);
  if(kind==='ready'){
   assert.ok(w.pending.some(q=>q.owner===1&&q.side===1&&q.at));
   assert.ok(u.star>0&&u.port===0);
  }else{
   assert.ok(!w.pending.some(q=>q.owner===1));
   assert.equal(u.star+u.port,0);
  }
 }
});
 
// Real approach snapshots, waiting and underway for each of three starts.
// The fixed four metres here is a player gesture for this exercise only.
const contacts=JSON.parse(readFileSync(new URL('../qa/Windows-1.9/inlet/skiffs.json',import.meta.url)));
test('白鲸湾六组真实接战 · 见射界后每轮等三秒，实中两轮才迫退，未俘获也未击沉',()=>{
 assert.equal(contacts.length,6);
 for(const [i,contact] of contacts.entries()){
  const spec={...contact,rules:13},w=createBattle(spec),[u,t]=w.ships;
  assert.equal(u.s.drive,'sail');assert.equal(u.s.guns,3);
  assert.equal(w.bayRun.skiff,t.id);assert.equal(u.fireAtWill,false);
  assert.equal(pointWindow(w,u,t).ready,0);
  assert.equal(firstFight(w,u,t).text,(sideOf(u,t)<0?'左舷':'右舷')+'射界外 · 可撤离');
  for(let i=0;i<2;i++){
   while(!w.outcome&&w.time<55&&(!pointWindow(w,u,t).ready||bankOpening(w,u,sideOf(u,t))))tick(w);
   assert.match(firstFight(w,u,t).text,/Q 瞄准/);
   assert.equal(firstFight(w,u,t,true).text,'左键 开火 · 右键 / Esc 取消');
   assert.equal(w.bayRun.rounds,i);
   step(w,Math.round(3/STEP));
   const p=xy(t,4);
   assert.equal(shot(w,p),'');assert.equal(w.bayRun.rounds,i);
   assert.deepEqual(w.commands.at(-1).args,{point:p});
   step(w,50);
   assert.equal(w.bayRun.rounds,i+1);
   if(!i){
    assert.match(firstFight(w,u,t).goal,/1\/2/);
    assert.ok(!w.bayRun.exit);
   }
  }
  assert.equal(w.bayRun.exit,'beat');assert.ok(!w.outcome);
  while(!w.outcome&&w.time<90)tick(w);
  assert.equal(w.outcome?.bayRun.duel,'beat','contact '+i);
  assert.equal(u.score.kills,0);assert.equal(t.disabled,false);assert.deepEqual(w.outcome.prizes,[]);
  same(spec,w);
 }
});

test('规则 1–12 目标射击仍可重放，旧规则不把坐标降格为自动索敌，新版也保留目标令',()=>{
 for(let rules=1;rules<=13;rules++){
  const spec=duel({rules}),w=createBattle(spec),[u,t]=w.ships;
  hand(w);
  if(rules<13){
   const before=structuredClone(w);
   assert.ok(shot(w,abeam(u,174)));
   assert.deepEqual(w,before);
  }
  const cmd=rules>=12?{target:t.id,trim:5}:{target:t.id};
  assert.equal(order(w,[1],'fire',cmd),'','rule '+rules);
  assert.deepEqual(w.commands.at(-1).args,cmd);
  step(w,80);
  assert.ok(u.score.shots>0);
  same(spec,w);
 }
});

function voyage(){
 const v=new Convoy(newCampaign({founder:{},lead:'freight',seed:923}));
 Object.assign(v.lead,{x:-57000,z:-77555,h:0});
 return v;
}
test('海上 · 相同炮位和条件的散布与海战一致，试射用海面坐标、实装弹速与实际训练',()=>{
 const v=voyage(),u=v.lead,p=abeam(u,195),before=structuredClone(v.c),plan=practiceAim(v,p);
 const raw=v.vessels[0],spec=duel({friends:[{...raw,training:trainingOf(raw)}]});
 const w=createBattle(spec),b=w.ships[0];
 const aim=pointWindow(w,b,abeam(b,195));
 assert.deepEqual(plan.spread,aim.spread);assert.equal(plan.ready,3);
 assert.equal(practiceAim(v,p,-1).ready,0);
 assert.match(practiceVolleyAt(v,p,-1).error,/左舷/);
 assert.match(practiceVolleyAt(v,{x:NaN,z:3}).error,/海面/);
 assert.deepEqual(v.c,before);
 const copy=voyage(),trial=practiceVolleyAt(v,p);
 assert.deepEqual(practiceVolley(copy,1,p),trial);
 assert.equal(trial.side,'star');assert.equal(trial.rounds.length,3);
 assert.ok(trainingOf(raw).gunnery>0);assert.equal(v.c.seed,before.seed);
 assert.equal(readyDeck(v).star,stats(raw).reload);assert.equal(readyDeck(v).port,0);
 for(const r of trial.rounds){
  const end={x:r.tx,z:r.tz};
  assert.ok(relative(plan,end)<=1);near(r.flight*plan.speed,dist(r,end));
 }
 const trained=trainingOf(raw).gunnery;
 assert.match(practiceVolleyAt(v,p).error,/装填/);
 assert.equal(trainingOf(raw).gunnery,trained);
 runDeck(v,readyDeck(v).star+.1);
 assert.ok(practiceAim(v,p).spread.across<plan.spread.across);
 // Exercise the unmodified desktop presentation consumer, without WebGL.
 const sink={put(){}},renderer=new SeaShots({scene:new Scene(),camera:new PerspectiveCamera(),
  effects:{flare:sink,mist:sink},ships:new Map(),distance:381,quality:'low'});
 renderer.fire(trial);
 assert.equal(renderer.update(trial.t+.26,.26).length,0);
 assert.equal(renderer.frame.shots.length,3);
 assert.ok(renderer.frame.shots.every(q=>q.travel>0&&q.travel<q.range));
 const hits=renderer.update(trial.t+2.2,1.94);
 assert.equal(hits.length,3);assert.ok(hits.every(q=>relative(plan,q)<=1));
 assert.equal(renderer.update(trial.t+2.2,0).length,0);
 renderer.dispose();
});

test('海上 · 码头、横挡友舰、折翼和甲板工作挡炮，练习场不刷经验，接战预检沿用旗舰相对点',()=>{
 const port=new Convoy(newCampaign()),lead=port.lead;
 const before=structuredClone(port.c);
 assert.match(practiceVolleyAt(port,abeam(lead,300,-1)).error,/岸|码头/);
 assert.deepEqual(port.c,before);
 const v=voyage(),p=abeam(v.lead,211);
 const wing=v.n.fleet[1];Object.assign(wing,abeam(v.lead,128));
 assert.match(practiceVolleyAt(v,p).error,/友舰/);
 assert.equal(v.n.deck,undefined);
 Object.assign(wing,xy(v.lead,-212,0));
 v.n.job={kind:'lift'};
 assert.match(practiceVolleyAt(v,p).error,/甲板/);
 delete v.n.job;
 v.drill=true;const a=trainingOf(v.vessels[0]);
 assert.equal(practiceVolleyAt(v,p).rounds.length,3);
 assert.deepEqual(trainingOf(v.vessels[0]),a);
 const old=voyage();
 assert.ok(practiceVolley(old,-1).rounds.length>0);
 const folded=voyage();
 folded.info[0]=stats(vessel('ray',1));folded.n.deck={id:folded.lead.id,skill:10,active:0,port:0,star:0,retract:.76};
 assert.match(practiceVolleyAt(folded,p).error,/水翼/);
 const s={...contacts[0],rules:13},w=createBattle(s),[f]=w.ships;
 const q=abeam(f,120,-1);
 assert.equal(checkOpening(s,{index:0,dx:q.x-f.x,dz:q.z-f.z},'fire'),'');
 assert.ok(checkOpening(s,{index:0,dx:2000,dz:0},'fire'));
 assert.ok(checkOpening(s,{index:0,dx:0,dz:NaN},'fire'));
});
test('满舵时用本舰移位复核逐炮射界，近舷和限位边缘不能出现整轮空耗',t=>{
 let allowed=0,planned=0,fired=0,blockedByTurn=0;
 for(const ship of ['swift','kite','freight','hive','winch','bastion','ray','lance']){
  const start=createBattle(duel({seed:59,friends:[ship]}));
  hand(start);
  assert.equal(order(start,[1],'gear',{value:3}),'');
  assert.equal(order(start,[1],'helm',{value:1}),'');
  step(start,114);
  for(const distance of [18,40,80,150,300])for(const side of [-1,1])for(const edge of [0,.5,.95,.99999]){
   const w=structuredClone(start),u=w.ships[0],before=u.score.shots;
   const p=xy(u,distance,0,u.h+PI/2*side-u.s.arc*D*edge);
   const plan=pointWindow(w,u,p);
   if(!plan.ready){
    const snapshot=structuredClone(w);
    assert.equal(shot(w,p),plan.error);assert.deepEqual(w,snapshot);
    if(plan.error.includes('离开射界'))blockedByTurn++;
    continue;
   }
   allowed++;planned+=plan.ready;
   assert.equal(shot(w,p),'');
   step(w,20);
   assert.equal(u.score.shots-before,plan.ready,[ship,distance,side,edge].join('/'));
   assert.equal(u.laying,undefined);
   fired+=u.score.shots-before;
  }
 }
 assert.ok(allowed>240&&blockedByTurn>15);
 t.diagnostic('320 组 · 可射 '+allowed+' · 因移位预拒 '+blockedByTurn+' · 预览/实际炮数 '+planned+'/'+fired);
});

test('按点发令后突变的炮位不强转、不假报，整舷全阻时释放装填并保留原热弹或额外干扰',()=>{
 for(const cause of ['turn','blind','delay']){
  const w=createBattle(duel()),[u]=w.ships;
  hand(w);
  u.hot=20;u.hotSide=1;
  assert.equal(shot(w,abeam(u,132)), '');
  assert.ok(u.star>0&&u.laying.star&&u.hot===0);
  assert.ok(!w.events.some(e=>e.kind==='volley'&&e.owner===u.id));
  // Fault injection after the player's accepted command, before the
  // first barrel has finished training. Not used to measure normal fire.
  if(cause==='blind')u.blind=3;
  else u.h+=PI/2;
  if(cause==='delay')u.star+=3;
  step(w,18);
  assert.equal(u.laying,undefined);
  assert.ok(u.hot>18&&u.hot<20&&u.hotSide===1);
  assert.ok(!w.events.some(e=>['volley','gun'].includes(e.kind)&&e.owner===u.id));
  assert.equal(u.score.shots,0);assert.equal(w.debriefTrace.starboard.shots,0);
  assert.equal(u.fireControl.groups[0].rounds.length,0);
  if(cause==='delay')assert.ok(u.star>2&&u.star<=3);
  else near(u.star,0);
 }
});
test('最远射程不把越界弹聚到圈心，分布仍有远近、左右和可见的横向宽度',()=>{
 let centre=0,left=0,right=0,inner=0,outer=0;
 for(let seed=1;seed<=16;seed++){
  const w=createBattle(duel({seed})),u=w.ships[0],range=reach(u,1),point=abeam(u,range);
  const plan=pointWindow(w,u,point);
  assert.equal(shot(w,point),'');assert.equal(w.pending.length,7);
  for(const g of w.pending){
   assert.ok(dist(g.at,u)<=range);
   const r=relative(plan,g.at);
   assert.ok(r<=1+1e-9);
   if(r<1e-7)centre++;
   if(r<.45)inner++;
   if(r>.85)outer++;
   const lateral=coords(point,g.at,plan.spread.bearing).r/plan.spread.across;
   if(lateral>.4)right++;
   if(lateral<-.4)left++;
  }
 }
 assert.equal(centre,0);assert.ok(left>=10&&right>=10);
 assert.ok(inner>=10&&outer>=10);
});
