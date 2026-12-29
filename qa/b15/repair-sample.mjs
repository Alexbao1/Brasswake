// In-memory, reproducible career checkpoint for the Windows bridge check.
// Import repairSample() for serialized(repairSample()). Running this file
// directly verifies both control layouts and the real command dispatcher.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {newCampaign,engagePatrol} from '../../src/game/campaign.js';
import {Convoy,sailTo} from '../../src/game/voyage.js';
import {targetOf,radius} from '../../src/game/pilotage.js';
import {acknowledge} from '../../src/game/lookout.js';
import {dist} from '../../src/math.js';
import {createBattle,tick,step,order,replay} from '../../src/sim/battle.js';
import {active} from '../../src/sim/world.js';
import {currentGear} from '../../src/sim/navalHelm.js';
import {bridgeAlarm,bridgeCaptain} from '../../src/ui/bridgeOrders.js';
import {serialized,parseArchive} from '../../src/ui/archive.js';

function restore({battle:{spec,record}}){
 return replay(spec,record.commands,record.at);
}

// Same command log as main.checkpoint(). Leave view optional so the
// loading window frames the ship itself. Command starts paused on load.
function checkpoint(c,w){
 c.battle.record={at:w.tick,commands:structuredClone(w.commands),selection:[bridgeCaptain(w).id],target:0,bridge:true,rate:.5};
 return parseArchive(serialized(c));
}

function burningFlagship(w){
 const u=bridgeCaptain(w);
 assert.ok(!w.outcome&&u&&u.id===w.flag&&w.officers?.flag===u.id,'expected original flagship in command');
 assert.ok(active(w,0).length>1,'need a live wing ship for the fleet and signal panels');
 const a=bridgeAlarm(u,w);
 assert.ok(u.fire>0&&u.hull<u.startHull&&a.reason&&a.available&&!a.ongoing,'expected a real fire and an available repair team');
 return u;
}

export function repairSample(){
 // Follow the same e0 sortie as tools/coast-views.mjs (battle-cadence).
 // Under rule 10 the old seed 42 escort has already been disabled by the
 // first useful fire. Seed 47 leaves both ships under their own command.
 const c=newCampaign({lead:'kite',founder:{},seed:47});
 const v=new Convoy(c),{n,lead}=v,target=targetOf(c,'e0');
 assert.ok(sailTo(n,target),'cannot set course for e0');
 for(let i=0;i<1600&&n.time<640&&v.forced==null&&dist(lead,targetOf(c,'e0'))>radius(target);i++){
  v.step(.45);
  if(n.report)acknowledge(n);
 }
 assert.equal(engagePatrol(c,0,true),'');
 // Archived rule-10 engagement. The five wreck checkpoints depend on its
 // original helm AI, seed and exact hit times. Pin before the first tick.
 c.battle.spec.rules=10;
 const w=createBattle(c.battle.spec),u=bridgeCaptain(w);
 // Two ordinary S presses, 0.10 simulation seconds apart. Keep automatic
 // gunnery and the escort's own captain. Wait for an enemy round to ignite us.
 for(let i=0;i<2;i++){
  assert.equal(order(w,[u.id],'gear',{value:currentGear(w,u)-1}),'');
  if(!i)step(w,2);
 }
 while(!u.fire&&!u.disabled&&!w.outcome&&w.time<120)tick(w);
 burningFlagship(w);
 step(w,20); // allow one second of live play while the fire is still visible
 burningFlagship(w);

 const checked=checkpoint(c,w),loaded=restore(checked);
 const flag=burningFlagship(loaded);
 assert.equal(loaded.tick,w.tick);
 assert.deepEqual(loaded.commands,w.commands);
 assert.deepEqual([flag.hull,flag.fire,flag.kits],[u.hull,u.fire,u.kits]);
 return checked;
}

async function verify(){
 // No document, renderer or settings store. Exercise the controller logic
 // and markup here; the desktop test checks reparenting and hit testing.
 const {Command}=await import('../../src/ui/command.js');
 const {bridgeHUD}=await import('../../src/ui/bridge.js');
 const c=repairSample(),raw=serialized(c);
 for(const fullHUD of [false,true]){
  const loaded=parseArchive(raw),{spec,record}=loaded.battle,w=restore(loaded);
  const u=burningFlagship(w);
  const d=Object.assign(Object.create(Command.prototype),{
   w,spec,selection:record.selection.slice(),targetId:record.target,bridge:record.bridge,
   paused:true,ordersOpen:false,lessonDismissed:true,rate:record.rate,updatePanel(){},
   a:{c:loaded,options:{fullHUD},audio:{play(){}},say:msg=>assert.fail(msg)}
  });
  const html=bridgeHUD(d);
  assert.ok(html.includes(fullHUD?'bridgeFull':'bridgeCompact'));
  for(const id of ['bridgeRescue','bridgeCrew','bridgeTeam','signalState'])assert.ok(html.includes('id="'+id+'"'));
  assert.equal(html.split('data-act="b:repair"').length-1,1);
  assert.equal(html.includes('id="bridgeRepairSeat"'),!fullHUD);
  const before={at:w.tick,time:w.time,hull:u.hull,kits:u.kits,fire:u.fire};
  d.command(['repair']);
  assert.equal(d.paused,false);
  assert.equal(w.commands.length,record.commands.length+1);
  assert.equal(w.commands.at(-1).key,'repair');
  assert.equal(w.commands.at(-1).tick,record.at);
  assert.equal(u.kits,before.kits-1);
  assert.ok(u.repair>0&&u.fire===0&&u.hull>before.hull);
  assert.deepEqual(bridgeAlarm(u,w),{reason:'',ongoing:true,available:false});
  const after={hull:u.hull,kits:u.kits,fire:u.fire,repair:u.repair};
  step(w,40);
  assert.ok(!w.outcome&&u.repair>0&&u.repair<after.repair&&u.fire===0);
  assert.deepEqual(loaded,c,'dispatch must not change the archived campaign');
  const check=restore(checkpoint(loaded,w));
  assert.equal(check.tick,w.tick);
  assert.deepEqual(bridgeCaptain(check),u);
  console.log(JSON.stringify({fullHUD,flag:u.name,allies:active(w,0).length,before,after,afterTwoSeconds:u.repair}));
 }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await verify();
