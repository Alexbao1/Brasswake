import test from 'node:test';
import assert from 'node:assert/strict';
import {bellSpec,bellStatus} from '../src/game/bellBattle.js';
import {practiceSpec} from '../src/game/battleRules.js';
import {TYPES,vessel} from '../src/game/hulls.js';
import {newCampaign} from '../src/game/campaign.js';
import {BONDS} from '../src/game/bonds.js';
import {TACTICS,watchAt} from '../src/game/captains.js';
import {crewLine} from '../src/game/crewVoices.js';
import {createBattle,order,step,battleReport,replay,SCENARIOS} from '../src/sim/battle.js';
import {aceOf} from '../src/sim/ultimate.js';
import {bridgeHUD,bridgeSolution} from '../src/ui/bridge.js';
import {warHUD,drawOrders,shipBrief} from '../src/ui/helmUI.js';
import {objective} from '../src/ui/tacticalAdvice.js';
import {pointLabel} from '../src/ui/pointGuns.js';
import {watchNote,battleStatus,watchJournal} from '../src/ui/battleIntel.js';
import {reserveState,decorateSight} from '../src/ui/battleAim.js';
import {watchViews} from '../src/ui/officers.js';
import {BattleTools} from '../src/ui/battleTools.js';
import {debriefPanel} from '../src/ui/debrief.js';
import {lessonSide} from '../src/ui/navalLesson.js';

function station(spec=bellSpec()){
 const w=createBattle(spec);
 return {w,spec,a:{options:{}},leader:w.ships[0],selection:[1],targetId:w.priority,target:w.ships[w.priority-1],
  form:'wake',spacing:1,paused:true,rate:1,mode:'pilot',bridge:true};
}

function withDocument(doc,work){
 const old=globalThis.document;
 try{globalThis.document=doc;return work()}
 finally{if(old)globalThis.document=old;else delete globalThis.document}
}
function deck(d){
 const node={};
 withDocument({querySelector:s=>s==='.orderDeck'?node:null},()=>drawOrders(d));
 return node.innerHTML;
}
const visible=html=>html.replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
function named(html){
 const list=[...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)];
 assert.ok(list.length);
 for(const [,attributes,label] of list)
  assert.ok(visible(label)||/aria-label="[^"]+"/.test(attributes),attributes);
}
const plain=html=>{
 assert.doesNotMatch(html,/按住|左击移镜|点击|双击|右击|再按|请先|教学|战术提示|先给舰队|查看详情|继续演练|undefined|NaN/);
 for(const [,tip] of html.matchAll(/(?:data-tip|title)="([^"]*)"/g)){
  assert.ok(tip.trim());assert.doesNotMatch(tip,/。|按下|点击|可以|即可/);
 }
 named(html);
};

test('护卫任务 · 实时距离随满仓，暂停预览不泄露敌舰，战后取货船的实际舰体',()=>{
 const d=station(),{w}=d,[flag,cargo]=w.ships;
 assert.equal(w.bell.cargo,cargo.id);assert.notEqual(w.flag,cargo.id);
 assert.equal(objective(w),'护送满仓 · 距出口 628 米');
 flag.x+=50;assert.equal(objective(w),'护送满仓 · 距出口 628 米');
 cargo.x+=27;assert.equal(objective(w),'护送满仓 · 距出口 601 米');
 cargo.x=w.gate.x;assert.ok(bellStatus(w).saved);
 const report={...battleReport(w),name:w.name},before=structuredClone(report);
 const live=debriefPanel({...report,preview:true,reason:'返回后可继续演练'});
 assert.match(live,/我方记录/);assert.doesNotMatch(live,/敌方|破堤|敌舰|接管满仓/);
 const final=debriefPanel(report);
 const subject=final.match(/<div class="debriefSubject">(.*?)<\/div>/)?.[1];
 assert.match(subject,/满仓/);assert.doesNotMatch(subject,/六月雪/);
 assert.ok(subject.includes('舰体 '+Math.round(cargo.hull).toLocaleString('zh-CN')));
 assert.match(final,/护送满仓驶出西堤/);
 for(const html of [live,final,debriefPanel({})]){
  plain(html);assert.equal(html.split('data-act="back"').length,2);
  assert.doesNotMatch(html,/炮表仅计|每发只计|单发在|何时开炮|<p>\s*<\/p>/);
 }
 assert.deepEqual(report,before);
});

