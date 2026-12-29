import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bridgeHUD} from '../src/ui/bridge.js';
import {wingPanel,updateWing} from '../src/ui/wingPanel.js';
import {watchViews} from '../src/ui/officers.js';
import {handbook} from '../src/ui/handbook.js';

function fixture(size=3,rules=11){
 const ships=Array.from({length:size},(_,i)=>({
  id:i+1,team:0,name:'舰'+i,division:1,x:30*i,z:12*i,hull:100,s:{drive:'sail',hp:100},type:'kite',
  watch:i?{captain:'',standing:'guard',tactic:'guard',station:'就位',target:0}:null
 }));
 const w={ships,rules,flag:1,officers:{flag:1,links:[]},tick:0,name:'海峡',reefs:[],zones:[],islands:[]};
 return {w,leader:ships[0],a:{options:{}},mode:'chart'};
}
const acts=html=>[...html.matchAll(/data-act="b:wing:(\w+)"/g)].map(m=>m[1]);
test('规则 1–10 与全手动没有新增入口，单舰撤退可撤销',()=>{
 for(let i=1;i<=10;i++)assert.deepEqual(acts(bridgeHUD(fixture(3,i))),[]);
 const d=fixture(1);
 assert.deepEqual(acts(bridgeHUD(d)),['retreat']);
 d.w.withdrawal={};assert.deepEqual(acts(wingPanel(d)),['cancel']);
 delete d.w.officers;assert.deepEqual(acts(bridgeHUD(d)),[]);
});
test('两档 HUD、驾驶台与船首仅一套全队键，保留 Tab、教学及工具',()=>{
 const d=fixture(12);d.w.scenarioId='patrol';d.w.contact='lesson';
 for(const full of [true,false])for(const mode of ['chart','pilot','bow']){
  d.a.options.fullHUD=full;d.mode=mode;
  const html=bridgeHUD(d);
  assert.match(html,full?/bridgeFull/:/bridgeCompact/);
  assert.match(html,/b:bridge.*Tab.*分队旗令/);
  assert.match(html,/battleLesson/);
  assert.match(html,/僚舰 11/);
  assert.deepEqual(acts(html),['strike','guard','form','resume','retreat','wake','abreast','wedge']);
  assert.match(html,/id="wingForms" hidden/);
 }
 d.wingForms=true;assert.match(wingPanel(d),/aria-expanded="true"/);
 d.toolMenu=true;assert.match(wingPanel(d),/data-leaving="false" hidden/);
 d.toolMenu=false;d.tools={active:'spy'};assert.match(wingPanel(d),/data-leaving="false" hidden/);
});
test('只读逐舰收令，替换在途旗号、两阶段改阵和伤退',()=>{
 const d=fixture(),[,a,b]=d.w.ships;
 for(const u of [a,b]){
  u.watch.pending={tactic:'strike',due:u.id*10};
  u.watch.pendingForm={form:'abreast',due:u.id*12};
 }
 const before=structuredClone(d);
 assert.match(wingPanel(d),/护航<em> → 进攻 · 2 待收.*楔阵<em> → 横阵 · 2 待收/);
 assert.deepEqual(d,before);
 a.watch.pending=null;a.watch.tactic='strike';
 a.watch.pendingForm=null;a.watch.formation='abreast';
 b.watch.pending={tactic:'rear',due:42};
 assert.doesNotMatch(wingPanel(d),/→ 进攻/);
 assert.match(wingPanel(d),/→ 后卫 · 1 待收.*→ 横阵 · 1 待收/);
 b.watch.formation='abreast';b.watch.pendingForm=null;
 assert.match(wingPanel(d),/<span>横阵<\/span>/);
 b.disabled=true;assert.doesNotMatch(wingPanel(d),/待收/);
 a.disabled=true;assert.deepEqual(acts(wingPanel(d)),['retreat']);
});
test('原位开合不重造操作键，撤退与取消按真实状态切换',()=>{
 const d=fixture(),forms={hidden:true},line={},trigger={setAttribute(k,v){this[k]=v}};
 const panel={hidden:false,dataset:{wing:'true',leaving:'false'},querySelector:s=>s==='#wingForms'?forms:s==='.wingReading'?line:trigger};
 const root={querySelector:()=>panel};
 d.wingForms=true;updateWing(d,root);
 assert.equal(forms.hidden,false);assert.equal(trigger['aria-expanded'],'true');assert.equal(panel.innerHTML,undefined);
 d.w.withdrawal={};updateWing(d,root);assert.ok(acts(panel.innerHTML).includes('cancel'));
 delete d.w.withdrawal;updateWing(d,root);assert.ok(acts(panel.innerHTML).includes('retreat'));
 d.toolMenu=true;updateWing(d,root);assert.ok(panel.hidden);
});
test('Tab 细分旗令和手册保留',()=>{
 const d=fixture();d.w.ships[1].watch.pendingForm={form:'wake',due:30};
 const html=watchViews.signals({d});
 assert.match(html,/楔阵.*待传达　纵列/s);
 assert.match(html,/pennant:send:focus/);assert.match(html,/pennant:ship:2/);
 assert.match(handbook({d},'battle'),/Tab.*旗令.*Ctrl \+ A.*全选.*分队/s);
});
test('窄屏按 CSS 尺寸核算两档共用的边界',()=>{
 const css=readFileSync(new URL('../src/ui/bridge.css',import.meta.url),'utf8');
 assert.match(css,/width:min\(422px,calc\(100% - 410px\)\)/);
 for(const [w,h] of [[960,600],[1280,720],[1440,900]]){
  const width=Math.min(422,w-410);
  assert.ok(w-33-width>29+336);
  assert.ok(92+16+28+38+5+38<h-29-260);
  assert.ok((width-16-4*4-86)/4>=70);
 }
});
