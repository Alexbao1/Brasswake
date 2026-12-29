import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,engagePatrol,validateState,settle,sortie} from '../src/game/campaign.js';
import {addShip,roster,ship} from '../src/game/company.js';
import {CAPTAINS,ELITES,STORIES,recruit,assignCaptain,watchAt,watchSnapshot,setCommand} from '../src/game/captains.js';
import {captainLead} from '../src/game/captainLeads.js';
import {rivalAt} from '../src/game/captains.js';
import {RUMORS} from '../src/game/captainStories.js';
import {shipmateLine} from '../src/game/shipmates.js';
import {BONDS,availableBonds} from '../src/game/bonds.js';
import {stowDeck} from '../src/game/watchDeck.js';
import {launchFleet,targetOf} from '../src/game/voyage.js';
import {vessel} from '../src/game/hulls.js';
import {createBattle,step,tick,replay,order,endBattle,battleReport} from '../src/sim/battle.js';
import {canSee,defeat,zone,spotted} from '../src/sim/world.js';
import {targetFor} from '../src/sim/guns.js';
import {channel,updateOfficers,flagshipId,changeBridge,addressees,signalLine} from '../src/sim/officers.js';
const copy=x=>JSON.parse(JSON.stringify(x));
function contact(c=newCampaign(),id=0){
 const n=launchFleet(c),t=targetOf(c,'e'+id);
 Object.assign(n.fleet[0],{x:t.x-200,z:t.z});
 assert.equal(engagePatrol(c,id),'');assert.ok(validateState(c));
 return c.battle.spec;
}
function demo(types=['kite','swift','winch'],names=['yan','maeve'],tactics=['guard','strike']){
 const friends=types.map((type,i)=>typeof type==='string'?vessel(type,i+1):{...vessel(type.type,i+1),...type});
 friends.forEach((v,i)=>v.division=Math.max(1,i));
 const posts=friends.slice(1).map((v,i)=>({serial:v.id,captain:names[i]||'',tactic:tactics[i]||'guard'}));
 const spec={friends,officers:{v:1,posts},enemies:['swift','freight'],setup:'meeting',weather:'fair',reefs:[],seed:412};
 const w=createBattle(spec),[f,a,b,t,q]=w.ships;
 for(const [i,u] of w.ships.entries()){
  const x=[0,0,-60,250,375][i],z=[0,85,-70,0,0][i];
  Object.assign(u,{x,z,speed:0,path:[],h:u.team?Math.PI:0,trail:[{x,z,d:0,h:u.h}]});
 }
 return {w,f,a,b,t,q};
}
const send=(w,tactic,extra={})=>order(w,[flagshipId(w)],'pennant',{tactic,...extra});
test('港口 · 任命互换、旗舰交接、后备和自动补位按舷号写入',()=>{
 const c=newCampaign(),[f,a,b]=c.fleet;
 assert.equal(watchAt(c,a).captain,'yan');assert.equal(watchAt(c,b).tactic,'strike');
 assert.ok(assignCaptain(c,f,'yan','rear',1));assert.ok(assignCaptain(c,a,'lin','rear',1));
 assert.equal(assignCaptain(c,a,'maeve','rear',4),'');assert.equal(watchAt(c,b).captain,'yan');
 assert.equal(watchAt(c,b).tactic,'strike');assert.equal(ship(c,a).division,4);
 assert.equal(roster(c,a,'flag'),'');assert.equal(watchAt(c,f).captain,'maeve');
 assert.equal(roster(c,b,'reserve'),'');assert.ok(!c.watch.posts[b]);
 assert.equal(roster(c,b,'join'),'');assert.equal(watchAt(c,b).captain,'');
 assert.ok(validateState(copy(c)));
 const fleet=copy(c.fleet);launchFleet(c);
 assert.ok(roster(c,f,'flag'));assert.ok(assignCaptain(c,b,'yan','strike',2));assert.ok(setCommand(c,true));assert.ok(recruit(c,'mira'));
 assert.deepEqual(c.fleet,fleet);
});
test('港口 · 12 段相遇均有两种回应，普通船长和传奇船长都可以独立任职',()=>{
 assert.equal(Object.keys(STORIES).length,12);assert.equal(Object.keys(CAPTAINS).length,20);
 const c=newCampaign();assert.ok(recruit(c,'lin',0));assert.ok(recruit(c,'__proto__'));
 c.victories=5;c.batches=5;c.autoTrips=4;c.ordersDone=3;c.visited=[0,1,2,3,4,5,6,7];
 const n=launchFleet(c);n.collected.push(0);n.won.push(2,4,5);n.underway=false;
 for(const p of Object.values(CAPTAINS)){
  if(c.watch.names.includes(p.key))continue;
  if(p.rare){
   assert.equal(p.story.choices.length,2);assert.ok(recruit(c,p.key));
   for(const {answer,ending,order} of p.story.choices)assert.ok(answer&&ending&&order);
   const other=copy(c);assert.equal(recruit(other,p.key,1),'');assert.ok(validateState(other));
  }
  assert.equal(recruit(c,p.key,0),'');assert.ok(recruit(c,p.key,1));
  assert.equal(assignCaptain(c,2,p.key,'strike',2),'');
 }
 assert.ok(validateState(copy(c)));assert.equal(Object.keys(c.watch.meetings).length,12);
});
test('精英 · 败退保留再次相遇的机会，取胜才能在港口招募，重复结算无效',()=>{
 for(const id of [2,4,5]){
  for(const won of [false,true]){
   const c=newCampaign(),key=ELITES[id],spec=contact(c,id),w=createBattle(spec);
   assert.equal(spec.elite,key);
   endBattle(w,won,'演习结算');assert.equal(settle(c,w.outcome),'');
   assert.ok(settle(c,w.outcome));assert.equal(!!c.reportBattle.meeting,won);
   assert.ok(recruit(c,key,0));stowDeck(c.cruise);c.cruise.underway=false;
   assert.equal(recruit(c,key,0)==='',won);assert.ok(validateState(copy(c)));
  }
 }
});
test('兼容 · 老船籍自动补入船长，旧交战、自由演练和手动模式保持自由操舰',()=>{
 const c=newCampaign();delete c.watch;assert.ok(validateState(c));assert.ok(c.watch);
 assert.equal(setCommand(c,true),'');assert.equal(watchSnapshot(c),null);
 const spec=contact(c);assert.equal(spec.officers,undefined);delete c.watch;
 assert.ok(validateState(c));const w=createBattle(spec);
 assert.equal(order(w,[1,2,3],'auto',{value:true}),'');assert.ok(send(w,'rear'));
 assert.equal(sortie(newCampaign(),'patrol',0),'');
 assert.equal(createBattle().officers,undefined);
});
test('指挥 · 拒绝直接指挥僚舰，拒绝虚假分队和消失的集火目标，不留下命令',()=>{
 const {w,f,a,t}=demo();
 for(const [ids,key,args] of [[[2],'fire',{}],[[1,2],'turn',{amount:30}],[[1],'form',{form:'wake'}],
  [[1],'pennant',{tactic:'guard',division:5}],[[1],'pennant',{tactic:'strike',division:1,ship:a.id}],
  [[1],'pennant',{tactic:'rear',ship:1}],[[1],'pennant',{tactic:'focus',target:f.id}]]){
  assert.ok(order(w,ids,key,args));
 }
 t.x=3000;assert.ok(send(w,'focus',{target:t.id}));assert.equal(w.commands.length,0);
 assert.equal(order(w,[1],'turn',{amount:18}),'');assert.equal(order(w,[],'retreat'),'');
});
test('传达 · 分队与单舰隔离、在途重复不延期、替换后无幽灵旧令、恢复不同常令',()=>{
 const {w,a,b}=demo();
 assert.equal(send(w,'rear',{division:2}),'');
 assert.equal(a.watch.pending,null);
 const due=b.watch.pending.due;assert.ok(due>10);step(w,6);
 assert.equal(b.watch.tactic,'strike');assert.ok(send(w,'rear',{ship:b.id}));assert.equal(b.watch.pending.due,due);
 assert.equal(send(w,'guard',{ship:b.id}),'');const next=b.watch.pending.due;
 step(w,due-6);assert.equal(b.watch.tactic,'strike');
 step(w,next-due);assert.equal(b.watch.tactic,'guard');assert.ok(!b.watch.pending);
 assert.equal(send(w,'rear'),'');step(w,155);assert.deepEqual([a.watch.tactic,b.watch.tactic],['rear','rear']);
 assert.equal(send(w,'resume'),'');step(w,155);assert.deepEqual([a.watch.tactic,b.watch.tactic],['guard','strike']);
});
test('重放 · 在途存档经 JSON 跨读仍在同一帧回旗，结束后完整战报一致',()=>{
 const c=newCampaign(),spec=contact(c),w=createBattle(spec);
 assert.equal(send(w,'rear',{division:2}),'');step(w,4);assert.match(signalLine(w),/待回旗/);
 c.battle.record={at:w.tick,commands:copy(w.commands),selection:[1],target:0,view:[0,4,0,1,920]};
 const old=copy(c);assert.ok(validateState(old));
 const rec=old.battle.record,restored=replay(old.battle.spec,rec.commands,rec.at);
 assert.deepEqual(copy(restored),copy(w));step(restored,9500);step(w,9500);
 assert.ok(w.outcome);assert.deepEqual(restored.outcome,w.outcome);assert.deepEqual(restored.officers,w.officers);
 assert.equal(settle(old,restored.outcome),'');assert.equal(settle(c,w.outcome),'');assert.deepEqual(copy(old),copy(c));
});
test('校验 · 名册、分工、旧约回应、交战分配和伪造升旗单独拦截',()=>{
 const c=newCampaign();
 for(const edit of [v=>v.watch.names.push('yan'),v=>v.watch.posts[4].captain='yan',v=>v.watch.posts[1]=v.watch.posts[2],
  v=>v.watch.meetings.lin={reply:3,at:2,day:1},v=>v.watch.posts[2].tactic='fake']){
  const x=copy(c);edit(x);assert.throws(()=>validateState(x));
 }
 contact(c);const x=copy(c);x.battle.spec.officers.posts[0].serial=4;assert.throws(()=>validateState(x));
 c.battle.record={at:1,commands:[{tick:0,key:'pennant',ids:[1],args:{tactic:'focus',target:2}}]};
 assert.throws(()=>validateState(copy(c)));
});
test('接管 · 原任务旗舰与新控制舰分离，清空接管舰的自动指令与待收令',()=>{
 const {w,f,a,b}=demo();send(w,'rear');step(w,1);defeat(w,f);changeBridge(w);
 assert.equal(w.flag,f.id);assert.equal(w.officers.flag,a.id);assert.equal(flagshipId(w),a.id);
 assert.ok(!a.watch&&!a.auto&&!a.autoOrders&&!a.guide);assert.deepEqual(addressees(w).map(u=>u.id),[b.id]);
 assert.ok(b.watch.pending);assert.equal(order(w,[a.id],'hold'),'');tick(w);assert.ok(a.hold);
 defeat(w,b);changeBridge(w);assert.equal(b.watch.pending,null);assert.match(signalLine(w),/仅旗舰/);
});
test('行为 · 不同船长按威胁、伤情、距离和射界作出不同决定，撤回有滞后区',()=>{
 const battle=key=>{
  const {w,a,t,q}=demo(undefined,[key,'maeve'],['strike','rear']);
  Object.assign(t,{x:138,z:68});Object.assign(q,{x:0,z:302,hull:q.s.hp*.2});
  tick(w);return {w,a,t,q};
 };
 for(const key of ['yan','maeve']){const {a,t}=battle(key);assert.equal(a.attack,t.id)}
 for(const key of ['sable','luis']){const {a,q}=battle(key);assert.equal(a.attack,q.id)}
 const {w,a}=battle('yan');
 a.hull=a.s.hp*.33;tick(w);assert.ok(a.watch.falling);assert.equal(a.attack,0);
 a.hull=a.s.hp*.42;tick(w);assert.ok(a.watch.falling);
 a.hull=a.s.hp*.52;tick(w);assert.ok(!a.watch.falling);
 a.x=405;step(w,5);assert.equal(a.watch.station,'超距归队');
});

