// Run in a fresh Node process. --plain removes only the isolated observation
// lines from guns.js in memory. No replacement game files are written.
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const here=dirname(fileURLToPath(import.meta.url));
const gunUrl=new URL('../../src/sim/guns.js',import.meta.url);
const hash=data=>createHash('sha256').update(data).digest('hex');
const clean=s=>s.replaceAll('\r\n','\n');
const source=clean(readFileSync(gunUrl,'utf8'));
const plain=process.argv.includes('--plain');
if(process.argv.includes('--before'))throw Error('The original pre-instrumentation baseline has already been recorded.');
const full=process.argv.includes('--full');
const mounts=process.argv.includes('--mounts');
const originalTip=process.argv.includes('--original-tip');
const file=process.argv.find(x=>x.startsWith('--write='))?.slice(8);
let stripped=source,replaced=0;
const hook=plain?registerHooks({load(url,ctx,next){
 const result=next(url,ctx);
 if(url!==gunUrl.href)return result;
 const raw=clean(Buffer.from(result.source).toString('utf8'));
 assert.equal(raw,source);
 stripped=raw.replace(/^import \{[^\n]*\} from '\.\/debrief\.js';\n/gm,'')
  .replace(/^[ \t]*(?:noteMountedShot|noteExplosion|noteSalvo|noteDischarge|closeBatteries|noteCompartment|retireShells)\([^;\n]*\);\n/gm,'');
 assert.equal(raw.split('\n').length-stripped.split('\n').length,8,'Check the observer lines before using the control');
 replaced++;return {...result,source:stripped};
}}):null;
const {createBattle,tick,order,SCENARIOS}=await import('../../src/sim/battle.js');
const {newCampaign,engagePatrol}=await import('../../src/game/campaign.js');
const {Convoy,targetOf}=await import('../../src/game/voyage.js');
const {practiceSpec,BATTLE_RULES}=await import('../../src/game/battleRules.js');
const {xy,rng}=await import('../../src/math.js');
hook?.deregister();assert.equal(replaced,+plain);
const random=rng(20261219);
const seeds=Array.from({length:full?16:1},()=>random()*4294967296>>>0);
// The tutorial text changed during parallel integration. The optional frozen
// input reproduces the precise pre-integration spec, including its display tip
// and the rules version current at the time of capture.
const training=originalTip?{...SCENARIOS[0],tip:'敌舰将从右前方经过。观察左右射界，在火线重叠前转舵。'}:SCENARIOS[0];
const rows=[];
function run(label,spec,policy){
 const w=createBattle(originalTip&&spec.rules!==1?{...spec,rules:2}:spec);
 const checksum=createHash('sha256');
 // Every step checks the random stream, event counters and live populations.
 // Compare the complete non-observer world at checkpoints and at the finish.
 const snap=()=>{
  const {debriefTrace, ...state}=w;
  if(w.outcome){const {debrief,...outcome}=w.outcome;state.outcome=outcome}
  checksum.update(JSON.stringify(state));
 };
 const blue=w.ships.filter(s=>!s.team).map(s=>s.id);
 if(policy==='auto')assert.equal(order(w,blue,'auto',{value:true}),'');
 if(policy==='retreat')assert.equal(order(w,[],'retreat'),'');
 if(policy==='mount')assert.equal(order(w,[1],'skill',{target:w.priority}),'');
 if(policy==='manual'){
  assert.equal(order(w,[blue[0]],'attack',{target:w.priority}),'');
 }
 snap();
 while(!w.outcome&&w.tick<Math.round(20*w.limit)+1){
  if(policy==='manual'&&w.tick===80){
   const ids=w.ships.filter(s=>!s.team&&!s.disabled).map(s=>s.id);
   if(ids.length)assert.equal(order(w,ids,'auto',{value:true}),'');
  }
  tick(w);
  if(policy==='mount'&&!w.outcome&&w.tick===140)assert.equal(order(w,[],'retreat'),'');
  checksum.update(JSON.stringify([w.tick,w.seed,w.event,w.entity,w.entry,w.shots.length,w.pending.length,w.flights.length]));
  if(w.tick===10||w.tick%400===0)snap();
 }
 assert.ok(w.outcome);snap();
 rows.push({label,seed:spec.seed,tick:w.tick,random:w.seed,events:w.event,entity:w.entity,
  reason:w.outcome.reason,won:w.outcome.won,world:checksum.digest('hex')});
}
for(const seed of seeds){
 const c=newCampaign({seed});
 c.watch.manual=true; // This fixture explicitly automates a multi-selection.
 const v=new Convoy(c);
 Object.assign(v.lead,xy(targetOf(c,'e0'),196,0,1.25),{h:.45});
 assert.equal(engagePatrol(c,0,true),'');
 run('patrol',c.battle.spec,'manual');
 run('training',{...training,seed},'auto');
 run('strait',{...SCENARIOS[1],seed},'auto');
 run('aviation',{...SCENARIOS[2],seed},'auto');
 run('retreat',{...training,seed},'retreat');
 run('legacy',{...training,seed,rules:1},'auto');
 if(mounts)for(const type of ['lance','manta','mortar','organ']){
  run(type,practiceSpec({...training,seed,bearing:'bow',friends:[type],enemies:['regent']}),'mount');
 }
}
const answer={mode:plain?'plain':'observed',originalTip,mounts,rules:originalTip?2:BATTLE_RULES,node:process.version,
 guns:hash(stripped),source:hash(source),seeds,rows};
if(file){
 assert.match(file,/^[a-zA-Z0-9_-]+$/);
 writeFileSync(join(here,file+'.json'),JSON.stringify(answer,null,1)+'\n',{flag:'wx'});
}
console.log(JSON.stringify(file?{file,count:rows.length,mode:answer.mode,originalTip}:answer));
