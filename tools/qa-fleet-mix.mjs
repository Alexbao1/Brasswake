// Single-process, in-memory campaign trials. Do not import production entry points,
// browser storage or UI code. Run without --out for a read-only diagnostic.
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,dirname,relative} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {newCampaign,validateState,engagePatrol,settle} from '../src/game/campaign.js';
import {BATTLE_RULES} from '../src/game/battleRules.js';
import {launchFleet,targetOf} from '../src/game/voyage.js';
import {HULLS,TYPES,stats} from '../src/game/hulls.js';
import {edition,checkCertificate,single,serviceWear} from '../src/game/keel.js';
import {addShip,group,roster,refit,repairPrice,service,ship,deposit,qty,capacity} from '../src/game/company.js';
import {planOf,invoice,trial,validateGear} from '../src/game/loadout.js';
import {activity} from '../src/game/shipyard.js';
import {assignCaptain,recruit,checkWatch,checkWatchSnapshot,captainOf,watchSnapshot,watchAt,checkSignals} from '../src/game/captains.js';
import {availableBonds,BONDS} from '../src/game/bonds.js';
import {changeRelic,quoteRelic,validRelicFit,checkRelics,integralPart,relicSlots,RELICS} from '../src/game/heirlooms.js';
import {PORTS,GOODS} from '../src/game/atlas.js';
import {advanceDay,layover,layoverFee} from '../src/game/calendar.js';
import {quoteRoute,scheduleRoute,legInfo,pauseRoute,routeBoats} from '../src/game/routes.js';
import {createBattle,order,tick,replay} from '../src/sim/battle.js';
import {STEP,active,live,canSee,inArc,danger,canBoard,spotted,smokeBetween,reefBetween,zone,waterSpeed} from '../src/sim/world.js';
import {flagshipId,channel,addressees,signalLine} from '../src/sim/officers.js';
import {targetFor} from '../src/sim/guns.js';
import {dist,xy,angle} from '../src/math.js';

const self=fileURLToPath(import.meta.url),root=dirname(dirname(self));
const reference=globalThis.__fleetTrialReference;
const options={slice:'all',seeds:24,days:84,first:0};
for(const a of process.argv.slice(2)){
 if(a==='--help'){
  console.log('node tools/qa-fleet-mix.mjs [--slice=all|sea|work|micro|roles|screens] [--seeds=24] [--first=0] [--days=84] [--out=NEW_FOLDER]');
  process.exit(0);
 }
 const m=/^--(out|slice|seeds|first|days)=([a-zA-Z0-9_-]+)$/.exec(a);
 assert.ok(m,'Unknown input '+a);
 const [,k,v]=m;
 if(k==='out'){assert.match(v,/^[A-Za-z0-9][A-Za-z0-9_-]{0,48}$/);options.out=v}
 else if(k==='slice'){assert.ok(['sea','work','micro','roles','screens','all'].includes(v));options.slice=v}
 else{
  assert.match(v,/^\d+$/);options[k]=Number(v);
  assert.ok(options[k]>=(k==='first'?0:1)&&options[k]<=({seeds:64,first:999,days:365})[k]);
 }
}
const want=k=>options.slice==='all'||options.slice===k;
const dir=options.out?join(root,'qa','fleet-mix',options.out):null;
if(dir){mkdirSync(dirname(dir),{recursive:true});mkdirSync(dir)}
function save(name,body){
 if(!dir)return;
 assert.match(name,/^[a-z0-9-]+\.(json|html|csv|txt)$/);
 writeFileSync(join(dir,name),body,{flag:'wx'});
}
const digest=x=>createHash('sha256').update(x).digest('hex');
function inputs(){
 if(reference)return reference.sources;
 const files=['src/math.js',...['game','sim'].flatMap(part=>{
  const p=join(root,'src',part);
  return readdirSync(p,{recursive:true}).filter(k=>k.endsWith('.js')).map(k=>relative(root,join(p,k)).replaceAll('\\','/'));
 })].sort();
 return Object.fromEntries(files.map(k=>[k,digest(readFileSync(join(root,k)))]));
}
const begun=performance.now(),sources=inputs();
const seeds=Array.from({length:options.seeds},(_,i)=>({index:options.first+i,seed:919031+7919*(options.first+i)}));
const r3=n=>Math.round(1000*n)/1000;
const sum=(a,f=v=>v)=>a.reduce((n,x)=>n+f(x),0);
const mean=(a,f)=>a.length?r3(sum(a,f)/a.length):null;
const percentile=(a,p)=>a.length?a.slice().sort((x,y)=>x-y)[Math.floor(p*(a.length-1))]:null;
const median=a=>percentile(a,.5);
const set=a=>[...new Set(a)];
const ok=err=>assert.equal(err,'');
const same=(a,b,n)=>assert.deepEqual(a,b,n);
const ratio=(a,b)=>b?r3(a/b):null;
const cash=c=>[c.credits,c.steel,c.cores];
const moneyDelta=(from,to)=>from.map((v,i)=>v-to[i]);
const shipOf=(c,type)=>c.ships.find(v=>v.type===type);
const typeSum=types=>sum(types,k=>HULLS[k].price);
const uid=(vs,fn)=>assert.equal(set(vs.map(fn)).length,vs.length);
const report={
 started:new Date().toISOString(),node:process.version,rules:BATTLE_RULES,step:STEP,options,seeds,
 reference:reference?{engine:reference.engine,checked:reference.checks}:undefined,
 tool:digest(readFileSync(self)),sources,engine:digest(JSON.stringify(sources)),sea:[],roles:[],work:[],micro:[],catalogue:{},checks:{previews:0,units:0,records:0,replays:0,settlements:0,legAudits:0}
};
function checkCompany(c){
 assert.ok(validateState(c));assert.ok(checkWatch(c)&&checkRelics(c));
 uid(c.ships,v=>v.id);uid(c.ships.filter(v=>single(HULLS[v.type])),v=>v.type);
 const pieces=c.ships.flatMap(v=>v.relics||[]);uid(pieces,v=>v);
 for(const v of c.ships){
  assert.ok(validRelicFit(v)&&validateGear(v)&&checkCertificate(v));
  const core=integralPart(v);same(relicSlots(v)+Number(!!core),2);
  assert.ok((v.relics?.length||0)+Number(!!core)<=2);
  if(core)assert.equal(core.action,stats(v).trait.action);
 }
}
// Every arm uses the same pool of signed ships (including the original four).
// Milestones and money are fixtures. No claim about auction or story costs.
function pool({seed,index},types,age=true){
 const c=newCampaign({seed,lead:'kite',company:'混编试航'});
 Object.assign(c,{credits:500000,steel:1200,cores:450,renown:40,bidsWon:1,ordersDone:4,autoTrips:5,batches:8,victories:3,visited:PORTS.map(p=>p.id)});
 advanceDay(c,age?144+3*(index%8):12+3*(index%8));
 // A working boat can age without losing its identity. This is simulated past
 // service, not a change in hull health, captain experience or weapon stats.
 const old=c.ships[0];assert.equal(old.keel.source,'founder');
 if(age){old.days=85;old.battles=3;serviceWear(old,HULLS.kite,85,3)}
 for(const t of set(types))if(!shipOf(c,t))addShip(c,t,'独立样本',{join:false});
 checkCompany(c);
 return c;
}
function normal(c,v,fit){
 const p={...planOf(v),fit:[...fit],starFit:fit[0]},bill=invoice(v,p),price=cash(c);
 assert.ok(bill);
 const expected=stats(trial(v,p));ok(refit(c,v,p));
 same(moneyDelta(price,cash(c)),[bill.credits,bill.steel,bill.cores]);
 same(stats(v),expected,'常规改装试算有差异');
 return [bill.credits,bill.steel,bill.cores];
}
function install(c,v,key,replace=''){
 const initial=JSON.stringify(c.ships),q=quoteRelic(c,v.id,key,replace);
 ok(q.error);same(JSON.stringify(c.ships),initial,'报价不能提交换装');
 const post=stats(q.preview),other=q.donor&&stats(q.other);
 ok(changeRelic(c,v.id,key,replace,q.seal));same(stats(v),post,'实装与预览不符');
 if(q.donor)same(stats(q.donor),other,'移交舰状态不符');
 report.checks.previews++;
}
function appoint(c,types,crew){
 const team=types.map(t=>shipOf(c,t));
 const old=c.fleet.slice();ok(roster(c,team[0].id,'flag'));
 for(const id of old)if(id!==team[0].id)ok(roster(c,id,'reserve'));
 for(const [i,v] of team.entries()){
  if(!i)continue;
  ok(roster(c,v.id,'join'));
  const [key,tactic,division]=crew[i-1];
  if(!c.watch.names.includes(key))ok(recruit(c,key,0));
  ok(assignCaptain(c,v.id,key,tactic,division));
 }
 same(group(c).map(v=>v.type),types);
 uid(team.slice(1),v=>watchAt(c,v.id).captain);
 return team;
}
function verifyUnits(c,w){
 const spec=c.battle.spec,models=group(c);
 assert.ok(spec.cruise&&spec.officers&&w.officers&&checkWatchSnapshot(spec,c));
 same(spec.officers,watchSnapshot(c));
 for(const [i,v] of models.entries()){
  const u=w.ships[i],f=spec.friends[i],s=stats(v);
  same([f.id,u.serial],[v.id,v.id]);same(f.relics||[],v.relics||[]);same(u.relics||[],v.relics||[]);
  if(v.relics?.length){assert.notEqual(f.relics,v.relics);assert.notEqual(u.relics,f.relics)}
  same(u.s,s,'船坞与实战静态数据不符');
  same(u.smokes,s.smokes);
  same(u.kits,s.kits+Number(models.some(q=>q.type==='ark')),'迁城的整队抢修位须单列');
  if(i){
   same(u.watch.captain,watchAt(c,v.id).captain);same(u.watch.standing,watchAt(c,v.id).tactic);
   same(u.division,v.division);
  }
  report.checks.units++;
 }
 same(availableBonds(models,v=>watchAt(c,v.id).captain),availableBonds(active(w,0)),'编队能力与出战不一致');
}

