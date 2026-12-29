import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,moor} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {berths} from '../src/game/archipelago.js';
import {cacheAt} from '../src/game/pilotage.js';
import {cols,rows,openLog,percentMapped,charted,updateSurvey} from '../src/game/survey.js';
import {logSight} from '../src/game/reckoning.js';
import {lights} from '../src/game/lights.js';
import {fisher,trader} from '../src/game/openingPassage.js';
import {recordBargeTip} from '../src/game/coastJournal.js';
import {chart,chartAction,voyagePlan,mountPortChart,portChartKey} from '../src/ui/chart.js';
import {mapHit,plotSpace,drawMap,printedPort} from '../src/ui/seaChart.js';
import {portPaper,portChartCommand} from '../src/ui/portChart.js';

const pack={id:'map',start:'one',nodes:{one:{lines:['风停了'],choices:[],where:[1],goal:'把麦袋交到赤炉港'}}};
function desk(docked=true){
 const c=newCampaign({pack,founder:{},openingLetter:true,seed:42});
 if(docked){new Convoy(c);assert.equal(moor(c,0),'')}
 return {c,pack,page:'chart',to:1,sailStyle:'normal',render(){},go(page){this.page=page},click(action){this.last=action}};
}
const names=c=>portPaper(c).ports.map(p=>p.id);
const emptyInk=visited=>openLog({visited,cruise:{collected:[]}});

test('新档先看图、靠回家港、从商约或舰谱带入陌生目的地，始终只可认本港',()=>{
 for(const first of [false,true]){
  const a=desk(first),c=a.c;
  c.contracts.push({at:1,k:'grain',left:3,due:17});
  const before=structuredClone(c),html=chart(a);
  assert.deepEqual(names(c),[0]);
  assert.match(html,/白鲸湾/);assert.match(html,/data-act="portInfo"/);
  assert.match(html,/把麦袋交到双黄旗卸货口/);assert.match(html,/交付 麦粮 ×3/);
  assert.ok(html.includes(fisher)&&html.includes(trader));
  assert.match(html,/渔人手绘的断崖和双头驳船/);assert.doesNotMatch(html,/柳婶/);
  assert.doesNotMatch(voyagePlan(a,{to:1}),/赤炉港|商会估算|portMap:target/);
  assert.match(html,/data-act="castOff"/);assert.match(html,/data-act="loadCargo"/);
  assert.doesNotMatch(html,/choosePort:|data-act="sail"|targetPort|portMap:target|商会估算|buyBag:/);
  for(const p of berths.slice(1))assert.ok(!html.includes(p.name));
  assert.ok(chartAction(a,'choosePort','6'));assert.equal(a.to,1);
  a.page='market';assert.ok(chartAction(a,'dest','7'));assert.equal(a.page,'chart');
  assert.equal(a.to,7);assert.doesNotMatch(chart(a),/折光岬|data-act="sail"|choosePort:/);
  a.castOff=a.confirm=()=>assert.fail('未认出的港口不能叫领航员');
  assert.ok(chartAction(a,'sail'));assert.deepEqual(c,before);
 }
});

test('港名许可与海上相同，已测绘、口岸认出、到访、旧货单落笔各有边界',()=>{
 const a=desk(),c=a.c,n=c.cruise;
 n.survey=emptyInk([0,1,2]);
 n.passage.pin={x:berths[1].x,z:berths[1].z};
 n.passage.coasts=[3];c.visited.push(4);
 assert.deepEqual(names(c),[0,2,3,4]);
 assert.deepEqual(names(c),berths.filter(p=>printedPort(c,p)).map(p=>p.id));
 const html=chart(a);
 assert.doesNotMatch(html,/赤炉港|choosePort:1|data-act="sail"/);
 assert.match(html,/未到访 · 雾灯角/);assert.match(html,/已到访 · 铁棘堡/);
 assert.match(html,/data-change="targetPort"/);
 assert.ok(html.includes('已绘 '+percentMapped(n.survey)));
 n.passage.port=true;
 assert.match(chart(a),/data-act="sail"/);
 let depart;
 a.confirm=(_,body,start)=>{assert.match(body,/赤炉港/);depart=start};
 a.castOff=id=>{a.left=id};
 chartAction(a,'sail');assert.equal(typeof depart,'function');
 a.c=desk().c;depart();assert.equal(a.left,undefined);
 a.c=c;chartAction(a,'sail');depart();assert.equal(a.left,1);
});