test('全舰型 · 战术面板不显示情景说明或技能长文，实装 G、J 条件与炮击键仍可读',context=>{
 let reserves=0,tipCount=0,tipMax=0;
 for(const type of TYPES){
  const d=station(practiceSpec({...SCENARIOS[0],friends:[type,'swift'],enemies:['kite','freight'],bearing:'line'}));
  const {w,leader:u}=d;w.tip='不应显示的情景说明';d.bridge=false;
  const controls=deck(d),panel=warHUD(d),ace=aceOf(u);
  for(const html of [panel,controls]){
   plain(html);assert.ok(!html.includes(w.tip));
   for(const long of [u.s.trait.combat,ace?.hint])if(long)assert.ok(!html.includes(long),type);
   for(const [,text] of html.matchAll(/data-tip="([^"]*)"/g)){
    tipCount++;tipMax=Math.max(tipMax,[...text].length);
   }
  }
  assert.match(controls,/b:fire/);assert.match(controls,/瞄准/);
  for(const key of ['Q','C','G','T','E','B'])assert.ok(controls.includes('<kbd>'+key+'</kbd>'),type);
  assert.equal(controls.includes('b:ultimate'),!!ace);
  assert.equal(controls.includes('ordHint'),false);
  if(ace){
   reserves++;
   const status=reserveState(d);
   assert.ok(status.tip&&!status.tip.includes(ace.hint));
   assert.doesNotMatch(status.tip,/，|。|等它|请|下一步/);
  }
  assert.equal(w.tick,0);assert.equal(w.commands.length,0);
 }
 context.diagnostic('舰型 '+TYPES.length+' · 有 J '+reserves+' · 战术总览与命令栏 data-tip 共 '+tipCount+' 处，最长 '+tipMax+' 字符');
});

test('三页舰况 · 响应所选船的起火和抢修，接舷数只含已辨明的可接舷敌船',()=>{
 const d=station(),{w}=d,[flag,other,,enemy]=w.ships;
 assert.match(shipBrief(d),/舰体完好/);
 flag.fire=4;other.repair=1;enemy.crew=.4;enemy.x=flag.x;enemy.z=flag.z-95;
 for(const u of w.ships.slice(4)){u.crew=.25;u.x+=3200}
 assert.match(shipBrief(d),/起火 1 艘/);assert.doesNotMatch(shipBrief(d),/抢修/);
 d.selection=[1,2];assert.match(shipBrief(d),/起火 1 艘 · 抢修 1 艘/);
 d.advice=2;assert.match(shipBrief(d),/旋翼机 ×4/);
 d.advice=3;assert.match(shipBrief(d),/可接舷 1 艘/);
 enemy.z-=3000;assert.match(shipBrief(d),/可接舷 0 艘/);
 plain(shipBrief(d));assert.equal(shipBrief({...d,leader:null}),'');
});

test('旧战和新战 · 战时望远镜显示真实倍率、暂停动作和对应的 Q 用途',()=>{
 const clock={dataset:{}};
 withDocument({getElementById:id=>id==='glassClock'?clock:null},()=>{
  for(const rules of [11,12,13]){
   const d=station({...bellSpec(),rules}),tools=new BattleTools(d);
   clock.dataset={};tools.mode='spy';tools.clock();
   assert.match(clock.innerHTML,/空格<\/kbd>继续/);
   assert.ok(clock.innerHTML.includes(rules<13?' 开火':' 瞄准'));
   d.paused=false;d.rate=.25;tools.clock();plain(clock.innerHTML);
   assert.match(clock.innerHTML,/0.25×/);assert.match(clock.innerHTML,/data-tip="暂停"/);
   tools.mode='sight';tools.clock();assert.equal(clock.innerHTML,'测位 · 暂停');
   assert.equal(d.w.commands.length,0);
  }
 });
});

test('旧旗令与海图多选 · 舷号、舰长和待传达各有位置，不泄露未辨明的敌舰',()=>{
 for(const rules of [11,12,13]){
  const friends=['kite','winch','swift'].map((k,i)=>vessel(k,40+i,'潮 · '+i));
  const posts=[41,42].map((serial,i)=>({serial,captain:i?'lin':'mira',tactic:'guard'}));
  const d=station({rules,friends,officers:{v:1,posts},enemies:['kite'],weather:'fair',setup:'meeting',reefs:[],seed:9});
  const {w,leader}=d,u=w.ships[1],enemy=w.ships[3];enemy.name='雾外暗桅';enemy.x=4000;
  assert.equal(order(w,[leader.id],'pennant',rules<12?{ship:2,tactic:'rear'}:{ships:[2,3],tactic:'rear'}),'');
  const snap=structuredClone(w),html=watchViews.signals({d});
  assert.match(html,/待传达/);assert.doesNotMatch(html,/雾外暗桅/);plain(html);
  for(const t of Object.values(TACTICS))assert.ok(!html.includes(t.desc));
  assert.match(html,rules<12?/flagDesk/:/已选 2 \/ 2/);
  if(rules>=12){
   const note=watchNote(w,u,leader);decorateSight(d,note,u,{});
   const labels=Object.values(note).join(' ');
   assert.equal(labels.split('41 号').length,2);assert.equal(labels.split('米拉').length,2);
   assert.match(note.order,/待传达.*后卫.*秒/);assert.match(note.hull,/距阵位|下个航点|艏向/);
  }
  assert.deepEqual(w,snap);
 }
});

