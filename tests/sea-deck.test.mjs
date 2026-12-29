import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,engagePatrol,settle,moor} from '../src/game/campaign.js';
import {Convoy,targetOf,startSalvage,toggleAnchor} from '../src/game/voyage.js';
import {addShip,equip} from '../src/game/company.js';
import {reconcileWatch} from '../src/game/captains.js';
import {beginPatch} from '../src/game/fieldRepair.js';
import {trainingOf} from '../src/game/deckCrew.js';
import {acknowledge} from '../src/game/lookout.js';
import {patrolPose,cacheAt} from '../src/game/pilotage.js';
import {readyDeck,practiceVolley,seaDevice,seaDeployment,directContact,validWatchDeck,
 sealedBattery,matchingDeck} from '../src/game/watchDeck.js';
import {gunPress,gunRelease} from '../src/ui/watchAim.js';
import {deckAction,presentDeck,refreshDeck,trialPlan,commitTrial} from '../src/ui/watchDeck.js';
import {order,createBattle,step,endBattle,replay} from '../src/sim/battle.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {angle,dist,xy} from '../src/math.js';

const read=c=>parseArchive(serialized(c));
const near=(a,b,margin=1e-7)=>assert.ok(Math.abs(a-b)<margin,a+' / '+b);
function single(type='kite'){
 const c=newCampaign(),u=c.ships.find(x=>x.type===type)??addShip(c,type,'船厂');
 c.fleet=[u.id];reconcileWatch(c);
 return new Convoy(c);
}
function ahead(v,speed=6){
 v.n.anchor='up';v.n.gear=3;
 Object.assign(v.lead,{speed,shaft:speed,anchored:false});
 return v;
}
// Place the convoy relative to an actual patrol element. Do not alter the
// patrol route, a battle actor, the RNG stream or the generated weather.
function approach(v,range=265,h=-Math.PI/2,index=0){
 const p=targetOf(v.c,'e0'),q=patrolPose(p,index);
 const dx=q.x-range-v.lead.x,dz=q.z-v.lead.z;
 for(const u of v.n.fleet){u.x+=dx;u.z+=dz}
 v.lead.h=h;
 return p;
}
function relay(type='kite'){
 const c=newCampaign();
 const boats=['forge','forge','league'].map(faction=>addShip(c,type,'船厂',{faction}));
 for(const u of boats)u.drivetrain='sail';
 c.fleet=boats.map(u=>u.id);reconcileWatch(c);
 const v=ahead(new Convoy(c)),h=angle(v.wind-(type==='swift'?Math.PI:Math.PI/2));
 for(const u of v.n.fleet)Object.assign(u,{h,speed:6,shaft:6,anchored:false,canvas:1});
 return v;
}
// Only replace the terminal, audio and persistence sinks. The UI resolves
// its own target, opens a campaign encounter and sends a real naval order.
function bridge(v,p){
 const out={messages:[],salvos:[],saves:0,errors:[]};
 const view={width:1280,height:720,ground(x,y){return {x:v.lead.x+x-640,z:v.lead.z+y-360}}};
 const a={scale:1,persist(){out.saves++},audio:{play(){}},say(s){out.messages.push(s)},run(cb){
  const error=cb(v.c);if(error){out.messages.push(error);return false}
  const w=createBattle(v.c.battle.spec);
  a.d={a,view,w,hud:{},selection:[w.flag],leader:w.ships[0],paused:true,send(k,args){const err=order(w,[w.flag],k,args);out.errors.push(err);return !err}};
  return true;
 }};
 return {a,view,mode:"pilot",releaseMark(){},convoy:v,objects:p?[p]:[],n:v.n,lead:v.lead,clock:0,
  seaShots:{fire(q){out.salvos.push(q)},update(){return []}},out};
}
function fireAt(ui,side,world){
 const e={pointerId:1,button:0,clientX:640+(world.x-ui.lead.x),clientY:360+(world.z-ui.lead.z)};
 onDeck(()=>{
  deckAction(ui,'volley',side);
  assert.ok(ui.gunAim);assert.equal(ui.out.salvos.length,0);assert.equal(ui.out.saves,0);
  gunPress(ui,e,trialPlan);
  assert.equal(ui.out.saves,0);
  gunRelease(ui,e,commitTrial);
 });
}
function onDeck(fn){
 const previous=Object.getOwnPropertyDescriptor(globalThis,'document');
 const controls=new Map();
 const node=k=>{
  if(!controls.has(k))controls.set(k,{dataset:{},classList:{toggle(){}},style:{setProperty(){}},
   setAttribute(){},querySelector:q=>node(q==='span'?k+q:q)});
  return controls.get(k);
 };
 globalThis.document={getElementById:node};
 try{return fn(node)}
 finally{
  if(previous)Object.defineProperty(globalThis,'document',previous);
  else delete globalThis.document;
 }
}

