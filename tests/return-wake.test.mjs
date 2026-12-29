import test from 'node:test';
import assert from 'node:assert/strict';
import {startCareer,newCampaign,engagePatrol,settle,validateState} from '../src/game/campaign.js';
import {reconcileWatch} from '../src/game/captains.js';
import {Convoy,targetOf} from '../src/game/voyage.js';
import {shores,globalPoint,QUAY_EDGE,bounds,islets} from '../src/game/archipelago.js';
import {createBattle,tick,order,endBattle} from '../src/sim/battle.js';
import {BATTLE_RULES} from '../src/game/battleRules.js';
import {returnWake} from '../src/game/returnWake.js';
import {parseArchive,serialized} from '../src/ui/archive.js';

// End the encounter through the normal report builder. Only the victory
// is staged: the engine, helm and sails advance through actual combat ticks.
function encounter({powered=false,wing=false,reverse=false,won=true,sheet=false,rules}={}){
 const c=powered?newCampaign():wing?newCampaign({founder:{}}):startCareer();
 if(powered){c.fleet=[c.fleet[0]];reconcileWatch(c)}
 const v=new Convoy(c),p=targetOf(c,'e0'),speed=reverse?-2:7;
 v.n.anchor='up';v.n.gear=reverse?-1:2;
 if(sheet){v.lead.sheet=2;v.lead.sheetSet=2}
 v.n.fleet.forEach((b,i)=>Object.assign(b,{x:p.x-250,z:p.z+155*i,h:0,
  anchored:false,speed,shaft:speed,canvas:powered?0:.7}));
 assert.equal(engagePatrol(c,0,false),'');
 const spec=c.battle.spec;
 if(rules!=null)spec.rules=rules;
 const w=createBattle(spec);
 assert.equal(w.marine,true);
 assert.equal(order(w,[w.flag],'gear',{value:reverse?-1:2}),'');
 // The hands start easing a settled mizzen six seconds into the encounter.
 for(let i=0;i<(sheet?150:40);i++)tick(w);
 endBattle(w,won,'测试结束');
 return {c,spec,w,r:w.outcome,n:v.n,b:v.lead,u:w.ships[0]};
}
function stopped(options){
 const q=encounter(options);
 assert.equal(settle(q.c,q.r),'');assert.equal(q.b.speed,0);
 return q;
}
const pose=n=>n.fleet.map(({id,x,z,h})=>[id,x,z,h]);
const run=q=>returnWake(q.c,q.spec,q.r,q.w);
const reload=c=>new Convoy(parseArchive(serialized(c)));

test('战报接线 · 传真实战场才承接余速和走绳进度，保留玩家原帆索设置',()=>{
 const {c,w,r,b,n,u}=encounter({sheet:true});
 assert.ok(u.sheet<2);
 assert.equal(settle(c,r,w),'');
 assert.equal(b.sheet,u.sheet);assert.equal(b.sheetSet,2);
 assert.equal(b.speed,u.speed);assert.equal(b.canvas,u.canvas);
 assert.equal(n.gear,0);assert.equal(n.anchor,'up');
 const v=reload(c);assert.equal(v.lead.speed,u.speed);v.step(.15,0);
 assert.ok(v.lead.sheet>u.sheet);assert.ok(v.lead.canvas<u.canvas);
 const lost=encounter({won:false});
 assert.equal(settle(lost.c,lost.r,lost.w),'');assert.equal(lost.b.speed,0);
});

