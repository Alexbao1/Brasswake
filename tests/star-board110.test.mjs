import test from 'node:test';
import assert from 'node:assert/strict';
import {bench} from '../qa/world/star110/bench.mjs';
import {bounds} from '../src/game/archipelago.js';
import {skyRule} from '../src/game/skyLines.js';
import {enterCross} from '../src/game/emberLens.js';
import {sheetOrigin} from '../src/game/paperLog.js';
import {plotSpace} from '../src/ui/paperScale.js';
import {impressions,newArc,strokeDistance} from '../src/ui/arcRule.js';

const plate=(at=10)=>({at,t:at,pair:[{body:'one',name:'甲星',alt:20},{body:'two',name:'乙星',alt:37}]});
const log=(...prints)=>({ember:{left:Math.max(0,3-prints.length),prints}});
const zero={x:0,z:0};
const trial=(calls=[])=>({
 altitude(p,i,q){calls.push(['alt',i,q.x,q.z]);return i?37-q.z/100000:20+q.x/100000},
 line(p,i,d){
  calls.push(['line',i,d]);
  const x=(d-20)*100000,z=(37-d)*100000;
  return i?[{x:-1e6,z},{x:1e6,z}]:[{x,z:-1e6},{x,z:1e6}];
 },
 read:skyRule.read
});
const precision=(a,b,limit=1e-6)=>assert(Math.hypot(a.x-b.x,a.z-b.z)<limit,JSON.stringify([a,b]));
const setBoth=b=>{b.type(0,['20','00','00']);b.type(1,['37','00','00'])};
function pixel(b,p){
 const [u,v]=plotSpace(b.sheet).at(p);
 return [u/b.sheet.width,v/b.sheet.height];
}
function unproject(b,u,v){
 const {x,y,k}=plotSpace(b.sheet);
 return {x:(u*b.sheet.width-x)/k,z:(v*b.sheet.height-y)/k};
}
function move(b,target,start,end,button=0,cancel=false){
 const event=(type,point)=>b.fire(type,target,{button,...b.point(target,...point)});
 event('pointerdown',start);event('pointermove',end);event(cancel?'pointercancel':'pointerup',end);
}
function fixture(t,n,rule,opts){
 const b=bench(n,rule,opts);
 t.after(()=>b.dispose());
 return b;
}

test('未布线只按纸图边缘定刻度，禁止读取船队、航向、估位、上次纸位',t=>{
 const calls=[],p=plate(),n=log(p),r=trial(calls);
 for(const k of ['fleet','plot','lastFix','mark','survey','home','route'])
  Object.defineProperty(n,k,{get(){assert.fail('read '+k)}});
 Object.defineProperty(n.ember,'pencil',{get(){assert.fail('previous mark')}});
 const b=fixture(t,n,r);
 assert.match(b.speech(),/甲星 20°00′00″，乙星 37°00′00″/);
 assert.equal(b.controls.digit00.value,'');
 assert.equal(b.controls.digit12.value,'');
 assert.equal(calls.length,8);
 assert(calls.every(([kind,i,x,z])=>kind==='alt'&&[bounds.left,bounds.right].includes(x)&&[bounds.top,bounds.bottom].includes(z)));
 b.tap(b.sheet,...pixel(b,zero));assert.equal(b.marks.length,0);
 b.type(0,['20','00','00']);
 assert.deepEqual(calls.slice(8),[['line',0,20]]);
 b.tap(b.sheet,.5,.5);assert.equal(b.marks.length,0);
 const other=plate();other.pair[0].alt=20.97;
 const a=newArc(r,other,0);
 assert.equal(a.lo,+b.controls.rail0.attrs['aria-valuemin']);
 assert.equal(a.hi,+b.controls.rail0.attrs['aria-valuemax']);
 assert.equal(a.sec,null);assert.deepEqual(a.lines,[]);
});