test('港口和友船挡住试射，不消耗炮班经验或装填。左右舷沿用各自实装和炮口',()=>{
 const port=single(),before=structuredClone(port.c);
 assert.match(practiceVolley(port,-1).error,/码头/);
 assert.deepEqual(port.c,before);
 const convoy=new Convoy(newCampaign());
 Object.assign(convoy.n.fleet[1],xy(convoy.lead,0,130));
 assert.match(practiceVolley(convoy,1).error,/障碍|友舰/);
 assert.equal(convoy.n.deck,undefined);
 const u=single();
 assert.equal(equip(u.c,u.vessels[0],0,3,1),'');
 const v=new Convoy(read(u.c));approach(v,1050);
 const ui=bridge(v);
 fireAt(ui,'star',xy(v.lead,0,203));
 assert.equal(ui.out.saves,1);assert.equal(ui.out.salvos.length,1);
 const [r]=ui.out.salvos,l=practiceVolley(v,-1),s=v.info[0];
 assert.equal(l.caliber,s.bore);assert.equal(r.caliber,s.starboard.bore);
 assert.notEqual(r.caliber,l.caliber);
 for(const [q,b] of [[r,s.starboard],[l,s]]){
  assert.ok(q.rounds.length>1);
  for(const shot of q.rounds){
   assert.equal(shot.land,false);assert.ok(shot.y>0);
   near(dist(shot,{x:shot.tx,z:shot.tz}),b.velocity*shot.flight);
  }
 }
 const d=readyDeck(v);
 near(d.star,s.starboard.reload);near(d.port,s.reload);
 assert.ok(d.star<d.port);
 const copy=new Convoy(read(v.c));
 assert.match(practiceVolley(copy,1).error,/装填/);
 copy.step(d.star+.05);
 assert.equal(copy.n.report.id,0);
 near(copy.n.deck.star,d.star-copy.n.time);
 const stopped=copy.n.deck.star;
 copy.step(10);assert.equal(copy.n.deck.star,stopped);
 acknowledge(copy.n);copy.step(stopped+.05);
 assert.equal(copy.n.deck.star,0);assert.ok(copy.n.deck.port>1);
 assert.equal(trainingOf(copy.vessels[0]).gunnery,.04);
});

test('射界外、错舷、友船遮挡和装填中不能误开战，拒绝后保留航线、种子、进度和冷却',()=>{
 for(const reason of ['angle','side','obstruction','reload']){
  const v=reason==='obstruction'?new Convoy(newCampaign()):single();
  const p=approach(v,270,reason==='angle'?0:-Math.PI/2);
  if(reason==='obstruction')Object.assign(v.n.fleet[1],xy(v.lead,0,126));
  if(reason==='reload'){
   assert.ok(practiceVolley(v,-1).rounds);
   v.lead.h=Math.PI/2;
  }
  v.n.route=p.key;
  const ui=bridge(v,p),before=structuredClone(v.c);
  fireAt(ui,reason==='side'?'port':undefined,patrolPose(p,0));
  assert.ok(ui.out.messages.length,reason);
  assert.equal(ui.out.saves,0);assert.equal(ui.out.salvos.length,0);
  assert.deepEqual(v.c,before);
  if(reason!=='side'){
   assert.ok(engagePatrol(v.c,0,false,'fire'),reason);
   assert.deepEqual(v.c,before);
  }
 }
});