const pillars=['leviathan','vigil','clock','dawn'];
const formations={
 H:['全典藏','choir','revel','dredge','gyro'],
 S:['苍鹭单换','heron','revel','dredge','gyro'],
 S2:['苍鹭双件','heron','revel','dredge','gyro'],
 K:['青鸟单换','choir','kite','dredge','gyro'],
 K2:['青鸟双件','choir','kite','dredge','gyro'],
 M:['混编同位','heron','kite','garden','mortar'],
 M2:['混编双件','heron','kite','garden','mortar'],
 R:['重型全典藏','gyro','hive','citadel','lance'],
 X:['重型混编','heron','kite','citadel','regent']
};
// Additional alternatives probe whether the selected all-heritage team
// was accidentally a weak outlier. No claim of a globally optimal roster.
const alternatives={
 R2:['重型装甲典藏','gyro','auger','citadel','nautilus'],
 R3:['重型航空典藏','osprey','mirror','citadel','auger'],
 X0:['重型混编同位','heron','kite','citadel','regent']
};
const posts=[
 ['remy','guard',1],['yan','strike',1],['maeve','strike',1],
 ['luis','strike',2],['mira','guard',2],['sue','rear',2],['fan','strike',2]
];
function arm(k){
 const [name,...back]=formations[k]||alternatives[k],types=[...pillars,...back];
 const shiftLamp=['S2','M2','X'].includes(k),shiftEcho=['K2','M2','X'].includes(k);
 const installs=[['scale',0],['wheel',3],['dial',4],['launch',5],['echo',shiftEcho?5:1],['lamp',shiftLamp?4:2]];
 return {name,types,installs,hull:typeSum(types)};
}
const seaPool=set(Object.keys(formations).flatMap(k=>arm(k).types));
const hardBase=arm('R').hull,baseBudget=arm('H').hull;
const orders=['standing','relay'],patrols=[2,4,5];
function prepareSea(base,k){
 const c=structuredClone(base),{types,name,installs,hull}=arm(k);
 const vs=appoint(c,types,posts),before=cash(c);
 // All ships reset to their owned stock guns and engine. The same plate
 // and workshop are actually purchased and paid for on every hull.
 for(const v of vs)normal(c,v,[0,0,1,1]);
 const refitBill=moneyDelta(before,cash(c));
 same(refitBill,[18400,56,8],'请核对实付发票或出厂配置');
 for(const [key,i] of installs)install(c,vs[i],key);
 const cap=(Object.hasOwn(alternatives,k)||['R','X'].includes(k))?hardBase:baseBudget;
 assert.ok(hull<=cap);
 if(!['K','K2'].includes(k))assert.equal(cap,hull);
 same(moneyDelta(before,cash(c)),refitBill);
 checkCompany(c);
 const lineup=vs.map((v,i)=>({
  type:v.type,serial:v.id,name:v.name,class:edition(HULLS[v.type]),price:HULLS[v.type].price,
  crew:i?watchAt(c,v.id):null,division:v.division,fit:v.fit,core:integralPart(v)?.name||'',parts:v.relics||[]
 }));
 const bonds=availableBonds(vs,v=>watchAt(c,v.id).captain);
 const layout={name,lineup,bonds,hull,cap,refitBill,unused:cap-hull};
 if(report.catalogue[k])same(report.catalogue[k],layout);
 else report.catalogue[k]=layout;
 return c;
}
function contact(c,id,index){
 // Seed the approach at a real contact on the chart. The voyage to that
 // coordinate is not simulated. Deploy solely through the career interface.
 const n=launchFleet(c);
 n.form=['wake','wedge','abreast'][index%3];n.time=28.75+(index%13)*3.217;
 const p=targetOf(c,'e'+id);
 const bearing=angle(p.h+Math.PI+[0,.57,-.53,1.23][index%4]);
 const heading=angle(bearing+[0,-.66,.61,-1.31][Math.floor(index/2)%4]);
 const pos=xy(p,-[210,256,169,282][Math.floor(index/3)%4],0,bearing);
 const dx=pos.x-n.fleet[0].x,dz=pos.z-n.fleet[0].z;
 for(const v of n.fleet){v.x+=dx;v.z+=dz;v.h=heading;v.speed=32}
 ok(engagePatrol(c,id,false));checkCompany(c);
 const spec=c.battle.spec;
 assert.ok(spec.approach&&!spec.approach.lesson);
 const w=createBattle(spec);verifyUnits(c,w);
 return w;
}
function orderGroup(w,pending,by){
 const flag=flagshipId(w),f=live(w,flag);
 if(!f)return;
 // Same flagship autopilot as Z. A transferred bridge needs re-enabling.
 if(!f.auto)ok(order(w,[flag],'auto',{value:true}));
 if(by==='standing')return;
 const sec=Math.round(w.tick*STEP);
 if(![0,6,14,24,32].includes(sec%42))return;
 const part=sec%42,turn=Math.floor(sec/42),division=turn%2?1:2;
 const targets=active(w,1).filter(t=>spotted(w,t,0)).sort((a,b)=>(a.id===w.priority?-1:b.id===w.priority?1:dist(a,f)-dist(b,f)));
 let args;
 if(part===0||part===6){
  if(!targets.length)return;
  args={tactic:'focus',target:targets[0].id,division};
 }else if(part===24)args={tactic:'rear',division};
 else args={tactic:'resume',division};
 const receivers=addressees(w,args);
 if(!receivers.length)return;
 const before=receivers.map(v=>v.watch.pending),err=order(w,[flag],'pennant',args);
 if(err){assert.equal(err,'该旗令已下达');return}
 receivers.forEach((u,i)=>{
  const p=u.watch.pending;
  if(p&&p!==before[i])pending.push({id:u.id,start:w.tick,due:p.due,via:p.via,mode:p.tactic,at:p,received:false});
 });
}

