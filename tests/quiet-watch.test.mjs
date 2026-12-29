import test from 'node:test';
import assert from 'node:assert/strict';
import {bellBanner} from '../src/ui/prologue.js';
import {home} from '../src/ui/landing.js';
import {modalBody,optionsMenu} from '../src/ui/modal.js';
import {OPTIONS} from '../src/ui/archive.js';
import {cueLine} from '../src/ui/lessonLight.js';
import {helmHandles} from '../src/ui/helmHandles.js';
import {watchKeys} from '../src/ui/watchDeck.js';
import {walkEntry,walkHud} from '../src/ui/walkWatch.js';
import {deskMarkup} from '../src/ui/watchTools.js';

const actions=html=>[...html.matchAll(/data-act="([^"]+)"/g)].map(m=>m[1]);
const has=(html,...required)=>{
 const actual=actions(html);
 for(const key of required)assert.ok(actual.includes(key),key);
};
const simple=html=>{
 assert.doesNotMatch(html,/undefined|NaN|点一下|先按|按住|来试试|请先|[。！；]/);
 for(const [,tip] of html.matchAll(/data-tip="([^"]*)"/g))
  assert.ok(tip.length<=22,tip);
};
test('标题只显示入口。设置保留独立选项、滑杆和完整重置',t=>{
 const old=globalThis.document,storage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null}});
 t.after(()=>{if(storage)Object.defineProperty(globalThis,'localStorage',storage);else delete globalThis.localStorage});
 globalThis.document={fullscreenElement:null};
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
 const app={options:{...OPTIONS}},title=home(app),settings=optionsMenu(app);
 has(title,'quick','new','scenario','archive','options','guide','sound','fullscreen');
 assert.doesNotMatch(title,/<small>|<p[ >]/);
 has(settings,'toggle:autoCruise','toggle:shorterSea','toggle:fullHUD','toggle:tips','sound','fullscreen','defaultOptions','back');
 assert.equal(settings.match(/type="range"/g).length,4);
 simple(title);simple(settings);
});
test('海上、战斗六种动力各自保留四个手柄。两舷试射和抢修、离舵与桌上实物仍可用',()=>{
 for(const d of ['sail','living','screw','twin','paddle','vector']){
  const sea=helmHandles(d),fight=helmHandles(d,true);
  has(sea,'nav:port','nav:starboard','nav:ahead','nav:astern');
  has(fight,'b:rudder:-1','b:rudder:1','b:gear:1','b:gear:-1');
  simple(sea+fight);
 }
 const ui=watchKeys()+walkEntry()+walkHud()+deskMarkup();
 has(ui,'nav:volley','nav:volley:port','nav:volley:star','nav:patch','nav:skill','nav:walk','nav:pause','nav:backHelm','nav:takeWheel','nav:spy','nav:book');
 simple(ui);
});
test('引导高亮保留目标动作和键帽，没有动作就不画空行',()=>{
 const q={id:'weighed',cue:{target:'anchor',label:'起锚',key:'Z'}};
 assert.equal(cueLine({},true),'');
 for(const on of [true,false]){
  const html=cueLine(q,on);simple(html);
  assert.match(html,/>Z<.*起锚/);has(html,'nav:light');
  assert.ok(html.includes('aria-pressed="'+on+'"'));
 }
});
test('精简提醒仍需确认不可逆结果，取消和禁用状态分开',()=>{
 const html=modalBody({modal:{kind:'confirm',arg:{title:'删除档案',body:'删除后无法恢复',label:'删除',danger:true,off:true}}});
 has(html,'back','confirm');
 assert.match(html,/删除后无法恢复.*data-act="back".*data-act="confirm"[^>]*danger[^>]*disabled/s);
 assert.doesNotMatch(html,/data-act="back"[^>]*disabled/);
});
test('断钟夜只标亮已有舰技，实中后短报一次，收镜和超时清除',t=>{
 const prior=globalThis.document,lines=[];
 globalThis.document={createElement:()=>({setAttribute(k,v){this[k]=v},remove(){lines.splice(lines.indexOf(this),1)}})};
 t.after(()=>{if(prior)globalThis.document=prior;else delete globalThis.document});
 const root={dataset:{},querySelector:()=>lines[0],append:x=>lines.push(x)};
 const w={time:0,bell:{nets:0}},a={d:{w},preWatch:true,screen:{querySelector:sel=>sel==='.bridgeView'?root:null}};
 bellBanner(a);assert.equal(root.dataset.bellState,'wait');assert.equal(lines.length,0);
 w.time=3;bellBanner(a);assert.equal(root.dataset.bellState,'running');assert.equal(lines.length,0);
 w.time=6.5;w.bell.nets=1;bellBanner(a);bellBanner(a);
 assert.equal(lines.length,1);assert.equal(lines[0].textContent,'拦截舰已中网');assert.equal(lines[0].role,'status');
 a.d.tools={active:true};bellBanner(a);assert.equal(lines.length,0);
 a.d.tools.active=false;bellBanner(a);assert.equal(lines.length,1);
 w.time=10.1;bellBanner(a);assert.equal(lines.length,0);assert.equal(root.dataset.bellState,undefined);
});
