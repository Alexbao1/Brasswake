import test from 'node:test';
import assert from 'node:assert/strict';
import {modalBody} from '../src/ui/modal.js';
import {createBattle,battleReport,order,step,replay} from '../src/sim/battle.js';
import {BATTLE_RULES} from '../src/game/battleRules.js';
import {typeName} from '../src/game/shipNames.js';
import {commandName,helmKeys} from '../src/game/propulsion.js';
import {helmLabels,bridgeCue,bridgeAlarm} from '../src/ui/bridgeOrders.js';
import {lessonStep} from '../src/ui/navalLesson.js';
import {handGoal} from '../src/sim/navalHelm.js';
import {vessel} from '../src/game/hulls.js';
import {captainOf} from '../src/game/captains.js';
import {spotted,zone,journal} from '../src/sim/world.js';
import {device} from '../src/sim/devices.js';
import {intelLevel,located} from '../src/sim/battleIntel.js';
import {contactName,contactRange,contactPoint,watchNote,publicMessage,watchJournal} from '../src/ui/battleIntel.js';
import {lookoutPlace} from '../src/ui/battleWatch.js';
import {focusContent} from '../src/ui/helmUI.js';
import {bridgeSolution,bridgeHUD} from '../src/ui/bridge.js';
import {watchViews} from '../src/ui/officers.js';
import {debriefPanel} from '../src/ui/debrief.js';
import {objective} from '../src/ui/tacticalAdvice.js';

const secret='密令<潜鲨>',spare='深处未发现';
function stage(d=300,options={}){
 const idle={x:0,z:0,h:0,hold:true,holdHeading:0,speed:0,throttle:0,path:[],auto:false,guide:0,fireAtWill:false};
 const spec={id:'training',name:'瞭望值班',rules:BATTLE_RULES,wind:0,weather:'fair',reefs:[],seed:17287,
  friends:[vessel('swift',1,'白鹭'),vessel('kite',4,'拾潮')],enemies:[vessel('manta',19,secret),vessel('freight',23,spare)],
  officers:{v:1,posts:[{serial:4,captain:'maeve',tactic:'guard'}]},
  deployment:[{...idle},{...idle,z:225},{...idle,x:d},{...idle,x:1220,z:980}],...options};
 const w=createBattle(structuredClone(spec)),[u,b,t,e]=w.ships;
 return {w,u,b,t,e,spec};
}

