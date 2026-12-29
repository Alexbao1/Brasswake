import test from 'node:test';
import assert from 'node:assert/strict';
import {vessel} from '../src/game/hulls.js';
import {createBattle,order,tick,step} from '../src/sim/battle.js';
import {spotted} from '../src/sim/world.js';
import {updateOfficers} from '../src/sim/officers.js';
import {battleLink} from '../src/ui/bondNotes.js';
import {watchViews} from '../src/ui/officers.js';
import {boardAction} from '../src/ui/signalBoard.js';

function trial(types=['garden','swift','kite'],names=['mira','sue'],rules=12){
 const friends=types.map((k,i)=>vessel(k,i+1));
 const posts=names.map((captain,i)=>({captain,tactic:i?'strike':'guard',serial:i+2}));
 const w=createBattle({rules,friends,officers:{v:1,posts},enemies:['swift','freight'],weather:'fair',setup:'meeting',reefs:[],seed:89});
 for(const [i,u] of w.ships.entries()){
  const [x,z]=[[0,0],[0,85],[-60,-70],[250,0],[375,0]][i];
  Object.assign(u,{x,z,speed:0,path:[],h:u.team?Math.PI:0,trail:[{x,z,d:0,h:u.h}]});
 }
 const [f,a,b,t,q]=w.ships;
 const view=key=>battleLink(key,w,[f,a,b]);
 const html=()=>watchViews.bonds({d:{w}});
 return {w,f,a,b,t,q,view,html};
}
test('展开协作 · 伤船、救护船和最后一次行动真实对应，浏览不推进时钟和计数',()=>{
 const {w,f,a,view,html}=trial();
 a.name='追风<1>';a.hull=.2*a.s.hp;tick(w);
 const snap=structuredClone(w);
 assert.match(view('shelter').now,/追风<1> 正靠近救护船/);
 assert.equal(view('shelter').last,'上次 · 0:00.05　追风<1>');
 for(let i=0;i<4;i++){
  const s=html();
  assert.equal(s.match(/class="bondNow"/g).length,6);
  assert.equal(s.match(/class="bondLast"/g).length,1);
  assert.ok(s.includes('追风&lt;1&gt;'));assert.ok(!s.includes('追风<1>'));
 }
 assert.deepEqual(w,snap);
 f.hull=.26*f.s.hp;w.tick+=5;updateOfficers(w);
 assert.match(view('shelter').now,/撤回避险.*26\.0%.*32%/);
 assert.equal(view('shelter').last,'上次 · 0:00.05　追风<1>');
 assert.equal(w.officers.links.find(l=>l.key==='shelter').count,1);
});
test('展开协作 · 传声取当前路径，已发旗令在途仍用原路线，收旗后反映新位置',()=>{
 const {w,a,view}=trial();
 a.relics=['echo'];
 assert.match(view('echo').now,/可以走声路/);
 assert.equal(order(w,[1],'pennant',{ship:a.id,tactic:'rear'}),'');
 const due=a.watch.pending.due;a.x=-470;
 assert.match(view('echo').now,/等候回声传令/);
 w.tick=due;updateOfficers(w);
 assert.match(view('echo').now,/旗语/);
 assert.ok(view('echo').last.includes(a.name));
});
test('展开协作 · 灯号只报倒计时，改变视野外敌舰名字、航向和位置不改变面板',()=>{
 const {w,a,t,view,html}=trial(['lantern','swift','kite']);
 a.relics=['lamp'];
 assert.equal(order(w,[1],'pennant',{ship:a.id,tactic:'focus',target:t.id}),'');
 w.tick=a.watch.pending.due;updateOfficers(w);
 assert.match(view('light').now,/集火/);
 t.x=1750;w.weather='mist';w.tick++;updateOfficers(w);
 assert.ok(!spotted(w,t));assert.match(view('light').now,/灯号还剩 7.0 秒/);
 const onlyKnown=html();
 t.name='暗礁另一端';t.x=1802;t.h=1.8766;t.z=426;
 assert.equal(html(),onlyKnown);
 w.tick+=121;updateOfficers(w);assert.match(view('light').now,/1.0 秒/);
 w.tick+=19;updateOfficers(w);assert.match(view('light').now,/暂无僚舰/);
});
test('展开协作 · 换哨、接舷避射和护卫投烟分别显示生效中的行动与已发生的记录',()=>{
 const {w,b,view}=trial();
 Object.assign(b,{x:92,z:0,hull:b.s.hp*.14});tick(w);
 assert.match(view('cover').now,/接防伤船/);
 assert.ok(view('cover').last);
 const crew=trial(['kite','swift','winch']);
 Object.assign(crew.t,{x:0,z:209,hull:crew.t.s.hp*.4});crew.q.x=1400;
 assert.equal(order(crew.w,[1],'board',{target:crew.t.id}),'');tick(crew.w);
 assert.match(crew.view('prize').now,/避开接舷目标/);assert.ok(crew.view('prize').last);
 const s=trial(['kite','fog','winch'],['zhu','sue']);
 Object.assign(s.a,{x:95,z:0});
 assert.match(s.view('smoke').now,/没有抢修/);
 s.f.repair=10;tick(s.w);
 assert.match(s.view('smoke').now,/已经投烟/);
 const log=s.view('smoke').last;assert.ok(log);
 step(s.w,5);assert.equal(s.view('smoke').last,log);
});

