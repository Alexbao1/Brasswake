import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,startCareer} from '../src/game/campaign.js';
import {stats,TYPES,vessel} from '../src/game/hulls.js';
import {group} from '../src/game/company.js';
import {meridianChapter} from '../src/game/meridianChapter.js';
import {mountGalleryArt} from '../src/ui/album.js';
import {dock,dockAction,trialShip,resetTrial,showroom,traits,materialsCard,welcomeCard} from '../src/ui/dock.js';
import {relicAction} from '../src/ui/heirlooms.js';
import {previewWindow} from '../src/ui/previewControls.js';

function desk(c){
 const a={page:'dock',tab:{dock:'status'},c,filterDock:-1,focus:c.fleet[0],anchor:{reset(){},faceBattery(){}},render(){},trialShip(){return trialShip(this)}};
 resetTrial(a,group(c)[0]);
 return a;
}
function check(html){
 assert.doesNotMatch(html,/undefined|NaN|看看|先在「|先起锚|按住 Shift|拖动旋转|滚轮缩放|点选珍藏|试色不会|图纸，不会|鼠标|往后想|用现在的配件|只换建造|先试着开一圈|货物以箱计量|数值越小|射界是炮口|可在上方|选择要换下/);
 assert.doesNotMatch(html,/<(?:p|small)[^>]*>\s*<\/(?:p|small)>/);
 return html;
}
test('48 型实船保留舰技、航务、冷却与画册，故事归手记',()=>{
 assert.equal(TYPES.length,48);
 for(const k of TYPES){
  const demo=vessel(k,0),s=stats(demo),a={demo,page:'showroom',showTab:'overview',anchor:{}};
  const html=check(showroom(a));
  const fields=check(traits(s,true,demo));
  for(const name of [s.trait.action,s.trait.job,'冷却 '+s.trait.cool+' 秒'])assert.ok(fields.includes(name),k+' '+name);
  assert.doesNotMatch(fields,/。|按 G|再按/);
  assert.match(html,/yardStats[\s\S]+data-act="trial"/);
  assert.doesNotMatch(html,/船厂轶事|船匠手记/);
  let art='';
  const room={querySelector:()=>null,insertAdjacentHTML(where,s){assert.equal(where,'beforeend');art=s}};
  a.screen={querySelector:()=>room,querySelectorAll:()=>[]};
  mountGalleryArt(a);
  assert.match(art,/data-print-mode="model"/);
  assert.match(art,/data-print-mode="art"/);
  a.showTab='memo';assert.match(check(showroom(a)),/船匠手记/);
 }
});
test('新旧船坞、编队、涂装、装配和柜台只读渲染',()=>{
 for(const c of [newCampaign({bonus:true}),startCareer({pack:meridianChapter})]){
  const a=desk(c),v=group(c)[0],before=structuredClone(c);
  const page=check(dock(a));
  assert.ok(page.includes(v.name));assert.match(page,/roster:.*division:4.*船员经验/s);
  check(welcomeCard(a,v));assert.match(check(materialsCard(a)),/matBuy:steel:10.*matBuy:cores:10/s);
  assert.match(check(previewWindow(a,v)),/data-starter-view.*data-metric-rule/s);
  a.tab.dock='fit';
  for(const slot of [0,1,2,3,5]){
   dockAction(a,'slot',String(slot));const view=check(dock(a));
   assert.match(view,/data-act="equip".*loadPlan.*savePlan.*original/s);
   if(slot!==5)assert.match(view,/fitOption:0/);
  }
  a.tab.dock='paint';assert.match(check(dock(a)),/tryPaint:0.*trySkin:0.*applyPaint/s);
  a.tab.dock='record';assert.match(check(dock(a)),/出海磨损.*养护费加成/s);
  a.tab.dock='relics';assert.doesNotMatch(check(dock(a)),/relicHelp|relicVacant/);
  relicAction(a,'pick','scale');const locked=check(dock(a));
  assert.match(locked,/竞得 1 艘船/);assert.doesNotMatch(locked,/relic:apply:scale/);
  assert.deepEqual(c,before);
 }
});
test('新档发动机报价保留两个门槛，待装操作不能直接购买',()=>{
 const a=desk(startCareer({pack:meridianChapter}));
 a.tab.dock='fit';dockAction(a,'slot','1');
 for(const [i,threshold] of [[1,'3 趟 / 3 港'],[2,'2 趟 / 2 港']]){
  dockAction(a,'fitOption',String(i));
  const html=check(dock(a));
  assert.ok(html.includes(threshold));
  assert.match(html,/data-act="equip"[^>]*disabled/);
  assert.doesNotMatch(html,/先去一座外港|再跑一趟/);
 }
});
