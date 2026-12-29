// Offline, deterministic B-line checks. Only --write=<new-name> creates evidence.
// No DOM, scene graph, persistent slot, build or production branch is needed.
import {readFileSync, mkdirSync, writeFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname, resolve, join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {PI, D, dist, rng, sum, angle, direction} from '../src/math.js';
import {createBattle, LEGACY_STRAIT, SCENARIOS, order, tick, step, replay} from '../src/sim/battle.js';
import {STEP, active, unit, zone, spotted, defeat, sideOf} from '../src/sim/world.js';
import {fireCheck, targetFor, projectile, advanceShots} from '../src/sim/guns.js';
import {station} from '../src/sim/helm.js';
import {footprints} from '../src/sim/cradle.js';
import {contact} from '../src/sim/ram.js';
import {newCampaign, engagePatrol, sortie, settle, validateState, OPENING} from '../src/game/campaign.js';
import {Convoy, targetOf, sailTo, radius, startSalvage, raiders} from '../src/game/voyage.js';
import {acknowledge} from '../src/game/lookout.js';
import {group, repairPrice, addShip, equip} from '../src/game/company.js';
import {serialized, parseArchive} from '../src/ui/archive.js';
import {Command} from '../src/ui/command.js';

const here=fileURLToPath(import.meta.url), root=dirname(dirname(here));
const rnd=rng(20261219);
export const SEEDS=Object.freeze(Array.from({length:16},()=>rnd()*4294967296>>>0));
const round=n=>Number.isFinite(n)?Number(n.toFixed(3)):null;
const avg=a=>a.length?round(sum(a)/a.length):null;
const p95=a=>a.length?round(a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*.95)-1]):null;
const steps=t=>Math.round(t/STEP);
const shotReady=(w,u,foes)=>foes.filter(t=>!fireCheck(w,u,t));
const friends=w=>w.ships.filter(s=>s.team===0);
const foes=w=>w.ships.filter(s=>s.team===1);
const ids=ships=>ships.map(s=>s.id);
const ensure=(ok,why)=>{if(!ok)throw Error(why)};
const issue=(w,ships,k,args={})=>{
 const err=order(w,ships,k,args);
 ensure(!err,[k,ships,JSON.stringify(args),err].join(' '));
};
const summaryOf=s=>({id:s.id,serial:s.serial,type:s.type,x:round(s.x),z:round(s.z),
 h:round(s.h/D),speed:round(s.speed),division:s.division,guide:s.guide,slot:s.slot,
 auto:s.auto,officer:s.autoOrders,form:s.form,path:s.path.map(p=>({...p}))});
const stationary=(x,z,h,other={})=>({x,z,h,vx:0,vz:0,speed:0,path:[],holdHeading:h,hold:true,
 auto:false,guide:0,autoOrders:false,fireAtWill:false,released:true,...other});
const way=(w,list,x,z,append=false,form='wake')=>issue(w,list,'course',{p:{x,z},append,form,spacing:1});
const healthLoss=list=>100*(1-sum(list,u=>u.hull)/sum(list,u=>u.startHull));
const within=(w,x,y)=>Math.abs(x-y)<=w+1e-8;

function opening(w){
 const blue=friends(w), red=foes(w), a=blue[0], b=red[0];
 return {metres:round(dist(a,b)),flagReason:fireCheck(w,a,b),flagSide:sideOf(a,b),
  ready:blue.filter(u=>shotReady(w,u,red).length).length,
  redReady:red.filter(u=>shotReady(w,u,blue).length).length,
  flagGuns:shotReady(w,a,red).length?a.s.guns:0,
  divisions:blue.map(u=>u.division).join(' '),guides:blue.map(u=>u.guide).join(' '),
  leaders:blue.filter(u=>!u.guide).length,
  crossGroupLinks:blue.filter(u=>u.guide&&u.division!==unit(w,u.guide).division).length,
  orders:blue.map(u=>+u.autoOrders).join(' '),automatic:blue.map(u=>+u.auto).join(' ')};
}

// Solve the assignment by time only. A salvo can count in at most one pair.
function paired(list,seconds){
 const a=list.filter(q=>q.side<0),b=list.filter(q=>q.side>0);
 let i=0,j=0,n=0;
 while(i<a.length&&j<b.length){
  if(within(seconds,a[i].t,b[j].t)){i++;j++;n++}
  else if(a[i].t<b[j].t)i++;
  else j++;
 }
 return n;
}
// Post-step hull clearance. Count onsets within 10 cm, not all contacts as rams.
function nearEvents(blue,time,seen){
 const pads=new Map();
 const shapes=u=>{
  if(!pads.has(u.id))pads.set(u.id,footprints(u).map(h=>({...h,r:h.r+.05})));
  return pads.get(u.id);
 };
 let count=0;
 for(let i=0;i<blue.length;i++)for(let j=i+1;j<blue.length;j++){
  const u=blue[i],v=blue[j];
  if(u.disabled||v.disabled||dist(u,v)>(u.s.length+v.s.length)*.65)continue;
  if(!contact(u,v,shapes(u),shapes(v)))continue;
  const k=u.id*1000+v.id;
  if(time-(seen.get(k)??-100)>1.00001)count++;
  seen.set(k,time);
 }
 return count;
}

