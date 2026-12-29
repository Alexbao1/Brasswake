import test from 'node:test';
import assert from 'node:assert/strict';
import {D} from '../src/math.js';
import {leewayBoard,showWatch,commandWatch} from '../src/ui/leeway.js';
import {setPace} from '../src/game/cruisePace.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {makePilotDrill} from '../src/game/pilotDrill.js';
import {Voyage} from '../src/ui/voyage.js';
import {status} from '../src/ui/seaWatch.js';
import {handbook} from '../src/ui/handbook.js';
import {propWash,finSpread} from '../src/game/handling.js';
import {pivotFraction} from '../src/sim/navalMotion.js';

function watch(t,drive){
 const html=leewayBoard(drive==='sail'),nodes={},css={};
 const element=()=>({dataset:{},setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]}});
 const stops=[...html.matchAll(/data-act="(nav:sheet:-?\d)"/g)].map(([,act])=>({...element(),dataset:{act}}));
 const pace=[...html.matchAll(/data-act="(nav:pace:\d+)"/g)].map(([,act])=>({...element(),dataset:{act}}));
 const old=globalThis.document;
 globalThis.document={getElementById:id=>nodes[id]??=element()};
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
 const host=document.getElementById('waterWatch');host.hidden=true;
 host.style={setProperty(k,v){css[k]=v}};
 const trims=[element(),element()];
 host.querySelectorAll=q=>q==='.sheetStop button'?stops:q==='#paceDial button'?pace:q.includes('nav:trimCourse:')?trims:[];
 const o={drive,h:0,speed:3,canvas:1,shaft:0},s={drive,speed:10};
 const convoy={lead:o,info:[s],wind:Math.PI/2};
 const n={path:[],anchor:'up'};
 const draw=patch=>{
  Object.assign(o,patch);
  showWatch({convoy,n,lead:o,waterWatch:{ref:0}});
  assert.doesNotMatch(JSON.stringify(css),/NaN|undefined/);
  return nodes.driveReading.textContent;
 };
 return {nodes,css,stops,trims,pace,draw,o,s,convoy,n};
}

test('后帆四档保留指令，帆形和菱形只读实际帆索',t=>{
 const {nodes,css,stops,draw,convoy}=watch(t,'sail');
 assert.equal(stops.length,4);
 assert.equal(draw({sheetSet:2,sheet:0}),'吃风');
 assert.equal(stops[3]['aria-pressed'],'true');
 assert.equal(css['--sheet'],'37.5%');
 const full=nodes.afterSail.d;
 assert.equal(draw({sheet:2}),'太松');
 assert.notEqual(nodes.afterSail.d,full);
 assert.equal(draw({sheet:-1}),'过紧');
 convoy.wind=Math.PI;
 assert.equal(draw({}),'顶风');
 assert.equal(draw({canvas:0}),'收帆');
});

for(const drive of ['twin','paddle'])test(drive+' · 分车反转及自动差速',t=>{
 const {draw,css,stops,n}=watch(t,drive);
 assert.equal(stops.length,0);
 n.split={port:1,starboard:-1};
 draw({portShaft:-3,starboardShaft:6,pivot:1});
 assert.equal(css['--port'],'-0.3');
 assert.equal(css['--starboard'],'0.6');
 n.split=null;
 draw({portShaft:null,starboardShaft:null});
 assert.ok(Math.abs(+css['--port']-pivotFraction)<1e-8);
 assert.ok(Math.abs(+css['--starboard']+pivotFraction)<1e-8);
});

test('单桨 · 短暂进车产生桨流，停车或倒车无桨流',t=>{
 const {draw,o,s,css}=watch(t,'screw');
 assert.equal(draw({speed:1,shaft:2}),'桨流过舵');
 assert.equal(+css['--wash'],propWash(o,s));
 for(const shaft of [0,-2]){draw({shaft});assert.equal(+css['--wash'],0)}
});