// Measure radial clearance independently of smokeScreens. Directional smoke
// at the start of a tick can cease to cover a moving opponent within 50 ms.
function plumeGeometry(w,flag){
 const f=live(w,flag);
 if(!f||!f.repair||w.officers.screened)return null;
 const u=w.ships.find(v=>!v.disabled&&v.watch?.captain==='remy'&&v.smokes>0);
 if(!u||dist(u,f)>155)return null;
 const circles=[0,1,2].map(i=>({...xy(u,-u.s.length*(.22+i*.38)),r:47+3*i}));
 const targets=w.ships.filter(t=>t.team&&!t.disabled&&dist(t,f)<420&&canSee(w,t,f)&&spotted(w,t,0));
 const mapped=targets.map(t=>[t.id,clearance(f,t,circles)]);
 return {at:w.tick+1,owner:u.id,flag,initial:mapped,circles};
}
function clearance(a,b,circles){
 const dx=b.x-a.x,dz=b.z-a.z,length=dx*dx+dz*dz;
 if(length<=65*65||a.mark>0||a.device==='vigil'&&a.effect>0&&length>117**2)return null;
 return r3(Math.max(...circles.map(c=>{
  const t=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.z-a.z)*dz)/length));
  return c.r-Math.hypot(c.x-a.x-dx*t,c.z-a.z-dz*t);
 })));
}

// Isolate what the three emitted smoke volumes actually obscure. Use the
// post-tick pose in BOTH views, removing only that tender's fresh cloud ids
// in the control. Never write back to the battle or roll its RNG.
function inspectPlume(w,lastEntity,flag,records,pre){
 const proof=w.officers.links.find(v=>v.key==='smoke'&&v.tick===w.tick);
 if(proof){
  const actor=w.ships.find(v=>!v.team&&v.name===proof.by);
  const burst=w.zones.filter(z=>z.kind==='smoke'&&z.owner===actor?.id&&z.id>lastEntity);
  const before=pre?.initial||[],moved=pre?before.map(([id])=>[id,clearance(w.ships[flag-1],w.ships[id-1],pre.circles)]):[];
  records.push({at:w.tick,flag,by:actor?.id,before,moved,ids:burst.map(z=>z.id),first:null,frames:0,seconds:0,intercept:0,hidden:0,obscured:0});
 }
 const m=records.at(-1);
 if(!m||w.tick-m.at>=40)return;
 const f=live(w,m.flag);if(!f)return;
 const without={...w,zones:w.zones.filter(z=>!m.ids.includes(z.id))};
 let lost=0,side=0,clear=0;
 for(const t of w.ships)if(t.team&&!t.disabled&&dist(t,f)<420&&canSee(without,t,f)){
  clear++;
  if(!canSee(w,t,f)){lost++;if(inArc(t,f))side++}
 }
 const hidden=spotted(without,f,1)&&!spotted(w,f,1);
 if(!m.frames)m.first={clear,lost,side,hidden};
 m.frames++;
 if(lost)m.intercept++;
 if(side)m.obscured++;
 if(hidden)m.hidden++;
 m.seconds=r3(STEP*m.intercept);
}