test('舰队协作与港内任职 · 折叠条件保留判定阈值、任职和真实对白',()=>{
 const c=newCampaign(),arg={id:c.fleet[1]};
 const card=watchViews.officers({c},arg),bonds=watchViews.bonds({c});
 named(card);named(bonds);
 assert.match(card,/crew:book:/);assert.match(card,/crew:mode/);
 assert.match(card,/折返/);assert.match(card,/避险/);assert.match(card,/认旗/);
 const quote=crewLine(watchAt(c,arg.id).captain,'port');
 assert.ok(quote&&card.includes(quote));
 const total=Object.keys(BONDS).length;
 assert.equal(bonds.split('<details>').length,total+1);
 for(const q of Object.values(BONDS)){
  assert.ok(bonds.includes(q.name));assert.ok(!bonds.includes(q.hint));assert.ok(!bonds.includes(q.text));
 }
 assert.match(bonds,/360 米/);assert.match(bonds,/7 秒/);assert.match(bonds,/32%/);
 assert.match(bonds,/双向遮挡/);assert.match(bonds,/在途炮弹仍有风险/);
});

test('信号、撤离与点射失败 · 不改变原记录、带点舰名或等待代价',()=>{
 const d=station(),{w}=d,u=w.ships[1];u.name='试舰 · 二';
 assert.equal(battleStatus(w,u.name+' · 请选择另一艘友舰'),u.name+' · 需其他友舰');
 assert.equal(battleStatus(w,u.name+' · 舰技未执行，起降甲板正忙，等机群离架或落稳'),u.name+' · 舰技失败 · 起降甲板正忙');
 assert.equal(battleStatus(w,'岛礁侵入放飞通道，转向或驶离后再放飞'),'放飞通道受阻 · 岛礁');
 assert.equal(pointLabel({point:{x:50,z:25},error:'请瞄准左舷的海面'}),'限左舷');
 assert.equal(pointLabel({point:{x:50,z:25},error:'友舰挡住炮线'}),'友舰挡住炮线');
 assert.equal(order(w,[],'retreat'),'');
 const raw=structuredClone(w.journal);
 assert.match(watchJournal(w).at(-1).message,/脱离须持续 5 秒/);
 assert.deepEqual(w.journal,raw);
 w.withdrawal.reason='recall';assert.equal(objective(w),'撤离 · 追击舰未归队');
 w.withdrawal.reason='rally';w.withdrawal.stragglers=2;assert.match(objective(w),/待归队 2 艘/);
});

test('实战 G、J 与复盘 · 限制可见，读数不代发，重放保持舰技总数',()=>{
 const spec=bellSpec(),d=station(spec),{w,leader}=d;
 const start=reserveState(d);assert.match(start.tip,/180–820 米/);
 assert.match(start.tip,/友舰误伤风险/);assert.equal(w.commands.length,0);
 assert.equal(order(w,[leader.id],'skill',{target:4}),'');
 assert.equal(reserveState(d).error,'起降甲板正忙');
 step(w,80);
 assert.equal(order(w,[leader.id],'ultimate',{target:4}),'');
 assert.equal(leader.score.casts,2);
 const report=battleReport(w),image=debriefPanel({...report,preview:true});
 assert.equal(report.log[0].casts,2);assert.match(image,/六月雪 · 舰技共 2 次/);
 assert.equal(reserveState(d).used,true);
 assert.deepEqual(battleReport(replay(spec,w.commands,w.tick)),report);
});

test('首次接敌 · 侧栏显示一组键名和真实状态，取消、预览和淡幕不执行命令',()=>{
 const d=station(),{w,leader:u,target:t}=d;
 const snap=structuredClone(w),box={dataset:{},replaceChildren(){this.innerHTML=''}};
 const root={classList:{toggle(){}},querySelector:s=>s==='#battleLesson'?box:
  s==='.lessonSpot'?null:{classList:{add(){}}}};
 const shot=bridgeSolution(w,u,t,t),bank=shot.ready[0];
 assert.ok(bank);const aim={from:u.id,to:t.id,side:bank.side};
 const lesson={action:'fire',label:'瞄准',key:'Q',text:'左舷 '+bank.count+' 门',aim};
 lessonSide(root,lesson,d);plain(box.innerHTML);
 assert.equal(box.innerHTML.split('<kbd>').length,2);assert.equal(d.lessonAim,aim);
 assert.match(box.innerHTML,/aria-label="关闭本场引导"/);
 assert.match(bridgeHUD(d),/data-act="b:play"/);
 lessonSide(root,null,d);assert.ok(box.hidden);assert.equal(box.innerHTML,'');assert.equal(d.lessonAim,null);
 assert.deepEqual(w,snap);
});