test('两直线可手标原点，错标和紧靠交点的微偏也逐米保留，图外拒绝',t=>{
 const calls=[],p=plate(),n=log(p),b=fixture(t,n,trial(calls));
 setBoth(b);
 assert.equal(b.marks.length,0);
 assert.deepEqual(calls.filter(q=>q[0]==='line'),[['line',0,20],['line',1,37]]);
 b.key('Enter');b.key('Space');assert.equal(b.marks.length,0);
 b.tap(b.sheet,.005,.5);assert.equal(b.marks.length,0);
 assert.match(b.speech(),/超出图边/);
 for(const wrong of [zero,{x:.732,z:-.811},{x:-39121.38,z:10213.552}]){
  b.tap(b.sheet,...pixel(b,wrong));
  precision(b.marks.at(-1).p,wrong);assert.equal(b.marks.at(-1).plate,p);
 }
 assert.equal(calls.length,10,'单击交点或错点不求高度、不回算、不改动两条线');
 assert.equal(b.marks.length,3);
 assert.deepEqual(n,log(plate()));
});

test('位置线移出局部图只提示全图，原来的取景和两次读数都不改，宿主拒收可重试',t=>{
 const b=fixture(t,log(plate()),trial(),{mark:()=>false});
 setBoth(b);
 const focus={x:87000,z:-35000};
 const pos=pixel(b,focus);
 for(let i=0;i<8;i++)b.fire('wheel',b.sheet,{...b.point(b.sheet,...pos),deltaY:-1});
 assert.match(b.speech(),/位置线在视野外/);
 precision(unproject(b,...pos),focus);
 assert.deepEqual([b.controls.digit00.value,b.controls.digit10.value],['20','37']);
 b.tap('all');assert.match(b.speech(),/布线\s*2 \/ 2/);assert(!b.marks.length);
 b.tap(b.sheet,...pixel(b,zero));
 assert.match(b.speech(),/未能落笔/);assert.equal(b.exits.length,0);
 b.tap(b.sheet,...pixel(b,{x:.15,z:.2}));
 assert.equal(b.marks.length,2);precision(b.marks[1].p,{x:.15,z:.2});
});

test('输入、转鼓、轮滚和拖尺彼此独立，60 进位，残缺与海图外角度不能落笔',t=>{
 const b=fixture(t,log(plate()),trial());
 b.type(1,['37','00','00']);b.type(0,['19','59','59']);
 b.tap('plus02');
 assert.deepEqual(['00','01','02'].map(k=>b.controls['digit'+k].value),['20','00','00']);
 const e=b.fire('wheel','rail0',{deltaY:1});
 assert(e.prevented&&e.stopped);assert.equal(b.controls.digit02.value,'59');
 b.key('ArrowUp','digit02');b.key('PageUp','rail0');assert.equal(b.controls.digit01.value,'01');
 b.tap('minus01');assert.equal(b.controls.digit01.value,'00');
 b.enter('digit02','60');assert.match(b.speech(),/0–59/);
 b.tap(b.sheet);assert(!b.marks.length);
 b.enter('digit02','12');b.enter('digit00','71');assert.match(b.speech(),/位置线在图外/);
 b.tap(b.sheet);assert(!b.marks.length);
 b.enter('digit00','');b.tap(b.sheet);assert(!b.marks.length);
 move(b,'rail0',[.34,.5],[.58,.5]);
 assert.match(b.speech(),/布线\s*2 \/ 2/);
 assert.notEqual(b.controls.digit00.value,'');
 assert.equal(b.controls.digit10.value,'37');
 assert.equal(b.marks.length,0);
 b.tap('clear');assert.equal(b.controls.digit02.value,'');assert.equal(b.controls.digit10.value,'');
 b.tap(b.sheet);assert(!b.marks.length);
});

test('拖一条线保留抓取偏差，拖纸和指针取消不落笔，连续缩放围绕手指位置',t=>{
 const calls=[],b=fixture(t,log(plate()),trial(calls));
 setBoth(b);
 const anchor={x:20000,z:-23500},pos=pixel(b,anchor);
 for(let j=0;j<7;j++){
  const e=b.fire('wheel',b.sheet,{...b.point(b.sheet,...pos),deltaY:-1});
  assert(e.prevented&&e.stopped);precision(unproject(b,...pos),anchor);
 }
 assert.equal(b.sheet._paper.level,1.75);
 const before=unproject(b,.5,.5);
 move(b,b.sheet,[.55,.54],[.62,.61],2);
 const after=unproject(b,.5,.5);
 assert(after.x<before.x&&after.z<before.z);
 b.tap('all');
 const lineA=pixel(b,{x:400,z:17000}),lineB=pixel(b,{x:10400,z:21000});
 move(b,b.sheet,lineA,lineB);
 const latest=calls.filter(q=>q[0]==='line').at(-1);
 assert.deepEqual(latest,['line',0,20.1]);
 assert.equal(b.controls.digit01.value,'06');assert.equal(b.controls.digit11.value,'00');
 move(b,b.sheet,[.61,.65],[.61,.65],0,true);
 b.tap(b.sheet,.72,.55,2);assert(!b.marks.length);
 b.tap(b.sheet,.72,.55);precision(b.marks[0].p,unproject(b,.72,.55));
});