test('战后续航 · 有余速但车令归零，海图位姿和战果不变，读档后自然停船',()=>{
 for(const options of [{},{powered:true},{powered:true,reverse:true}]){
  const q=stopped(options),{c,n,b,u,r}=q,positions=pose(n),report=structuredClone(r);
  assert.equal(run(q),true);
  assert.deepEqual(pose(n),positions);assert.deepEqual(r,report);
  assert.ok(Math.abs(u.speed)>1);assert.equal(b.speed,u.speed);assert.equal(b.shaft,u.shaft);
  assert.equal(b.canvas,u.canvas??0);assert.equal(b.anchored,false);
  assert.equal(n.gear,0);assert.equal(b.gear,0);assert.equal(n.hold,null);assert.deepEqual(n.path,[]);
  assert.equal(validateState(c),true);
  const resumed=reload(c),live=new Convoy(c);
  for(const v of [live,resumed]){
   assert.equal(v.lead.speed,u.speed);v.step(.15,0);
   assert.ok(Math.abs(v.lead.speed)>.9*Math.abs(u.speed));
   assert.ok(Math.abs(v.lead.shaft)<Math.abs(u.shaft));
   if(!options.powered)assert.ok(v.lead.canvas>0&&v.lead.canvas<u.canvas);
   for(let i=0;i<400;i++)v.step(.15,0);
   assert.equal(v.n.gear,0);assert.equal(v.lead.speed,0);assert.equal(v.lead.shaft,0);
   assert.equal(v.lead.canvas,0);
  }
  assert.deepEqual(pose(resumed.n),pose(live.n));
 }
});

test('同规则实船余速 · 10 至当前版按各自规则启动和结算',()=>{
 for(let rules=10;rules<=BATTLE_RULES;rules++){
  const q=stopped({rules});
  assert.equal(q.w.rules,rules);
  assert.equal(run(q),true,String(rules));assert.equal(q.b.speed,q.u.speed);
 }
});

test('战后续航 · 无原战场、败退、旧规则、身份错位、非有限状态均不启动',()=>{
 for(const change of [
  q=>q.w=null,q=>q.r=structuredClone(q.r),q=>q.w.rules=q.spec.rules=9,
  q=>q.w.rules=q.spec.rules===11?10:11,q=>q.w.rules=q.spec.rules=BATTLE_RULES+1,q=>q.w.rules=q.spec.rules=12.5,
  q=>q.w.marine=false,q=>q.spec.battleId='another',q=>q.u.disabled=true,
  q=>q.w.flag=2,q=>q.b.h+=Math.PI,q=>q.u.serial++,q=>q.u.speed=NaN,
  q=>q.u.speed=-1,q=>q.u.shaft=85,q=>q.u.canvas=1.01,q=>q.n.gear=2,q=>q.r.atSea.x++,
  q=>q.c.ships[0].type='swift'
 ]){
  const q=stopped();change(q);
  const before=structuredClone(q.n);
  assert.equal(run(q),false,String(change));assert.deepEqual(q.n,before);
 }
 assert.equal(run(stopped({won:false})),false);
});

test('战后续航 · 码头、边界及前方滑行路径危险时整队保持停车',()=>{
 const land=shores[0],rock=islets[0];
 for(const position of [globalPoint(land,0,land.r+QUAY_EDGE+12),
  {x:rock.x-rock.r-95,z:rock.z},
  {x:bounds.right-10,z:-1100},{x:bounds.right-110,z:-1100}]){
  const q=stopped();Object.assign(q.b,position);
  assert.equal(run(q),false);assert.equal(q.b.speed,0);
 }
});

test('战后续航 · 以舰籍号匹配，转向不符的僚舰停船，重叠和追撞先拦下',()=>{
 const q=stopped({wing:true}),wing=q.n.fleet[1],other=q.w.ships.find(u=>u.serial===wing.id&&!u.team);
 q.w.ships.reverse();q.r.log.reverse();wing.h=other.h;
 assert.equal(run(q),true);assert.equal(wing.speed,other.speed);assert.equal(q.b.speed,q.u.speed);
 for(const gap of [0,85]){
  const q=stopped({wing:true}),wing=q.n.fleet[1];
  Object.assign(wing,{x:q.b.x+gap,z:q.b.z,h:Math.PI});
  assert.equal(run(q),false);assert.equal(q.b.speed,0);assert.equal(wing.speed,0);
 }
 const safe=stopped({wing:true});safe.n.fleet[1].h=Math.PI;
 assert.ok(run(safe));assert.equal(safe.n.fleet[1].speed,0);
 const towed=stopped({wing:true}),escort=towed.w.ships[1];
 towed.n.fleet[1].h=escort.h;escort.disabled=true;
 assert.ok(run(towed));assert.ok(towed.b.speed>0);assert.equal(towed.n.fleet[1].speed,0);
});