test('实射按副舰所在的海面点接战，保留另一舷装填，开战预令只下一次，中途存读复演及战后续装一致',()=>{
 const v=single(),p=approach(v,142,-Math.PI/2,1);
 assert.ok(practiceVolley(v,-1).rounds);
 const start={...v.n.deck},ui=bridge(v,p);
 const hit=directContact(v.lead,p,v.info[0],v.weather);
 assert.equal(hit.index,1);
 fireAt(ui,'star',patrolPose(p,1));
 assert.deepEqual(ui.out.errors,['','']);
 assert.deepEqual(ui.a.d.w.commands.map(c=>c.key),['toggle','fire']);
 assert.deepEqual(ui.a.d.w.commands[0].args,{value:false});
 assert.equal(ui.out.saves,1);assert.equal(ui.out.salvos.length,0);
 assert.equal(trainingOf(v.vessels[0]).gunnery,.02);
 const {w}=ui.a.d,u=w.ships[0],point={x:u.x+142,z:u.z};
 const enemy=w.ships.filter(q=>q.team===1)[1];
 near(enemy.x,point.x);near(enemy.z,point.z);
 assert.deepEqual(u.unlash.star.point,point);
 const shots=w.commands.filter(c=>c.key==='fire');
 assert.equal(shots.length,1);assert.deepEqual(shots[0].args,{point});
 const spec=v.c.battle.spec;
 assert.equal(spec.approach.lesson,false);assert.deepEqual(spec.approach.deck,start);
 step(w,15);
 near(u.port,start.port-.75);assert.equal(u.score.shots,0);
 v.c.battle.record={commands:w.commands,at:w.tick};
 const copy=read(v.c),r=replay(copy.battle.spec,w.commands,w.tick);
 step(w,84);step(r,84);
 assert.ok(u.score.shots>0);assert.ok(u.star>0);
 endBattle(w,true,'脱离');endBattle(r,true,'脱离');
 assert.deepEqual(w.outcome,r.outcome);
 assert.equal(settle(v.c,w.outcome),'');assert.equal(settle(copy,r.outcome),'');
 assert.deepEqual(v.n.deck,w.outcome.deck);
 assert.deepEqual(v.n.deck,copy.cruise.deck);
 const after=new Convoy(read(v.c)),rest=after.n.deck.star;
 after.step(.5);
 near(after.n.deck.star,rest-.5);assert.ok(practiceVolley(after,1).error);
});

test('按 G 只把需敌舰的有效技能交给战斗，冷却、转架限位、目标不合格时保留原航行',()=>{
 for(const [type,h,ok] of [
  ['winch',0,true],['winch',Math.PI,false],['mortar',0,true],
  ['manta',0,true],['manta',-Math.PI/2,false],['mint',0,false],['roost',0,false]
 ]){
  const v=single(type),p=approach(v,246,h),ui=bridge(v,p),before=structuredClone(v.c);
  onDeck(()=>deckAction(ui,'skill'));
  if(!ok){
   assert.deepEqual(v.c,before,type);
   assert.equal(ui.out.saves,0);assert.ok(ui.out.messages.length);
   continue;
  }
  assert.deepEqual(ui.out.errors,[''],type);
  assert.equal(ui.out.saves,1);assert.equal(ui.out.salvos.length,0);
  const {w}=ui.a.d;
  assert.equal(w.commands[0].key,'skill');assert.equal(w.ships[0].score.casts,1);
  assert.ok(w.ships[0].cool>0);assert.equal(v.n.deck,undefined);
  step(w,3);endBattle(w,false,'撤离');assert.equal(settle(v.c,w.outcome),'');
  const next=new Convoy(read(v.c));
  near(next.n.deck.skill,w.ships[0].cool);
  assert.match(seaDevice(next).error,/等/);
 }
 const v=single('lance'),p=approach(v,566,0);
 assert.ok(directContact(v.lead,p,v.info[0],'',true));
 assert.equal(directContact(v.lead,p,v.info[0],'fog',true),null);
 const winch=single('winch');
 assert.equal(directContact(winch.lead,approach(winch,341,0),winch.info[0],'',true),null);
});

test('遇敌仍可操船。动力、轮换、抛桶各在海上发动，停船或炮班已就绪时不给空技能开战',()=>{
 for(const type of ['kite','swift','bastion','auger','clipper','ray','nautilus','vigil','crown','freight']){
  const v=single(type),p=approach(v,235),ui=bridge(v,p);
  const before=structuredClone(v.c);
  assert.ok(engagePatrol(v.c,0,false,'skill'));
  assert.deepEqual(v.c,before);
  if(type!=='freight'){
   onDeck(()=>deckAction(ui,'skill'));
   assert.deepEqual(v.c,before,type);assert.equal(ui.out.saves,0);
  }
  if(type==='crown')assert.ok(practiceVolley(v,-1).rounds);
  else ahead(v);
  onDeck(()=>deckAction(ui,'skill'));
  assert.equal(ui.out.saves,1,type);assert.ok(!v.c.battle);
  assert.equal(v.n.deck.skill,v.info[0].trait.cool);
  if(type==='crown')assert.equal(v.n.deck.port,0);
  else if(type==='freight')assert.equal(v.n.decoy.until,8);
  else assert.ok(v.n.deck.active>0,type);
  const copy=read(v.c);assert.deepEqual(copy.cruise.deck,v.n.deck);
  onDeck(()=>deckAction(ui,'skill'));
  assert.equal(ui.out.saves,1);assert.ok(!v.c.battle);
 }
});