function finishSea(c,w,id,k,policy,caseSeed){
 const {index,seed}=caseSeed,s=c.battle.spec;
 const blue=w.ships.filter(u=>!u.team);
 const pending=[],before=group(c).map(v=>repairPrice(c,v)),durations=blue.map(()=>({})),duty=blue.map(()=>({}));
 const opening=w.ships.map(u=>[r3(u.x),r3(u.z),r3(u.h),r3(u.speed)]);
 const initial={bearing:s.approach,form:s.form,wind:r3(s.wind),weather:s.weather,foes:s.enemies,rocks:w.reefs.map(q=>q.id),position:opening};
 const points=[],handover=[],shifts=[],searches=[],plumes=[];
 let current=0;
 while(!w.outcome){
  const flag=flagshipId(w);
  if(flag!==current){handover.push([w.tick,flag]);current=flag}
  if(w.tick%20===0||!live(w,flag)?.auto){
   if(w.tick%20===0)orderGroup(w,pending,policy);
   else if(flag)ok(order(w,[flag],'auto',{value:true}));
  }
  if(index===options.first&&w.tick%120===0)points.push([w.tick,...w.ships.map(v=>v.disabled?null:[Math.round(v.x),Math.round(v.z)])]);
  const due=pending.filter(t=>t.due===w.tick+1&&blue[t.id-1].watch?.pending===t.at);
  const lastEntity=w.entity,pre=plumeGeometry(w,flag);
  tick(w);
  inspectPlume(w,lastEntity,flag,plumes,pre);
  for(const m of due){
   const v=blue[m.id-1];
   if(v.watch?.pending!==m.at)m.received=true;
  }
  for(let i=0;i<blue.length;i++){
   const v=blue[i],a=v.watch,d=duty[i];
   if(v.disabled||!a)continue;
   const station=a.station;
   durations[i][station]=(durations[i][station]||0)+1;
   if(a.search){
    if(!d.seeking||d.seeking.until!==a.search.until){
     const f=live(w,flagshipId(w));
     d.seeking={id:v.id,start:w.tick,until:a.search.until,station,lag:f?r3(dist(f,a.search)):null,ring:captainOf(a.captain).leash,frames:0,helm:0,coursed:0};
     searches.push(d.seeking);
    }
    d.seeking.frames++;
    if(station==='循灯寻迹'){d.seeking.helm++;if(v.path.length)d.seeking.coursed++}
    d.search=(d.search||0)+1;
    if(station==='循灯寻迹'){
     d.steer=(d.steer||0)+1;
     if(v.path.length)d.waypoint=(d.waypoint||0)+1;
    }
   }
   if(a.relief)d.cover=(d.cover||0)+1;
   if(a.rescuedBy)d.shelter=(d.shelter||0)+1;
   if(a.spare)d.spare=(d.spare||0)+1;
   if(a.falling)d.fall=(d.fall||0)+1;
   if(a.returning)d.recall=(d.recall||0)+1;
   if(a.tactic==='focus'&&v.attack===a.target)d.focus=(d.focus||0)+1;
   if(index===options.first&&d.last!==station)shifts.push([w.tick,v.id,station]);
   d.last=station;
  }
  assert.ok(w.tick<=(s.limit+1)/STEP);
 }
 const out=w.outcome,red=out.log.filter(v=>v.team),friendly=out.log.filter(v=>!v.team);
 const record={at:w.tick,commands:w.commands};
 assert.ok(checkSignals({spec:s,record}));report.checks.records++;
 const sent=pending.length,ack=pending.filter(p=>p.received),echoes=ack.filter(p=>p.via);
 const links=Object.fromEntries((out.links||[]).map(l=>[l.key,l.count]));
 const sigCount=sum(friendly,v=>v.officer?.orders||0);
 if(friendly.some(v=>v.officer)&&sigCount!==ack.length)throw Error('旗令收令记录有差异 '+JSON.stringify({id,k,index,policy,sigCount,acks:ack.length}));
 if(index===options.first){
  const w2=replay(s,JSON.parse(JSON.stringify(w.commands)),w.tick);
  same(w2.outcome,out,'命令重放的结算有差异');same(w.seed,w2.seed);report.checks.replays++;
  const copy=JSON.parse(JSON.stringify(c));copy.battle.record=record;
  assert.ok(validateState(copy),'含旗令战斗不能恢复');
 }
 const silver=c.credits;
 ok(settle(c,out));checkCompany(c);report.checks.settlements++;
 const reportBattle=c.reportBattle,after=group(c).map(v=>repairPrice(c,v));
 same(c.credits-silver,reportBattle.income);
 const crew=group(c).map((v,i)=>{
  const q=friendly[i],rec=v.shipmates?.[q.officer?.captain];
  if(rec&&q.officer){same(rec.orders,q.officer.orders);same(rec.links,q.officer.links)}
  const actor=blue[i];delete duty[i].last;delete duty[i].seeking;
  return {id:q.id,serial:v.id,type:v.type,paper:v.keel.monogram,tune:v.keel.tune,age:v.strain,
   captain:q.officer?.captain,receipts:q.officer?.orders||0,links:q.officer?.links||[],
   relics:v.relics||[],before:before[i],after:after[i],status:q.status,hp:r3(q.end/q.max),
   damage:r3(q.damage),taken:r3(q.taken),shots:q.shots,hits:q.hits,casts:q.casts,kills:q.kills,repairs:r3(q.repairs),
   smokes:actor.s.smokes-actor.smokes,kits:actor.s.kits-actor.kits,station:durations[i],duty:duty[i]};
 });
 const trace=index===options.first?{points,shifts}:undefined;
 const timers=pending.map(({id,start,due,via,mode,received})=>[id,start,due,via,mode,received]);
 return {k,index,seed,battleSeed:s.seed,scenario:id,opponent:s.elite,name:s.name,policy,setup:s.setup,goal:s.goal,initial,
  won:out.won,reason:out.reason,seconds:r3(out.time),disabled:friendly.filter(u=>u.status!=='safe').length,
  flag:!blue[0].disabled,handover,kills:red.filter(u=>u.status!=='safe').length,
  damage:r3(sum(friendly,v=>v.damage)),remaining:ratio(sum(friendly,v=>v.end),sum(friendly,v=>v.max)),
  casts:sum(friendly,v=>v.casts),shots:sum(friendly,v=>v.shots),hits:sum(friendly,v=>v.hits),
  steel:reportBattle.steel,cores:reportBattle.cores,credits:reportBattle.income,
  repair:sum(after)-sum(before),fullBill:sum(after),net:reportBattle.income-sum(after)+sum(before),
  links,sent,received:ack.length,echo:echoes.length,delay:mean(ack,p=>(p.due-p.start)*STEP),timers,crew,searches,plumes,
  commands:w.commands,sig:digest(JSON.stringify([w.seed,out])),trace};
}
function sea(){
 const starts=new Map();
 for(const z of seeds){
  const start=performance.now(),base=pool(z,seaPool),first=report.sea.length;
  for(const k of Object.keys(formations)){
   const equipped=prepareSea(base,k);
   for(const id of patrols){
    if(['R','X'].includes(k)&&id!==5)continue;
    for(const policy of orders){
     const c=structuredClone(equipped),w=contact(c,id,z.index);
     const key=z.seed+'-'+id;
     const info=[c.battle.spec.seed,w.weather,w.wind,c.battle.spec.approach,c.battle.spec.enemies];
     if(starts.has(key))same(starts.get(key),info,'接敌种子、风向或来敌有差异');
     else starts.set(key,info);
     const row=finishSea(c,w,id,k,policy,z);
     report.sea.push(row);
    }
   }
  }
  console.log('sea',z.index,report.sea.length-first,'trials',r3((performance.now()-start)/1000)+'s');
 }
}

function roleAudit(){
 const candidates=TYPES.filter(t=>single(HULLS[t])&&!pillars.includes(t));
 const exact={};
 for(const [n,price] of [['base',baseBudget],['heavy',hardBase]]){
  const matches=[];
  function visit(pos,group){
   if(group.length===4){
    if(typeSum([...pillars,...group])===price)matches.push(group);
    return;
   }
   for(let i=pos;i<candidates.length;i++)visit(i+1,[...group,candidates[i]]);
  }
  visit(0,[]);exact[n]=matches;
 }
 report.alternatives=exact;
 const poolTypes=set([...seaPool,...Object.keys(alternatives).flatMap(k=>arm(k).types)]);
 for(const z of seeds){
  const base=pool(z,poolTypes);
  for(const k of Object.keys(alternatives)){
   const ready=prepareSea(base,k);
   for(const policy of orders){
    const c=structuredClone(ready),w=contact(c,5,z.index);
    report.roles.push(finishSea(c,w,5,k,policy,z));
   }
  }
  console.log('roles',z.index,report.roles.length,'total');
 }
}
// Replay only the original smoke cases under the verified old engine. The
// ordinary 1,104-row result remains immutable. Compare its result signature
// to each observed run so earlier smoke data cannot be inferred from a patch.
function oldScreens(){
 assert.ok(reference,'Use --import ./qa/fleet-mix/baseline/reference.mjs for historical screens');
 const {sea,engine}=JSON.parse(readFileSync(join(root,'qa/fleet-mix/sea1/results.json'),'utf8'));
 same(engine,report.engine);
 for(const z of seeds){
  const base=pool(z,seaPool);
  for(const row of sea.filter(v=>v.index===z.index&&v.links.smoke)){
   const c=prepareSea(base,row.k),w=contact(c,row.scenario,z.index);
   const result=finishSea(c,w,row.scenario,row.k,row.policy,z);
   same([result.sig,result.commands,result.links],[row.sig,row.commands,row.links]);
   same(result.plumes.length,row.links.smoke);
   report.sea.push({k:row.k,index:z.index,policy:row.policy,scenario:row.scenario,sig:row.sig,links:row.links,plumes:result.plumes});
  }
  console.log('historical screens',z.index,report.sea.length,'total');
 }
}