// Observe live events before the kernel discards its oldest 100 entries.
export function observe(w,{at=()=>{},end=w.limit,plane=null,horizon=Infinity,trace=false,watchFleet=false}={}){
 const blue=friends(w),red=foes(w),openingState=opening(w),start=w.tick;
 const allVolleys=new Map(blue.map(s=>[s.id,[]])),seen=new Map(),first=[null,null],gun=[null,null];
 const path=[],shots=[],metrics=[],cuts=[],leaders=blue.filter(u=>!u.guide),crossed=new Set();
 let event=0,firstHit=null,contactCount=0,wrecks=0,lagMax=0,blocked=0,earlyLoss=null;
 let blueHits=0,blueThrough=0,left=0,right=0,planned=0,firstCount=0,firstOwner=0;
 const handle=()=>{
  if(event===w.event)return;
  let i=w.events.length-1;
  while(i>=0&&w.events[i].id>event)i--;
  for(i++;i<w.events.length;i++){
   const q=w.events[i];
   if(q.kind==='crash')wrecks++;
   if(q.kind==='gun'&&q.team!=null&&gun[q.team]===null)gun[q.team]=round(q.t);
   if(q.kind==='hit'&&q.team===0&&unit(w,q.target)?.team===1){
    firstHit??=round(q.t);blueHits++;blueThrough+=q.through;
   }
   if(q.kind!=='volley')continue;
   first[q.team]??=round(q.t);
   if(trace)shots.push({t:round(q.t),id:q.owner,side:q.side,guns:q.guns});
   if(q.team!==0)continue;
   if(!firstCount){firstCount=q.guns;firstOwner=q.owner}
   planned+=q.guns;
   if(q.side<0)left++;else right++;
   allVolleys.get(q.owner)?.push(q);
  }
  event=w.event;
 };
 const capturePath=()=>path.push({t:round(w.time),ships:w.ships.map(u=>[round(u.x),round(u.z),round(u.h),round(u.hull),u.defeat])});
 if(trace)capturePath();
 while(!w.outcome&&w.tick<steps(end)){
  at(w);handle();
  if(w.outcome)break;
  tick(w);handle();
  if(trace&&w.tick%20===0)capturePath();
  if(w.tick===500)earlyLoss=round(healthLoss(blue));
  if(watchFleet){
   contactCount+=nearEvents(blue,w.time,seen);
   if(w.tick%10===0){
    for(const u of blue){
     if(u.disabled)continue;
     if(u.guide){
      const p=station(w,u);
      if(p){const gap=dist(p,u);lagMax=Math.max(lagMax,gap);metrics.push(gap)}
     }
     if(red.some(v=>!v.disabled&&fireCheck(w,u,v).startsWith('被「')))blocked+=.5;
    }
   }
  }
  if(plane!=null)for(const u of blue){
   if(crossed.has(u.id)||u.disabled||u.x<plane)continue;
   crossed.add(u.id);
   const close=red.filter(v=>!v.disabled&&Math.abs(v.x-u.x)<=120&&Math.abs(v.z-u.z)<=250);
   const between=close.some(v=>v.z<u.z)&&close.some(v=>v.z>u.z);
   cuts.push({ship:u.id,leader:leaders.includes(u),division:u.division,time:round(w.time),loss:round(healthLoss(blue)),between});
  }
 }
 if(trace&&path.at(-1).t!==round(w.time))capturePath();
 const volleys=[...allVolleys.values()];
 const early=cuts.filter(q=>q.time<=horizon),valid=early.filter(q=>q.between);
 const firstPairs=sum(volleys,v=>paired(v.filter(x=>x.t<=horizon),2));
 const pairsAfterGap=sum(valid,q=>paired(allVolleys.get(q.ship).filter(x=>x.t>=q.time&&x.t<=horizon),2));
 const pairsAtGap=sum(valid,q=>paired(allVolleys.get(q.ship).filter(x=>within(4,x.t,q.time)),2));
 const reason=w.outcome?.reason??'观察窗口到期';
 const timeLimit=['海潮转向，失势的敌舰主动撤离','海潮封航，未能击溃敌军','错过了预定时限'].includes(reason);
 const row={...openingState,won:w.outcome?+w.outcome.won:null,reason,
  time:round(w.time),ticks:w.tick-start,timeout:+timeLimit,killedAll:+!active(w,1).length,
  commands:w.commands.length,firstBlue:first[0],firstRed:first[1],gunBlue:gun[0],gunRed:gun[1],
  leadSeconds:gun.every(t=>t!=null)?round(gun[1]-gun[0]):null,firstCount,firstOwner,firstHit,
  earlyLoss,loss:round(healthLoss(blue)),redLoss:round(healthLoss(red)),
  inactive:blue.filter(u=>u.disabled).length,redInactive:red.filter(u=>u.disabled).length,
  shots:sum(blue,u=>u.score.shots),hits:sum(blue,u=>u.score.hits),rakes:sum(blue,u=>u.score.crossed),
  hitEvents:blueHits,through:blueThrough,planned,left,right,sameTick:sum(volleys,q=>paired(q,0)),
  both2:sum(volleys,q=>paired(q,2)),casts:sum(blue,u=>u.score.casts),
  firstCut:early[0]?.time??null,lossAtCut:early[0]?.loss??null,passed:early.length,
  leadCross:early.filter(q=>q.leader).length,leadGaps:valid.filter(q=>q.leader).length,
  throughGaps:valid.length,twoLanes:+(new Set(valid.map(q=>q.division)).size>=2),
  earlyPairs:firstPairs,pairsAfterGap,pairsAtGap,near:contactCount,crashes:wrecks,
  p95Lag:p95(metrics),maxLag:watchFleet?round(lagMax):null,blockedSeconds:watchFleet?blocked:null};
 const detail=trace?{openingState,commands:w.commands,shots,cuts,path,terminal:w.outcome}:null;
 return {row,detail};
}

// A 320 m stationary laboratory isolates the relationship between aspect and
// armour. The dynamic test below begins with BOTH bows pointing at each other.
export function aspect(seed,pose){
 const h=pose==='bow'?0:PI/2,th=pose==='parallel'?PI/2:PI;
 const w=createBattle({seed,setup:'meeting',friends:['kite'],enemies:['kite'],wind:0,reefs:[],
  deployment:[stationary(-160,0,h,{fireAtWill:true}),stationary(160,0,th,{fireAtWill:true})]});
 const {row}=observe(w,{end:20});
 return {...row,damagedParts:w.ships[1].parts.map((p,i)=>p<1?i:null).filter(x=>x!=null).join(' ')};
}
export function approach(seed,plan,wind=0,ai='line',trace=false){
 const moving=(x,h)=>stationary(x,0,h,{hold:false,fireAtWill:true,speed:8,vx:8*Math.cos(h),released:false});
 const spec={seed,ai,wind,setup:'meeting',friends:['kite'],enemies:['kite'],reefs:[],limit:210,
  deployment:[moving(-230,0),{...moving(230,PI),auto:true,path:[{x:-635,z:0}]}]};
 const w=createBattle(spec);
 const at=w=>{
  if(w.tick===0){
   if(plan==='straight')issue(w,[1],'sail');
   else way(w,[1],-230,plan==='north'?-690:690);
  }
  if(w.tick===steps(18))issue(w,[1],'attack',{target:2});
 };
 return observe(w,{at,trace});
}

