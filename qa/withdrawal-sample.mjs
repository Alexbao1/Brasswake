// Recreate the pending rear-guard order used by --resume-battle, in memory.
// This is a combat fixture, not a player's saved game or a full first voyage.
import {pathToFileURL,fileURLToPath} from 'node:url';
import {realpath,readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,dirname,basename} from 'node:path';
import assert from 'node:assert/strict';
import {newCampaign,engagePatrol} from '../src/game/campaign.js';
import {Convoy,sailTo} from '../src/game/voyage.js';
import {targetOf,radius} from '../src/game/pilotage.js';
import {acknowledge} from '../src/game/lookout.js';
import {dist} from '../src/math.js';
import {createBattle,order,step,replay} from '../src/sim/battle.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
export function withdrawalSample(){
 const c=newCampaign({lead:'kite',founder:{},seed:42});
 const v=new Convoy(c),{n,lead}=v;
 const target=targetOf(c,'e0');
 assert.ok(sailTo(n,target));
 while(n.time<640&&v.forced==null&&dist(lead,targetOf(c,'e0'))>radius(target)){
  v.step(.45);
  if(n.report)acknowledge(n);
 }
 assert.equal(engagePatrol(c,0,true),'');
 const w=createBattle(c.battle.spec);
 assert.equal(order(w,[w.flag],'fire',{}),'');
 step(w,9);
 assert.equal(order(w,[w.flag],'pennant',{division:2,tactic:'rear'}),'');
 assert.equal(w.ships[1].watch.pending.tactic,'rear');
 c.battle.record={at:w.tick,commands:structuredClone(w.commands),selection:[w.flag],target:0,bridge:true,rate:.5};
 const data=serialized(c),saved=parseArchive(data);
 assert.deepEqual(replay(saved.battle.spec,saved.battle.record.commands,saved.battle.record.at),w);
 step(w,30);assert.equal(w.ships[1].watch.tactic,'rear');
 assert.equal(order(w,[w.flag],'retreat'),'');step(w,5000);
 assert.equal(w.outcome?.reason,'舰队已收拢，脱离交火区');
 return data;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const profile=process.argv[2],id=process.argv[3];
 if(!profile)console.log('PASS',withdrawalSample().length);
 else{
  const dir=await realpath(profile),project=fileURLToPath(new URL('../',import.meta.url));
  const parent=await realpath(join(project,'qa/desktop'));
  assert.equal(dirname(dir),parent);
  assert.match(basename(dir),/^解压 试航 [a-f0-9]{32}$/);
  assert.match(id??'',/^[a-f0-9]{32}$/);
  let game;
  if(process.argv[4]){
   // Only a background two-process diagnostic from this unpacked version.
   const rel=process.argv[4].replaceAll('\\','/');
   assert.match(rel,/^qa\/desktop\/解压 试航 [0-9a-f]{32}\/QA\/[0-9a-f]{32}$/);
   const source=join(project,rel),file=join(source,'Saves','slot.0.json');
   assert.equal(await realpath(file),file);
   const log=await readFile(join(source,'test.txt'),'utf8');
   assert.equal(log.match(/Background test without focus = True/g)?.length,2);
   assert.equal(log.match(/^PASS\r?$/gm)?.length,2);
   assert.equal((await readFile(join(source,'../../files.sha256'),'utf8')),await readFile(join(dir,'files.sha256'),'utf8'));
   game=await readFile(file,'utf8');
   const c=JSON.parse(game).c;
   assert.ok(c.battle?.record?.commands.some(x=>x.key==='pennant'));
   assert.equal(c.cargo.grain.q,12);
  }else game=withdrawalSample();
  const root=join(dir,'QA');
  await mkdir(root); // Fresh verified copy only. Never reuse an existing save directory.
  const target=join(root,id);
  await mkdir(target);
  await mkdir(join(target,'Saves'));
  await writeFile(join(target,'test.txt'),'Time withdrawal from a saved pending order\n',{flag:'wx'});
  await writeFile(join(target,'Saves','slot.0.json'),game,{flag:'wx'});
 }
}