test('单舰旗令 · 标明港口舷号和在任船长，战斗编号只用于选择与下令',()=>{
 const {w,a,b}=trial(undefined,undefined,11);
 a.serial=47;b.serial=91;a.name='观测舰<&>47';b.name='观测舰<&>91';
 const save=structuredClone(w);
 const html=watchViews.signals({d:{w}},a.id);
 assert.match(html,/class="signalRecipient">47 号 · 米拉<\/b>/);
 assert.match(html,/class="dutyName signalVessel" title="观测舰&lt;&amp;&gt;47"/);
 assert.ok(!html.includes('观测舰<&>'));
 assert.equal(html.match(/aria-current="true"/g).length,1);
 assert.equal(html.match(/data-reveal=/g).length,1);
 assert.match(html,new RegExp('data-act="pennant:ship:'+a.id+'"[^>]+aria-current="true"'));
 const second=watchViews.signals({d:{w}},{ship:b.id,enemy:4});
 assert.match(second,/class="signalRecipient">91 号 · 苏姨<\/b>/);
 assert.deepEqual(w,save);
});
test('分队旗令 · 切回群发或选中已失能舰时，去掉上一个人的收令标记',()=>{
 const {w,a,b}=trial(undefined,undefined,11);
 a.division=b.division=2;
 for(const arg of [undefined,{division:2}]){
  const out=watchViews.signals({d:{w}},arg);
  assert.doesNotMatch(out,/class="signalRecipient"|aria-current/);
  assert.match(out,/class="signalRecipientCount">2 艘/);
  assert.equal(out.match(/dutyRow on/g).length,2);
  assert.equal(out.match(/data-reveal=/g)?.length||0,arg?1:0);
 }
 a.disabled=true;
 const remaining=watchViews.signals({d:{w}},{division:2});
 assert.match(remaining,/第 2 分队 · <b class="signalRecipientCount">1 艘/);
 const missing=watchViews.signals({d:{w}},{ship:a.id});
 assert.doesNotMatch(missing,/signalRecipient|aria-current|data-reveal|dutyRow on/);
 assert.match(missing,/无可收令的僚舰/);
});

test('规则 12 · 船号与战斗 id 分离，多选、清空、失能和舰技限权',()=>{
 const {w,a,b,f,t}=trial(['garden','manta','heron']);
 a.serial=47;b.serial=91;a.name='观测舰<&>47';b.name='观测舰<&>91';
 const app={d:{w},modal:{arg:{}},storeScroll(){},renderModal(){},say(){assert.fail('有效旗令不应被拦截')}};
 const draw=()=>watchViews.signals(app,app.modal.arg);
 const click=(verb,x,y)=>boardAction(app,verb,x,y,args=>{
  assert.deepEqual(args,{ships:[a.id,b.id],tactic:'device',target:t.id});
  assert.equal(order(w,[f.id],'pennant',args),'');
 });
 const before=structuredClone(w);
 click('pick',a.id);
 assert.match(draw(),/已选 1 \/ 2/);
 assert.match(draw(),/✓ 2　观测舰&lt;&amp;&gt;47/);
 assert.doesNotMatch(draw(),/观测舰<&>|pennant:pick:47/);
 click('pick',b.id);assert.match(draw(),/已选 2 \/ 2/);
 assert.match(draw(),/data-act="pennant:send:device:0"[^>]*disabled/);
 click('aim',t.id);
 assert.match(draw(),/data-act="pennant:send:device:4"[^>]*>/);
 assert.doesNotMatch(draw(),/data-act="pennant:send:device:4"[^>]*disabled/);
 assert.deepEqual(w,before);
 click('send','device',t.id);
 for(const u of [a,b]){
  assert.equal(u.watch.pendingDevice.target,t.id);
  assert.ok(u.watch.pendingDevice.due>w.tick);
 }
 assert.match(draw(),/待传达/);
 click('clear');assert.match(draw(),/已选 0 \/ 2/);
 click('group',0);assert.match(draw(),/已选 2 \/ 2/);
 a.disabled=true;
 assert.match(draw(),/已选 1 \/ 1/);
 assert.doesNotMatch(draw(),/pennant:pick:2"|观测舰&lt;&amp;&gt;47/);
 app.modal.arg={ship:a.id};assert.match(draw(),/已选 0 \/ 1/);
 assert.match(draw(),/请先选僚舰/);
});