export function strait(seed,plan,wind=0,trace=false){
 const spec={...LEGACY_STRAIT,seed,wind};
 const w=createBattle(spec);
 const columns=[1,2].map(d=>ids(friends(w).filter(u=>u.division===d)));
 const at=w=>{
  if(w.tick===0){
   if(plan==='auto')issue(w,ids(friends(w)),'auto',{value:true});
   if(plan==='pressE')issue(w,[1],'attack',{target:nearest(w,1).id});
   if(['officers','cut','flank'].includes(plan))issue(w,ids(friends(w)),'abilities',{value:true});
   if(plan==='cut'||plan==='flank'){
    columns.forEach((list,i)=>{
     const sign=i?1:-1;
     const z=sign*(plan==='cut'?213:835);
     if(plan==='flank')way(w,list,-94,z);
     way(w,list,444,z,plan==='flank');
     way(w,list,444,z+sign*492,true);
    });
   }
  }
  // All ordered plans hand over at the same time. Orders are entered by live ships.
  if(w.tick===steps(85)&&['cut','flank','officers'].includes(plan))issue(w,ids(active(w,0)),'auto',{value:true});
 };
 return observe(w,{at,trace,plane:239,horizon:85,watchFleet:true});
}
function nearest(w,id){
 const u=unit(w,id);
 return active(w,1).filter(t=>spotted(w,t)).sort((a,b)=>dist(a,u)-dist(b,u))[0];
}

// Both sides use six identical ships. The opposing line sails south. Compare
// two parallel cuts with a wide turn and a turn before the enemy battery.
// The live AI still has its normal close-contact and 89 s release triggers.
export function equalLine(seed,plan,wind=0,trace=false){
 const list=Array(6).fill('kite');
 const spec={friends:list,enemies:[...list],seed,wind,setup:'trafalgar',ai:'line',
  weather:'fair',strength:1,division:3,reefs:[],limit:240};
 const baseline=createBattle(spec);
 spec.deployment=baseline.ships.map((u,i)=>{
  const blue=i<6,h=blue?0:PI/2;
  const x=blue?-345-(i%3)*128:85;
  const z=blue?(i<3?-190:190):139-(i-6)*160;
  // Both lines begin with forward velocity. Red has wider initial spacing.
  const speed=blue?8:5;
  return {x,z,h,path:blue?[]:i===6?[{x:85,z:991}]:[],autoOrders:false,
   speed,vx:Math.cos(h)*speed,vz:Math.sin(h)*speed,spacing:blue?1:1.25,throttle:blue?1:.39};
 });
 const w=createBattle(spec);
 const at=w=>{
  if(!w.tick){
   if(plan==='pursue')issue(w,ids(friends(w)),'attack',{target:nearest(w,1).id});
   else for(const [i,list] of [[1,2,3],[4,5,6]].entries()){
    const sign=i?1:-1;
    if(['cut','boost','screen'].includes(plan)){
     if(plan==='boost'||plan==='screen')issue(w,list,'skill');
     way(w,list,304,sign*190);
     way(w,list,304,sign*707,true);
    }else if(plan==='flank'){
     way(w,list,-128,sign*679);
     way(w,list,325,sign*679,true);
    }else if(plan==='wheel')way(w,list,-274,sign*740);
    else throw Error('Unknown plan '+plan);
   }
  }
  if(plan==='screen'&&w.tick===steps(8))issue(w,ids(active(w,0)),'smoke');
  if(w.tick===steps(52))issue(w,ids(active(w,0)),'auto',{value:true});
 };
 return observe(w,{at,trace,plane:85,horizon:52,watchFleet:true});
}

export function turns(seed,types,wind=0,handover=false,{seconds=240,route=[[105,101],[105,-518],[607,-518]]}={}){
 const spec={seed,wind,setup:'cross',friends:types,enemies:['freight'],reefs:[],limit:seconds+5,
  deployment:[...types.map(()=>({fireAtWill:false})),stationary(913,900,PI)]};
 const w=createBattle(spec),blue=friends(w);
 for(const [i,p] of route.entries())way(w,ids(blue),...p,i>0);
 const distances=[],seen=new Map(),peaks=types.map(()=>0),samples=[];
 let movingPeak=0,stoppedPeak=0;
 let time=null,near=0,leg=0,tailNear=null,inherit=null,maxMove=0;
 let snapshot=blue.map(u=>({x:u.x,z:u.z}));
 for(let i=0;i<steps(seconds);i++){
  if(handover&&i===steps(32)){
   const remaining=structuredClone(blue[0].path);
   defeat(w,blue[0]);
   tick(w);
   inherit={remaining,copied:isDeepStrictEqual(blue[1].path,remaining),guide:blue[2].guide};
  }else tick(w);
  near+=nearEvents(blue,w.time,seen);
  const lead=blue[handover&&i>=steps(32)?1:0];
  if(!lead.path.length&&time==null)time=round(w.time);
  let gap=0;
  for(const [k,u] of blue.entries()){
   maxMove=Math.max(maxMove,dist(snapshot[k],u));
   snapshot[k].x=u.x;snapshot[k].z=u.z;
   const t=station(w,u);
   if(!t||u.disabled)continue;
   const error=dist(t,u);gap=Math.max(error,gap);
   peaks[k]=Math.max(peaks[k],error);
   if(i%4===0)distances.push(error);
  }
  if(gap>64)leg++;
  if(time==null)movingPeak=Math.max(movingPeak,gap);
  else stoppedPeak=Math.max(stoppedPeak,gap);
  if(w.tick%steps(5)===0)samples.push({time:round(w.time),gap:round(gap),last:summaryOf(blue.at(-1)),station:station(w,blue.at(-1))});
  if(time!=null&&gap<=15&&tailNear==null)tailNear=round(w.time);
 }
 const tail=blue.at(-1),pos=station(w,tail);
 return {types:types.join(' '),handover,inherit,time,tailNear,lagOver64:round(leg*STEP),samples,
  movingPeak:round(movingPeak),stoppedPeak:round(stoppedPeak),
  near,p95Lag:p95(distances),maxLag:round(Math.max(...peaks)),tailLag:pos?round(dist(pos,tail)):null,
  peaks:peaks.map(round),maxMove:round(maxMove),final:blue.map(summaryOf)};
}

