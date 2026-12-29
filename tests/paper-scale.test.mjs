import test from 'node:test';
import assert from 'node:assert/strict';
import {startCareer,moor} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {berths,bounds,shores} from '../src/game/archipelago.js';
import {cellSize,cols} from '../src/game/survey.js';
import {sheetOrigin} from '../src/game/paperLog.js';
import {mile} from '../src/game/openingPassage.js';
import {mountPlotter,plotSpace,zoomSheet,mapHit} from '../src/ui/seaChart.js';
import {mountPortChart} from '../src/ui/portChart.js';
import {paperUnder,sheetGrid} from '../src/ui/paperScale.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' ≠ '+b);
const same=(a,b)=>{near(a.x,b.x);near(a.z,b.z)};

test('保留原海区、近岸、港池与独立量图纸图宽，连续 13 档双向等比过渡',()=>{
 const canvas={width:1530,height:1200};
 let level=0,prior;
 const scales=[];
 for(let i=0;i<=12;i++){
  canvas._paper={level};
  const width=canvas.width/plotSpace(canvas).k;
  scales.push(width);
  if(prior)assert.ok(prior/width>1.25&&prior/width<1.6);
  const spacing=sheetGrid(level)*plotSpace(canvas).k;
  assert.ok(spacing>=50&&spacing<=110);
  prior=width;level=zoomSheet(level,'in');
 }
 near(scales[4],48000);near(scales[8],8500);near(scales[12],2750);
 assert.equal(zoomSheet(0,'region'),1);assert.equal(zoomSheet(0,'local'),2);
 for(let i=12;i>=0;i--){
  canvas._paper={level};near(canvas.width/plotSpace(canvas).k,scales[i]);
  level=zoomSheet(level,'out');
 }
 assert.equal(level,0);
 canvas._paper={level:1,letter:true};
 near(canvas.width/plotSpace(canvas).k,44*mile);
});

function paperRoom(t){
 const prior=[globalThis.document,globalThis.Path2D],buttons=new Map();
 const panel={querySelectorAll:()=>[],querySelector:key=>{
  if(!buttons.has(key))buttons.set(key,{});
  return buttons.get(key);
 }};
 const make=()=>{
  const canvas={width:1530,height:1200,ownerDocument:globalThis.document,dataset:{method:'course'},
   closest:()=>panel,getBoundingClientRect:()=>({left:28,top:15,width:714,height:560})};
  const gradient=()=>({addColorStop(){}});
  const ctx=new Proxy({canvas,measureText:s=>({width:s.length*15}),
   createLinearGradient:gradient,createRadialGradient:gradient,
   createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(()=>{})});
  canvas.getContext=()=>ctx;return canvas;
 };
 globalThis.document={createElement:make,getElementById:()=>({})};
 globalThis.Path2D=class {};
 t.after(()=>{[globalThis.document,globalThis.Path2D]=prior});
 const c=startCareer({seed:42,lead:'kite'});
 new Convoy(c);
 Object.assign(c.cruise.plot,{x:385,z:-650});
 const a={page:'chart',c:structuredClone(c),to:1};
 assert.equal(moor(a.c,0),'');
 const pier=make();a.screen={querySelector:()=>pier};mountPortChart(a);
 const orders=[];
 let sea,level=0,foot=null;
 const mark=p=>{foot=p;resize()};
 function resize(order){
  if(order)level=zoomSheet(level,order);
  sea=make();
  mountPlotter(sea,c,null,true,level,p=>orders.push(p),resize,null,false,foot,mark);
 }
 resize();
 const event=([u,v],dy=-1)=>({clientX:28+u*714/1530,clientY:15+v*560/1200,
  deltaY:dy,pointerId:7,button:0,preventDefault(){},stopPropagation(){}});
 return {a,c,pier,sea:()=>sea,resize,orders,event,button:panel.querySelector};
}

test('离家千里处滚轮逐档放大再退回，换画布保住鼠标下的同一点，两张纸都不添墨',t=>{
 const {c,a,pier,sea,event,orders}=paperRoom(t);
 const before=structuredClone([c.cruise,a.c.cruise]);
 const anchor={x:42979,z:-20203},uv=plotSpace(sea()).at(anchor);
 const old=sea();
 for(const delta of [-1,1])for(let i=1;i<=12;i++){
  for(const sheet of [sea(),pier])sheet.onwheel(event(uv,delta));
  const level=delta===-1?i/4:3-i/4;
  for(const sheet of [sea(),pier]){
   assert.equal(sheet._paper.level,level);
   same(paperUnder(sheet,uv),anchor);
   assert.ok(sheet._points.every(p=>p.kind==='port'&&p.id===0));
  }
 }
 old.onwheel(event(uv));old.onclick(event(uv));
 assert.equal(sea()._paper.level,0);assert.equal(orders.length,0);
 assert.deepEqual([c.cruise,a.c.cruise],before);
});

test('纸面拖动不发航令，尺脚不滑移，纸位重置到出发锚地，换档不沿用上张纸',t=>{
 const {c,sea,pier,event,orders,resize,button}=paperRoom(t);
 const source=event([590,440]),target=event([770,592]);
 const drag=(sheet,skipMove=false)=>{
  sheet.onpointerdown(source);
  if(!skipMove){
   const p=paperUnder(sheet,[590,440]);
   sheet.onpointermove(target);
   same(p,paperUnder(sheet,[770,592]));
  }
  sheet.onpointerup(target);sheet.onclick(target);
 };
 drag(sea(),true);assert.equal(orders.length,0);
 drag(pier,true);
 function local(){
  button('[data-act="nav:zoom:local"]').onclick();
  if(sea()._paper.level!==2)resize('local');
 }
 local();
 const home=sheetOrigin(c.cruise);
 same(sea()._paper,home);assert.notEqual(home.x,c.cruise.plot.x);
 c.cruise.fleet[0].x+=1320;c.cruise.plot.x+=870;
 local();same(sea()._paper,home);
 const before=paperUnder(sea(),[590,440]);
 sea().oncontextmenu(source);
 same(sea()._paper.foot,before);
 drag(sea());
 same(before,paperUnder(sea(),[770,592]));same(before,sea()._paper.foot);
 assert.equal(orders.length,0);
 local();same(sea()._paper,home);
 drag(sea(),true);assert.equal(orders.length,0);
 sea().onpointerdown(target);sea().onpointerup(target);sea().onclick(target);assert.equal(orders.length,1);
 c.cruise.time+=1;resize();same(sea()._paper,home);
});

test('港名已经公开时，未测绘一侧的岸也不能吸附到外锚地，铅笔不算落墨',t=>{
 const {c,sea,resize,event}=paperRoom(t);
 const q=shores[0],p={x:q.x-128,z:q.z-126};
 const index=Math.floor((p.z-bounds.top)/cellSize)*cols+Math.floor((p.x-bounds.left)/cellSize);
 const word={[index>>>5]:(1<<(index&31))>>>0};
 const n=c.cruise;
 n.survey={...n.survey,count:0,tiles:{}};
 n.plot.pencil=word;resize('local');
 const click=()=>mapHit(sea(),event(plotSpace(sea()).at(p)),c);
 assert.equal(click().kind,undefined);same(click(),p);
 n.survey={...n.survey,count:1,tiles:word};delete n.plot.pencil;
 resize();assert.equal(click(),berths[0]);
});

