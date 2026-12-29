import test from 'node:test';
import assert from 'node:assert/strict';
import {berths} from '../src/game/archipelago.js';
import {Convoy} from '../src/game/voyage.js';
import {logSight} from '../src/game/reckoning.js';
import {useBattleSight} from '../src/game/battleNavigation.js';
import {paperPoint,markSlip,mile} from '../src/game/openingPassage.js';
import {paperLog,paperPointOf,canDelegate,traverseReading,markOrigin,sheetOrigin,sheetSource,
 gridCross,gridOffset,plotCell,sightReceipt,sightReceiptText,copyPaperOrigin} from '../src/game/paperLog.js';
import {plotSpace,seaMap,printedPort,drawMap} from '../src/ui/seaChart.js';
import {passagePaper} from '../src/ui/routeLetter.js';
import {logView} from '../src/ui/logGrid.js';
import {cruise,openDesk} from '../qa/world/plot19/desk.mjs';

const cell=(e,n,p=berths[0])=>({x:p.x+e*plotCell,z:p.z-n*plotCell});
const receipt=(n,p={x:1186,z:552})=>logSight(n,p,{kind:'sun',precision:67,reading:34.8});
const open=(t,c)=>{const desk=openDesk(c);t.after(()=>desk.close());return desk};
const texts=page=>page.ink.filter(q=>q[0]==='fillText').map(q=>q[1]);
const logPage=(c,readOnly=false)=>seaMap(c,'course',true,false,null,true,null,false,readOnly);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);

test('未测、实测和过岸标后，只显示相对本港的整格与误差，不偷读船、推算坐标或真偏差',()=>{
 const c=cruise(),n=c.cruise;
 assert.equal(plotCell,mile/20);
 assert.equal(sightReceipt(n),null);
 assert.equal(sightReceiptText(n),'');
 assert.equal(sheetOrigin(n),berths[0]);
 const fix=receipt(n);
 assert.deepEqual(sightReceipt(n),{base:'白鲸湾',east:13,north:-6,precision:140,combat:false});
 assert.match(sightReceiptText(n),/白鲸湾外锚地.*东13 格.*南6 格.*140 米/);
 assert.deepEqual(sightReceipt(n,{...fix,paper:{x:1201,z:556},error:7654}),sightReceipt(n));
 Object.assign(n.plot,{x:55003,z:-33224,fixX:15433,fixZ:7058,at:300});
 n.time=400;n.lastFix.error=3888;
 const fail=()=>assert.fail('纸面读取了后台坐标');
 for(const k of ['x','z','fixX','fixZ'])Object.defineProperty(n.plot,k,{get:fail});
 Object.defineProperty(n,'fleet',{get:fail});
 assert.equal(sheetOrigin(n),berths[0]);
 assert.deepEqual(paperPointOf(n),{x:0,z:0});
 assert.deepEqual(paperLog(n).center,{x:0,z:0});
 assert.equal(traverseReading(n),'');
 assert.doesNotMatch(logPage(c),/3888|55003|15433|1186|552|旧货单|29\.5|推算处/);
 n.lastFix={at:n.plot.at,kind:'moon',precision:77};
 assert.equal(sightReceipt(n),null);
 assert.equal(sightReceipt(n,{paper:{x:NaN,z:1}}),null);
 assert.equal(sightReceipt(n,{paper:{x:1e12,z:1e12}}),null);
});

test('八港换零点，正负方向、半格舍入、同港新航次及跨档隔离',()=>{
 const c=cruise(),n=c.cruise;
 for(const base of berths){
  n.home=base.id;n.custom={};n.lastFix=null;
  assert.equal(sheetOrigin(n),base);
  assert.deepEqual(gridOffset(n,cell(-.5,.5,base)),{east:-1,north:1});
  assert.deepEqual(gridOffset(n,cell(.5,-.5,base)),{east:1,north:-1});
  assert.deepEqual(gridOffset(n,cell(.499,-.499,base)),{east:0,north:0});
  for(const [east,north] of [[4,-7],[-6,10],[0,0],[8,11],[-9,-10]]){
   const p=cell(east,north,base);
   assert.deepEqual(gridOffset(n,p),{east,north});
   const fix=receipt(n,{x:p.x+20,z:p.z-38});
   assert.deepEqual(sightReceipt(n,fix),{base:base.name,east,north,precision:140,combat:false});
   assert.equal(sheetOrigin(n),base);
   assert.deepEqual(markOrigin(n,p),p);
   assert.equal(sheetSource(n),'手标纸位');
   assert.equal(markOrigin(n,null),base);
  }
  markOrigin(n,cell(5,8,base));
  const copy=structuredClone(n);
  assert.equal(sheetOrigin(copy),base);
  assert.deepEqual(sightReceipt(copy),sightReceipt(n));
  n.custom={};n.fronts=[];n.lastFix=null;
  assert.equal(sheetOrigin(n),base);
 }
});