test('只收入见过且尚未捞完的货箱、纸面目击和本人听到的口信，按原期限撤下旧帆影',()=>{
 const a=desk(),c=a.c,n=c.cruise;
 assert.doesNotMatch(chart(a),/饭驳|归帆灯|百结灯|一百个绳结/);
 n.survey.finds=[0,1];n.collected.push(1);n.time=1550;
 n.survey.reports={0:{day:c.day,at:650,x:-1732,z:-550},1:{day:c.day,at:649,x:44,z:-55},
  2:{day:c.day-1,at:1530,x:50,z:-55},3:{day:c.day,at:1540,x:80,z:-55}};
 n.respite[3]=c.day+1;
 n.survey.lights={0:c.day};
 const tip=recordBargeTip(c),before=structuredClone(c),{filed}=portPaper(c);
 const item=cacheAt(n,0);
 assert.deepEqual(filed.visible.map(p=>[p.kind,p.x,p.z]),[['port',0,0],['cache',item.x,item.z]]);
 assert.deepEqual(filed.echoes.map(p=>[p.kind,p.x,p.z,p.note]),[['trace',-1732,-550,'15 分钟前看见的帆影']]);
 const html=chart(a);
 assert.ok(html.includes(tip.text));assert.match(html,/西口的饭驳 · 第 \d+ 天/);
 assert.match(html,/portMap:tower:0/);assert.doesNotMatch(html,/nav:|journey:barge|私掠|商船船期/);
 a.show=(k,v)=>{a.dialog=[k,v]};
 chartAction(a,'portNotes');assert.deepEqual(a.dialog,['journey',{coast:true}]);
 assert.deepEqual(c,before);n.time+=.01;assert.deepEqual(portPaper(c).filed.echoes,[]);
});

// Exercise the real map renderer and callbacks at half CSS size. Keep only
// the geometry, printed text and alpha mask needed to compare the two sheets.
function canvasDesk(t,a){
 const prior=[globalThis.document,globalThis.Path2D],readout={},buttons=new Map(),masks=[];
 const panel={querySelectorAll:()=>[],querySelector:key=>{
  if(key==='.chartReading')return readout;
  if(!buttons.has(key))buttons.set(key,{});
  return buttons.get(key);
 }};
 const make=()=>{
  const canvas={width:1530,height:1200,ownerDocument:globalThis.document,closest:()=>panel,
   getBoundingClientRect:()=>({left:25,top:70,width:765,height:600}),labels:[],rects:[]};
  const ctx=new Proxy({canvas,measureText:s=>({width:s.length*16}),fillText:s=>canvas.labels.push(s),
   rect:(...args)=>canvas.rects.push(args),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
   putImageData({data}){
    if(data.length!==4*rows*cols)return;
    const cells=[];for(let i=3;i<data.length;i+=4)if(data[i])cells.push(i>>>2);
    masks.push(cells);
   },
   createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})
  },{get:(o,k)=>o[k]??(()=>{})});
  canvas.getContext=()=>ctx;return canvas;
 };
 globalThis.document={createElement:make};globalThis.Path2D=class {};
 t.after(()=>{[globalThis.document,globalThis.Path2D]=prior});
 const canvas=make();
 a.screen={querySelector:key=>key==='#portMap'?canvas:null};
 const event=p=>{
  const [x,y]=plotSpace(canvas).at(p);
  return {clientX:x/2+25,clientY:y/2+70,pointerId:3,button:0,preventDefault(){this.stopped=true},stopPropagation(){}};
 };
 const cmd=(op,i)=>portChartCommand(a,op,i);
 mountPortChart(a);
 return {canvas,make,event,cmd,masks,readout,buttons};
}