test('潮声接力 · 天气和距离影响传达，生物船与装帆骨的通用船可隔烟，礁石截断回声',()=>{
 const plain=demo(),{w,f,a}=demo(['garden',{type:'swift',relics:['echo']},'winch']);
 assert.equal(channel(plain.w,plain.a,'strike').via,0);
 const near=channel(plain.w,plain.a,'strike').ticks;plain.a.z=215;
 assert.ok(channel(plain.w,plain.a,'strike').ticks>near);plain.a.z=85;plain.w.weather='mist';
 assert.ok(channel(plain.w,plain.a,'strike').ticks>near);
 zone(w,'smoke',{x:0,z:40},35,16,f);w.weather='squall';
 assert.equal(channel(w,a,'strike').via,f.id);assert.ok(channel(w,a,'strike').ticks<near);
 w.reefs.push({x:0,z:40,r:20});assert.equal(channel(w,a,'strike').via,0);
 w.reefs=[];assert.equal(send(w,'strike',{ship:a.id}),'');
 assert.equal(w.officers.links[0].key,'echo');assert.equal(battleReport(w).links[0].count,1);
 const relay=demo(['ray','crab','choir']);Object.assign(relay.a,{x:245,z:0});Object.assign(relay.b,{x:495,z:0});
 assert.equal(channel(relay.w,relay.b,'guard').via,relay.a.id);
 defeat(relay.w,relay.a);assert.equal(channel(relay.w,relay.b,'guard').via,0);
});
test('失灯寻迹 · 追最后目击点，不追不可见的实时坐标，七秒后还原常令',()=>{
 function blind(lamp){
  const {w,f,a,b,t}=demo(['lantern',{type:'swift',relics:lamp?['lamp']:[]},'winch']);
  assert.equal(send(w,'focus',{ship:a.id,target:t.id}),'');
  const last=copy(a.watch.pending.last);
  t.x=1800;w.weather='mist';assert.equal(spotted(w,t),false);
  step(w,a.watch.pending.due);return {w,f,a,b,t,last};
 }
 assert.equal(blind(false).a.watch.tactic,'guard');
 const {w,a,t,last}=blind(true);assert.ok(a.watch.search);
 assert.equal(a.focus,0);assert.equal(a.attack,0);assert.equal(a.watch.search.x,last.x);assert.equal(a.watch.search.z,last.z);
 assert.equal(canSee(w,a,t),false);step(w,139);assert.ok(a.watch.search);tick(w);
 assert.equal(a.watch.tactic,'guard');assert.ok(!a.watch.search);
 const back=blind(true);back.t.x=110;back.t.z=42;tick(back.w);assert.equal(back.a.attack,back.t.id);assert.ok(!back.a.watch.search);
 const loss=blind(true);loss.a.relics=[];tick(loss.w);assert.equal(loss.a.watch.tactic,'guard');
});
test('收火留船 · 护卫给接舷船让出猎物，显式集火可覆盖默认纪律',()=>{
 const {w,f,a,b,t,q}=demo();
 Object.assign(t,{x:0,z:209,hull:t.s.hp*.4});q.x=1400;
 assert.equal(targetFor(w,a,1),t);
 assert.equal(order(w,[1],'board',{target:t.id}),'');tick(w);
 assert.equal(a.watch.spare,t.id);assert.equal(targetFor(w,a,1),null);
 assert.equal(send(w,'focus',{ship:a.id,target:t.id}),'');
 const due=a.watch.pending.due;w.tick=due;updateOfficers(w);
 assert.equal(a.watch.spare,0);assert.equal(targetFor(w,a,1),t);
 assert.equal(b.watch.spare,t.id);f.board=0;w.tick++;updateOfficers(w);assert.equal(b.watch.spare,0);
});
test('伤船归巢 · 重伤船靠拢救护船，接应船撤走后改随旗舰，资源不凭空增加',()=>{
 const {w,f,a,b}=demo(['kite','swift','garden']);
 const kits=a.kits;a.hull=a.s.hp*.21;tick(w);
 assert.equal(a.guide,b.id);assert.equal(a.watch.rescuedBy,b.id);assert.equal(a.kits,kits);
 b.hull=b.s.hp*.12;tick(w);assert.equal(a.guide,f.id);assert.ok(!a.watch.rescuedBy);assert.equal(b.guide,f.id);
 assert.equal(w.officers.links.find(v=>v.key==='shelter').count,1);
});
test('换哨 · 林澄或米拉的护卫快船接应伤舰，缺人、缺船或更换战术则不触发',()=>{
 for(const [type,captain,duty,expected] of [['swift','lin','guard',true],['swift','mira','guard',true],['swift','mira','rear',false],
  ['freight','lin','guard',false],['swift','maeve','guard',false]]){
  const {w,a,b,t}=demo(['kite',type,'winch'],[captain,'yan'],[duty,'strike']);
  Object.assign(b,{x:92,z:0,hull:b.s.hp*.14});tick(w);
  assert.equal(a.watch.relief===t.id,expected);
  b.hull=b.s.hp*.99;tick(w);assert.equal(a.watch.relief,0);
 }
});
test('白烟掩护 · 消耗实际烟幕，同一轮抢修不能连续触发，退离守卫距离时停止',()=>{
 const {w,f,a,b}=demo(['kite',{type:'swift',fit:[0,0,0,2]},'fog'],['remy','zhu'],['guard','guard']);
 a.x=95;a.z=0;
 const n=a.smokes+b.smokes;f.repair=10;tick(w);
 assert.equal(a.smokes+b.smokes,n-1);assert.ok(w.zones.some(z=>z.kind==='smoke'));
 step(w,8);assert.equal(a.smokes+b.smokes,n-1);
 f.repair=0;tick(w);a.z=b.z=296;f.repair=10;step(w,6);assert.equal(a.smokes+b.smokes,n-1);
});
test('船港预览 · 普通船长、开局船体、珍藏件与通用配装即可覆盖全部协作入口',()=>{
 const fleet=[vessel('garden',1),vessel('swift',2),vessel('winch',3),vessel('lantern',4),vessel('kite',5)];
 fleet[1].relics=['echo','lamp'];fleet[4].fit[3]=2;
 const keys=availableBonds(fleet,v=>v.id===2?'mira':v.id===5?'remy':'');
 assert.deepEqual(keys.sort(),Object.keys(BONDS).sort());
 assert.deepEqual(availableBonds([fleet[0]]),[]);
});