test('首次日志不夹旧单，也不从任务、甲板或最后实测预选目标和图心',t=>{
 const c=cruise(),n=c.cruise,d=open(t,c);
 assert.match(logPage(c),/<div class="slipZero">无读数<\/div>/);
 const first=d.open();
 assert.equal(first.page._ink,null);
 assert.equal(first.page.invoicePin,null);
 assert.equal(first.page._paper.span,3*mile);
 const q={...first.page._paper};
 n.collected.push(0);n.receipt=true;n.respite[0]=4;n.won=[0];
 n.passage.pin=paperPoint(29.5,19);
 n.route='p1';n.mark={x:14500,z:11200};
 receipt(n,cell(360,150));
 for(const html of [passagePaper(n,{oldNote:true}),logPage(c),seaMap(c)]){
  assert.doesNotMatch(html,/旧货单|29\.5|双黄旗|nav:ink:invoice|nav:(?:bearingTo|plot|pilot):p1/);
  assert.match(html,/东360 格.*北150 格/);
 }
 const page=d.open().page;
 assert.deepEqual(page._paper,q);assert.equal(page._ink,null);
 assert.deepEqual(page.ink,first.page.ink);
 assert.ok(!texts(page).includes('纸位')&&!texts(page).includes('手标纸位'));
 assert.equal(printedPort(c,berths[1]),false);
 c.visited.push(1);
 assert.equal(printedPort(c,berths[1]),true);
 assert.match(seaMap(c),/nav:bearingTo:p1/);
});

test('Shift 只按鼠标交点落笔，落错也保留。普通目标、擦除、重测、重开和按钮改点彼此独立',t=>{
 const c=cruise(),n=c.cruise,d=open(t,c);
 receipt(n);
 const mark=cell(10,-9),p=cell(13,-6),dest=cell(24,-16);
 const a=d.open();
 a.hover(p,true);assert.match(a.ids.scaleReading.textContent,/东13 格.*南6 格/);
 assert.equal(sheetOrigin(n),berths[0]);
 const before=structuredClone(n);
 a.click(cell(10.14,-8.85),true);
 assert.deepEqual(sheetOrigin(n),mark);
 assert.deepEqual(paperLog(n).center,mark);
 assert.deepEqual(sightReceipt(n),{base:'白鲸湾',east:13,north:-6,precision:140,combat:false});
 assert.equal(a.page._ink,null);
 assert.equal(a.ids.inkRun.disabled,true);
 assert.equal(d.drafts.length,0);
 a.click(dest);
 near(a.page._ink.x,dest.x);near(a.page._ink.z,dest.z);
 assert.equal(d.drafts.length,1);
 assert.deepEqual(sheetOrigin(n),mark);
 const oldOrder=markSlip(n,a.page._ink);
 assert.match(a.ids.paperRun.textContent,/从手标/);
 assert.equal(a.ids.inkRun.disabled,false);
 assert.deepEqual(n,before);
 n.time+=90;receipt(n,cell(-6,7));
 assert.deepEqual(sheetOrigin(n),mark);
 const b=d.open(true,{ink:d.drafts.at(-1)});
 assert.deepEqual(markSlip(n,b.page._ink),oldOrder);
 b.toggle();assert.equal(b.page.dataset.pen,'origin');
 b.click(p);
 assert.equal(b.page.dataset.pen,'target');
 assert.deepEqual(sheetOrigin(n),p);
 assert.equal(d.drafts.length,1);
 assert.notEqual(markSlip(n,b.page._ink).course,oldOrder.course);
 b.clear();assert.equal(sheetOrigin(n),berths[0]);
 assert.match(b.ids.paperRun.textContent,/从锚地/);
 assert.match(b.ids['[data-paper-source]'].textContent,/未标纸位/);
 assert.deepEqual(b.page._ink,oldOrder.pin);
 assert.equal(sightReceipt(n).east,-6);
 assert.deepEqual(d.orders,[]);assert.deepEqual(d.feet,[]);
});