function shotFixture(){
 return createBattle({seed:42,friends:['kite','kite'],enemies:['kite'],setup:'meeting',wind:0,reefs:[],
  deployment:[stationary(0,0,0),stationary(190,-110,0),stationary(0,-220,0)]});
}
export function obstruction(seed){
 const modes=['open','friendly','reef','smoke','markedSmoke','markedReef','smoke64','smoke66','spentWreck','prize'];
 const rows=[];
 for(const mode of modes){
  const w=shotFixture();w.seed=seed;
  const [u,f,t]=w.ships;
  if(['friendly','spentWreck','prize'].includes(mode)){
   f.x=0;
   if(mode!=='friendly'){defeat(w,f,null,mode==='prize'?'prize':'disabled');f.outTime=-30}
  }
  if(mode==='smoke64'||mode==='smoke66')t.z=mode==='smoke64'?-64:-66;
  if(mode.toLowerCase().includes('smoke'))zone(w,'smoke',{x:0,z:t.z/2},23,25,u);
  if(mode.toLowerCase().includes('reef'))w.reefs=[{x:0,z:-110,r:30,id:1}];
  if(mode.startsWith('marked'))t.mark=6;
  const why=fireCheck(w,u,t),auto=targetFor(w,u,-1)?.id||0;
  const result=order(w,[1],'fire',{target:3});
  const pending=w.pending.length;
  step(w,steps(3));
  rows.push({mode,why,auto,result,pending,fired:u.score.shots,hits:u.score.hits,damage:round(t.score.taken)});
 }
 // A low centreline projectile isolates physical collision after release. These
 // are not new fire orders. Smoke is a sight test and does not stop this shell.
 for(const mode of ['open','friendly','reef','smoke','wreck9','wreck15','wreck15.05','prize30']){
  const w=shotFixture();w.seed=seed;
  const [u,f,t]=w.ships;
  if(mode==='reef')w.reefs=[{x:0,z:-110,r:30,id:1}];
  if(mode==='smoke')zone(w,'smoke',{x:0,z:-110},23,25,u);
  if(mode==='friendly'||mode.startsWith('wreck')||mode==='prize30'){
   f.x=0;
   if(mode!=='friendly'){
    defeat(w,f,null,mode==='prize30'?'prize':'disabled');f.outTime=-Number(mode.slice(5));
   }
  }
  const why=fireCheck(w,u,t);
  projectile(w,u,{x:0,z:-9},2,-PI/2,211,175,'solid',13,{height:1.4});
  // Freeze wreck age for the swept collision at the specified timestamp.
  for(let i=0;i<40;i++)advanceShots(w,STEP);
  rows.push({mode:'flying-'+mode,why,hits:u.score.hits,damage:round(t.score.taken),friend:round(f.score.taken)});
 }
 return rows;
}
export function reloads(seed){
 const spec={seed,friends:['kite'],enemies:['kite','kite'],setup:'meeting',wind:0,reefs:[],
  deployment:[stationary(0,0,0),stationary(0,-240,PI),stationary(0,240,PI)]};
 const w=createBattle(spec),[g,l,r]=w.ships;
 issue(w,[1],'fire',{target:l.id});
 const before=[g.port,g.star],repeat=order(w,[1],'fire',{target:l.id}),first=round(w.time);
 step(w,steps(3));
 const early=fireCheck(w,g,r);
 issue(w,[1],'fire',{target:r.id});
 const split=[round(g.port),round(g.star)];
 while(fireCheck(w,g,l)==='装填中'&&w.time<20)tick(w);
 const next=round(w.time),rightAtLeftReady=round(g.star);
 issue(w,[1],'fire',{target:l.id});
 while(fireCheck(w,g,r)==='装填中'&&w.time<30)tick(w);
 const nextRight=round(w.time);
 const both=createBattle(spec);
 issue(both,[1],'fire');
 const simultaneous=both.pending.reduce((v,q)=>(v[q.side<0?0:1]++,v),[0,0]);
 step(both,steps(3));
 return {before,repeat,first,early,split,next,rightAtLeftReady,nextRight,simultaneous,
  shots:both.ships[0].score.shots,hits:both.ships[0].score.hits,damage:foes(both).map(t=>round(t.score.taken))};
}