test('鳍尾 · 收力滑行打舵才展鳍',t=>{
 const {draw,o,s,css}=watch(t,'living');
 assert.equal(draw({wheel:-1,shaft:6}),'收鳍');
 assert.equal(draw({shaft:0}),'展鳍');
 assert.equal(css['--fin'],-68*finSpread(o,s)+'deg');
 assert.equal(draw({speed:0}),'收鳍');
});

test('全向 · 实际横推与尾迹各自独立，盲航不报海流',t=>{
 const {draw,css,nodes,convoy}=watch(t,'vector');
 draw({transverse:-.7});
 assert.equal(css['--jet'],'-0.7');
 assert.equal(css['--wake'],'0');
 convoy.waterLog={samples:[{t:0,z:0,x:0,h:0},{t:6,h:0}],seconds:6,dx:20,dz:1};
 draw({transverse:.4});
 assert.equal(css['--jet'],'0.4');
 assert.equal(css['--wake'],'1');
 assert.match(nodes.currentSet.innerHTML,/横漂/);
 assert.doesNotMatch(nodes.currentSet.innerHTML,/偏移|节/);
 assert.match(handbook({},'sailing'),/左车.*右车.*Shift \+ A \/ D.*左移/s);
});

test('P 保向 · 普通点击一度，Shift 点击五度，跨北向和分车保护',t=>{
 const {n,o,convoy}=watch(t,'sail');
 const v={n,lead:o,convoy,waterWatch:{ref:0},a:{audio:{play(){}}}};
 const click=(dir,event)=>commandWatch(v,'trimCourse',dir,event);
 o.h=358*D;
 click('right',{shiftKey:true});
 assert.ok(Math.abs(n.hold/D-3)<1e-8);
 click('left');
 assert.ok(Math.abs(n.hold/D-2)<1e-8);
 click('left',{shiftKey:true});
 assert.ok(Math.abs(n.hold/D+3)<1e-8);
 n.split={port:1,starboard:0};
 click('right',{shiftKey:true});
 assert.ok(Math.abs(n.hold/D+3)<1e-8);
 assert.match(handbook({},'sailing'),/航向 ±1°.*Shift.*航向 ±5°/s);
 assert.doesNotMatch(handbook({},'sailing'),/18 秒|180 米|自动加速|远海缩距/);
});

test('P 保向 · 已交舵可微调并回到一倍速，引航、路径、作业、分车均拦截',t=>{
 const {n,o,convoy,trims}=watch(t,'screw');
 const handover={stage:'helm',port:3,side:-1,time:120};
 const v={n,lead:o,convoy,waterWatch:{ref:0},a:{audio:{play(){}}}};
 n.approach=handover;
 for(const [dir,shiftKey,degrees] of [['left',false,-1],['right',true,4]]){
  v.rate=16;showWatch(v);
  assert.ok(trims.every(b=>b.disabled===false));
  commandWatch(v,'trimCourse',dir,{shiftKey});
  assert.equal(v.rate,1);
  assert.ok(Math.abs(n.hold/D-degrees)<1e-8);
  assert.equal(n.approach,handover);
  assert.equal(n.approach.stage,'helm');
 }
 const held=n.hold;
 for(const block of [{approach:{stage:'pilot'}},{path:[{}]},{job:{}},{split:{port:1,starboard:0}}]){
  Object.assign(n,{approach:handover,path:[],job:null,split:null},block);
  v.rate=16;showWatch(v);
  assert.ok(trims.every(b=>b.disabled===true));
  commandWatch(v,'trimCourse','left',{shiftKey:true});
  assert.equal(n.hold,held);
  assert.equal(v.rate,16);
 }
});