test('名册 · 每段传闻对应可走的线索，靠港后再指路。翻看立绘不改变事件与余额',()=>{
 const c=newCampaign(),before=copy(c);
 for(const [k,p] of Object.entries(CAPTAINS)){
  assert.ok(shipmateLine(k));
  const hint=captainLead(c,k);
  if(p.rare){
   assert.ok(RUMORS[k]&&hint.title);
   assert.ok(hint.action||hint.target);
  }else assert.equal(hint,null);
 }
 assert.deepEqual(copy(c),before);
 assert.equal(captainLead(c,'lin').target,'c0');
 assert.equal(captainLead(c,'aziz').target,'p5');
 for(const [id,key] of Object.entries(ELITES))assert.equal(captainLead(c,key).target,'e'+id);
 c.visited.push(1,2,3,4,5,6);assert.equal(captainLead(c,'tide').target,'p7');
 c.visited.push(7);assert.equal(captainLead(c,'tide'),null);
 launchFleet(c);assert.equal(captainLead(c,'lin'),null);
});
test('精英 · 胜利后即使没有招募也不会再刷同名船长，败退期间线索指向停泊',()=>{
 for(const won of [true,false]){
  const c=newCampaign(),spec=contact(c,2),w=createBattle(spec);
  endBattle(w,won,'测试');assert.equal(settle(c,w.outcome),'');stowDeck(c.cruise);c.cruise.underway=false;
  assert.equal(!!rivalAt(c,2),!won);
  if(!won)assert.equal(captainLead(c,'indigo').action,'wait');
  c.day=c.cruise.respite[2];
  assert.equal(captainLead(c,'indigo')?.target,won?undefined:'e2');
  assert.equal(contact(c,2).elite,won?undefined:'indigo');
 }
});
test('舰历 · 原舰与船长的真实回旗计入战报，改名、切换旗舰、调任及读档都保留原船记录',()=>{
 const c=newCampaign(),a=ship(c,2),b=ship(c,4);
 for(let i=0;i<3;i++){
  const w=createBattle(contact(c));
  assert.equal(send(w,'rear',{ship:2}),'');
  step(w,i===1?1:130);
  endBattle(w,i!==1,'演习');const q=w.outcome.log.find(s=>s.serial===a.id&&!s.team);
  assert.equal(q.officer.captain,'yan');assert.equal(q.officer.orders,i===1?0:1);
  assert.equal(settle(c,w.outcome),'');assert.ok(settle(c,w.outcome));
  stowDeck(c.cruise);c.cruise.underway=false;c.day=c.cruise.respite[0];a.name='又见雨燕';
  assert.ok(validateState(copy(c)));assert.equal(a.shipmates.yan.trips,i+1);
 }
 const old=copy(a.shipmates);assert.equal(old.yan.wins,2);assert.equal(old.yan.orders,2);
 assert.match(a.history.find(s=>s.msg.includes('手记')).msg,/严海/);
 assert.equal(assignCaptain(c,4,'yan','guard',2),'');assert.equal(roster(c,2,'flag'),'');
 assert.ok(!b.shipmates.yan);assert.deepEqual(copy(a.shipmates),old);
 const loaded=copy(c);assert.ok(validateState(loaded));assert.deepEqual(ship(loaded,2).shipmates,old);
 for(const bad of [{trips:4},{wins:5},{first:-1},{last:c.day+1},{links:['cover','cover']},{orders:-1}]){
  const x=copy(c);Object.assign(ship(x,2).shipmates.yan,bad);assert.throws(()=>validateState(x),/履历/);
 }
});
test('读档 · 开战副本须与本次出港名册、常令、舷号和分队一致，旗令序列不可倒排',()=>{
 const c=newCampaign(),s=contact(c),w=createBattle(s);
 assert.equal(send(w,'rear'),'');step(w,4);assert.equal(send(w,'resume'),'');
 c.battle.record={at:w.tick,commands:copy(w.commands)};assert.ok(validateState(copy(c)));
 // The training snapshot binds the hull serial before the watch list is read.
 const changed=copy(c);changed.battle.spec.friends[0].id=3;
 assert.throws(()=>validateState(changed),/船员履历|委任/);
 for(const edit of [
  v=>v.battle.spec.officers.posts[0].captain='',v=>v.battle.spec.officers.posts[0].tactic='rear',
  v=>v.battle.spec.friends[1].division=4,v=>v.watch.manual=true,
  v=>v.battle.record.commands.reverse(),v=>v.battle.record.commands[0].key='division',
  v=>v.battle.record.commands[0].args.ship=9,v=>v.battle.record.commands[1].tick=15
 ]){
  const x=copy(c);edit(x);assert.throws(()=>validateState(x),/委任|旗令/);
 }
});