// Independently reconstruct receipts from the manifest, actual sale and
// quantity. This does not call freightPosting or freightBonus.
function verifyPosting(h,r,n,modern){
 const book=r.book||0,store=['supply','transfer'].includes(r.mode);
 const cash=h.gross+h.bonus-r.cost-r.travel;
 same(h.netCash,cash);
 if(!modern){same(h.profit,cash-book);return}
 const loss=r.n-n;
 const damaged=r.n?Math.round((book+r.cost)*loss/r.n):0;
 const inventory=store&&n?r.cost+book-damaged+r.travel:0;
 const limit=r.allowance??r.bonus;
 const subsidy=store||n===0?0:Math.floor(Math.min(limit*Math.min(n,20)/20,h.gross*15/100));
 same([h.bonus,h.inventory,h.bookLoss,h.profit,h.delivered],[subsidy,inventory,damaged,cash-book+inventory,n],'售后补贴或存货账错误');
}
const lanes={
 short:{to:1,label:'白鲸湾到赤炉港，自选货物'},
 long:{to:4,label:'白鲸湾到铁棘堡，自选货物'},
 supply:{to:5,label:'白鲸湾到望月台，转运原料',transfer:true},
 token:{to:3,label:'花冠洲，一箱麦粮与空返',token:true},
 toll:{to:3,label:'花冠洲，一箱麦粮与空返，已建票号',token:true,bank:true},
 market:{to:3,label:'花冠洲，自动贸易，已建票号',bank:true},
 loop:{to:3,label:'花冠洲，两仓各挪一箱原料',bank:true,loop:true},
 stock20:{to:3,label:'花冠洲，两港各售 20 箱麦粮',bank:true,stock20:true},
 regular:{to:3,label:'花冠洲，自动贸易'}
};
const teams={
 A:['招潮和鲸歌','crab','choir',0],
 B:['招潮和苍鹭','crab','heron',0],
 B2:['苍鹭双件','crab','heron',1],
 C:['千钟和青鸟','abbey','kite',0],
 C2:['青鸟双件','abbey','kite',1],
 D:['金衡和啮砂','mint','dredge',0],
 E:['剪风和陀螺','osprey','gyro',0],
 F:['啮砂和鲸歌','dredge','choir',1],
 G:['满仓和金衡','freight','mint',1],
 G2:['满仓双件','freight','mint',0],
 L:['低价常备','freight','bastion',0],
 N:['蜂房和织女','hive','weaver',0],
 I:['贯星和青鸟','lance','kite',0],
 I2:['贯星和青鸟双件','lance','kite',1],
 T:['海上城和招潮','citadel','crab',0],
 J:['信风和石楠','clipper','bastion',0]
};
const workPool=set(['dawn',...Object.values(teams).flatMap(q=>q.slice(1,3))]);
const homeMaterial=1800,target=1200;
function prepareWork(base,k){
 const c=structuredClone(base),[name,boat,guard,still]=teams[k];
 appoint(c,['dawn'],[]);
 const team=[shipOf(c,boat),shipOf(c,guard)];
 const before=cash(c);
 for(const v of team)normal(c,v,[0,0,2,0]);
 const refitBill=moneyDelta(before,cash(c));same(refitBill,[2000,6,0]);
 // The same float and condenser in every case. Compare moving the condenser
 // to a second berth without creating a free third item on a heritage vessel.
 const box=['F','G','G2','L','J'].includes(k)?0:1;
 install(c,team[box],'locker');install(c,team[still],'still');
 assert.equal(c.ships.flatMap(v=>v.relics||[]).length,2);
 same(cash(c),[30000,1194,450]);checkCompany(c);
 const hull=typeSum([boat,guard]);
 if('ABCDE'.includes(k[0]))assert.equal(hull,19100);
 if('FG'.includes(k[0]))assert.equal(hull,15100);
 if('NI'.includes(k[0]))assert.equal(hull,18500);
 const combo={name,boat,guard,hull,refitBill,parts:team.map(v=>v.relics||[]),class:team.map(v=>edition(HULLS[v.type]))};
 report.transports??={};
 if(report.transports[k])same(report.transports[k],combo);
 else report.transports[k]=combo;
 return c;
}
function transport(test,z,k,lane){
 const c=structuredClone(test),f=lanes[lane],{to,bank,transfer,token,loop,stock20}=f;
 if(bank)c.ports[6].built=true;
 const [,boat,guard]=teams[k];
 const q0={boat:shipOf(c,boat).id,guard:shipOf(c,guard).id,from:0,to,
  style:to===3?'fast':'normal',floor:token?-10000:0,allowEmpty:false,
  out:transfer?{mode:'transfer',k:'ore',target}:token?{mode:'market',k:'grain',limit:1}:{mode:'auto'},
  back:transfer||token?{mode:'empty'}:{mode:'auto'}};
 if(loop||stock20)for(const [p,side] of [[0,'out'],[to,'back']]){
  const item=loop?'ore':'grain',n=loop?100:2500;
  deposit(c.ports[p].hold,item,n,n*GOODS[item].base);
  q0[side]={mode:loop?'transfer':'warehouse',k:item,limit:loop?1:20};
 }
 const ids=routeBoats(q0),boats=group(c,ids);
 const owed=()=>sum(boats,v=>repairPrice(c,v));
 const bill0=owed(),cash0=c.credits,start=c.day,auto0=c.autoTrips;
 if(transfer)deposit(c.ports[0].hold,'ore',homeMaterial,homeMaterial*GOODS.ore.base);
 const preview=quoteRoute(c,q0);
 const eta=legInfo(c,0,to,ids,q0.style,c.day,true);
 same(preview.r,eta);assert.equal(eta.slots,capacity(c,ids)+(k==='N'?36:0));
 ok(scheduleRoute(c,q0));unitCheck();
 const q=c.routes[0],modern=q.deliveries!=null,activity0=activity(c),rep0=c.renown;
 function unitCheck(){
  checkCompany(c);same(group(c).map(v=>v.type),['dawn']);same(c.watch.posts,{});
  same(routeBoats(c.routes[0]),ids);
 }
 if(q.run){
  const u=q.run;
  same([u.days,u.n,u.k,u.travel,u.risk,u.forecast,u.bonus],
       [eta.days,preview.deal.n,preview.deal.k,eta.cost,eta.risk,preview.net,preview.bonus]);
 }else assert.ok(!preview.deal||preview.net<q.floor,'预计可以启程却没有发货');
 let fee=0,loss=0,cashGain=0,value=0,stock=0,firstComplete=null,idle=0,minCash=c.credits;
 const legs=[],marks=[],audit=()=>{
  const atSea=q.run?q.run.travel+q.run.cost:0;
  same([c.credits,q.cash,q.total,q.completed,c.autoTrips-auto0],[cash0-fee+cashGain-atSea,cashGain,value,legs.length,legs.length],'银铢、应付或航段数不守恒');
  const receipts=legs.filter(v=>v.sold>0).length;
  if(modern)same([q.deliveries,c.freightTrips??c.autoTrips],[receipts,auto0+receipts],'航段与实交口径混淆');
  if(loop)same(qty(c.ports[0].hold,'ore')+qty(c.ports[to].hold,'ore')+(q.run?.n||0)+loss,200,'互搬总量异常');
  if(stock20)same(qty(c.ports[0].hold,'grain')+qty(c.ports[to].hold,'grain')+(q.run?.n||0)+sum(legs,t=>t.n),5000,'售粮总量异常');
  if(transfer){
   const src=qty(c.ports[0].hold,'ore'),dest=qty(c.ports[to].hold,'ore');
   same(dest,stock);same(src+dest+(q.run?.n||0)+loss,homeMaterial,'原料在途、损耗、两仓之和不守恒');
   assert.ok(dest<=target);
   if(dest===target&&firstComplete==null)firstComplete=c.day-start;
  }
 };
 const depart=()=>{
  const r=q.run;if(!r)return;
  const actual=legInfo(c,r.from,r.to,ids,q.style,r.depart,true);
  same([r.days,r.due,r.miles,r.travel,r.risk],[actual.days,actual.arrive,actual.miles,actual.cost,actual.risk]);
  assert.ok(r.n<=actual.slots);report.checks.legAudits++;
 };
 depart();audit();
 for(let j=1;j<=options.days;j++){
  const r=q.run,count=q.completed,stay=layoverFee(c);
  if(!r)idle++;
  fee+=stay;ok(layover(c,1));minCash=Math.min(minCash,c.credits);
  if(q.completed!==count){
   assert.ok(r&&r.due===c.day);
   const h=q.history[0],n=r.n-h.loss;
   verifyPosting(h,r,n,modern);
   assert.ok(h.loss>=0&&n>=0);
   loss+=h.loss;cashGain+=h.netCash;value+=h.profit;
   if(transfer)stock+=n;
   legs.push({at:j,days:r.days,from:r.from,to:r.to,load:r.k||'',n:r.n,sold:n,loss:h.loss,
    travel:h.travel,cost:r.cost,book:r.book||0,inventory:h.inventory||0,bookLoss:h.bookLoss||0,
    bonus:h.bonus,ceiling:r.allowance??r.bonus,cash:h.netCash,expected:r.forecast,net:h.profit,
    risk:r3(r.risk),gross:h.gross,mode:r.mode});
  }
  if(q.run&&q.run!==r)depart();
  audit();
  if(j%28===0||j===options.days){
   unitCheck();
   marks.push({day:j,cash:c.credits-cash0,legNet:q.cash,care:owed()-bill0,port:fee,closedNet:q.cash-(owed()-bill0)-fee,
    paid:q.run?q.run.cost+q.run.travel:0,crates:sum(legs,t=>t.sold),stock,legs:legs.length});
  }
 }
 const costToService=owed()-bill0;
 return {k,lane,index:z.index,seed:z.seed,day:start,prices:typeSum([boat,guard]),
  first:{cargo:eta.slots,speed:r3(eta.cruise),weather:eta.weather,days:eta.days,risk:r3(eta.risk),net:preview.net,n:preview.deal?.n||0},
  modern,actual:legs.filter(t=>t.sold>0).length,effective:(c.freightTrips??c.autoTrips)-auto0,
  activity:activity(c)-activity0,renown:c.renown-rep0,delivered:q.deliveries??q.completed,
  idle,trips:legs.length,loss,freight:sum(legs,t=>t.sold),loaded:sum(legs,t=>t.n),empty:legs.filter(t=>!t.n).length,
  travel:sum(legs,t=>t.travel),bonus:sum(legs,t=>t.bonus),paid:sum(legs,t=>t.cost),gross:sum(legs,t=>t.gross),
  net:q.total,realized:q.cash,maintenance:costToService,fullBill:owed(),layover:fee,after:q.cash-fee-costToService,
  settled:q.total-fee-costToService,coins:c.credits-cash0,minCash,pending:q.run?q.run.cost+q.run.travel:0,atSea:q.run?.n||0,
  fill:ratio(sum(legs,t=>t.n),legs.length*eta.slots),stock,firstComplete,
  deliveredCost:transfer?ratio(fee+costToService-q.cash+loss*GOODS.ore.base,stock):null,forecast:sum(legs,t=>t.expected),
  bonusEmpty:sum(legs.filter(t=>!t.n),t=>t.bonus),
  riskReal:sum(legs,v=>Number(v.loss!==0)),riskExpected:r3(sum(legs.filter(t=>t.n),v=>v.risk)),
  high:Math.max(...boats.map(v=>v.strain)),marks,legs};
}