// Generate stable contact variants from the same new campaign. 'sail' goes
// through the live course planner, all other variants are synthetic bearings.
export function contactCase(seed,{id=0,lead='kite',form='wedge',from='sail',guide=true,extra=0,one=false,refit=false}={}){
 const c=newCampaign({seed,lead,bonus:false});
 // Review free formation control, not the delegated career bridge.
 c.watch.manual=true;
 if(refit)ensure(!equip(c,group(c)[0],0,1,-1),'Refit failed');
 for(let k=0;k<extra;k++)addShip(c,'kite','test',{division:2+(k%2)});
 if(one)for(const ship of group(c))ship.division=1;
 const v=new Convoy(c),n=v.n,key='e'+id;
 n.form=form;n.guide=guide;
 if(from==='sail'){
  // This fixture isolates the requested patrol, including on long routes.
  // Other patrols can otherwise force a separate battle during the passage.
  for(const p of raiders)if(p.id!==id)n.respite[p.id]=c.day+1;
  function until(done){
   for(let k=0;k<36000&&!done()&&v.forced==null;k++){
    v.step(.6);
    if(n.report)acknowledge(n);
   }
  }
  for(const item of id===0&&guide?['c0',key]:[key]){
   const p=targetOf(c,item);
   ensure(p&&sailTo(n,p),'Unreachable '+item);
   n.route=item;
   until(()=>item==='c0'?n.anchor==='down'&&!n.path.length:dist(v.lead,targetOf(c,item))<=radius(p));
   ensure(dist(v.lead,targetOf(c,item))<=radius(p)||v.forced===id,'Never reached '+item);
   if(item==='c0'){
    ensure(!startSalvage(c,0),'Unable to launch');
    until(()=>!n.job);
    ensure(v.action?.kind==='lift'&&v.action.count>0,'No cargo taken');n.route='';
   }
  }
 }else{
  const target=targetOf(c,key),sign=from==='north'?-1:1;
  Object.assign(v.lead,{x:target.x,z:target.z+sign*208,h:-sign*PI/2,speed:17});
  if(n.wake)n.wake=[]; // synthetic approach must not inherit the launch bearing
  v.resetWake();
  for(let i=1;i<n.fleet.length;i++)Object.assign(n.fleet[i],v.station(i),{speed:17});
 }
 const p=targetOf(c,key);
 const world={origin:structuredClone(n.fleet),wind:v.wind,x:p.x,z:p.z,h:p.h,
  bearing:round(angle(direction(v.lead,p)-v.lead.h)/D),gap:round(dist(p,v.lead)),time:n.time};
 ensure(!engagePatrol(c,id),'Contact rejected '+id);
 validateState(c);
 const spec=c.battle.spec,w=createBattle(spec);
 return {c,spec,world,w};
}
export function deploymentCheck(seed,opt={}){
 const {spec,w,world,c}=contactCase(seed,opt);
 const initial=opening(w);
 const identical=group(c).every((v,i)=>{
  const u=w.ships[i];
  return u.serial===v.id&&u.name===v.name&&u.type===v.type&&isDeepStrictEqual(u.fit,v.fit)
   &&isDeepStrictEqual(u.keel,v.keel)&&u.starFit===v.starFit&&u.mount===v.mount&&u.work===v.work&&u.strain===v.strain
   &&Math.abs(u.hull-u.s.hp*v.health)<1e-7;
 });
 const blue=friends(w),red=foes(w);
 const all=blue.map(u=>({id:u.id,solutions:ids(shotReady(w,u,red)),targets:red.map(t=>fireCheck(w,u,t))}));
 const start=blue.map(summaryOf);
 const snap=spec.friends.map(s=>[s.id,s.division,s.type,s.health,s.fit,s.starFit]);
 const result={...initial,identical,world,all,snap,start,enemy:red.map(summaryOf),wind:w.wind,specSeed:spec.seed,
  weather:w.weather,formation:spec.form,context:structuredClone(c.battle.context)};
 const group2=ids(blue.filter(u=>u.division===2));
 if(group2.length){
  way(w,group2,350,412);
  result.group2After=blue.map(summaryOf);
 }
 return result;
}

// No synthetic key bindings. This adapter stubs painting, audio and panels;
// Command's selection, actual keyboard routing, drag release and frame loop run.
export function commandDriver(w,bridge=true){
 const noop=()=>{},notes=[];
 const center={x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z})}};
 const view={center,distance:921,pitch:1.105,yaw:PI/2,render:noop,sailingSky(sky,front,bank){this.air={sky,front,bank}},ground:(x,z)=>({x,z})};
 const d=Object.assign(Object.create(Command.prototype),{
  w,view,selection:[w.flag],bridge,follow:0,targetId:0,acc:0,paused:true,
  rate:1,photo:false,distance:921,shake:0,pressed:new Set(),refresh:0,forms:false,
  lastEffect:0,form:'wake',spacing:1,layout:noop,updatePanel:noop,
  a:{options:{shake:false},scale:1,modal:null,audio:{play:noop},say:msg=>notes.push(msg),battleEnd:noop},
  hud:{clear:noop,draw:noop},notes
 });
 if(bridge)d.setBridgeCamera();else d.select([w.flag]);
 return d;
}
function key(d,code,opts={}){
 let prevented=false;
 d.keydown({code,preventDefault(){prevented=true},...opts});
 return prevented;
}
function point(d,x,z,{append=false,h=null}={}){
 const start={x,y:z};
 d.drag={button:2,world:{x,z},start,hit:0,area:true};
 const end=h==null?start:{x:x+22*Math.cos(h),y:z+22*Math.sin(h)};
 d.pointer=end;d.up({button:2,shiftKey:append},end);
}
function firstPlan(w,plan){
 const d=commandDriver(w,true);
 if(plan==='pressE')key(d,'KeyE');
 else if(plan==='auto'){
  key(d,'Tab');key(d,'Backquote');key(d,w.rules>=6?'KeyY':'KeyZ');key(d,'Space');
 }else if(plan==='manual'||plan==='manualHold'){
  key(d,'Tab');
  // These are map positions, never hidden enemy coordinates from a later tick.
  key(d,'Digit1');point(d,381,95);
  key(d,'Digit2');point(d,-399,-254);point(d,49,-350,{append:true});
  if(plan==='manualHold'){
   key(d,'Digit1');key(d,'KeyH');
  }
  key(d,'Space');
 }else if(plan==='free')key(d,'Space');
 else if(plan==='fire')key(d,'KeyQ');
 else if(plan==='hold')key(d,'KeyS');
 else if(plan==='soloOfficer'){
  key(d,'Tab');key(d,'Backquote');d.send('abilities',{value:false});key(d,'Space');
 }else throw Error('Unknown patrol plan '+plan);
 ensure(!d.paused,'Plan never started');
 return d;
}
function paid(c,w){
 const initial=c.credits,nBefore=c.fleet.slice(),certificates=group(c).map(s=>s.keel);
 const prior=c.day;
 const result=settle(c,w.outcome);
 ensure(!result,'Settlement refused '+result);
 validateState(c);
 const repair=sum(group(c),s=>repairPrice(c,s)),credits=c.credits-initial;
 const sameRoster=isDeepStrictEqual(nBefore,c.fleet)&&isDeepStrictEqual(certificates,group(c).map(s=>s.keel));
 return {days:c.day-prior,credits,repair,net:credits-repair,sameRoster,expeditions:c.expeditions};
}
export function cruiseFight(seed,plan,opt={},trace=false){
 const {c,w,world,spec}=contactCase(seed,opt);
 const original=opening(w);
 const d=firstPlan(w,plan);
 const controls={warnings:d.notes,orders:structuredClone(w.commands),initial:original,world};
 const result=observe(w,{trace,watchFleet:true});
 return {row:{...result.row,initialLeaders:original.leaders,initialCross:original.crossGroupLinks,
  rejected:d.notes.length,...paid(c,w)},detail:trace?{...result.detail,controls,spec}:null};
}
export function plainFight(seed,mode,plan,trace=false){
 const c=newCampaign({seed});
 if(mode==='port')ensure(!sortie(c,'patrol',0),'Port request failed');
 const spec=mode==='port'?c.battle.spec:{...SCENARIOS.find(s=>s.id==='training'),seed};
 const w=createBattle(spec);
 const before=opening(w);
 if(plan==='pressE'){
  const t=nearest(w,1);if(t)issue(w,[1],'attack',{target:t.id});
 }else if(plan==='auto')issue(w,ids(friends(w)),'auto',{value:true});
 else if(plan!=='free')throw Error('Unknown direct plan '+plan);
 const result=observe(w,{trace,watchFleet:true});
 return {row:{...result.row,initialLeaders:before.leaders,initialCross:before.crossGroupLinks,
  ...(mode==='port'?paid(c,w):{})},detail:result.detail};
}

