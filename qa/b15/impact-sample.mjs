// Natural follow-ups to the standalone repair fixture. No file access or
// changes to the player's campaign. Two S presses, then the listed inputs.
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {repairSample} from './repair-sample.mjs';
import {order,step,replay} from '../../src/sim/battle.js';
import {intelLevel,located} from '../../src/sim/battleIntel.js';
import {lossOf} from '../../src/view/battleWrecks.js';
import {serialized,parseArchive} from '../../src/ui/archive.js';

export const cases={
 adrift:{at:2197,id:2,mode:'adrift',keys:[]},
 roll:{at:1304,id:4,mode:'capsize',keys:['auto']},
 keel:{at:3254,id:3,mode:'broken',keys:[]},
 victory:{at:2065,id:3,mode:'broken',keys:['repair','auto'],won:true},
 defeat:{at:4439,id:1,mode:'capsize',keys:['skill'],won:false}
};
export function impactSample(name='victory',stepsBefore=12){
 const c=repairSample(),{spec,record}=c.battle;
 const target=cases[name];
 assert.ok(target&&Number.isInteger(stepsBefore)&&stepsBefore>0&&target.at-stepsBefore>=record.at);
 const w=replay(spec,record.commands,record.at);
 for(const key of target.keys)assert.equal(order(w,[w.flag],key),'');
 step(w,target.at-stepsBefore-w.tick);
 assert.ok(!w.outcome&&!w.ships[target.id-1].disabled);
 record.at=w.tick;record.commands=structuredClone(w.commands);
 const loaded=parseArchive(serialized(c)),saved=loaded.battle;
 const check=replay(saved.spec,saved.record.commands,saved.record.at);
 assert.deepEqual(check,w);
 step(check,stepsBefore);
 const hull=check.ships[target.id-1];
 assert.equal(hull.outTime,check.time);assert.equal(check.tick,target.at);
 assert.equal(lossOf(check,hull),target.mode);
 assert.equal(check.outcome?.won,target.won);
 assert.ok(located(intelLevel(check,hull)));
 return loaded;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 for(const name of Object.keys(cases)){
  const {spec,record}=impactSample(name).battle;
  const {id,mode,at}=cases[name];
  console.log(name,'rules',spec.rules,record.at,'->',at,'id',id,mode);
 }
}