// Force no result via run edits. Search a bounded deterministic seed prefix for
// natural full/partial losses. Only the explicitly labelled emulated old receipt
// has fields removed, matching the pre-change on-water representation.
function boundaryTrip(seed,mode,n,legacy=false){
 const c=newCampaign({seed});
 Object.assign(c,{credits:50000,autoTrips:3});
 c.ports[6].built=true;
 const v=addShip(c,'citadel','账务复核',{join:false,health:.31});
 install(c,ship(c,3),'still');
 if(mode==='transfer'||mode==='warehouse')deposit(c.ports[0].hold,'grain',n,n*GOODS.grain.base);
 const departure=mode==='empty'?{mode}:{mode,k:'grain',limit:n};
 const rtn=mode==='empty'?{mode:'auto'}:{mode:'empty'};
 const metal=c.steel,cash=c.credits;
 ok(scheduleRoute(c,{boat:v.id,from:0,to:4,out:departure,back:rtn,style:'fast',floor:-10000}));
 const q=c.routes[0],r=q.run;assert.ok(r);
 const modern=q.deliveries!=null;
 if(legacy){
  // A prior ship already earned its cooler on old arrivals. No new trips
  // should make that earned fitting disappear during migration.
  delete q.deliveries;delete q.outbound;delete c.freightTrips;
  q.completed=3;
  delete r.allowance;r.bonus=532;
 }
 ok(pauseRoute(c,q.id));checkCompany(c);
 const file=JSON.parse(JSON.stringify(c));checkCompany(file);
 advanceDay(file,r.days);
 const z=file.routes[0],h=z.history[0],delivered=r.n-h.loss;
 checkCompany(file);
 verifyPosting(h,r,delivered,modern);
 const stored=qty(file.ports[4].hold,'grain'),after=ship(file,v.id);
 const key=ship(file,3).relics;
 if(modern){
  const actual=3+Number(delivered>0);
  same([file.freightTrips,z.deliveries,file.autoTrips,z.completed],[actual,legacy?actual:Number(delivered>0),4,legacy?4:1]);
  assert.ok(after.health<=.31);
  if(h.store)same([stored,file.ports[4].hold.grain?.cost||0],[delivered,h.inventory]);
 }
 same(cash+h.netCash,file.credits);same(metal,file.steel);same(key,['still']);
 return {kind:'manifest',seed,mode,n:r.n,legacy,book:r.book||0,travel:r.travel,cost:r.cost,sold:delivered,
  damaged:h.bookLoss,loss:h.loss,bonus:h.bonus,stock:stored,inventory:h.inventory,credited:h.netCash,profit:h.profit,
  health:after.health,eligible:file.freightTrips??file.autoTrips,total:file.autoTrips,retained:key[0]};
}
function miningTrip(seed,out,back,to){
 const c=newCampaign({seed});c.credits=50000;
 const ship=addShip(c,'auger','矿线复核',{join:false});
 const policy=n=>n?{mode:'transfer',k:'grain',limit:n}:{mode:'empty'};
 for(const p of [0,to])deposit(c.ports[p].hold,'grain',200,200*GOODS.grain.base);
 ok(scheduleRoute(c,{boat:ship.id,from:0,to,out:policy(out),back:policy(back)}));
 const q=c.routes[0],modern=q.deliveries!=null;
 const steel=c.steel,visits=[];let previous=0,awards=0;
 for(let i=0;i<100&&visits.length<4;i++){
  const before=c.steel,r=q.run,wasBack=q.reverse;
  assert.ok(r);
  advanceDay(c,1);
  if(q.completed===visits.length)continue;
  const h=q.history[0],n=r.n-h.loss;
  const eligible=!!(wasBack&&(PORTS[0].raw.ore||PORTS[to].raw.ore)&&Math.max(previous,n)>=10);
  if(eligible)awards++;
  visits.push([r.from,r.to,n,c.steel-before]);
  if(modern){same(c.steel-before,Number(eligible));same(!!h.mined,eligible)}
  previous=wasBack?0:n;
 }
 same(visits.length,4);checkCompany(c);
 if(modern)same(c.steel-steel,awards);
 return {kind:'mine',seed,out,back,to,visits,expected:awards,steel:c.steel-steel};
}
function receipts(){
 const samples=report.receipts=[];
 for(const [mode,n,loss] of [['supply',1,true],['transfer',20,true],['supply',20,false],['market',1,true],['warehouse',20,true]]){
  let found=false;
  for(let i=0;i<160;i++){
   const x=boundaryTrip(8133+i,mode,n);
   if(!!x.loss!==loss)continue;
   found=true;samples.push(x);break;
  }
  assert.ok(found,'Missing natural loss sample '+mode);
 }
 for(const mode of ['empty','market','transfer'])samples.push(boundaryTrip(919031,mode,1,true));
 for(const [n,m,to] of [[9,0,1],[10,0,1],[0,21,1],[20,20,1],[20,20,3]])samples.push(miningTrip(919031,n,m,to));
}

