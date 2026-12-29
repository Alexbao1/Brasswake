import test from 'node:test';
import assert from 'node:assert/strict';
import {vessel} from '../../src/game/hulls.js';
import {BATTLE_RULES} from '../../src/game/battleRules.js';
import {createBattle,battleReport} from '../../src/sim/battle.js';
import {modalBody} from '../../src/ui/modal.js';

test('战后实船画 · 同型同号不同来历，友舰用实舰，敌舰只用型录',()=>{
 const sail=faction=>({...vessel('kite',4),drivetrain:'sail',faction});
 const friends=[sail('court')],enemies=[sail('league')];
 const w=createBattle({id:'training',name:'舰籍核验',rules:BATTLE_RULES,wind:0,
  weather:'fair',reefs:[],seed:17287,friends,enemies});
 const report={...battleReport(w),income:0,steel:0,cores:0,name:'归航'};
 const rows=(kind,ships)=>modalBody({c:{ships},d:kind==='report'?{w}:null,
  modal:{kind,arg:report}}).split('resultGrid resultLine ').slice(1);
 for(const [friend,enemy] of [rows('report',[]),rows('oldReport',friends)]){
  assert.match(friend,/data-print="kite-sail-court-/);
  assert.match(friend,/src="data:image\/svg\+xml,/);
  assert.match(enemy,/isEnemy/);
  assert.doesNotMatch(enemy,/data-print|src="data:image/);
 }
 assert.doesNotMatch(rows('oldReport',[])[0],/data-print/);
});