test('港内与海上共享出版岸线和米制投影，完全不取海上真船位、推算误差或实时敌情',t=>{
 const a=desk(),c=a.c,n=c.cruise;
 const {canvas,make,masks,event,cmd}=canvasDesk(t,a);
 const mask=masks[0];
 assert.deepEqual(masks,[]);assert.ok(n.survey.count>0);
 assert.ok(berths.every(p=>canvas.labels.includes(p.name)));
 assert.ok(!canvas._labels.some(l=>l.point.id===1));
 const sea=make();sea._paper={level:0};
 drawMap(sea,c,null,true,false);
 assert.deepEqual(masks.at(-1),mask);
 assert.deepEqual(sea._relief.rects,canvas._relief.rects);
 assert.deepEqual(plotSpace(canvas).at(berths[1]),plotSpace(sea).at(berths[1]));
 assert.equal(mapHit(canvas,event(berths[1]),c).kind,undefined);
 assert.equal(mapHit(canvas,event(berths[0]),c).kind,'port');
 for(const key of ['fleet','plot','pursuit','patrolPhase','path','mark','going','report','wind'])
  Object.defineProperty(n,key,{get(){assert.fail('不该读取 '+key)}});
 assert.doesNotThrow(()=>chart(a));mountPortChart(a);
 assert.ok(cmd('region'));
 const levels=[['all','10 千米'],['region','2 千米'],['local','500 米'],
  ['in','400 米'],['in','250 米'],['in','200 米'],['in','100 米']];
 for(const [op,unit] of levels){
  canvas.labels.length=0;
  assert.ok(cmd(op));assert.ok(canvas.labels.includes('每格 '+unit));
  assert.deepEqual(canvas._points,[berths[0]]);
  assert.deepEqual(masks.at(-1),mask);
  assert.ok(!canvas.labels.some(s=>/推算|船位|私掠/.test(s)));
  if(op==='all')assert.ok(canvas.labels.includes('赤炉港'));
 }
 const draws=masks.length;assert.ok(cmd('in'));assert.equal(masks.length,draws,'已到最细一级，不重复重绘');
 assert.equal(cmd('target'),false);
});

test('白鲸湾往返西断口，未校位铅笔不落墨，校位后返港会更新进度而不授予赤炉港',t=>{
 const a=desk(),c=a.c,n=c.cruise,{canvas,cmd,masks}=canvasDesk(t,a);
 const oldCount=n.survey.count,oldMask=masks.at(-1);
 const west={x:21520,z:-12008},voyage=new Convoy(c),departure=structuredClone(n.fleet);
 assert.equal(charted(n.survey,west),false);
 // Sample one actually visible region without simulating hours of sailing.
 n.fleet.forEach((p,i)=>Object.assign(p,{x:west.x+i*10,z:west.z}));
 n.time+=2;updateSurvey(voyage,2);
 assert.ok(n.plot.pencil);assert.equal(n.survey.count,oldCount);
 assert.equal(charted(portPaper(c).paper.cruise.survey,west),false);
 assert.equal(cmd('region'),false);
 logSight(n,west);
 n.fleet.forEach((p,i)=>Object.assign(p,departure[i]));
 logSight(n,departure[0]);assert.equal(moor(c,0),'');
 assert.ok(charted(n.survey,west));assert.ok(n.survey.count>oldCount);
 mountPortChart(a);
 assert.deepEqual(masks.at(-1),oldMask);assert.deepEqual(masks,[]);
 assert.ok(cmd('region'));
 assert.equal(canvas._relief.rects.length,0,'不得把已绘格的边沿当成船位提示');
 assert.deepEqual(names(c),[0]);assert.equal(cmd('target'),false);
 assert.doesNotMatch(chart(a),/赤炉港|data-act="sail"/);
});

test('近岸目击只显示旧帆影，即便港外有追兵也不显示其编号、实时位置或船型',t=>{
 const a=desk(),n=a.c.cruise,p={x:1320,z:-1280};
 n.time=70;n.survey.reports[0]={...p,day:a.c.day,at:35};
 n.pursuit={0:{x:320,z:-820,h:1.77,speed:3}};
 const {canvas,event,cmd,readout}=canvasDesk(t,a);
 assert.deepEqual(canvas._points,[berths[0]],'全图上这一笔会和本港重合，应只显示本港');
 assert.ok(cmd('local'));
 const mark=mapHit(canvas,event(p),a.c);
 assert.deepEqual(mark,{...p,name:'最后目击',kind:'trace',note:'35 秒前看见的帆影'});
 assert.equal(mapHit(canvas,event(n.pursuit[0]),a.c).kind,undefined);
 canvas.onpointermove(event(p));
 assert.equal(readout.textContent,mark.note);
 assert.ok(!chart(a).includes('私掠'));
});

