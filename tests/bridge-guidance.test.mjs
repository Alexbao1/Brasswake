import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Voyage} from '../src/ui/voyage.js';
import {lookoutLine} from '../src/game/lookoutCalls.js';
import {sightingCard} from '../src/ui/seaWatch.js';
import {CAPTAINS} from '../src/game/captains.js';
import {targetOf} from '../src/game/pilotage.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy,caches,berths,sailTo} from '../src/game/voyage.js';
import {mooringError,salvageError} from '../src/game/roadstead.js';

function begin(){
 const c=newCampaign({lead:'kite',seed:42,founder:{}});
 const {n,lead}=new Convoy(c),calls=[];
 const a={say:text=>calls.push(text)};
 const s={n,c,lead,calls,a,closest:()=>null,goal:()=>caches[0]};
 s.press=key=>Voyage.prototype.action.call(s,key);
 return s;
}

test('F · 离港浮标旁和途中提早按下，都不劫走领航或改变手调船头方向',()=>{
 const v=begin(),{n}=v;
 assert.ok(sailTo(n,v.goal()));
 assert.ok(n.path.length);assert.equal(n.going,v.goal().key);
 const copy=JSON.stringify(n);
 v.closest=()=>berths[0];v.press('use');
 v.closest=()=>null;v.press('use');
 assert.equal(JSON.stringify(n),copy);
 assert.match(v.calls[0],/^还差 \d+ 米$/);
 n.path=[];n.going='';n.hold=.16;
 v.press('use');
 assert.equal(n.hold,.16);assert.match(v.calls.at(-1),/^还差 \d+ 米$/);
 const enemy={key:'e0',kind:'enemy',id:0};v.closest=()=>enemy;
 let contact;v.interact=q=>contact=q;v.press('use');assert.equal(contact,enemy);
});

test('J · 在近港停妥后按键选中身旁的港口，与点击引航按钮一致',()=>{
 const v=begin();let target;
 v.goal=()=>berths[1];v.closest=()=>berths[0];
 v.plot=(q,precise)=>{target=q;assert.equal(precise,true)};
 v.press('precision');assert.equal(target,berths[0]);
});

test('抛锚后 · 还有余速时只提示等船停稳，避免误按 Z 把锚拉起来',()=>{
 const {c,n,lead}=begin();
 assert.equal(n.anchor,'down');lead.speed=.4;
 assert.match(mooringError(c,0),/已抛锚 · 未停稳/);assert.doesNotMatch(mooringError(c,0),/Z/);
 Object.assign(lead,{x:caches[0].x,z:caches[0].z});
 assert.match(salvageError(c,0),/已抛锚 · 未停稳/);assert.doesNotMatch(salvageError(c,0),/Z/);
 lead.speed=0;assert.equal(salvageError(c,0),'');
});

test('瞭望 · 二十人按视距报信。第一眼看见帆影不许偷报旗色、人数或敌将',()=>{
 const words=new Set();
 for(const key in CAPTAINS){
  const q=lookoutLine(key,{tier:1});words.add(q);
  assert.doesNotMatch(q,/黑旗|艘|靛羽|私掠|\d/);
  const known=lookoutLine(key,{tier:2});assert.match(known,/黑/);
  assert.notEqual(q,lookoutLine(key,{tier:3,isolated:true}));
 }
 assert.equal(words.size,20);
 const {c,n}=begin(),p=targetOf(c,'e2');n.report={ship:1,id:2,at:0};n.anchor='up';
 Object.assign(n.fleet[0],{x:p.x-1370,z:p.z});Object.assign(n.fleet[1],{x:p.x-926,z:p.z});
 const before=JSON.stringify(c),card=sightingCard(c);
 assert.match(card,/拾潮 · 梅芙/);assert.match(card,/data-lookout="maeve"/);
 assert.doesNotMatch(card,/靛羽|黑旗|[一二三四五六七八九十0-9] *艘|截邮队/);
 assert.equal(JSON.stringify(c),before);
 n.report.ship=0;
 assert.match(sightingCard(c),/旗舰瞭望手/);assert.doesNotMatch(sightingCard(c),/拾潮 · 梅芙/);
 n.report.ship=1;n.report.isolated=true;
 assert.match(sightingCard(c),/中炮/);
});
test('瞭望 · 新报告与读档保留目击者和文字，不启动或补播电子对白',t=>{
 const {c,n}=begin(),p=targetOf(c,'e2');
 n.report={ship:1,id:2,at:0};n.anchor='up';
 Object.assign(n.fleet[0],{x:p.x-1370,z:p.z});Object.assign(n.fleet[1],{x:p.x-926,z:p.z});
 const old=globalThis.document,host={},hud={dataset:{},classList:{toggle(key,on){assert.equal(key,"cabinHelm");assert.ok(!on)}}},words=[];
 globalThis.document={getElementById:id=>id==='navPanel'?host:hud};
 t.after(()=>{globalThis.document=old});
 for(const snapshot of [c,structuredClone(c)]){
  const v=Object.assign(Object.create(Voyage.prototype),{panel:'',c:snapshot,n:snapshot.cruise,mode:'chart',
   a:{audio:{speak:text=>words.push(text)}},view:{canvas:{style:{}}}});
  v.renderPanel();
  assert.match(host.innerHTML,/data-lookout="maeve"/);assert.equal(v.panel,'report');
  assert.equal(v.reportTick,undefined);
 }
 assert.deepEqual(words,[]);
});
