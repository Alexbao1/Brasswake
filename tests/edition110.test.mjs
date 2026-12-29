import test from 'node:test';
import assert from 'node:assert/strict';
import {handbook} from '../src/ui/handbook.js';
import {showDeck} from '../src/ui/walkDeck.js';
import {helmHandles} from '../src/ui/helmHandles.js';
import {bridgeHUD,bridgePlan} from '../src/ui/bridge.js';
import {bellSpec} from '../src/game/bellBattle.js';
import {createBattle} from '../src/sim/battle.js';
import {forbiddenAtDesk} from '../src/ui/fitting.js';

test('仪器名称看本航次的实物，旧战键位独立于仪器',()=>{
 const tool=Object.freeze({key:'glass',name:'六分仪'});
 for(const rules of [12,13])for(const ember of [null,{left:0,prints:[]}]){
  const spec={...bellSpec(),rules},w=createBattle(spec),leader=w.ships[0],n={ember};
  const d={w,leader,spec,mode:'pilot',lead:leader,a:{c:{cruise:n},options:{}},tools:{campaign:true}};
  const plan=bridgePlan(w,leader);
  const html=helmHandles(plan.drive,false,plan,!!ember);
  const name=ember?'烬镜':'六分仪',other=ember?'六分仪':'烬镜';
  assert.ok(html.includes('取'+name));assert.ok(!html.includes(other));
  assert.doesNotMatch(html,/代测/);
  assert.equal(handbook(d.a,'plot').includes('航海士代测'),!ember);
  const hud=bridgeHUD(d);
  assert.ok(hud.includes(name));assert.ok(!hud.includes(other));
  assert.equal(hud.includes('瞄准舷炮'),rules===13);
  const v={n,foot:{walk:{tools:[tool]}},deckFocus:'glass'};
  let state;
  showDeck(v,{dataset:{}},(_,s)=>state=s);
  assert.equal(state.tool.name,name);
  assert.equal(state.tool.key,'glass');assert.equal(tool.name,'六分仪');
 }
});

test('海图桌前可以翻片交会，不能隔着海图下舵令',()=>{
 const v={n:{},awayStep:{},a:{say(t){this.text=t}}};
 assert.equal(forbiddenAtDesk(v,'cross'),false);
 assert.equal(forbiddenAtDesk(v,'starboard'),true);
 assert.match(v.a.text,/离舵中 · 无法转向/);
});