export function pairedFleet(seeds=SEEDS,include=()=>true){
 const rows=[],examples={};
 const series={
  strait:['free','pressE','auto','officers','cut','flank'],
  equal:['cut','boost','screen','flank','wheel','pursue']
 };
 for(const [field,plans] of Object.entries(series)){
  if(!include(field))continue;
  for(const wind of [0,PI])for(const plan of plans)for(const seed of seeds){
   const trace=seed===seeds[0]&&wind===0&&['cut','flank','screen','auto'].includes(plan);
   const res=(field==='strait'?strait:equalLine)(seed,plan,wind,trace);
   rows.push({field,wind:wind?180:0,plan,seed,...res.row});
   if(trace)examples[field+'-'+plan]=res.detail;
  }
 }
 return {rows,examples};
}
export function summarize(rows){
 const groups={};
 for(const r of rows)(groups[[r.field,r.wind,r.plan].join('/')]??=[]).push(r);
 return Object.values(groups).map(a=>{
  const {field,wind,plan}=a[0],n=a.length,samples=a.filter(r=>r.won!=null);
  const result={field,wind,plan,n,wins:samples.length?sum(samples,r=>r.won):null,
   timed:sum(a,r=>r.timeout),timedWins:sum(a,r=>r.timeout&&r.won?1:0),
   clears:sum(a,r=>r.killedAll),noBlueShot:a.filter(r=>r.gunBlue==null).length,
   noRedShot:a.filter(r=>r.gunRed==null).length,
   blueFirst:a.filter(r=>r.gunBlue!=null&&(r.gunRed==null||r.gunBlue<r.gunRed)).length,
   reachCount:a.filter(r=>r.passed>0).length,cutCount:a.filter(r=>r.throughGaps>0).length,
   twoColumns:sum(a,r=>r.twoLanes),doubleShots:a.filter(r=>r.both2>0).length};
  for(const k of ['time','loss','redLoss','earlyLoss','firstBlue','firstRed','gunBlue','gunRed','leadSeconds','firstCount','firstHit',
    'through','inactive','redInactive','shots','hits','rakes','left','right','sameTick','both2','earlyPairs','pairsAfterGap',
    'pairsAtGap','firstCut','lossAtCut','passed','leadCross','leadGaps','throughGaps','near','crashes','p95Lag','maxLag','blockedSeconds',
    'casts','commands','repair','net','rejected','initialLeaders','leaders','initialCross','crossGroupLinks']){
   result[k]=avg(a.map(r=>r[k]).filter(Number.isFinite));
  }
  return result;
 });
}

function saveReport(files,name){
 if(!name)return;
 if(!/^[a-zA-Z0-9_-]+$/.test(name))throw Error('Use a short, new name without path components');
 const parent=join(root,'qa','tactics-review'),folder=join(parent,name);
 mkdirSync(parent,{recursive:true});
 mkdirSync(folder); // A second run cannot silently overwrite first-round evidence.
 for(const [f,v] of Object.entries(files)){
  const content=f.endsWith('.csv')?toCSV(v):JSON.stringify(v,null,1)+'\n';
  writeFileSync(join(folder,f),content,{flag:'wx'});
 }
 console.log('Saved',relative(root,folder));
}
function toCSV(rows){
 const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))];
 const cell=x=>{
  const s=x==null?'':typeof x==='object'?JSON.stringify(x):String(x);
  return /["\r\n,]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
 };
 return [keys.join(','),...rows.map(r=>keys.map(k=>cell(r[k])).join(','))].join('\n')+'\n';
}
function versions(){
 const core=['main','math','game/campaign','game/patrols','game/voyage','game/archipelago','game/hulls',
  'game/company','game/keel','game/battery','sim/battle','sim/world','sim/helm','sim/guns','sim/devices',
  'sim/cradle','sim/ram','ui/archive','ui/voyage','ui/command','ui/bridge','ui/helmUI','ui/oceanHUD'];
 return Object.fromEntries(core.map(f=>'src/'+f+'.js').filter(f=>existsSync(join(root,f))).map(f=>
  [f,createHash('sha256').update(readFileSync(join(root,f))).digest('hex')]));
}
export function runSuite(scope='all',seeds=SEEDS,name=null){
 const include=k=>scope==='all'||scope===k;
 ensure(['all','strait','equal','duels','cruise','controls'].includes(scope),'Unknown suite '+scope);
 const started=new Date().toISOString(),before=versions();
 const {rows,examples}=pairedFleet(seeds,include);
 const files={};
 if(include('duels'))addDuels(seeds,rows,examples,files);
 if(include('cruise'))addCruise(seeds,rows,examples,files);
 if(include('controls'))addControls(seeds,files);
 if(rows.length){
  files['runs.csv']=rows;files['groups.csv']=summarize(rows);
  console.table(files['groups.csv'].map(({field,wind,plan,n,wins,timed,time,loss,redLoss,cutCount,both2})=>
   ({field,wind,plan,n,wins,timed,time,loss,redLoss,cutCount,both2})));
 }
 if(Object.keys(examples).length)files['examples.json']=examples;
 const after=versions();
 files['version.json']={node:process.version,started,ended:new Date().toISOString(),scope,seeds,step:STEP,before,
  changed:Object.keys(after).filter(f=>after[f]!==before[f]),after};
 if(files['version.json'].changed.length)console.warn('Changed during run',files['version.json'].changed);
 saveReport(files,name);
 return files;
}