test('海图手标共用同一张纸，右键尺脚独立，拖移、其他鼠标键和过期点击不下令',t=>{
 const c=cruise(),n=c.cruise,d=open(t,c);
 receipt(n);const before=structuredClone(n);
 const a=d.open(false),p=cell(9,-5),foot=cell(-1,2);
 assert.ok(texts(a.page).some(s=>s.startsWith('图线间距')));
 a.hover(p,true);
 assert.ok(texts(a.page).includes('东10')&&texts(a.page).includes('北10'));
 assert.match(a.ids.scaleReading.textContent,/东9 格.*南5 格/);
 a.click(p,true);
 assert.deepEqual(sheetOrigin(n),p);
 a.page.oncontextmenu(a.event(foot,false,2));
 assert.equal(d.feet.length,1);near(d.feet[0].x,foot.x);near(d.feet[0].z,foot.z);
 const b=d.open(false,{foot});
 a.click(cell(7,7),true);
 b.page.onclick(b.event(foot,true,2));
 b.page.onpointerdown(b.event(p,true));
 b.page.onpointermove(b.event(cell(3,3),true));
 b.page.onpointerup(b.event(cell(3,3),true));
 b.click(cell(3,3),true);
 assert.deepEqual(sheetOrigin(n),p);assert.deepEqual(d.orders,[]);
 const l=d.open();
 assert.ok(texts(l.page).includes('手标纸位'));
 l.clear();assert.equal(sheetOrigin(n),berths[0]);
 b.click(foot);b.click(p,true);
 assert.equal(d.orders.length,0);
 assert.equal(sheetOrigin(n),berths[0]);
 const m=d.open(false);
 m.toggle();assert.equal(m.page.dataset.pen,'origin');
 m.hover(p);assert.match(m.ids.scaleReading.textContent,/标纸位/);
 m.click(p);assert.equal(m.page.dataset.pen,'target');
 assert.deepEqual(sheetOrigin(n),p);assert.equal(d.orders.length,0);
 m.click(foot);assert.equal(d.orders.length,1);
 assert.deepEqual(n,before);
});

test('重建同一航次或调阵位不丢手标，回到同一港再开船清空旧纸与失效操作',t=>{
 const c=cruise(),n=c.cruise,d=open(t,c);
 const mark=markOrigin(n,cell(8,-4)),old=d.open(),board=n.custom;
 n.fronts.push(1);
 new Convoy(c);
 assert.notEqual(n.custom,board);
 assert.deepEqual(sheetOrigin(n),mark);
 n.custom={};assert.deepEqual(sheetOrigin(n),mark);
 n.underway=false;
 new Convoy(c);
 assert.equal(sheetOrigin(n),berths[0]);
 assert.equal(sightReceipt(n),null);
 old.click(cell(8,5),true);
 assert.equal(sheetOrigin(n),berths[0]);
 assert.equal(d.open().page._ink,null);
});

test('战时副本只读，能看到战时读数和战前手标，战后仍由本人重新落笔',t=>{
 const c=cruise(),n=c.cruise;
 receipt(n);
 const mark=markOrigin(n,cell(5,-7)),frozen=structuredClone(n);
 const obs={x:1852,z:-926,kind:'star',read:15,precision:100,seconds:15,bearing:0,run:0,turn:0};
 const copy=structuredClone(n);
 copyPaperOrigin(n,copy);
 assert.equal(useBattleSight(copy,obs,25,{run:30,turn:.1}),10);
 assert.deepEqual(sheetOrigin(copy),mark);
 assert.deepEqual(sightReceipt(copy),{base:'白鲸湾',east:20,north:10,precision:170,combat:true});
 const battle={...c,battle:{observation:obs},cruise:copy};
 const d=open(t,battle),prior=structuredClone(copy);
 for(const html of [logPage(battle),seaMap(battle)]){
  assert.match(html,/战时测位读数.*东20 格.*北10 格/s);
  assert.doesNotMatch(html,/nav:ink|nav:remeasure|data-clear-origin|data-place-origin|旧货单/);
 }
 for(const letter of [false,true]){
  const a=d.open(letter);
  a.hover(cell(4,-1),true);a.click(cell(4,-1),true);
  a.clear();a.click(cell(-4,-1));
  a.page.nudge?.('n+',true);
  assert.deepEqual(sheetOrigin(copy),mark);
 }
 assert.deepEqual(copy,prior);assert.deepEqual(n,frozen);
 assert.deepEqual(d.orders,[]);assert.deepEqual(d.drafts,[]);
 useBattleSight(n,obs,25,{run:30,turn:.1});
 assert.deepEqual(sheetOrigin(n),mark);
 const post=openDesk(c);
 try{post.open().click(cell(12,6),true);assert.deepEqual(sheetOrigin(n),cell(12,6))}
 finally{post.close()}
});

