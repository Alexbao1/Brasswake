import test from 'node:test';
import assert from 'node:assert/strict';
import {PortraitPrinter} from '../src/ui/portraitPrinter.js';
import {founderPreview} from '../src/game/founder.js';
import {likeness,printBoats} from '../src/ui/portraits.js';

const picture='data:image/webp;base64,UklGRg==';
const ship={type:'kite',paint:1};
class StandIn {
 constructor(){this.posted=[];this.closed=false}
 postMessage(s){this.posted.push(structuredClone(s))}
 terminate(){this.closed=true}
 signal(data){this.onmessage({data})}
}

test('船像 · 一次只送一艘，延迟和重复的回复不覆盖另一个订单，空闲释放',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const worker=new StandIn(),printer=new PortraitPrinter({start:()=>worker,idle:30,timeout:50});
 const first=printer.draw(ship,1);
 assert.deepEqual(worker.posted,[{id:1,ship,level:1}]);
 await assert.rejects(printer.draw(ship,0));
 worker.signal({id:1,url:picture});
 assert.equal(await first,picture);
 t.mock.timers.tick(24);
 const second=printer.draw({type:'swift'},0);
 worker.signal({id:1,url:'data:image/webp;base64,QQ=='});
 t.mock.timers.tick(8);
 assert.equal(worker.closed,false);
 worker.signal({id:2,url:picture});
 assert.equal(await second,picture);
 t.mock.timers.tick(31);
 assert.equal(worker.closed,true);
});
test('船像 · 单次编码失败可恢复。启动失败或超时保留现有船影，拒绝迟到的回复',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const worker=new StandIn(),printer=new PortraitPrinter({start:()=>worker,timeout:40});
 const first=printer.draw(ship,1);
 worker.signal({id:1,error:'贴图中断'});
 await assert.rejects(first,/贴图中断/);
 const second=printer.draw(ship,0);
 worker.signal({id:2,url:'https://unavailable.invalid/portrait.webp'});
 await assert.rejects(second,/数据无效/);
 const third=printer.draw(ship,0);
 worker.signal({id:3,url:picture});
 assert.equal(await third,picture);
 const last=printer.draw(ship,1),late=worker.onmessage;
 t.mock.timers.tick(41);
 await assert.rejects(last,/超时/);
 late({data:{id:4,url:picture}});
 assert.equal(printer.unavailable,true);
 assert.equal(worker.closed,true);
 const blocked=new PortraitPrinter({start(){throw Error('环境不支持')}});
 await assert.rejects(blocked.draw(ship,1),/环境不支持/);
 assert.equal(blocked.unavailable,true);
});
test('船像 · 关战报后换漆、换船再回来，不向旧窗口写图，选中的船换成精细图',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const old=new Map(['window','document','Worker','requestIdleCallback'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 t.after(()=>{for(const [name,d] of old)d?Object.defineProperty(globalThis,name,d):delete globalThis[name]});
 const idle=[],worker=new StandIn();
 let visible=[];
 const element=(v,main=false)=>{
  const markup=likeness(v,main),print=markup.match(/data-print="([^"]+)"/)?.[1];
  assert.ok(print);
  return {dataset:{print,feature:main?'1':'0'},src:'original',isConnected:true,offsetWidth:98,closest:()=>null};
 };
 globalThis.window=globalThis;
 globalThis.requestIdleCallback=fn=>idle.push(fn);
 globalThis.Worker=class {constructor(path){assert.equal(path,'game/ship-portraits.js');return worker}};
 globalThis.document={
  querySelector:s=>s==='[data-print]'?visible.find(el=>el.dataset.print):null,
  querySelectorAll:()=>visible.filter(el=>el.dataset.print)
 };
 const v=founderPreview(42,{lead:'kite',paint:0}).flagship;
 const other=founderPreview(42,{lead:'swift',paint:1}).flagship;
 const before=element(v);visible=[before];
 printBoats({});printBoats({});
 assert.equal(idle.length,1);
 const task=idle.shift()();
 assert.equal(worker.posted[0].level,1);
 before.isConnected=false;
 const next=element(other),back=element(v,true),repaint=element({...v,paint:1});
 visible=[next,back,repaint];
 worker.signal({id:1,url:picture});await task;
 assert.equal(before.src,'original');
 assert.equal(next.src,'original');
 assert.equal(repaint.src,'original');
 assert.equal(back.src,picture);assert.ok(back.dataset.print);
 const second=idle.shift()();
 assert.equal(worker.posted[1].level,0);
 const bigger='data:image/webp;base64,QUJD';
 worker.signal({id:2,url:bigger});await second;
 assert.equal(back.src,bigger);assert.equal(back.dataset.print,undefined);
 assert.equal(next.src,'original');assert.equal(repaint.src,'original');
 const third=idle.shift()();
 assert.equal(worker.posted[2].ship.type,'swift');
 visible=[];
 worker.signal({id:3,url:picture});await third;
 assert.equal(next.src,'original');
 assert.equal(idle.length,0);
 t.mock.timers.tick(91000);
 assert.equal(worker.closed,true);
});