// Checkpoint protocol mirrors main.checkpoint and main.launch, always in memory.
// Snapshot comparisons include trails, projectile queues, AI and RNG state.
const canon=v=>JSON.parse(JSON.stringify(v));
const equal=(a,b)=>isDeepStrictEqual(canon(a),canon(b));
function checkpoint(c,d){
 const v=d.view;
 c.battle.record={at:d.w.tick,commands:structuredClone(d.w.commands),selection:[...d.selection],
  target:d.targetId,bridge:d.bridge,view:[v.center.x,v.center.z,v.yaw,v.pitch,d.distance]};
 const fresh=parseArchive(serialized(c));
 const {spec,record:r}=fresh.battle;
 const w=replay(spec,r.commands,r.at);
 const other=commandDriver(w,r.bridge);other.select(r.selection);other.targetId=r.target;
 return {w,fresh,stateOK:equal(w,d.w),selectionOK:equal(d.selection,other.selection),
  targetOK:d.targetId===other.targetId,bridgeOK:other.bridge===d.bridge};
}
function playFrames(d,count,dt=STEP){
 for(let j=0;j<count;j++)d.frame(dt);
}
function changeOrders(d){
 key(d,'Digit1');
 point(d,201,147,{h:PI/2});point(d,318,-145,{append:true});
 key(d,'Digit2');key(d,'Digit3',{ctrlKey:true});key(d,'Digit3');
 point(d,-186,-274,{h:0});
 const t=d.nearest;
 if(t)d.aim(t.id);
}
export function replayCheck(seed){
 const {c,spec,w,world}=contactCase(seed,{refit:true});
 const d=commandDriver(w);
 playFrames(d,4);const pausedAtStart=w.tick===0;
 key(d,'KeyD');playFrames(d,7);d.pressed.delete('KeyD');playFrames(d,1);
 key(d,'KeyE');playFrames(d,12);
 const pre=w.tick;
 key(d,'Tab');playFrames(d,20);
 const pausedOnTab=!d.bridge&&d.paused&&pre===w.tick;
 changeOrders(d);
 const paths=friends(w).map(s=>s.path.length);
 const selection=d.selection.slice(),divisions=friends(w).map(s=>s.division),target=d.targetId;
 const mid=checkpoint(c,d),before=canon(w);
 key(d,'Tab');const restoredFlag=d.bridge&&d.leader.id===w.flag;
 const noOrderOnSwitch=equal(w,before),bridge=checkpoint(c,d);
 const other=commandDriver(mid.w,false);
 other.select(selection);other.targetId=target;
 key(d,'Space');key(other,'Space');
 playFrames(d,80);playFrames(other,160,STEP/2);
 step(bridge.w,80);
 const framesOK=equal(w,other.w)&&equal(w,bridge.w);
 const last=checkpoint(c,d);
 const left=active(w,0);
 if(left.length&&!w.outcome)issue(w,ids(left),'auto',{value:true});
 const resume=last.w;
 if(!resume.outcome&&active(resume,0).length)issue(resume,ids(active(resume,0)),'auto',{value:true});
 step(w,steps(w.limit));step(resume,steps(resume.limit));
 const full=replay(spec,structuredClone(w.commands),w.tick);
 const terminalOK=!!w.outcome&&equal(w,full)&&equal(w,resume);
 const money=c.credits,serials=group(c).map(v=>v.id),plot=structuredClone(c.cruise.plot);
 const fee=paid(c,w);paid(last.fresh,resume);
 const original=canon(c),unchanged=!!settle(c,full.outcome)&&equal(c,original);
 const x=c.cruise,elapsed=Math.min(w.outcome.time,spec.limit);
 const track=w.outcome.atSea,flag=unit(w,w.flag);
 const {unlogged,...paper}=x.plot,{unlogged:prior=0,...oldPaper}=plot;
 // The chart retains its last fix. Manoeuvring adds uncertainty, not a position.
 const tracked=!!track&&track.run>=Math.hypot(track.x,track.z)-1e-6&&
  track.h===flag.h&&track.x===flag.x-w.atSea.x&&track.z===flag.z-w.atSea.z;
 const dx=x.fleet[0].x-world.origin[0].x,dz=x.fleet[0].z-world.origin[0].z;
 const result={seed,pre,pausedAtStart,pausedOnTab,selection,divisions,target,paths,restoredFlag,noOrderOnSwitch,framesOK,
  stateOK:[mid,bridge,last].every(r=>r.stateOK&&r.selectionOK&&r.bridgeOK&&r.targetOK),
  terminalOK,archiveAfterOK:equal(c,last.fresh),sameBattleRejected:unchanged,
  coordsReturned:x.fleet.length===world.origin.length&&x.fleet.every((v,i)=>{
   const b=world.origin[i];
   return v.id===b.id&&v.h===(i?b.h:flag.h)&&v.speed===0&&Math.hypot(v.x-b.x-dx,v.z-b.z-dz)<1e-6;
  }),
  driftBounded:tracked&&Math.hypot(dx-track.x,dz-track.z)<=elapsed*2.7+1e-6,
  clockAdvanced:x.time===world.time+elapsed&&x.plot.battleAt===x.time,
  plotRetained:Number.isFinite(unlogged)&&unlogged>prior&&
   equal(paper,{...oldPaper,afloat:(plot.afloat??world.time-plot.at)+elapsed,battleAt:x.time}),
  ledgerDelta:c.credits-money,sameRoster:fee.sameRoster,serials,logSerials:c.reportBattle.log.filter(s=>!s.team).map(s=>s.serial),
  retainedDivisions:group(c).map(v=>v.division),commands:w.commands,won:w.outcome.won,time:round(w.time),reason:w.outcome.reason,
  finalTick:w.tick,atSea:c.reportBattle.atSea,memories:c.memories.length,awards:group(c).map(s=>s.awards)};
 // Separate copy, explicitly injecting a prior report across two different requests.
 const test=structuredClone(c);
 ensure(!sortie(test,'patrol',3),'Second patrol not opened');
 const old=canon(test),why=settle(test,full.outcome);
 result.crossBattle={rejected:!!why,untouched:equal(test,old),reason:why,credits:test.credits-old.credits,
  steel:test.steel-old.steel,cores:test.cores-old.cores,cleared:!test.battle,
  oldEnemies:spec.enemies.length,expected:old.battle.spec.enemies.length};
 return result;
}
export function inputCheck(seed){
 const {w}=contactCase(seed,{id:4});
 const d=commandDriver(w);
 const available=d.nearest?.id||0;
 key(d,'KeyE');d.frame(STEP);
 const rejected={available,notes:[...d.notes],tick:w.tick,paused:d.paused,commands:w.commands.length};
 const b=contactCase(seed).w,e=commandDriver(b);
 key(e,'Tab');key(e,'Digit2');const groupTwo=e.selection.slice();
 key(e,'Tab');key(e,'Tab');
 const after=e.selection.slice();
 key(e,'Digit1');point(e,152,230);point(e,322,110,{append:true});
 const previous=canon(b.ships[0].path);
 key(e,'Tab');key(e,'KeyE');
 const afterE=canon(b.ships[0].path),attack=b.ships[0].attack;
 key(e,'KeyW');
 const next={path:canon(b.ships[0].path),attack:b.ships[0].attack,focus:b.ships[0].focus,auto:b.ships[0].auto};
 const starts=contactCase(seed).w;
 const original=commandDriver(starts);
 key(original,'KeyA');playFrames(original,6);
 original.pressed.delete('KeyA');playFrames(original,1);
 return {seed,rejected,groupTwo,after,previous,afterE,attack,next,turns:starts.commands};
}