test('实航动力会加速，明轮只转四分之一圈，读档不重复发动',()=>{
 for(const type of ['kite','bastion','auger','clipper','ray']){
  const v=ahead(single(type)),control=new Convoy(read(v.c));
  assert.ok(seaDevice(v).duration>0);
  v.step(.5);control.step(.5);
  assert.ok(v.lead.speed>control.lead.speed+.3,type);assert.ok(v.lastOrder.boost);
  assert.ok(v.n.deck.skill>v.n.deck.active);
 }
 const v=ahead(single('swift'),2);
 assert.match(seaDevice(v).error,/5.9/);
 ahead(v);const start=v.lead.h;
 assert.equal(seaDevice(v).duration,6);v.step(1.35);
 assert.ok(v.n.turnLeft>0&&v.n.turnLeft<Math.PI/2);
 const copy=new Convoy(read(v.c));
 for(const u of [v,copy]){
  u.step(5);
  near(angle(u.lead.h-start),Math.PI/2,.065);
  assert.equal(u.n.turnLeft,undefined);assert.equal(u.n.deck.active,0);
  assert.ok(seaDevice(u).error);
 }
 near(v.lead.h,copy.lead.h);
});

test('熄灯只隐藏旗舰。瞭望报告照常、僚舰可被发现、贴身必接战，试射和主动开战都会破隐',()=>{
 const v=ahead(single('vigil'));
 approach(v,520);assert.equal(seaDevice(v).duration,14);
 v.step(.05);assert.equal(v.n.report.id,0);assert.equal(v.n.pursuit[0],undefined);
 acknowledge(v.n);v.step(2);assert.equal(v.n.pursuit[0],undefined);
 const resume=new Convoy(read(v.c)),wait=resume.n.deck.skill;
 assert.ok(practiceVolley(resume,-1).rounds);
 assert.equal(resume.n.deck.active,0);assert.equal(resume.n.deck.skill,wait);
 resume.step(.05);assert.ok(resume.n.pursuit[0]);
 const c=newCampaign(),flag=addShip(c,'vigil','试装');
 c.fleet=[flag.id,c.fleet[0]];reconcileWatch(c);
 const pair=ahead(new Convoy(c)),p=approach(pair,405);
 Object.assign(pair.n.fleet[1],{x:p.x-560,z:p.z});
 seaDevice(pair);pair.step(.05);
 const pursuit=pair.n.pursuit[0];
 assert.ok(pursuit);near(dist(pursuit.goal,pair.n.fleet[1]),0);
 const close=ahead(single('vigil'));
 approach(close,94);seaDevice(close);close.step(.05);
 assert.equal(close.forced,0);
 const attack=ahead(single('vigil'));
 approach(attack,256);seaDevice(attack);
 assert.equal(engagePatrol(attack.c,0,false,'fire'),'');
 assert.equal(attack.n.deck.active,0);
 assert.equal(read(attack.c).battle.spec.approach.deck.active,0);
});

test('已追来的巡逻舰转查实投浮桶，8 秒失效，冷却保留，近距离不免战',()=>{
 const v=single('freight');approach(v,490);
 v.step(.05);assert.ok(v.n.pursuit[0]);acknowledge(v.n);
 const control=new Convoy(read(v.c));
 assert.equal(seaDevice(v).duration,0);
 assert.ok(seaDevice(v).error);
 const {decoy}=v.n;near(decoy.until-v.n.time,8);
 near(dist(v.lead,decoy),v.info[0].length*.74);
 const resumed=new Convoy(read(v.c));
 for(const u of [control,v,resumed])u.step(6);
 assert.ok(dist(v.n.pursuit[0],control.n.pursuit[0])>10);
 near(dist(v.n.pursuit[0],resumed.n.pursuit[0]),0);
 v.step(2.1);assert.equal(v.n.decoy,undefined);assert.ok(v.n.deck.skill>0);
 const close=single('freight');approach(close,91);
 assert.ok(seaDevice(close).name);
 close.step(.05);assert.equal(close.forced,0);
 assert.equal(engagePatrol(close.c,0,false),'');
 assert.equal(close.n.decoy,undefined);assert.ok(read(close.c).battle.spec.approach.deck.skill>0);
});