function work(){
 receipts();
 report.lanes=lanes;
 for(const z of seeds){
  const base=pool(z,workPool);
  base.credits=32000;
  const old=shipOf(base,'freight');
  old.days=85;serviceWear(old,HULLS.freight,85);
  for(const k of Object.keys(teams)){
   const c=prepareWork(base,k);
   for(const lane of Object.keys(lanes)){
    const short=lane==='short'||lane==='long'||lane==='supply';
    if(short?['T','J'].includes(k):!['T','J','A'].includes(k))continue;
    report.work.push(transport(c,z,k,lane));
   }
  }
  console.log('work',z.index,report.work.length,'total');
 }
}

// Controlled mechanism tests. Campaign-issued papers, loadouts and officers,
// with isolated test geometry specified *after* the real approach is checked.
// No career settlement and no forced outcome. Deliberately switch off gunnery
// except where a real firing opportunity is under observation.
function lab(base,types,crew,parts=[],tools={}){
 const c=structuredClone(base);
 const team=appoint(c,types,crew.map(([p,t])=>[p,t||'guard',1]));
 for(const [i,v] of team.entries())normal(c,v,[0,0,0,tools[i]||0]);
 for(const [i,key] of parts)install(c,team[i],key);
 const w=contact(c,0,0);
 w.ai='cadet';w.weather='fair';w.reefs=[];w.wind=0;
 for(const [i,u] of w.ships.entries())pose(u,u.team?720:0,i===0?0:107*i);
 return w;
}
function pose(v,x,z,h=0){
 Object.assign(v,{x,z,h,holdHeading:h,goal:null,guide:0,slot:0,hold:true,auto:false,autoOrders:false,
  fireAtWill:false,speed:0,vx:0,vz:0,throttle:0,path:[],attack:0,focus:0,trail:[{x,z,h,d:0}]});
}
function measureEcho(c,style='direct',withPart=true,range=260){
 const relay=style==='relay',w=lab(c,relay?['dawn','kite','garden']:['leviathan','kite'],relay?[['mira'],['sue']]:[['mira']],withPart?[[1,'echo']]:[]);
 const [f,u,m]=w.ships;
 pose(u,range,0);if(relay)pose(m,122,0);
 if(style==='reef')w.reefs=[{x:range/2,z:0,r:28,id:1}];
 if(style!=='clear')zone(w,'smoke',{x:range*.77,z:0},35,15,f);
 const obstructed=!!reefBetween(w,f,u),haze=!!smokeBetween(w,f,u);
 const estimate=channel(w,u,'strike');
 const issue=()=>order(w,[f.id],'pennant',{ship:u.id,tactic:'strike'});
 ok(issue());const p=u.watch.pending;
 same([estimate.ticks,estimate.via],[p.due,p.via]);
 tick(w);
 assert.ok(issue());same(u.watch.pending,p);
 const frame=signalLine(w);
 while(w.tick<p.due-1)tick(w);
 assert.equal(u.watch.tactic,'guard');
 tick(w);assert.equal(u.watch.tactic,'strike');
 assert.equal(u.officerLog.orders,1);
 return {kind:'echo',style,withPart,range,frame,obstructed,haze,ticks:w.tick,seconds:r3(w.time),via:p.via,links:w.officers.links.map(a=>a.key)};
}
function measureLight(c,distToTarget,withLight=true,short=false,hasObserver=true){
 const w=lab(c,[hasObserver?'gyro':'dawn','kite'],[['mira']],withLight?[[1,'lamp']]:[]);
 const [f,u,t,e]=w.ships;
 pose(u,0,96);pose(t,distToTarget,0,Math.PI);pose(e,930,451);
 ok(order(w,[1],'pennant',{ship:2,tactic:'focus',target:t.id}));
 while(u.watch.pending)tick(w);
 const prior={attack:u.attack,station:u.watch.station,leash:captainOf('mira').leash};
 const start=w.tick;
 zone(w,'smoke',t,95,short?2:18,t);
 assert.ok(!spotted(w,t,0));
 const denied=order(w,[1],'pennant',{ship:2,tactic:'focus',target:t.id});
 assert.ok(denied);
 const trace=[];
 let count=0,path=0,helm=0,last='',safe=true;
 const x=u.x,z=u.z;
 for(let i=0;i<150;i++){
  tick(w);const a=u.watch;
  if(a.search){
   count++;if(u.path.length)path++;
   if(a.station==='循灯寻迹')helm++;
   if(!spotted(w,t,0)&&u.attack===t.id)safe=false;
  }
  const type=[a.tactic,a.station,!!a.search,u.attack,spotted(w,t,0)].join('.');
  if(type!==last)trace.push({after:w.tick-start,tactic:a.tactic,attack:u.attack,station:a.station,seen:spotted(w,t,0),
   message:signalLine(w),last:a.last||null,search:a.search||null,path:u.path[0]||null,guide:u.guide});
  last=type;
 }
 return {kind:'light',withLight,hasObserver,short,distToTarget,prior,trace,count,helm,path,safe,denied,
  sailed:r3(Math.hypot(x-u.x,z-u.z)),closer:r3(Math.hypot(t.x-x,t.z-z)-dist(u,t)),links:w.officers.links.map(a=>a.key)};
}
function measureCare(c,doctor,captain){
 const w=lab(c,['dawn','kite',doctor?'garden':'clipper'],[[captain,'strike'],['yan']]);
 const [f,u,g,t]=w.ships;pose(u,-147,0);pose(g,-55,136);pose(t,284,40);
 u.hull=u.s.hp*.35;
 const start=u.kits;
 tick(w);
 const at={target:u.attack,guide:u.guide,mode:u.watch.station,fall:u.watch.falling,tail:u.watch.tail,links:w.officers.links.map(a=>a.key)};
 const track=[];
 for(let i=0;i<240;i++){
  tick(w);
  if(i%40===0)track.push({sec:r3(w.time),hp:r3(danger(u)),guide:u.guide,fall:u.watch.falling,remaining:u.kits});
 }
 return {kind:'shelter',doctor,captain,withdraw:captainOf(captain).withdraw,at,start,track,endKits:u.kits,repair:r3(u.score.repairs)};
}
function measureCover(c,captain,injured=true){
 const w=lab(c,['dawn','kite','mortar'],[[captain],['sue']]);
 const [,u,a,t,e]=w.ships;
 pose(u,17,92);pose(a,132,0);pose(t,277,3);pose(e,960,15);
 if(injured)a.hull=a.s.hp*.21;
 tick(w);
 const initial={attack:u.attack,relief:u.watch.relief,fall:a.watch.falling,station:u.watch.station,tick:w.tick};
 // The pursuer falls outside the interception distance. The captain must
 // return to guarding the flagship without receiving a new pennant.
 pose(t,640,3);
 for(let i=0;i<8;i++)tick(w);
 return {kind:'cover',captain,injured,initial,after:{attack:u.attack,relief:u.watch.relief,station:u.watch.station},
  links:w.officers.links.map(a=>a.key)};
}
function measureSmoke(c,captain,offset,tender=true,tool=0){
 const w=lab(c,['dawn',tender?'vigil':'kite'],[[captain]],[],{1:tool});
 const [f,u,t,e]=w.ships;
 pose(t,310,0);pose(e,940,0);pose(u,offset?0:95,offset);
 f.hull=f.s.hp*.68;
 const before=u.smokes,clear=!smokeBetween(w,f,t);
 ok(order(w,[1],'repair'));tick(w);
 const immediate={line:!!smokeBetween(w,f,t),contact:spotted(w,t,0),clouds:w.zones.filter(z=>z.kind==='smoke').length,link:w.officers.links.some(m=>m.key==='smoke'),screened:w.officers.screened};
 let covered=0;
 for(let i=0;i<200;i++){if(smokeBetween(w,f,t))covered++;tick(w)}
 return {kind:'smoke',captain,tender,tool,offset,clear,before,spent:before-u.smokes,immediate,covered,total:200,repair:r3(f.repair)};
}