test('战斗瞭望 · 晴天、雾、雨、暮色逐级辨认，侧翼目视共享，不改变射击判定',()=>{
 for(const [weather,distances] of [['fair',[375,635,1195,1225]],['mist',[175,270,318,333]],
    ['squall',[260,410,480,489]],['dusk',[299,462,542,550]]]){
  for(const [i,x] of distances.entries()){
   const {w,b,t}=stage(x,{weather});
   const level=['identified','class','silhouette','unknown'][i],before=structuredClone(w);
   assert.equal(intelLevel(w,t),level,weather+' '+x);
   assert.equal(located(level),i<2);
   assert.equal(spotted(w,t),i<3);
   assert.deepEqual(w,before);
   Object.assign(b,{x:x-79,z:23});
   assert.equal(intelLevel(w,t),'identified');
   b.disabled=true;
   assert.equal(intelLevel(w,t),level);
  }
 }
});
test('战斗瞭望 · 岛礁、烟幕、潜航与近距离，标记和炮闪至多给出舰影',()=>{
 const {w,b,u,t}=stage(292);
 b.disabled=true;
 const q={x:133,z:0,r:29};w.reefs=[q];
 assert.equal(intelLevel(w,t),'unknown');
 t.flash=1;assert.ok(spotted(w,t));assert.equal(intelLevel(w,t),'silhouette');
 t.flash=0;t.mark=3;assert.equal(intelLevel(w,t),'silhouette');
 w.reefs=[];const smoke=zone(w,'smoke',q,67,5,u);
 assert.ok(spotted(w,t));assert.equal(intelLevel(w,t),'silhouette');
 t.mark=0;assert.equal(intelLevel(w,t),'unknown');
 smoke.x=43;t.x=64;assert.equal(intelLevel(w,t),'identified');
 t.device='diver';t.deployment=1;t.flash=2;t.mark=2;
 assert.equal(intelLevel(w,t),'unknown');assert.equal(spotted(w,t),false);
 t.x=269;t.disabled=true;t.flash=t.mark=0;
 assert.equal(intelLevel(w,t),'unknown');
 smoke.life=0;assert.equal(intelLevel(w,t),'unknown');
 t.deployment=0;assert.equal(intelLevel(w,t),'identified');
});
test('战斗瞭望 · 远处船影不含舰名、炮位、舰型、血量或精确坐标，战术卡和旗令遵循同一目视',()=>{
 for(const rules of [11,12])for(const [x,level] of [[1215,'unknown'],[733,'silhouette'],[467,'class'],[229,'identified']]){
  const {w,u,t,e}=stage(x,{rules});w.goal='capture';t.hull=t.s.hp*.42317;t.fire=3;t.crew=.7812;
  t.spirit=.2678;t.parts[1]=.125;
  const prior=structuredClone(w),note=watchNote(w,t,u),label=contactName(w,t);
  const pos=contactPoint(t,level),range=contactRange(w,u,t),focus=focusContent(w,u,t);
  const signals=watchViews.signals({d:{w,targetId:t.id}}),line=bridgeSolution(w,u,t,t);
  const content=[JSON.stringify(note),range,focus,signals,objective(w),line.response,line.advice.text,line.mount.status].join(' ');
  assert.equal(line.level,level);assert.equal(!!line.target,level!=='unknown');
  assert.ok(!content.includes(e.name));
  assert.doesNotMatch(JSON.stringify(note)+focus,/42%|42\.3|78%|26\.7|后炮廊|水手数|配装/);
  assert.doesNotMatch(focus+signals,/密令<潜鲨>/);
  if(level!=='identified'){
   assert.doesNotMatch(content,/密令|潜鲨|浅水重炮舰|瞄准中|敌艏炮/);
   assert.ok(!content.includes(String(x)+' 米'));
  }
  if(level==='unknown'){
   assert.equal(note,null);assert.equal(pos,null);assert.equal(range+focus,'');
   assert.equal(label,'未发现');assert.doesNotMatch(signals,/pennant:enemy|pennant:aim:3\b|plotShip hostile/);
  }else{
   assert.match(signals,rules===11?/pennant:enemy:3/:/plotShip hostile" data-act="pennant:aim:3"/);assert.equal(note.level,level);
   assert.match(focus,new RegExp('data-level="'+level+'"'));
   if(level==='silhouette'){
    assert.deepEqual(pos,{x:720,z:0});
    assert.deepEqual(pos,contactPoint({...t,x:x+4,z:-5},level));
    assert.doesNotMatch(content,/蝠鲼|船体重创|起火|manta|733 米/);
    assert.match(range,/约在正前方/);assert.match(label,/型舰影/);
    assert.equal(contactRange(w,{...u,h:Math.PI/2},t),'约在左舷');
    assert.equal(contactRange(w,{...u,h:-Math.PI/2},t),'约在右舷');
   }else{
    assert.match(content,/蝠鲼型/);assert.match(note.hull,/重创.*起火/);
    if(level==='identified'){
     assert.match(focus,/密令&lt;潜鲨&gt;/);assert.match(signals,/密令&lt;潜鲨&gt;/);
     assert.equal(note.title,t.name);
    }else{assert.equal(label,typeName(t));assert.equal(range,'约 450 米')}
   }
  }
  assert.deepEqual(w,prior);
 }
});
test('战斗瞭望 · 友舰显示舷号、船名、船型、船长、当前命令和真实舰况',()=>{
 const {w,u,b}=stage();b.hull=b.s.hp*.625;b.fire=1;
 const note=watchNote(w,b,u);
 assert.equal(note.title,'4 号 · 拾潮');assert.ok(note.ally);
 assert.equal(note.line,typeName(b)+' · '+captainOf('maeve').name);
 assert.match(note.order,/护卫/);assert.match(note.hull,/63%.*起火/);
 assert.match(watchNote(w,u,u).line,/你/);
 assert.equal(order(w,[1],'pennant',{ship:2,tactic:'rear'}),'');
 assert.match(watchNote(w,b,u).order,/在途/);
 b.watch.falling=true;assert.match(watchNote(w,b,u).order,/撤回避险/);
});
test('战后实船画 · 友军按战局身份或舰籍取图，敌舰同型同号也不能串图，旧报告可回退',()=>{
 const sail=(type,id,name)=>({...vessel(type,id,name),drivetrain:'sail'});
 const friends=[sail('kite',1,'青鸟'),sail('swift',4,'拾潮')];
 const {w}=stage(300,{friends,enemies:[sail('swift',4,secret),sail('kite',1,spare)]});
 const report={...battleReport(w),name:'归航',income:0,steel:0,cores:0};
 assert.equal(report.log[1].id,2);assert.equal(report.log[1].serial,4);
 const c={ships:[sail('swift',2,'错号'),...friends]},before=structuredClone({c,w,report});
 const show=(q,kind='report',d={w})=>modalBody({c,d,modal:{kind,arg:q}});
 for(const body of [show(report),show(report,'oldReport',null)]){
  const rows=body.split('resultGrid resultLine ').slice(1);
  assert.equal(rows.length,4);
  assert.match(rows[0],/data-print="kite-sail-/);
  assert.match(rows[1],/data-print="swift-sail-/);
  for(const row of rows.slice(0,2))assert.match(row,/src="data:image\/svg\+xml,/);
  for(const row of rows.slice(2))assert.doesNotMatch(row,/data-print|src="data:image/);
 }
 const drill={...report,preview:true,income:undefined};
 assert.doesNotMatch(show(drill),/密令|深处未发现|isEnemy/);
 assert.doesNotMatch(show(drill,'oldReport'),/data-print|src="data:image/);
 assert.doesNotMatch(show(drill,'report',null),/data-print|src="data:image/);
 assert.deepEqual({c,w,report},before);
 c.ships[c.ships.length-1]=sail('kite',4,'错型');
 assert.doesNotMatch(show(report,'oldReport'),/data-print="swift/);
 assert.match(show(report),/data-print="swift-sail-/);
});
test('六种动力 · 舵令、手动航行和悬停采用实舰叫法，松动力不会立刻停稳',()=>{
 for(const [drive,type] of [['sail','swift'],['paddle','swift'],['twin','kite'],['screw','winch'],['living','dawn'],['vector','gyro']]){
  const v=vessel(type,1);if(drive==='sail')v.drivetrain='sail';
  const {w,u}=stage(300,{friends:[v,vessel('freight',4)],officers:null});
  assert.equal(u.s.drive,drive);
  const {more,less,stop}=helmKeys(drive);
  assert.deepEqual(helmLabels(w,u),{more,less,stop,up:more,down:less,neutral:stop,rudder:'转舵'});
  for(const gear of drive==='sail'?[0,1,2,3]:[-1,0,1,2,3]){
   assert.equal(order(w,[1],'gear',{value:gear}),'');
   assert.equal(handGoal(w,u).intent,commandName(drive,gear));
   const label=watchNote(w,u,u).order;
   assert.ok(label.includes(commandName(drive,gear)),label);
  }
  u.speed=3;assert.equal(order(w,[1],'gear',{value:0}),'');
  assert.equal(watchNote(w,u,u).order,commandName(drive,0)+' · 滑行中');
  assert.equal(u.speed,3);
 }
});
test('战斗瞭望 · 失去目击撤回整条泄密日志、精英肖像和武器提示，复现后不改原日志',()=>{
 const {w,u,t,spec}=stage(271,{elite:'lin',goal:'flag'});
 journal(w,'「'+t.name+'」正在逼近',1,t.id);journal(w,'「'+u.name+'」击中「'+t.name+'」',0,u.id);
 const initial=structuredClone(w.journal),brand=()=>bridgeHUD({w,a:{options:{}},spec,leader:u});
 assert.match(brand(),/林澄/);assert.match(JSON.stringify(watchJournal(w)),/密令/);
 t.x=540;
 assert.doesNotMatch(brand()+objective(w),/林澄|密令|eliteEncounter/);
 assert.match(publicMessage(w,'被「'+t.name+'」阻挡'),/蝠鲼型/);
 assert.doesNotMatch(JSON.stringify(watchJournal(w)),/林澄|密令/);
 t.x=1250;
 assert.doesNotMatch(JSON.stringify(watchJournal(w)),/正在逼近|击中|密令/);
 assert.equal(publicMessage(w,'被「'+t.name+'」阻挡'),'被不明障碍阻挡');
 for(const line of ['换哨，接防 '+t.name,'换哨 · 接防 '+t.name,'拾潮 对 '+t.name+' 停止选射']){
  assert.doesNotMatch(publicMessage(w,line),/林澄|密令|潜鲨/);
 }
 t.x=271;assert.match(JSON.stringify(watchJournal(w)),/林澄/);
 assert.deepEqual(initial,w.journal);
});
test('战斗瞭望 · 战时查看演练战报只列己方，战后可复盘双方，实际记录不被篡改',()=>{
 const {w,u,t}=stage(291,{goal:'flag'});
 t.h=Math.PI;t.holdHeading=Math.PI;
 assert.equal(device(w,t,u),'');
 step(w,45);
 const raw=battleReport(w),before=structuredClone(raw),query=preview=>({...raw,preview,name:'瞭望演练'}),
  show=preview=>modalBody({modal:{kind:'oldReport',arg:query(preview)}})+debriefPanel(query(preview));
 assert.ok(raw.debrief.enemyBow.shots>0);
 const preview=show(true);
 assert.match(preview,/我方记录/);assert.match(preview,/白鹭/);
 assert.doesNotMatch(preview,/深处未发现|密令|敌方舰艏炮|蝠鲼|潜鲨/);
 assert.match(show(false),/密令/);assert.match(show(false),/敌方舰艏炮/);
 assert.deepEqual(raw,before);assert.equal(w.outcome,null);
});
test('战斗瞭望 · 开火间隙才建议首战旗令，已下令、危险、无目击或普通对局不提示',()=>{
 const {w,u,t,e}=stage(295);
 e.x=500;e.z=337;
 Object.assign(w,{scenarioId:'patrol',contact:'lesson',time:3});
 const hint=(locked=t)=>{
  const s=bridgeSolution(w,u,locked,t),alarm=bridgeAlarm(u,w);
  return lessonStep({w,leader:u},s,bridgeCue({tick:w.tick,device:u.device},s,alarm),alarm)?.key||'';
 };
 assert.doesNotMatch(hint(),/Tab/);
 u.score.shots=1;
 assert.equal(hint(),'Tab');assert.equal(hint(null),'Tab');
 u.fire=2;assert.doesNotMatch(hint(),/Tab/);u.fire=0;
 w.contact='approach';assert.doesNotMatch(hint(),/Tab/);
 w.contact='lesson';t.x=780;assert.doesNotMatch(hint(),/Tab/);t.x=295;
 e.x=1250;assert.doesNotMatch(hint(),/Tab/);e.x=500;
 assert.equal(order(w,[u.id],'pennant',{ship:2,tactic:'focus',target:t.id}),'');
 assert.doesNotMatch(hint(),/Tab/);
});
test('战斗瞭望 · 视口边缘避开紧急操舵区与鼠标，空间不足宁可收起',()=>{
 for(const [width,height] of [[1024,768],[1280,720],[1920,1080],[2560,1080]]){
  for(const [x,y] of [[5,5],[width-5,height-5],[width*.5,height*.5],[width-5,15],[5,height-9]]){
   const control={x:width*.5,y:height-57,w:661,h:108};
   const q=lookoutPlace({x,y},width,height,[control]);assert.ok(q);
   assert.ok(q.x-q.w/2>=0&&q.x+q.w/2<=width&&q.y-q.h/2>=0&&q.y+q.h/2<=height);
   for(const t of [control,{x,y,w:28,h:32}])assert.ok(Math.abs(t.x-q.x)>=(t.w+q.w)*.5||Math.abs(t.y-q.y)>=(t.h+q.h)*.5);
  }
  assert.equal(lookoutPlace({x:500,y:335},width,height,[{x:width*.5,y:height*.5,w:width,h:height}]),undefined);
 }
});
test('战斗瞭望 · 规则 3–7 读档重放与无观测战局逐字段一致',()=>{
 for(const rules of [3,4,5,6,7]){
  const {w,u,t,spec}=stage(265,{rules,officers:null});
  assert.equal(order(w,[u.id],'focus',{target:t.id}),'');
  assert.equal(order(w,[u.id],'auto',{value:true}),'');
  for(let i=0;i<80;i++){
   step(w,4);
   for(const ship of w.ships)watchNote(w,ship,u);
   focusContent(w,u,t);watchJournal(w);bridgeSolution(w,u,t,t);
  }
  assert.deepEqual(w,replay(spec,w.commands,w.tick));
 }
});

test('规则 12 · 未目视目标不得用编号强行开炮或发动舰技，僚舰只接受旗令',()=>{
 const {w,u,b,t}=stage(1215,{rules:12});
 const before=structuredClone(w);
 assert.match(order(w,[u.id],'fire',{target:t.id,trim:0}),/视野/);
 assert.match(order(w,[u.id],'skill',{target:t.id}),/失去目击/);
 for(const key of ['fire','skill'])assert.match(order(w,[b.id],key,{target:t.id}),/分队旗令/);
 assert.deepEqual(w,before);
});