test('传闻扇区不会生成命中点，实测灯塔可量到塔身。量距、拖图与切档不改航线',t=>{
 const a=desk(),c=a.c,n=c.cruise;
 const {canvas:map,event,cmd,readout}=canvasDesk(t,a);
 const before=structuredClone(c);
 assert.ok(chartAction(a,'portMap','light','0'));assert.equal(map._paper.search,0);
 assert.equal(cmd('light',1),false);assert.equal(cmd('tower',0),false);
 assert.equal(mapHit(map,event(lights[0]),c).kind,undefined);
 assert.equal(mapHit(map,event(lights[1]),c).kind,undefined);
 assert.deepEqual(c,before);
 n.survey.lights={0:c.day};
 n.passage.coasts=[3];a.to=3;
 const ink=structuredClone(c);mountPortChart(a);
 assert.equal(map._paper.search,null);
 assert.ok(cmd('tower',0));
 const lamp=mapHit(map,event(lights[0]),c);
 assert.equal(lamp.kind,'light');
 assert.deepEqual([lamp.x,lamp.z],[lights[0].x,lights[0].z]);
 assert.ok(cmd('target'));map.onclick(event(berths[3]));assert.equal(a.last,'choosePort:3');
 cmd('home');map.onclick(event(berths[0]));assert.equal(a.last,'portInfo');
 const foot=event({x:500,z:0});
 map.oncontextmenu(foot);assert.ok(foot.stopped);
 map.onpointermove(event({x:1500,z:0}));
 assert.match(readout.textContent,/尺脚.*90.*1.0 千米.*0.54 海里/);
 map.oncontextmenu(foot);assert.equal(map._paper.foot,null);
 const wheel=event({x:730,z:168});wheel.deltaY=-1;
 for(const level of [2.25,2.5,2.75,3]){
  map.onwheel(wheel);assert.ok(wheel.stopped);
  assert.equal(map._paper.level,level);
  const anchor=event({x:730,z:168});
  assert.ok(Math.abs(anchor.clientX-wheel.clientX)<.001&&Math.abs(anchor.clientY-wheel.clientY)<.001);
 }
 assert.ok(Math.abs(event({x:730,z:168}).clientX-wheel.clientX)<.001);
 const start=event(berths[0]),end=event({x:325,z:130}),origin=map._paper.x;
 map.onpointerdown(start);map.onpointermove(end);map.onpointerup(end);
 a.last=null;map.onclick(end);assert.equal(a.last,null);
 assert.ok(Math.abs(map._paper.x-origin+325)<.001);
 assert.deepEqual(c,ink);
 a.c=desk().c;assert.equal(cmd('tower',0),false);mountPortChart(a);
 assert.equal(map._paper.level,0);assert.deepEqual(map._points,[berths[0]]);
 assert.equal(cmd('tower',0),false);assert.equal(cmd('target'),false);
});

test('海图键盘在表单、模态窗、航海时让位，港内 M 可返回港湾',t=>{
 const a=desk(),{canvas}=canvasDesk(t,a);
 const press=(code,v)=>portChartKey(a,{code,preventDefault(){},...v});
 for(const extra of [{ctrlKey:true},{altKey:true},{isComposing:true},{target:{closest:()=>true}}])
  assert.equal(press('Equal',extra),false);
 a.modal={kind:'help'};assert.equal(press('KeyM'),false);a.modal=null;
 assert.ok(press('Equal'));assert.equal(canvas._paper.level,.25);
 const previous=canvas._paper.x,shift=canvas.width*.2/plotSpace(canvas).k;
 assert.ok(press('ArrowLeft'));assert.ok(Math.abs(canvas._paper.x-previous+shift)<.001);
 assert.ok(press('Home'));assert.equal(canvas._paper.x,0);assert.equal(canvas._paper.level,2);
 assert.ok(press('NumpadSubtract'));assert.equal(canvas._paper.level,1.75);
 assert.ok(press('Digit0'));assert.equal(canvas._paper.level,0);
 a.c.cruise.underway=true;assert.equal(press('ArrowLeft'),false);assert.equal(press('KeyM'),false);a.c.cruise.underway=false;
 assert.ok(press('KeyM',{repeat:true}));assert.equal(a.page,'chart');
 assert.ok(press('KeyM'));assert.equal(a.page,'port');
 assert.equal(press('KeyM'),false);
});