function measureAge(z){
 const base=prepareSea(pool(z,seaPool),'M2'),rows=[];
 for(const pay of [false,true]){
  const c=structuredClone(base),keeper=ship(c,1),bill=repairPrice(c,keeper),money=c.credits;
  if(pay)ok(service(c,[1]));
  const start=stats(keeper),strain=keeper.strain;
  const w=contact(c,5,z.index);
  const bridge=w.ships.find(u=>u.serial===1);
  const underway={wind:r3(waterSpeed(w,bridge)),speed:r3(start.speed),turn:r3(start.turn),sail:r3(start.sail),hull:r3(start.hp),reload:r3(start.reload),armor:start.armor};
  const spent=money-c.credits;assert.equal(spent,pay?bill:0);
  const result=finishSea(c,w,5,'M2','relay',z);
  rows.push({pay,spent,id:keeper.id,paper:keeper.keel.monogram,strain,underway,wage:start.wage,sig:result.sig,seconds:result.seconds,won:result.won,net:result.net});
 }
 return {kind:'age',seed:z.seed,rows,identical:rows[0].sig===rows[1].sig};
}

function measurePrize(c,near){
 const w=lab(c,['dawn','kite','winch'],[['mira'],['sue']]);
 const [f,u,h,t,e]=w.ships;
 pose(u,-87,0);pose(h,near?100:482,82);pose(t,0,221);pose(e,901,15);
 t.hull=t.s.hp*.42;
 const candidate=()=>targetFor(w,u,1)?.id||0;
 assert.ok(canBoard(t));assert.equal(candidate(),t.id);
 ok(order(w,[f.id],'board',{target:t.id}));tick(w);
 const held={spare:u.watch.spare,aim:candidate(),flagBoard:f.board,links:w.officers.links.map(a=>a.key)};
 ok(order(w,[f.id],'pennant',{ship:u.id,tactic:'focus',target:t.id}));
 while(u.watch.pending)tick(w);
 const override={spare:u.watch.spare,aim:candidate(),attack:u.attack};
 return {kind:'prize',near,target:t.id,held,override};
}
function micro(){
 const base=pool(seeds[0],['leviathan','garden','dawn','gyro','clipper','vigil','mortar']);
 const cases=report.micro;
 for(const [style,range] of [['clear',260],['direct',260],['direct',360],['direct',360.01],['reef',260],['relay',342]]){
  const plain=measureEcho(base,style,false,range),echo=measureEcho(base,style,true,range);
  cases.push(plain,echo);
  if(range<=360&&style!=='reef')assert.ok(echo.via&&echo.ticks<plain.ticks);
  else same(echo.ticks,plain.ticks);
 }
 for(const [range,lamp,brief,lookout] of [[260,false,false,true],[260,true,false,false],[260,true,false,true],[260,true,true,true],[505,true,false,true],[505,false,false,true]]){
  const a=measureLight(base,range,lamp,brief,lookout);
  cases.push(a);assert.ok(a.safe);
  if(!lamp||!lookout)same(a.count,0);
 }
 for(const doctor of [false,true])for(const cap of ['sue','maeve'])cases.push(measureCare(base,doctor,cap));
 for(const [cap,wound] of [['yan',true],['mira',true],['mira',false]])cases.push(measureCover(base,cap,wound));
 for(const [cap,z,ready,tool] of [['yan',0,true,0],['remy',0,true,0],['remy',140,true,0],['remy',170,true,0],['remy',0,false,0],['remy',0,false,2]])cases.push(measureSmoke(base,cap,z,ready,tool));
 for(const b of [false,true])cases.push(measurePrize(base,b));
 cases.push(measureAge(seeds[0]));
 console.log('micro',cases.length,'controlled cases');
}

if(want('micro'))micro();
if(want('sea'))sea();
if(want('work'))work();
if(want('roles'))roleAudit();
if(options.slice==='screens')oldScreens();
report.finished=new Date().toISOString();report.seconds=r3((performance.now()-begun)/1000);
const after=inputs();
report.changed=set([...Object.keys(sources),...Object.keys(after)]).filter(k=>after[k]!==sources[k]);
console.log(JSON.stringify({seconds:report.seconds,engine:report.engine.slice(0,12),checks:report.checks,changed:report.changed}));
save('results.json',JSON.stringify(report)+'\n');
if(report.changed.length)process.exitCode=2;