test('印片翻阅和重开复用草图，新片无答案，同号独立航次不串笔迹，提交原片',t=>{
 const a=plate(1),p=plate(8),n=log(a,p),r=trial();
 const b=fixture(t,n,r);
 setBoth(b);b.tap('plus12');b.tap('prev');
 assert.equal(b.controls.digit00.value,'');setBoth(b);
 b.tap(b.sheet,.55,.55);assert.equal(b.marks[0].plate,a);
 b.tap('next');assert.equal(b.controls.digit12.value,'01');
 b.tap('in');b.release();
 const release=b.mount();assert.equal(b.controls.digit12.value,'01');
 assert.equal(b.sheet._paper.level,.25);
 release();n.ember.prints.push(plate(22));
 const again=b.mount();assert.equal(b.controls.digit12.value,'');assert.equal(b.sheet._paper.level,0);
 b.tap('prev');assert.equal(b.controls.digit12.value,'01');
 n.ember.prints.splice(1,1);b.tap(b.sheet,.5,.5);assert.equal(b.marks.length,1);
 assert.match(b.speech(),/印片已换/);again();
 const other=bench(log(p),r);
 try{assert.equal(other.controls.digit00.value,'')}finally{other.dispose()}
});

test('战时只读可试量，任何标纸和键盘发令都被隔离，离开后仍须亲自布线',t=>{
 const n=log(plate()),copy=structuredClone(n),rule=trial();
 const b=fixture(t,n,rule,{readOnly:true});
 setBoth(b);b.tap(b.sheet,.45,.5);
 assert.match(b.speech(),/只读/);assert.deepEqual(n,copy);assert(!b.marks.length);
 for(const code of ['KeyQ','KeyR','KeyW','KeyK','Space','ArrowRight','Enter','Tab','Equal','Minus']){
  assert(b.key(code).stopped);assert(b.fire('keyup',b.sheet,{code}).stopped);
 }
 assert(b.key('Escape').prevented);assert(b.key('KeyM').prevented);
 b.key('KeyM',b.desk,{repeat:true});b.tap('close');assert.equal(b.exits.length,3);
 b.release();b.release();
 assert([...b.listeners.values()].every(s=>s.size===0));
 const normal=bench(n,rule);
 try{assert.equal(normal.controls.digit00.value,'');normal.tap(normal.sheet);assert(!normal.marks.length)}
 finally{normal.dispose()}
});

test('没有印片或旧航次，只能看空白海图和退出，不抛错或落笔',t=>{
 const n={ember:{left:3,prints:[null,{pair:[]},plate(NaN)]}};
 assert.equal(impressions(n).length,0);assert.equal(impressions({}).length,0);
 const b=fixture(t,n,trial());
 assert.match(b.speech(),/无双角印片/);
 b.tap(b.sheet);b.fire('wheel','rail1',{deltaY:1});b.tap('clear');
 assert(b.controls.digit02.disabled&&b.controls.prev.disabled&&b.controls.next.disabled);
 assert.equal(b.marks.length,0);
 b.tap('close');assert.equal(b.exits.length,1);
});

