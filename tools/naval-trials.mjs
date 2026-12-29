// Paired motion and battle measurements. Every chart contact below starts
// from a disposable in-memory campaign. There is no browser or save access.
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname,join} from 'node:path';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {SCENARIOS,createBattle,tick,order} from '../src/sim/battle.js';
import {active,spotted,STEP} from '../src/sim/world.js';
import {gearFraction,advanceDrive} from '../src/sim/navalMotion.js';
import {practiceSpec,BATTLE_RULES} from '../src/game/battleRules.js';
import {newCampaign,engagePatrol,validateState} from '../src/game/campaign.js';
import {addShip} from '../src/game/company.js';
import {HULLS} from '../src/game/hulls.js';
import {certificate} from '../src/game/keel.js';
import {Convoy,targetOf} from '../src/game/voyage.js';
import {D,angle,dist,xy} from '../src/math.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const round=x=>Number.isFinite(x)?Math.round(x*1000)/1000:null;
export const stamp=()=>Object.fromEntries(['sim/navalMotion','sim/navalHelm','sim/navalWithdrawal','sim/navalMounts','sim/navalBattery','sim/contact',
 'sim/navalTraffic','sim/navalSail','sim/ram','sim/cradle','game/propulsion','game/shipSize','game/founder','game/captains','game/patrols','game/hulls',
 'sim/helm','sim/world','sim/battle','sim/guns','sim/devices','sim/officers','sim/whaling','sim/barrage','game/battleRules','game/campaign','game/seaLog','game/seaOrders','game/pilotage']
 .map(f=>[f,createHash('sha256').update(readFileSync(join(root,'src',f+'.js'))).digest('hex').slice(0,16)]));

export const seeds=Array.from({length:24},(_,i)=>82391+613*i);
// Three-ship stress fixtures need a second escort. Use a registered
// additional hull, leaving the real two-ship opening for patrol trials.
export function addScout(c){
 assert.equal(c.fleet.length,2);
 const paper=certificate(c.birthSeed,HULLS.swift,'partner',0);
 Object.assign(paper,{paint:2,flag:1});paper.fit[1]=0;
 const scout=addShip(c,'swift','编队演练',{paper,name:'前哨'});
 scout.drivetrain='sail';
 c.fleet.splice(1,0,c.fleet.pop());
 c.watch.posts[scout.id]={captain:'yan',tactic:'guard'};
 c.watch.posts[c.fleet[2]]={captain:'maeve',tactic:'strike'};
 return c;
}
export function approach({seed=seeds[0],mission=0,lead='kite',h=0,azimuth=0,range=310,
 form='screen',manual=false,lesson=false,speed=8,gear=2,time=0,founder=null,wind,scout=false,post}={}){
 const c=newCampaign({lead,seed,founder});
 if(scout)addScout(c);
 if(post)c.watch.posts[c.fleet[1]]={...post};
 c.watch.manual=manual;
 const v=new Convoy(c),n=v.n;
 Object.assign(n,{anchor:'up',lines:false,time,form,gear,legMiles:1150});
 if(Number.isFinite(wind))n.wind=wind;
 const p=targetOf(c,'e'+mission),pos=xy(p,-range,0,azimuth);
 for(const [i,q] of n.fleet.entries()){
  Object.assign(q,i?v.station(i):pos,{h,speed,gear,shaft:speed,anchored:false,
   vx:Math.cos(h)*speed,vz:Math.sin(h)*speed});
  if(founder&&q.drive==='sail')q.canvas=gearFraction(gear);
 }
 const failure=engagePatrol(c,mission,lesson);
 assert.equal(failure,'');
 validateState(c);
 return c;
}
export function shipMotion(type){
 const s=createBattle({friends:[type],enemies:['kite']}).ships[0].s;
 const output={type,length:s.length,speed:s.speed};
 for(const [name,start,gear,helm] of [['stop',1,0,0],['reverse',1,-1,0],['cold',0,3,0],['full',1,3,1],['cruise',.68,2,1],['ahead',.35,1,1],['astern',-.3,-1,1],['idle',0,0,1]]){
  const u={h:0,speed:start*s.speed,x:0,z:0};
  const speed=gearFraction(gear)*s.speed;
  const out=output[name]={};
  for(let frame=1;frame<=1200;frame++){
   advanceDrive(u,s,{speed,helm},STEP);
   u.x+=Math.cos(u.h)*u.speed*STEP;u.z+=Math.sin(u.h)*u.speed*STEP;
   const time=round(frame*STEP);
   if(name==='stop'&&u.speed===0){out.stopped=time;out.distance=round(u.x);break}
   if(name==='reverse'&&u.speed<0)out.reversed??=time;
   if(name==='cold'&&u.speed>=s.speed*.9)out.ninetyPercent??=time;
   if(u.h>=Math.PI/2&&out.quarter==null){
    out.quarter=time;out.advance=round(u.x);out.transfer=round(u.z);
   }
   if([20,60,120,200,400].includes(frame))out[time]={speed:round(u.speed),course:round(u.h/D),wheel:round(u.wheel)};
  }
 }
 return output;
}