test('白烟预判 · 烟团偏离、对方贴脸、已被标记或已有遮挡时不耗罐，下一名护卫仍能接力',()=>{
 for(const mode of ['lateral','marked','close','blocked']){
  const {w,f,a,b,t,q}=demo(['kite',{type:'swift',fit:[0,0,0,2]},'fog'],['remy','zhu'],['guard','guard']);
  Object.assign(a,{x:95,z:0});Object.assign(b,{x:0,z:142});
  t.x=310;q.x=1000;
  if(mode==='lateral'){a.x=0;a.z=140}
  if(mode==='marked')f.mark=10;
  if(mode==='close')t.x=62;
  if(mode==='blocked')zone(w,'smoke',{x:210,z:0},70,12,f);
  const n=a.smokes+b.smokes;f.repair=10;w.tick=1;updateOfficers(w);
  assert.equal(a.smokes+b.smokes,n,mode);
  assert.equal(w.officers.screened,false);assert.ok(!w.officers.links.some(l=>l.key==='smoke'));
  if(mode==='lateral'){
   b.x=95;b.z=0;w.tick=6;updateOfficers(w);
   assert.equal(a.smokes+b.smokes,n-1);assert.ok(w.officers.screened);
   assert.equal(canSee(w,t,f),false);assert.deepEqual(b.officerLog.links,['smoke']);
  }
 }
});
test('灯号 · 目标超界只保留方位，进入范围才计寻迹，始终超界则不记功',()=>{
 for(const approach of [true,false]){
  const {w,f,a,t}=demo(['gyro',{type:'swift',relics:['lamp']},'winch'],['mira','yan']);
  t.x=505;assert.equal(send(w,'focus',{ship:a.id,target:t.id}),'');
  w.tick=a.watch.pending.due;zone(w,'smoke',{x:505,z:0},89,20,t);updateOfficers(w);
  assert.equal(a.watch.search.started,false);assert.match(a.watch.station,/保留灯号/);
  assert.equal(a.path.length,0);assert.equal(w.officers.links.length,0);
  if(approach)f.x=90;
  w.tick+=5;w.officers.reform=true;updateOfficers(w);
  assert.equal(a.watch.search.started,approach);assert.equal(w.officers.links.length,+approach);
  if(approach)assert.deepEqual(a.path,[{x:505,z:0}]);
  w.tick=a.watch.search.until;updateOfficers(w);
  assert.equal(a.watch.search,null);assert.equal(a.watch.tactic,'guard');
  assert.equal(w.officers.links.length,+approach);
 }
});