test('高频拖动合帧但不丢末端，回到按下点也不能把拖动当落笔',t=>{
 const original=[globalThis.requestAnimationFrame,globalThis.cancelAnimationFrame];
 const frames=new Map();let ticket=0;
 globalThis.requestAnimationFrame=f=>{frames.set(++ticket,f);return ticket};
 globalThis.cancelAnimationFrame=h=>frames.delete(h);
 t.after(()=>{[globalThis.requestAnimationFrame,globalThis.cancelAnimationFrame]=original});
 const b=fixture(t,log(plate()),trial());
 setBoth(b);
 const send=(type,x)=>b.fire(type,b.sheet,b.point(b.sheet,x,.7));
 send('pointerdown',.37);
 send('pointermove',.39);send('pointermove',.43);send('pointermove',.47);
 assert.equal(frames.size,1);send('pointerup',.37);
 assert.equal(frames.size,0);assert.equal(b.marks.length,0);
 send('pointerdown',.37);send('pointermove',.43);
 const cb=frames.get(ticket);frames.delete(ticket);cb();
 const moved=unproject(b,.5,.5);assert(moved.x<38000);
 send('pointerup',.44);assert(unproject(b,.5,.5).x<moved.x);
 send('pointerdown',.37);send('pointermove',.41);
 b.release();assert.equal(frames.size,0);
});

test('东西南北四处昼夜纸样，分别手输每把尺，弧线过已知试点的半角秒误差带',()=>{
 const cases=[
  [-57000,-77555,0,'sun','17°36′41″','35°29′28″'],
  [122624,-61696,4500,'moon','19°12′11″','35°43′30″'],
  [51456,37888,5500,'moon','47°09′57″','34°20′13″'],
  [-30464,50688,390,'sun','30°17′42″','34°32′20″']
 ];
 for(const [x,z,t,body,a,b] of cases){
  const p={at:t,t,pair:[{body},{body:'s47'}]};
  for(const [i,s] of [a,b].entries()){
   assert.equal(skyRule.read(skyRule.altitude(p,i,{x,z})),s);
   const arc=newArc(skyRule,p,i);
   s.match(/\d+/g).forEach((v,j)=>arc.input(j,v));
   assert(arc.sec>arc.lo&&arc.sec<arc.hi&&!arc.fault);
   assert(strokeDistance(arc,q=>[q.x,q.z],[x,z])<16);
  }
 }
});

for(const [width,height] of [[1280,720],[1440,900]]){
 test('真实烬镜双角手填、末位修正、过期印片与落笔误差 '+width+' × '+height,t=>{
  const p={at:150,t:150,pair:[{body:'sun',name:'太阳',alt:23+11/60+56/3600},
   {body:'s47',name:'北辰',alt:35+1/60+43/3600}]};
  const n={...log(p),time:151,plot:{at:0},fronts:{}};
  const b=fixture(t,n,skyRule,{width,height,mark:(point,plate)=>enterCross(n,point,plate)});
  const boxes=Object.values(b.controls).map(q=>q.getBoundingClientRect());
  assert.equal(boxes.length,27);
  for(const [i,r] of boxes.entries()){
   assert(r.width>=26&&r.height>=34);
   assert(r.left>=0&&r.top>=0&&r.left+r.width<=width&&r.top+r.height<=height);
   for(const k of boxes.slice(i+1))assert(r.left+r.width<=k.left+.01||k.left+k.width<=r.left+.01||
    r.top+r.height<=k.top+.01||k.top+k.height<=r.top+.01);
  }
  b.type(0,['23','11','56']);b.type(1,['35','01','42']);b.tap('plus12');
  assert.match(b.speech(),/太阳 23°11′56″，北辰 35°01′43″/);
  assert(!b.marks.length&&!n.ember.pencil);
  const aim={x:27400,z:-16500};
  const click=pixel(b,aim);
  for(let i=0;i<8;i++)b.fire('wheel',b.sheet,{...b.point(b.sheet,...click),deltaY:-1});
  b.tap(b.sheet,...click);
  precision(sheetOrigin(n),aim);precision(n.ember.pencil,aim);
  const small=n.plot.unlogged;
  assert(small>=8&&small<20);
  const wrong={x:27634.123,z:-16123.456};
  b.tap(b.sheet,...pixel(b,wrong));
  precision(n.ember.pencil,wrong);assert(n.plot.unlogged>small*10);
  const prior=n.plot;
  n.time=250;b.tap(b.sheet,...click);
  precision(n.ember.pencil,aim);assert.equal(n.plot,prior);
  assert.deepEqual(n.ember.prints,[p]);assert.equal(n.ember.left,2);
 });
}