test('测完或移动后，缩放中心、格尺原点和方向不取推算或战场位置',()=>{
 const c=cruise(3),n=c.cruise,base=berths[3];
 const size={width:1530,height:1200};
 const v=logView(size,n,null,true,false);
 const initial=v.sheet();
 assert.equal(initial.x,base.x);assert.equal(initial.z,base.z);
 const p=cell(-3,6,base);
 const project=()=>plotSpace({...size,_paper:v.sheet()}).at(p);
 const before=project();
 assert.ok(v.change('in',null,before));
 const after=project();near(after[0],before[0]);near(after[1],before[1]);
 for(let i=0;i<4;i++){
  Object.assign(n.plot,{x:32702+i,z:7700});
  n.fleet[0].x-=1415;n.fleet[0].z+=132;n.time++;
  receipt(n,cell(i+100,2,base));
  assert.deepEqual(project(),after);
 }
 v.change('near');assert.equal(v.sheet().x,base.x);assert.equal(v.sheet().z,base.z);
 const mark=markOrigin(n,p);
 v.change('near');assert.equal(v.sheet().x,mark.x);assert.equal(v.sheet().z,mark.z);
 assert.deepEqual(gridCross(n,mark),mark);
 n.plot.unlogged=2000;
 assert.equal(canDelegate(n,false),false);
 assert.equal(canDelegate(n,true),true);
});

test('同一底图收录后才添图，只有已解键不露地点，战时保留纸标但不开放导航',t=>{
 const c=cruise(),n=c.cruise,d=open(t,c);
 c.tide={sites:[],solved:['arch']};
 const page=d.open(false).page,cache=page._relief;
 assert.ok(!texts(page).includes('白顶旧灯'));
 c.tide.sites.push('white','vane');
 page.ink.length=0;drawMap(page,c,null,true,true);
 assert.equal(page._relief,cache);
 assert.ok(texts(page).includes('白顶旧灯')&&texts(page).includes('六叶潮标'));
 assert.ok(!texts(page).includes('黄顶引灯'));
 assert.ok(!page._points.some(p=>['white','vane'].includes(p.key)));
 assert.ok(!page._labels.some(l=>['white','vane'].includes(l.point.key)));
 assert.ok(!texts(d.open().page).includes('白顶旧灯'));
 const wartime=d.open(false,{readOnly:true}).page;
 assert.ok(texts(wartime).includes('白顶旧灯'));
 const old=structuredClone(n);delete c.tide;
 assert.ok(!texts(d.open(false).page).includes('白顶旧灯'));
 assert.deepEqual(n,old);
});

test('旧档保留旧单、实测自动纸位、重测替换、无副本同刻回退和原海里格',t=>{
 const c=cruise(0,false),n=c.cruise,d=open(t,c);
 n.collected.push(0);
 assert.match(logPage(c),/旧货单背面.*东 29\.5 海里/s);
 receipt(n,cell(3,8));
 assert.equal(sightReceipt(n),null);
 assert.equal(sheetSource(n),'上次实测');
 near(sheetOrigin(n).x,3*plotCell);
 assert.deepEqual(markOrigin(n,{x:782,z:-93}),{x:780,z:-90});
 n.time++;receipt(n,cell(-8,9));near(sheetOrigin(n).x,-8*plotCell);
 delete n.lastFix.paper;
 const old=structuredClone(n);
 near(sheetOrigin(old).z,-9*plotCell);
 const page=d.open();
 assert.deepEqual(page.page.invoicePin,paperPoint(29.5,19));
 assert.equal(page.page._paper.span,44*mile);
 assert.match(page.ids.scaleReading.textContent,/海里 \/ 格/);
});
