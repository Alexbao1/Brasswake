import test from 'node:test';
import assert from 'node:assert/strict';
import {crashSample} from '../qa/b15/crash-sample.mjs';
import {step,replay} from '../src/sim/battle.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {settle} from '../src/game/campaign.js';
import {sightLine,takeSight} from '../src/game/sextant.js';
import {sightSheet,pencil,putSight} from '../src/game/sightPlot.js';
import {enterObservation,battlePaper,validObservation} from '../src/game/battleNavigation.js';
import {BattleTools} from '../src/ui/battleTools.js';
import {dist,D} from '../src/math.js';

const sample=crashSample(175);
const battle=c=>replay(c.battle.spec,c.battle.record.commands,c.battle.record.at);
function take(c,w){
 const {n,sky}=battlePaper(c,w),sun=sightLine(n,sky.front,'sun');
 assert.ok(sun);
 const shot=takeSight(n,sun,Math.round(sun.altitude/D*10)/10),sheet=sightSheet(n,shot);
 pencil(sheet,sheet.course,sheet.range);
 const f=putSight(n,shot,sheet);
 assert.ok(f);assert.ok(enterObservation(c,w,n));
 return f;
}
test('接战测位 · 与屏幕太阳同一时空，量图不移动真船，不改战斗重演',()=>{
 const c=structuredClone(sample),w=battle(c),before=structuredClone(c.cruise),prior=structuredClone(w);
 const f=take(c,w);
 assert.deepEqual(c.cruise,before);
 assert.deepEqual(w,prior);
 assert.ok(validObservation(c));
 const recovered=parseArchive(serialized(c)),fresh=battle(recovered);
 assert.deepEqual(recovered.battle.observation,c.battle.observation);
 assert.deepEqual(fresh,w);
 const {n}=battlePaper(c,w);
 assert.equal(n.lastFix.combat,true);
 assert.ok(dist(n.plot,n.fleet[0])<n.lastFix.precision+5);
 assert.equal(n.sights.count,1);assert.equal(n.plot.afloat,0);
 assert.equal(n.lastFix.at,f.at);
 step(fresh,55);step(w,55);assert.deepEqual(fresh,w);
 const {n:later}=battlePaper(recovered,fresh);
 assert.equal(later.plot.x,n.plot.x);assert.equal(later.plot.z,n.plot.z);
 assert.ok(later.plot.afloat>2.74&&later.plot.afloat<2.76&&later.plot.unlogged>0);
 assert.ok(dist(later.plot,later.fleet[0])!==dist(n.plot,n.fleet[0]));
});
test('接战测位 · 旧记录不带测位，倒填时间、伪造位置、跳过熟练度和越界数字均拒绝',()=>{
 const c=structuredClone(sample),w=battle(c);
 assert.ok(validObservation(c));take(c,w);
 for(const delta of [{kind:'lamp0'},{x:1e8},{z:-999999},{bearing:-14},{precision:0},{seconds:4},{read:450},{run:50000},{sights:{count:4,at:3}}]){
  const bad=structuredClone(c);Object.assign(bad.battle.observation,delta);
  assert.ok(!validObservation(bad));assert.throws(()=>parseArchive(serialized(bad)),/观测|存档/);
 }
});
test('战后回到同一条航线 · 只累计最后测位之后的未记航程，不改伤亡、时间或结算',()=>{
 const a=structuredClone(sample),b=structuredClone(sample),w=battle(a);
 step(w,120);a.battle.record.at=b.battle.record.at=w.tick;take(a,w);
 const seen=a.battle.observation;
 for(let i=0;i<12000&&!w.outcome;i++)step(w,1);
 assert.ok(w.outcome);
 for(const c of [a,b]){settle(c,structuredClone(w.outcome));assert.ok(!c.battle)}
 assert.deepEqual(a.cruise.fleet,b.cruise.fleet);
 assert.deepEqual(a.reportBattle,b.reportBattle);
 assert.equal(a.cruise.time,b.cruise.time);
 assert.equal(a.cruise.lastFix.combat,true);
 assert.equal(a.cruise.plot.x,seen.x);
 assert.equal(a.cruise.plot.z,seen.z);
 assert.ok(a.cruise.plot.afloat<b.cruise.plot.afloat);
 assert.ok((a.cruise.plot.unlogged||0)<=(b.cruise.plot.unlogged||0));
 assert.deepEqual(parseArchive(serialized(a)).cruise.sights,a.cruise.sights);
});
test('战斗界面 · 无航行记录不出现远洋海图，Shift 组合键仍能交给舰令',()=>{
 const c=structuredClone(sample),w=battle(c),d={a:{c},spec:c.battle.spec,w,bridge:true,lead:w.ships[0],mode:'chart'};
 const tools=new BattleTools(d);
 assert.ok(tools.canOpen('map'));assert.ok(tools.canOpen('sight'));
 for(const k of ['KeyN','KeyM','KeyO','KeyR'])assert.equal(tools.key({code:k,shiftKey:true}),false);
 d.spec={};assert.equal(tools.canOpen('map'),false);assert.ok(tools.canOpen('spy'));
 d.photo=true;assert.equal(tools.canOpen('spy'),false);
 d.bridge=false;assert.equal(tools.canOpen('map'),false);
});