test('精调 · 非帆船 17 个给令区，主机和拍鳍用本船的名称',t=>{
 assert.doesNotMatch(leewayBoard(true),/paceDial|nav:pace:/);
 assert.match(leewayBoard(false),/id="paceDial"/);
 const {nodes,css,n,convoy,o,draw,pace}=watch(t,'paddle');
 assert.deepEqual(pace.map(b=>b.dataset.act),Array.from({length:17},(_,i)=>'nav:pace:'+(20+i*5)));
 convoy.n=Object.assign(n,{underway:true,fleet:[o],gear:0});
 for(const [drive,label] of Object.entries({paddle:'轮速',twin:'双轴',screw:'桨速',living:'摆尾',vector:'推力'})){
  o.drive=drive;
  for(const setting of [20,35,55,100]){
   assert.ok(setPace(n,setting));
   draw({});
   assert.equal(nodes.paceOrder.textContent,setting+'%');
   assert.equal(nodes.paceKind.textContent,label);
   assert.deepEqual(pace.filter(b=>b['aria-pressed']==='true').map(b=>b.dataset.act),['nav:pace:'+setting]);
   assert.ok(pace.every(b=>!b.disabled));
   assert.equal(nodes.paceLimit.hidden,true);
   assert.ok(Math.abs(parseFloat(css['--pace-order'])-((setting-20)/5+.5)*100/17)<.01);
  }
 }
 n.gear=2;draw({});
 assert.equal(nodes.paceOrder.textContent,'68%');
 assert.ok(pace.every(b=>b['aria-pressed']==='false'));
 assert.equal(nodes.paceHand.hidden,false);
});

test('精调 · 慢船估计与给令各自独立，锁定、独航和不可读时不留残标',t=>{
 const {nodes,css,n,convoy,o,draw,pace}=watch(t,'screw');
 draw({});
 assert.equal(nodes.paceLimit.hidden,true);
 convoy.n=Object.assign(n,{underway:true,fleet:[o,{}],gear:0});
 convoy.info.push({drive:'screw',speed:6});
 convoy.vessels=[{health:1},{health:1}];
 setPace(n,55);draw({});
 assert.equal(nodes.paceLimit.hidden,false);
 assert.equal(css['--pace-limit'],'50%');
 const order=css['--pace-order'];
 convoy.info[1].speed=1;draw({});
 assert.equal(nodes.paceLimit.dataset.below,'true');
 assert.equal(css['--pace-order'],order);
 n.split={port:1,starboard:0};draw({});
 assert.ok(pace.every(b=>b.disabled));
 assert.ok(nodes.paceLimit.hidden&&nodes.paceHand.hidden);
 delete n.split;convoy.info.pop();draw({});
 assert.ok(nodes.paceLimit.hidden);
 assert.ok(pace.every(b=>!b.disabled));
 assert.match(handbook({},'sailing'),/>P<.*帆装与动力/);
 assert.doesNotMatch(handbook({},'sailing'),/每格 5%|空心菱形/);
});

test('精调 · 下令 55% 后收起 P，罗盘仍显示给令，普通档恢复档名',t=>{
 const {nodes,pace}=watch(t,'paddle');
 document.querySelector=()=>null;
 const lookup=document.getElementById;
 document.getElementById=id=>['navMini','passageNote'].includes(id)?null:lookup(id);
 const c=makePilotDrill(newCampaign({founder:{}}),'paddle');
 const convoy=new Convoy(c),{n,lead}=convoy;
 const v=Object.assign(Object.create(Voyage.prototype),{c,convoy,lead,n,drill:'paddle',mode:'bow',
  a:{audio:{play(){}}},goal:()=>null,closest:()=>null,releaseMark(){}});
 v.action('water');
 v.action('pace','55');
 assert.equal(pace[7]['aria-pressed'],'true');
 assert.equal(nodes.paceOrder.textContent,'55%');
 v.action('water');
 assert.equal(nodes.waterWatch.hidden,true);
 status(v);
 assert.equal(nodes.driveMode.innerHTML,'轮速 55%');
 v.action('water');v.action('pace','100');v.action('water');
 status(v);
 assert.equal(nodes.driveMode.innerHTML,'全速');
});
