// The fixture is generated only on a pre-v6 kernel, without a real player file.
// Replaying the frozen requests checks the old motion, gunnery and officer code
// together. Hull descriptions and menu copy may change independently.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {step,order,createBattle,replay} from '../src/sim/battle.js';
import {BATTLE_RULES,practiceSpec} from '../src/game/battleRules.js';
import {newCampaign,engagePatrol} from '../src/game/campaign.js';
import {assignCaptain,recruit} from '../src/game/captains.js';
import {launchFleet,targetOf} from '../src/game/voyage.js';
import {angle,xy} from '../src/math.js';
const path=new URL('../qa/b15/legacy.json',import.meta.url);
const hash=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
const clean=o=>JSON.parse(JSON.stringify(o));
function sample(w){
 const {ships,...rest}=w;
 return {tick:w.tick,seed:w.seed,sha256:hash({...rest,ships:ships.map(({s,points,rightPoints,...unit})=>unit)})};
}
function synthetic(rules){
 const c=newCampaign({company:'海试',lead:'garden',seed:725681});
 assert.equal(recruit(c,'sue'),'');assert.equal(assignCaptain(c,4,'sue','strike',2),'');
 const n=launchFleet(c),p=targetOf(c,'e1'),h=angle(p.h+Math.PI+1.2),at=xy(p,-228,0,h);
 const dx=at.x-n.fleet[0].x,dz=at.z-n.fleet[0].z;
 for(const u of n.fleet){u.x+=dx;u.z+=dz;u.h=h;u.speed=16}
 assert.equal(engagePatrol(c,1,false),'');
 return {...c.battle.spec,rules};
}
function drill(rules,type,bearing){
 return practiceSpec({id:'training',name:'旧版演练',rules,bearing,wind:1.08,seed:159265+rules,
  friends:[type,'swift','mortar'],enemies:['crown','freight','winch'],ai:'line',setup:'cross'});
}
function record(spec,auto=false){
 const w=createBattle(spec),snapshots=[];
 const check=at=>{step(w,at-w.tick);snapshots.push(sample(w))};
 if(auto){
  order(w,[1],'skill',{target:4});
  order(w,[1,2,3],'auto',{value:true});
 }
 check(14);
 if(auto){order(w,[1],'turn',{amount:25});order(w,[1],'throttle',{value:.68})}
 check(69);
 if(auto){order(w,[1],'sail');order(w,[1],'fire',{target:4})}
 check(240);
 if(auto)order(w,[1],'auto',{value:true});
 check(635);check(1131);
 if(auto)order(w,[],'retreat');
 check(Math.ceil(w.limit*20));
 return clean({spec,commands:w.commands,snapshots,won:w.outcome?.won,reason:w.outcome?.reason});
}
function generate(){
 assert.equal(BATTLE_RULES,5,'Only record the untouched old kernel');
 assert.ok(!existsSync(path));
 const cases=[];
 for(const rules of [3,4,5]){
  for(const [type,bearing] of [['winch','line'],['mortar','bow'],['lance','exposed'],['regent','cross']]){
   cases.push(record(clean(drill(rules,type,bearing)),true));
  }
  if(rules>=4)cases.push(record(clean(synthetic(rules))));
 }
 writeFileSync(path,JSON.stringify(cases,null,1)+'\n',{flag:'wx'});
}
export function verifyLegacy(){
 const cases=JSON.parse(readFileSync(path,'utf8'));
 const versions=new Set();let count=0;
 for(const {spec,commands,snapshots,won,reason} of cases){
  versions.add(spec.rules);
  // Snapshots made before an order on the same tick have a shorter log.
  const w=createBattle(spec);
  for(const [i,row] of snapshots.entries()){
   const end=i===snapshots.length-1;
   const seq=commands.filter(c=>c.tick<row.tick||end&&c.tick===row.tick);
   while(w.commands.length<seq.length){
    const c=seq[w.commands.length];step(w,c.tick-w.tick);
    const n=w.commands.length;order(w,c.ids,c.key,c.args);assert.equal(w.commands.length,n+1);
   }
   step(w,row.tick-w.tick);
   assert.deepEqual(sample(w),row,'rules '+spec.rules+' '+spec.name+' @ '+row.tick);
   count++;
  }
  assert.equal(w.outcome?.won,won);assert.equal(w.outcome?.reason,reason);
  assert.deepEqual(sample(replay(spec,commands,w.tick)),snapshots.at(-1));
 }
 assert.deepEqual([...versions],[3,4,5]);assert.equal(cases.length,14);
 return {cases:cases.length,snapshots:count,versions:[...versions]};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.argv[2]==='--record')generate();
 console.log(fileURLToPath(path),verifyLegacy());
}