function addDuels(seeds,rows,examples,files){
 const cover=[],reload=[];
 for(const seed of seeds){
  for(const pose of ['bow','beam','parallel'])rows.push({field:'aspect',wind:0,plan:pose,seed,...aspect(seed,pose)});
  for(const ai of ['line','normal'])for(const wind of [0,PI])for(const plan of ['straight','north','south']){
   const trace=seed===seeds[0]&&ai==='line'&&wind===0;
   const test=approach(seed,plan,wind,ai,trace);
   rows.push({field:'approach-'+ai,wind:wind?180:0,plan,seed,...test.row});
   if(trace)examples['approach-'+plan]=test.detail;
  }
  for(const item of obstruction(seed))cover.push({seed,...item});
  reload.push({seed,...reloads(seed)});
 }
 files['obstruction.csv']=cover;files['reload.csv']=reload;
 const turnsData=[],tracks={};
 // No shooting in these trials, hence no RNG variation. Cover all wind directions.
 for(const [kind,ships] of Object.entries({kite:Array(4).fill('kite'),mixed:['swift','heron','bastion','regent']})){
  for(const wind of [0,45,90,135,180,225,270,315,1.08/D])for(const loss of [false,true]){
   const {samples,final,inherit,peaks,...data}=turns(seeds[0],ships,wind*D,loss);
   turnsData.push({kind,wind:round(wind),...data,peaks:peaks.join(' '),inherited:inherit?.copied??null,successor:inherit?.guide??null});
   tracks[[kind,round(wind),loss].join('/') ]={samples,final,inherit};
  }
 }
 files['turns.csv']=turnsData;files['turn-samples.json']=tracks;
}
function addCruise(seeds,rows,examples,files){
 const stages=[];
 const variants=[...['sail','north','south'].flatMap(from=>['wedge','wake','abreast'].map(form=>({from,form}))),
  {guide:false},{one:true,extra:4},{extra:3},{refit:true},...[1,2,3,4,5].map(id=>({id})),
  ...OPENING.filter(lead=>lead!=='kite').map(lead=>({lead}))];
 for(const seed of seeds){
  for(const options of variants)stages.push({seed,options,...deploymentCheck(seed,options)});
  for(const [field,id,plans] of [
   ['e0',0,['free','fire','hold','pressE','auto','manual','manualHold','soloOfficer']],
   ['e1',1,['free','pressE']],
   ['e2',2,['free','pressE','auto','manual','hold']],
   ['e4',4,['free','hold','pressE','auto']],
   ['training',null,['free','pressE','auto']],
   ['port',null,['free','pressE','auto']]]){
   for(const plan of plans){
    const trace=seed===seeds[0]&&field==='e0'&&['free','pressE','auto','manual'].includes(plan);
    const result=id==null?plainFight(seed,field,plan,trace):cruiseFight(seed,plan,{id},trace);
    rows.push({field,wind:'preset',plan,seed,...result.row});
    if(trace)examples[field+'-'+plan]=result.detail;
   }
  }
 }
 files['deployment.json']=stages;
 files['deployment.csv']=stages.map(({seed,options,world,metres,flagReason,ready,redReady,divisions,guides,leaders,crossGroupLinks,orders,automatic,identical})=>
  ({seed,options,gap:world.gap,bearing:world.bearing,metres,flagReason,ready,redReady,divisions,guides,leaders,crossGroupLinks,orders,automatic,identical}));
}
function addControls(seeds,files){
 files['replay.json']=seeds.map(seed=>replayCheck(seed));
 files['commands.json']=seeds.map(seed=>inputCheck(seed));
 console.log('Replayed',seeds.length,'in-memory cases');
}
if(process.argv[1]&&resolve(process.argv[1])===here){
 const option=k=>process.argv.slice(2).find(v=>v.startsWith('--'+k+'='))?.split('=')[1];
 const n=Number(option('seeds')||SEEDS.length);
 ensure(Number.isSafeInteger(n)&&n>=1&&n<=SEEDS.length,'Use 1–16 seeds');
 runSuite(option('suite')||'all',SEEDS.slice(0,n),option('write'));
}