test('救护旗舰 · 距离、礁石、剩余舰体同样裁决，普通撤退不计入接应',()=>{
 for(const [meters,hp,reef,valid] of [[500,1,false,false],[420.01,1,false,false],[420,1,false,true],
   [180,.30,false,false],[180,.32,false,false],[180,.33,false,true],[180,1,true,false],[180,1,false,true]]){
  const {w,f,a}=demo(['garden','kite','winch'],['sue','maeve']);
  const label=JSON.stringify({meters,hp,reef});
  Object.assign(a,{x:meters,z:0,hull:a.s.hp*.35});
  f.hull=f.s.hp*hp;
  if(reef)w.reefs.push({x:meters*.5,z:0,r:25});
  const kits=a.kits;
  tick(w);
  assert.ok(a.watch.falling,label);
  assert.equal(a.guide,f.id,label);
  assert.equal(a.watch.rescuedBy,valid?f.id:0,label);
  assert.equal(a.watch.station,valid?'靠近救护船':'撤回避险',label);
  assert.equal(a.watch.tail,!valid,label);
  assert.equal(a.officerLog.links.includes('shelter'),valid,label);
  assert.equal(w.officers.links.find(q=>q.key==='shelter')?.count||0,+valid,label);
  assert.equal(a.kits,kits,label);
 }
});
test('救护旗舰 · 驶入有效距离后接应一次，失去通道时撤回，其他救护舰仍可接替',()=>{
 const {w,f,a,b}=demo(['garden','kite','garden'],['sue','yan']);
 Object.assign(a,{x:500,z:0,hull:a.s.hp*.35});
 Object.assign(b,{x:-400,z:160});
 const count=()=>w.officers.links.find(q=>q.key==='shelter')?.count||0;
 const plan=()=>{w.tick=w.tick? w.tick+5:1;updateOfficers(w)};
 plan();assert.equal(count(),0);assert.equal(a.watch.rescuedBy,0);
 a.x=240;plan();plan();plan();assert.equal(count(),1);assert.equal(a.watch.rescuedBy,f.id);
 w.reefs.push({x:120,z:0,r:24});plan();
 assert.equal(a.watch.rescuedBy,0);assert.ok(a.watch.tail);assert.equal(count(),1);
 b.x=320;plan();plan();assert.equal(a.watch.rescuedBy,b.id);
 assert.equal(a.guide,b.id);assert.equal(count(),2);
 assert.deepEqual(a.officerLog.links,['shelter']);
});
test('救护旗舰 · 新交战采用规则 13，已在途的规则 4 至 12 战局仍按原来过程回放',()=>{
 const c=newCampaign();
 const spec=contact(c);assert.equal(spec.rules,13);assert.ok(validateState(c));
 for(const rules of [13,12,11,10,9,8,7,6,5,4]){
  spec.rules=rules;assert.ok(validateState(c));
  assert.deepEqual(replay(spec,[],31),step(createBattle(spec),31));
 }
 const {w,f,a}=demo(['garden','kite','winch'],['sue','maeve']);
 w.rules=4;Object.assign(a,{x:500,z:0,hull:a.s.hp*.35});tick(w);
 assert.equal(a.watch.rescuedBy,f.id);
 assert.equal(w.officers.links.find(q=>q.key==='shelter').count,1);
});