test('打捞优先启用绞盘而非鲸索，工速加倍，中途重开不多装，起锚中断不装货',()=>{
 const v=single('winch'),p=cacheAt(v.n,0);
 Object.assign(v.lead,{x:p.x,z:p.z});
 assert.ok(seaDevice(v).error);
 assert.equal(startSalvage(v.c,0),'');
 const ui=bridge(v,{...targetOf(v.c,'e0'),x:p.x+220,z:p.z});
 onDeck(()=>deckAction(ui,'skill'));
 assert.equal(ui.out.saves,1);assert.ok(!v.c.battle);assert.equal(v.n.deck.active,9);
 const total=v.n.job.total;
 v.step(.7);near(v.n.job.elapsed,1.4);
 const resume=new Convoy(read(v.c)),abort=new Convoy(read(v.c));
 assert.equal(toggleAnchor(abort.n),'');
 abort.step(total);
 assert.equal(abort.n.job,null);assert.deepEqual(abort.c.cargo,{});
 for(const q of [v,resume]){
  q.step(total*.5);assert.ok(q.n.time<=total*.5+.16);
  assert.equal(q.n.job,null);assert.equal(q.action.count,p.n);
  q.step(2);assert.equal(q.c.cargo[p.k].q,p.n);
  assert.ok(startSalvage(q.c,0));assert.equal(q.n.collected.filter(x=>x===0).length,1);
 }
});

test('水翼和螺壳都挡炮，只有闭壳停装填。提前折翼保留冷却，开合过程中存档和接战不跳帧',()=>{
 for(const type of ['ray','nautilus']){
  const ray=type==='ray',v=ahead(single(type)),ui=bridge(v);
  assert.ok(practiceVolley(v,1).rounds);
  const initial=v.n.deck.star;
  const {duration}=seaDevice(v);
  assert.equal(duration,ray?12:14);
  assert.ok(sealedBattery(v));near(seaDeployment(v),0);
  assert.ok(seaDevice(v).error);
  v.step(.5);near(seaDeployment(v),.3385);
  assert.ok(practiceVolley(v,-1).error);
  ui.openDeck=true;
  onDeck(node=>{
   refreshDeck(ui);
   assert.ok(node('#portGun').disabled);
   assert.match(node('#portGun').textContent,ray?/挡炮/:/闭壳/);
   if(ray)assert.match(node('#deckAbilityspan').textContent,/收回水翼/);
  });
  v.step(1.5);near(seaDeployment(v),1);
  if(ray){
   const cool=v.n.deck.skill;
   assert.match(seaDevice(v).name,/收回/);
   assert.equal(v.n.deck.skill,cool);
   near(v.n.deck.star,initial-2);
  }else{
   assert.equal(v.n.deck.star,initial);
   v.step(12);assert.equal(v.n.deck.star,initial);
  }
  v.step(.25);
  const stroke=1-.677*.25;
  near(seaDeployment(v),stroke);assert.ok(sealedBattery(v));
  const copy=new Convoy(read(v.c));
  near(seaDeployment(copy),stroke);
  copy.step(1.35);
  assert.equal(copy.n.deck.retract,undefined);
  assert.equal(seaDeployment(copy),0);assert.ok(!sealedBattery(copy));
  assert.ok(copy.n.deck.star<initial);
  approach(v,182);
  assert.match(engagePatrol(v.c,0,false,'fire'),ray?/水翼/:/护壳/);
  assert.equal(engagePatrol(v.c,0,false),'');
  const spec=read(v.c).battle.spec;
  near(spec.approach.deck.retract,stroke);
  const w=createBattle(spec),u=w.ships[0];
  near(u.deployment,stroke);step(w,6);
  near(u.deployment,stroke-.3*.677);
  endBattle(w,true,'脱离');
  assert.equal(settle(v.c,w.outcome),'');
  const next=new Convoy(read(v.c));
  near(seaDeployment(next),u.deployment);
  near(next.n.deck.star,ray?initial-2.55:initial);
  assert.ok(sealedBattery(next));
  next.step(1.1);assert.ok(!sealedBattery(next));
 }
});