export function engagement(spec,policy,control=false){
 const w=createBattle(spec),all=active(w,0),flag=all[0];
 // Single treatment control: identical rules, crew, positions, speed,
 // visibility, random stream and input. Only start with guns already out.
 if(control)for(const u of w.ships)delete u.unlash;
 const ids=w.officers?[flag.id]:all.map(u=>u.id);
 const t=w.ships[w.priority-1];
 const result={seed:spec.seed,rules:w.rules,policy,blue:all.map(u=>u.type),red:active(w,1).map(u=>u.type),
  spotted:spotted(w,t),range:round(dist(flag,t)),wind:round(w.wind),marine:!!w.marine};
 if(policy==='retreat')assert.equal(order(w,[],'retreat'),'');
 if(policy==='auto')assert.equal(order(w,ids,'auto',{value:true}),'');
 if(['open','focus','pursue','intercept'].includes(policy)){
  // Try one unassigned broadside or forward harpoon, then join the
  // same autonomous pursuit. Keep the denial if a friendly blocks it.
  const a=flag.device==='winch'?'skill':'fire';
  result.opening={key:a,error:order(w,[flag.id],a)};
  if(policy==='focus'||policy==='intercept'){
   const command=policy==='focus'?{tactic:'focus',target:t.id}:{tactic:'strike'};
   assert.equal(order(w,ids,'pennant',command),'');
  }
  if(policy==='pursue')assert.equal(order(w,[flag.id],'attack',{target:t.id}),'');
  else assert.equal(order(w,ids,'auto',{value:true}),'');
 }
 if(policy==='sail')assert.equal(order(w,[flag.id],'gear',{value:3}),'');
 const blocks={},lastH=flag.h;
 for(let i=0;i<=Math.ceil(w.limit/STEP)&&!w.outcome;i++){
  tick(w);
  if(!result.shot&&w.ships.some(u=>u.score.shots))result.shot=round(w.time);
  if(!result.hit&&w.ships.some(u=>u.hull<u.startHull-.001))result.hit=round(w.time);
  if(!result.firstOut&&w.ships.some(u=>u.disabled))result.firstOut=round(w.time);
  if(!result.halfFlag&&flag.hull<.5*flag.startHull)result.halfFlag=round(w.time);
  if(flag.disabled&&!result.lostFlag)result.lostFlag=round(w.time);
  if(w.tick===200)result.at10={heading:round(angle(flag.h-lastH)/D),speed:round(flag.speed),health:round(flag.hull/flag.startHull)};
  if(w.withdrawal){
   const key=w.withdrawal.reason;
   blocks[key]=(blocks[key]||0)+1;
  }
 }
 assert.ok(w.outcome);
 if(w.withdrawal)Object.assign(result,{blocks,sailed:round(w.withdrawal.travel),flag:w.withdrawal.flag});
 return {...result,commands:w.commands,received:all.reduce((n,s)=>n+(s.officerLog?.orders||0),0),won:w.outcome.won,reason:w.outcome.reason,time:round(w.time),
  remaining:active(w,0).length,hull:round(all.reduce((s,u)=>s+u.hull,0)/all.reduce((s,u)=>s+u.startHull,0))};
}

export function trial(sample=12){
 const inputs=stamp(),rows=[],motion=['swift','kite','winch','regent'].map(shipMotion);
 for(const [i,seed] of seeds.slice(0,sample).entries()){
  for(const bearing of ['bow','line']){
   const spec=practiceSpec({...SCENARIOS[0],seed,bearing,friends:['kite','winch','swift'],enemies:['kite','winch','swift']});
   for(const rules of [5,6]){
    rows.push({group:'drill-'+bearing,...engagement({...spec,rules},'auto')});
   }
  }
  for(const mission of [0,2,4]){
   const options={seed,mission,azimuth:(i%8)*45*D,h:((i*3+1)%8)*45*D,
    range:[205,312,345][i%3],form:['screen','wedge','wake','custom'][i%4],
    time:(i%6)*8};
   const spec=approach(options).battle.spec;
   for(const policy of ['auto','retreat']){
    for(const control of [true,false]){
     const row=engagement(spec,policy,control);
     assert.ok(row.marine);
     rows.push({group:(control?'ready-':'contact-')+mission,options,...row});
    }
   }
  }
 }
 const buckets=Object.groupBy(rows,r=>[r.group,r.rules,r.policy].join('/'));
 const summary=Object.entries(buckets).map(([label,a])=>{
  const median=k=>{const v=a.map(r=>r[k]).filter(Number.isFinite).sort((x,y)=>x-y);return v.length?round((v[Math.floor(v.length/2)]+v[Math.floor((v.length-1)/2)])/2):null};
  return {label,n:a.length,shot:median('shot'),hit:median('hit'),firstOut:median('firstOut'),end:median('time'),
   earliest:Math.min(...a.map(r=>r.time)),lostIn10:a.filter(q=>q.lostFlag<=10).length,
   wins:a.filter(q=>q.won).length,escaped:a.filter(q=>q.reason.includes('脱离交火区')).length,
   totalLoss:a.filter(q=>q.remaining===0).length};
 });
 const final=stamp();
 return {node:process.version,rules:BATTLE_RULES,sample,inputs,unchanged:JSON.stringify(inputs)===JSON.stringify(final),
  motion,summary,rows};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const args=process.argv.slice(2),sample=Number(args[0]||12);
 assert.ok(Number.isInteger(sample)&&sample>=1&&sample<=seeds.length);
 const out=args[1];
 if(out)assert.match(out,/^[a-z0-9_-]+$/i);
 const data=trial(sample);
 console.table(data.summary);
 for(const m of data.motion)console.log(m.type,m.stop.stopped+'s',m.stop.distance+'m',m.reverse.reversed+'s',m.full.quarter+'s');
 if(out){
  const dir=join(root,'qa','b15');mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,out+'.json'),JSON.stringify(data,null,1)+'\n',{flag:'wx'});
 }
 if(!data.unchanged)console.warn('Sources changed while the trial was running. Check input hashes.');
}
