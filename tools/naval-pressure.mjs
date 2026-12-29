// Common openings, same initial equipment and enemy placement. The intervention
// policies only see prompts available at the bridge. Sample them every 150 ms
// of simulation and respond after 400 ms of simulation (800 ms at half speed).
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {approach,seeds} from './naval-trials.mjs';
import {createBattle,order,tick,replay} from '../src/sim/battle.js';
import {STEP} from '../src/sim/world.js';
import {bridgeCue,bridgeAlarm} from '../src/ui/bridgeOrders.js';
import {bridgeSolution} from '../src/ui/bridge.js';
import {openingScreen} from '../src/ui/tacticalAdvice.js';
import {D} from '../src/math.js';

const round=x=>Math.round(x*1000)/1000;
const plans=['auto','auto-first-smoke','port','starboard','recall','recall-first-smoke','recall-cue','auto-cue'];
const run=(options,spec,plan)=>{
 const w=createBattle(spec),f=w.ships[0],send=(cmd,args)=>assert.equal(order(w,[f.id],cmd,args),'');
 const q={options,plan,events:[],ships:w.ships.map(u=>u.type)};
 if(plan.startsWith('recall'))send('retreat');
 else if(plan.startsWith('auto'))send('auto',{value:true});
 else{
  send('gear',{value:3});send('helm',{value:plan==='port'?-1:1});
 }
 if(plan.endsWith('first-smoke'))send('smoke');
 const lag=8;
 // Observe the first 25 s only. Winning a campaign is not measured.
 while(!w.outcome&&w.tick<25/STEP){
  if(w.tick<=5/STEP&&w.tick%3===0&&q.cue==null&&openingScreen(w,f)){
   const solution=bridgeSolution(w,f,null,null);
   const cue=bridgeCue({tick:w.tick,device:f.device,goal:w.goal},solution,bridgeAlarm(f));
   if(cue.key==='N')q.cue=w.tick;
  }
  if(plan.endsWith('cue')&&q.cue+lag===w.tick&&f.smokes)send('smoke');
  const hull=f.hull;
  tick(w);
  if(f.hull<hull){
   q.hit??=round(w.time);
   q.events.push([round(w.time),round(hull-f.hull)]);
  }
  if(w.tick===10/STEP)q.hull10=round(f.hull);
  if(f.disabled)q.disabled??=round(w.time);
 }
 q.hull10??=round(f.hull);
 q.hullEnd=round(f.hull);q.time=round(w.time);q.reason=w.outcome?.reason||'观察止';
 q.smoke=w.commands.find(c=>c.key==='smoke')?.tick;
 q.commands=w.commands;
 if(q.smoke!=null&&plan.endsWith('cue')){
  const recovered=replay(spec,q.commands,w.tick);
  assert.equal(recovered.ships[0].hull,f.hull);
  assert.deepEqual(recovered.withdrawal,w.withdrawal);
 }
 return q;
};
const output=process.argv[2];
if(output)assert.match(output,/^[a-z0-9_-]+$/i);
const rows=[];
for(const [i,seed] of seeds.entries()){
 const options={seed,mission:4,azimuth:(i%8)*45*D,h:((i*3+1)%8)*45*D,
  range:[205,312,345][i%3],form:['screen','wedge','wake','custom'][i%4],time:(i%6)*8};
 const spec=approach(options).battle.spec;
 for(const plan of plans)rows.push(run(options,spec,plan));
}
const summary=plans.map(plan=>{
 const a=rows.filter(r=>r.plan===plan),count=f=>a.filter(f).length;
 return {plan,n:a.length,window:count(r=>r.cue!=null),used:count(r=>r.smoke!=null),
  lost10:count(r=>r.disabled<=10),lost25:count(r=>r.disabled<=25),intact10:count(r=>r.hit==null||r.hit>10),
  avgHull10:round(a.reduce((n,r)=>n+r.hull10,0)/a.length)};
});
console.table(summary);
if(output)writeFileSync(join(fileURLToPath(new URL('../qa/b15/',import.meta.url)),output+'.json'),
 JSON.stringify({step:STEP,summary,rows},null,1)+'\n',{flag:'wx'});