test('实际两种帆令会到达同派系僚舰。传达中接战不冒领，回旗后双方各自延续冷却',()=>{
 for(const type of ['kite','swift']){
  const v=relay(type),{n}=v;
  assert.equal(seaDevice(v).duration,9);
  assert.deepEqual(n.sailSignals.map(d=>d.id),[v.vessels[1].id]);
  const early=new Convoy(read(v.c));
  approach(early,175);
  assert.equal(engagePatrol(early.c,0,false),'');
  assert.equal(read(early.c).battle.spec.approach.wingDeck,undefined);
  const pending=createBattle(early.c.battle.spec);
  assert.equal(pending.ships[1].effect,0);
  v.step(3.15);
  assert.equal(v.deckCall.move,'copyCanvas');assert.equal(v.deckCall.i,1);
  const ui=bridge(v);presentDeck(ui,.01);
  assert.equal(ui.talk.move,'copyCanvas');assert.equal(v.deckCall,null);
  const flag=n.deck.active,[signal]=n.sailSignals;
  assert.ok(signal.active>flag&&flag>0);assert.equal(signal.delay,0);
  assert.ok(seaDeployment(v,1)>0);assert.equal(seaDeployment(v,2),0);
  approach(v,175);
  assert.equal(engagePatrol(v.c,0,false),'');
  const spec=read(v.c).battle.spec;
  assert.deepEqual(spec.approach.wingDeck,[{id:signal.id,skill:signal.cool,active:signal.active}]);
  const w=createBattle(spec);
  near(w.ships[0].effect,flag);near(w.ships[1].effect,signal.active);
  assert.equal(w.ships[2].effect,0);
  step(w,10);endBattle(w,true,'脱离');assert.equal(settle(v.c,w.outcome),'');
  const next=new Convoy(read(v.c));
  near(next.n.deck.active,flag-.5);
  assert.equal(next.n.sailSignals.length,1);
  near(next.n.sailSignals[0].cool,signal.cool-.5);
  near(next.n.sailSignals[0].active,signal.active-.5);
 }
 const miss=relay();
 seaDevice(miss);miss.n.fleet[1].x+=650;
 miss.step(3.15);
 assert.equal(miss.deckCall.move,'noCanvas');
 assert.ok(!miss.n.sailSignals?.length);
});

test('甲板作业互斥，第一声敌情及贴身强制接战都即时中断抢修，不扣费不训练',()=>{
 for(const range of [510,92]){
  const v=single(),ui=bridge(v);
  v.vessels[0].health=.56;
  onDeck(()=>deckAction(ui,'patch'));
  assert.ok(v.n.patch);assert.equal(ui.out.saves,1);
  const before=v.c.credits;
  assert.ok(practiceVolley(v,1).error);assert.ok(seaDevice(v).error);
  v.step(8);assert.ok(v.n.patch.elapsed>7.9);
  approach(v,range);
  assert.ok(engagePatrol(v.c,0,false,'fire'));
  assert.ok(v.n.patch);
  v.step(5);
  assert.equal(v.n.patch,undefined);assert.equal(v.c.credits,before);
  assert.equal(v.vessels[0].health,.56);assert.equal(trainingOf(v.vessels[0]).repair,0);
  assert.ok(beginPatch(v));
  if(range>115)assert.equal(v.n.report.id,0);
  else{
   assert.equal(v.forced,0);assert.equal(engagePatrol(v.c,0,false),'');
   assert.ok(read(v.c).battle);
  }
 }
 const v=single();v.vessels[0].health=.56;
 assert.equal(beginPatch(v),'');v.step(25);
 const ui=bridge(v);
 presentDeck(ui,.02);presentDeck(ui,.02);
 assert.equal(ui.out.saves,1);assert.equal(ui.out.messages.length,1);
 assert.ok(ui.out.messages[0].includes(v.vessels[0].name));
});

