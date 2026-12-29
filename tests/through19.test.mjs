import test from 'node:test';
import assert from 'node:assert/strict';
import {bellSpec} from '../src/game/bellBattle.js';
import {createBattle} from '../src/sim/battle.js';
import {boardBell} from '../src/ui/prologue.js';
import {angle,xy,direction,dist} from '../src/math.js';
import {bayBodies} from '../src/game/world/bayBodies.js';
import {clear} from '../src/game/pilotage.js';
import {baySites} from '../src/game/world/baySites.js';
import {lights} from '../src/game/firstTide.js';
import {gap,box} from '../qa/world/coves19/waters.mjs';
import {lightCard} from '../src/ui/coveWatch.js';
import {physicalWatch,nextSeat} from '../src/ui/battleCamera.js';
test('灯座 · 同一纸位、实物、近镜与双柱，同时保留旧粮路',t=>{
 const oldPaper={x:54634,z:-35188};
 const three=bayBodies.filter(p=>p.site==='white');
 const widths=three.map(p=>gap(box,oldPaper,p));
 t.diagnostic('旧粮路净距 '+widths.map(d=>d.toFixed(3)).join('/')+' 米');
 assert.equal(three.length,3);
 assert.ok(widths.every(d=>d>53));
 assert.ok(clear(box,oldPaper,45));
 for(const [key,q] of Object.entries(lights)){
  const p=baySites.find(u=>u.key===key);
  assert.equal(dist(p,q),0);
 }
 assert.equal(Object.keys(lights).length,2);
 const h=lightCard({lead:box,c:{tide:{sight:''}}});
 assert.match(h,/navCurtain.*role="dialog"/);
 assert.equal(h.match(/data-act="nav:transit:/g).length,2);
 assert.ok(three.every(p=>Math.abs(angle(direction(box,p)-direction(box,lights.white)))<1e-7));
});
test('序章 · 取景从实际舵位量到拦截舰甲板，右向偏心与舰艏坐标都适用',()=>{
 for(const eye of [[-37.91,35.8,0],[-28,29,6],null]){
  const w=createBattle(bellSpec()),u=w.ships[0],p=w.ships[3];u.h=.2;
  const seat={eye};
  const view={ships:new Map([[u.id,{model:{userData:{helmSeat:seat}}}]])};
  const d={w,leader:u,a:{options:{}},view,changeView(m){this.mode=m}};
  boardBell(d);
  assert.equal(d.targetId,p.id);assert.equal(d.mode,'pilot');assert.ok(d.paused);
  const q=eye?xy(u,eye[0],eye[2]):u;
  assert.ok(Math.abs(angle(u.h+d.look-direction(q,p)))<1e-9);
  if(eye)assert.ok(Math.abs(eye[1]+dist(q,p)*Math.tan(d.tilt)-(p.s.deck+1))<1e-7);
  else assert.equal(d.tilt,-.07);
  assert.equal(w.commands.length,0);
  assert.equal(physicalWatch(d),false);
  seat.walk={tools:[{key:'chart'}]};
  assert.equal(nextSeat('pilot',d),'chart');
  w.rules=11;
  assert.equal(nextSeat('pilot',d),'bow');
 }
});