test('老档缺省为空，靠港清作业。篡改跨场装填、帆令、舷号、收翼和诱饵均拒读',()=>{
 const legacy=single(),fresh=new Convoy(read(legacy.c));
 assert.equal(fresh.n.deck,undefined);
 assert.deepEqual(readyDeck(fresh),{id:fresh.lead.id,port:0,star:0,skill:0,active:0});
 assert.ok(practiceVolley(fresh,1).rounds);
 assert.equal(moor(fresh.c,0),'');
 assert.equal(fresh.n.deck,undefined);assert.equal(read(fresh.c).cruise.deck,undefined);
 const v=relay('swift');
 assert.ok(practiceVolley(v,-1).rounds);
 assert.equal(seaDevice(v).duration,9);v.step(3.15);
 approach(v,172);assert.equal(engagePatrol(v.c,0,false),'');
 assert.ok(matchingDeck(v.n,v.c.battle.spec.approach));
 for(const change of [
  p=>p.deck.port=0,p=>p.deck.id++,p=>p.deck.active=0,p=>p.deck.skill=240,
  p=>delete p.deck,p=>p.wingDeck[0].skill=0,p=>p.wingDeck[0].id++,
  p=>p.wingDeck[0].active=0,p=>delete p.wingDeck
 ]){
  const c=structuredClone(v.c);change(c.battle.spec.approach);
  assert.equal(matchingDeck(c.cruise,c.battle.spec.approach),false);
  assert.throws(()=>read(c),/装填|帆令/);
 }
 const foreign=single('winch');
 foreign.n.deck={...readyDeck(foreign),skill:23,active:9};
 for(const change of [
  n=>n.deck.active=14,n=>n.deck.port=-1,n=>n.deck.star=Infinity,n=>n.turnLeft=1,
  n=>n.deck.retract=.81,n=>n.decoy={x:0,z:0,until:8},
  n=>n.sailSignals=[{id:n.fleet[0].id,cool:3,active:1,delay:0}]
 ]){
  const c=structuredClone(foreign.c);change(c.cruise);
  assert.equal(validWatchDeck(c),false);
 }
 const r=ahead(single('ray'));seaDevice(r);r.step(2);seaDevice(r);r.step(.2);
 approach(r,190);assert.equal(engagePatrol(r.c,0,false),'');
 for(const x of [-.1,0,.1,1.1,NaN]){
  const c=structuredClone(r.c);c.battle.spec.approach.deck.retract=x;
  assert.throws(()=>read(c),/装填|帆令/);
 }
});

test('航行中还没收到的帆令要核对发旗船、装帆方式与派系，已发动过的僚舰各自保留战斗冷却',()=>{
 const v=relay();
 seaDevice(v);assert.equal(validWatchDeck(v.c),true);
 for(const change of [
  c=>delete c.cruise.deck,c=>c.cruise.deck.active=0,
  c=>c.cruise.sailSignals[0].id=c.fleet[2],
  c=>c.cruise.sailSignals.push({...c.cruise.sailSignals[0]}),
  c=>c.cruise.sailSignals[0].delay=15
 ]){
  const c=structuredClone(v.c);change(c);
  assert.equal(validWatchDeck(c),false);assert.throws(()=>read(c),/编队|甲板|帆令/);
 }
 v.n.sailSignals=[{id:v.c.fleet[2],cool:20,active:2,delay:0}];
 assert.equal(validWatchDeck(v.c),true);
 assert.deepEqual(read(v.c).cruise.sailSignals,v.n.sailSignals);
 const steam=new Convoy(newCampaign());
 steam.n.sailSignals=[{id:steam.c.fleet[1],cool:20,active:2,delay:0}];
 assert.equal(validWatchDeck(steam.c),false);assert.throws(()=>read(steam.c));
});

test('规则 9 的旧战接续不会带入新甲板状态，也不给旧战的射击记录补发经验',()=>{
 const v=single();approach(v,155);assert.equal(engagePatrol(v.c,0,false),'');
 const {spec}=v.c.battle;spec.rules=9;
 for(const ship of spec.friends)delete ship.training;
 const c=read(v.c),w=createBattle(c.battle.spec);
 step(w,115);
 assert.ok(w.ships[0].score.shots>0);
 endBattle(w,false,'撤离');assert.equal(w.outcome.deck,undefined);
 assert.equal(settle(c,w.outcome),'');
 const after=read(c);
 assert.equal(after.cruise.deck,undefined);
 assert.equal(after.cruise.sailSignals,undefined);
 assert.equal(trainingOf(after.ships[0]).gunnery,0);
});
