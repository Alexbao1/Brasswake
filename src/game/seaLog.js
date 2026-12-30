import {roadsteads} from './world/roadsteads.js';
import {freshLens,lensOK} from './emberLens.js';
import {startBayPassage} from './firstTide.js';
import {dist,angle,clamp,xy} from '../math.js';
import {stowDeck} from './watchDeck.js';
import {afloatAt} from './world/shoals.js';
import {validCoast} from './coastJournal.js';
import {fronts} from './weather.js';
import {berths,shores,bounds} from './archipelago.js';
import {validFloats} from './flotsam.js';
import {validDetail} from './seaDetail.js';
import {cacheAt,caches,raidersFor,within,open,safePoint,alongside,stretch} from './pilotage.js';
import {board,formations,validCell,stationAt,stationPitch} from './seaOrders.js';
import {fixShip} from './reckoning.js';
import {checkBook} from './pilotBook.js';
import {validSurvey} from './survey.js';
import {lights} from './lights.js';
import {stats} from './hulls.js';
import {driveNames} from './propulsion.js';
import {validPace} from './cruisePace.js';
import {openPatrolLog,validPatrolLog} from './patrolLog.js';
import {checkMeals} from './shoreMeal.js';
import {plansFor} from './helmPlan.js';
import {group} from './company.js';

const validOrder=(n,key)=>typeof key==='string'&&(!key||key==='b0'||/^(p|e|c|tip|shoal|lamp)[0-9]$/.test(key)&&
 +key.at(-1)<({p:berths.length,e:raidersFor(n).length,c:caches.length,tip:raidersFor(n).length,shoal:caches.length,lamp:lights.length})[key.slice(0,-1)]);
const index=(value,len)=>Number.isInteger(value)&&value>=0&&value<len;
const finite=Number.isFinite;
const list=(v,fn)=>Array.isArray(v)&&v.every(fn);
const dict=o=>o&&typeof o==='object'&&!Array.isArray(o);
const keyed=(n,o,fn)=>dict(o)&&Object.entries(o).every(([id,p])=>index(+id,raidersFor(n).length)&&String(+id)===id&&fn(p));
const watch=p=>within(p)&&finite(p.h)&&finite(p.speed)&&Math.abs(p.speed)<=60;
const validDemand=q=>dict(q)&&finite(q.speed)&&Math.abs(q.speed)<=65&&finite(q.helm)&&Math.abs(q.helm)<=1&&
 ['aim','wind','towSpeed'].every(k=>q[k]==null||finite(q[k]))&&
 ['tender','anchor','lock'].every(k=>q[k]==null||typeof q[k]==='boolean')&&
 (q.quaySide==null||q.quaySide===1||q.quaySide===-1)&&
 (q.pass==null||Number.isInteger(q.pass)&&Math.abs(q.pass)<=12)&&
 (q.warp==null||finite(q.warp)&&q.warp>=0&&q.warp<=1.101)&&
 (q.releaseAim==null||finite(q.releaseAim)&&Math.abs(q.releaseAim)<=Math.PI);
function validNavigation(log,n){
 const check=(q,fn)=>list(q,p=>p===null||fn(p))&&q.length===n.fleet.length;
 const until=(p,limit)=>finite(p.until)&&p.until<=n.time+limit;
 const order=q=>validDemand(q)&&['pinned','haulEnd','retry'].every((field,i)=>{
  const t=q[field];return t==null||finite(t)&&t>=0&&t<=n.time+[0,32.01,138.01][i];
 });
 return dict(log)&&check(log.orders,q=>order(q)&&until(q,.34)&&Object.hasOwn(formations,q.form))&&
  check(log.avoid,q=>order(q.order)&&until(q,2.31)&&index(q.j,n.fleet.length))&&
  check(log.detours,q=>finite(q.expires)&&q.expires<=n.time+18.01&&within(q.to)&&
    list(q.path,within)&&q.path.length<=300)&&dict(log.bumps)&&list(Object.values(log.bumps),finite)&&
  finite(log.closeUntil)&&log.closeUntil<=n.time+2.61&&
  (!log.roll||until(log.roll,1.51)&&finite(log.roll.delay)&&index(log.roll.who,n.fleet.length));
}
function validRunning(c,n){
 const count=c.fleet.length;
 if(n.home!==c.at||!['normal','fast','safe'].includes(n.style)||!Array.isArray(n.fleet)||n.fleet.length!==count||
    !n.fleet.every((p,i)=>p?.id===c.fleet[i]&&within(p)&&finite(p.h)&&finite(p.speed))||
    ![n.route,n.going].every(k=>typeof k==='string'&&(/^c(?:8|9|1[0-5])$/.test(k)?!!n.floats?.[+k.slice(1)]:validOrder(n,k))&&(!k.startsWith('lamp')||n.survey?.lights?.[k.at(-1)]))||!Array.isArray(n.path)||n.path.length>100||!n.path.every(within)||
    (n.wake&&(!Array.isArray(n.wake)||n.wake.length>420||!n.wake.every(p=>within(p)&&finite(p.h)))))return false;
 if(n.v===1)return n.fleet.every(p=>p.speed>=0&&p.speed<300)&&[0,.5,1].includes(n.gear)&&
   (!n.slots||list(n.slots,i=>index(i,count))&&n.slots.length===count&&n.slots[0]===0&&new Set(n.slots).size===count);
 if(n.navigation!=null&&!validNavigation(n.navigation,n))return false;
 if(n.exerciseFront!=null)return false;
 if(n.fleet.some(u=>!finite(u.haulX??0)||!finite(u.haulZ??0)||Math.hypot(u.haulX??0,u.haulZ??0)>2.5))return false;
 if(n.fleet.some(u=>u.sheetSet!=null&&(!Number.isInteger(u.sheetSet)||u.sheetSet< -1||u.sheetSet>2||u.drive!=='sail')||
    u.sheet!=null&&(!finite(u.sheet)||u.sheet< -1||u.sheet>2||u.drive!=='sail')))return false;
 const paper=n.lastFix?.paper;
 if(paper!==undefined&&(!dict(paper)||!within(paper)||!finite(n.lastFix.at)||n.lastFix.at<0||n.lastFix.at>n.time+.001))return false;
 const estimate=n.lastFix?.drift;
 if(estimate!=null&&(!dict(estimate)||![estimate.x,estimate.z,estimate.seconds,n.lastFix.at].every(finite)||
    !(estimate.seconds>0)||Math.hypot(estimate.x,estimate.z)>3.5))return false;
 if(n.seenCues!=null&&(!list(n.seenCues,id=>typeof id==='string'&&id.length<90)||
    n.seenCues.length>256||new Set(n.seenCues).size!==n.seenCues.length))return false;
 if(n.lastFix?.precision!=null&&(!finite(n.lastFix.precision)||n.lastFix.precision<0||n.lastFix.precision>1200))return false;
 if(n.practiceShift!=null&&!finite(n.practiceShift))return false;
 if(n.plot?.unlogged!=null&&(!finite(n.plot.unlogged)||n.plot.unlogged<0))return false;
 if(n.plot?.afloat!=null&&(!finite(n.plot.afloat)||n.plot.afloat<0)||
    n.plot?.battleAt!=null&&(!finite(n.plot.battleAt)||n.plot.battleAt<0||n.plot.battleAt>n.time)||
    n.lightHint!=null&&!index(n.lightHint,lights.length))return false;
 const u=n.fleet[0],two=u.portShaft!=null||u.starboardShaft!=null;
 if(n.launch!=null&&(n.launch!==true||!n.underway||c.battle||n.anchor!=='up'||u.drive!=='sail'||
   n.path.length||n.hold!=null||n.job||n.gear||u.warp||n.split))return false;
 if(n.cruiseMark!=null&&(!validPace(n)||u.drive!==stats(group(c)[0]).drive))return false;
 if(two||n.split!=null){
  if(!['paddle','twin'].includes(u.drive)||u.drive!==stats(group(c)[0]).drive)return false;
  if(two&&![u.portShaft,u.starboardShaft].every(x=>finite(x)&&Math.abs(x)<65))return false;
  if(n.split!=null&&(!dict(n.split)||n.anchor!=='up'||n.job||n.path.length||n.hold!=null||
    ![n.split.port,n.split.starboard].every(x=>[-1,0,1,2,3].includes(x))))return false;
 }
 if(n.fleet.some((p,i)=>i&&(p.portShaft!=null||p.starboardShaft!=null)))return false;
 if(n.sightingLight!=null&&(!index(n.sightingLight,lights.length)||!n.survey?.lights?.[n.sightingLight]||
    !(n.sight>0&&n.sight<=2.5)))return false;
 if(n.wind!=null&&(!finite(n.wind)||Math.abs(n.wind)>Math.PI*2)||
   n.tack!=null&&![-1,0,1].includes(n.tack)||n.pitch!=null&&(!Number.isFinite(n.pitch)||n.pitch<116||n.pitch>500))return false;
 if(!list(n.fleet,p=>watch(p)&&['shaft','wheel','rudder','sway','vx','vz','canvas','backUntil','hitAt','trim','pivot','leeway','transverse','giveWay','warp','warpSpeed'].every(k=>p[k]==null||finite(p[k]))&&
   (p.warp??0)>=0&&(p.warp??0)<=32&&(p.warpSpeed??0)>=0&&(p.warpSpeed??0)<=1.11&&
   (p.drive==null||Object.hasOwn(driveNames,p.drive))&&Math.abs(p.trim||0)<=1&&Math.abs(p.pivot||0)<=1&&Math.abs(p.transverse||0)<=1&&
   Math.abs(p.rudder||0)<=1&&Math.abs(p.leeway||0)<=10&&(p.canvas??0)>=0&&(p.canvas??0)<=1&&
   Math.abs(p.shaft||0)<65&&Math.abs(p.wheel||0)<=1.01&&Math.abs(p.sway||0)<=4)||
   ![-1,0,1,2,3].includes(n.gear)||!['down','weigh','up','drop'].includes(n.anchor)||
   ![n.time,n.chain,n.legMiles,n.handMiles,n.impacts,n.sight].every(x=>finite(x)&&x>=0)||
   n.hold!=null&&!finite(n.hold)||!list(n.fronts,x=>index(x,fronts.length))||
   n.forewarned!=null&&(!list(n.forewarned,x=>index(x,fronts.length))||n.forewarned.length>fronts.length)||
   !keyed(n,n.seen,finite)||!dict(n.plot)||
   !['x','z','fixX','fixZ','at','miles'].every(k=>finite(n.plot[k]))||n.plot.miles<0)return false;
 if(n.approach&&(!index(n.approach.port,berths.length)||![-1,1].includes(n.approach.side)||
    !['pilot','helm'].includes(n.approach.stage)||n.approach.stage==='helm'&&!finite(n.approach.time)))return false;
 if(n.viewMode!=null&&!['pilot','chart','bow'].includes(n.viewMode)||n.mark&&!within(n.mark))return false;
 if(n.lastImpact&&(!['触碰码头','海图边界','船队擦撞','触礁','擦碰饭驳','擦碰海标'].includes(n.lastImpact.kind)||
   !finite(n.lastImpact.at)||!finite(n.lastImpact.force)))return false;
 const f=n.signal,j=n.job,r=n.report;
 if(f&&(!Object.hasOwn(formations,f.form)||!finite(f.at)||f.at>n.time||f.at<0||!list(f.replies,x=>finite(x)&&x>=0)||f.replies.length!==count-1||count<2))return false;
 if(r&&(!index(r.id,raidersFor(n).length)||!index(r.ship,count)||!finite(r.at)))return false;
 if(j&&(!(j.kind==='lift'?['侧锚绞盘','吊臂起货','人力划艇'].includes(j.label)&&index(j.id,caches.length+raidersFor(n).length)&&!!cacheAt(n,j.id)&&index(j.worker,count):j.kind==='lines'&&index(j.id,berths.length)||j.kind==='barge'&&j.id===0)||
    ![j.elapsed,j.total].every(finite)||j.elapsed<0||j.total<1||j.total>60||j.elapsed>j.total||n.anchor!=='down'))return false;
 return c.fleet.slice(1).every(id=>validCell(n.custom[id]));
}
export function checkCruise(c){
 const n=c.cruise;
 if(c.emberKit!=null&&typeof c.emberKit!=='boolean')return false;
 if(n==null)return true;
 if(n.ember!=null&&(!c.emberKit||!lensOK(n.ember)||n.sight>0||n.sightingLight!=null))return false;
 if(n.underway&&c.emberKit&&!n.ember)return false;
 if(n.ember&&Object.hasOwn(n.ember,'call')&&!roadsteads.some(s=>s.id===n.ember.call))return false;
 if(n.cabinLit!=null&&typeof n.cabinLit!=='boolean')return false;
 if(n.plotByHand!=null&&n.plotByHand!==!!c.tide)return false;
 if(n.cruiseMark!=null&&(n.v!==2||!n.underway||c.battle))return false;
 if(!validCoast(n)||!validPatrolLog(n,c.day)||!checkMeals(c))return false;
 if(n.sights!=null&&(!dict(n.sights)||!Number.isInteger(n.sights.count)||n.sights.count<1||n.sights.count>3||
    !finite(n.sights.at)||n.sights.at<0||n.sights.at>n.time))return false;
 if(n.seenHelms!=null&&(!list(n.seenHelms,k=>plansFor.includes(k))||
   n.seenHelms.length>plansFor.length||new Set(n.seenHelms).size!==n.seenHelms.length))return false;
 if(n.passage!=null&&(!dict(n.passage)||!['port','logged','aboard'].every(k=>n.passage[k]==null||typeof n.passage[k]==='boolean')||
   n.passage.pin!=null&&!within(n.passage.pin)))return false;
 const known=n.passage?.coasts;
 if(known!=null&&(!list(known,i=>index(i,berths.length)&&i>=2)||new Set(known).size!==known.length))return false;
 if(n.lessonLight!=null&&typeof n.lessonLight!=='boolean')return false;
 if(!validSurvey(n.survey,n,c.day)||!checkBook(n.deliveries)||![1,2].includes(n.v)||typeof n.underway!=='boolean'||!Object.hasOwn(formations,n.form)||
    !finite(n.time)||n.time<0||!finite(n.sailed)||n.sailed<0||
    !list(n.collected,i=>index(i,caches.length))||
    (n.cacheRest!=null&&(!dict(n.cacheRest)||!Object.entries(n.cacheRest).every(([id,count])=>
      index(+id,caches.length)&&String(+id)===id&&count>0&&Number.isInteger(count)&&count<caches[id].n&&!n.collected.includes(+id))))||
    !list(n.won,i=>index(i,raidersFor(n).length))||!validFloats(n)||n.detail!=null&&(!Array.isArray(n.fleet)||!validDetail(n))||!keyed(n,n.respite,v=>Number.isSafeInteger(v)&&v>=0))return false;
 if(n.v===2&&(!dict(n.custom)||!list(Object.values(n.custom),validCell)||
    new Set(Object.values(n.custom)).size!==Object.keys(n.custom).length))return false;
 return !n.underway||validRunning(c,n);
}
function spawnPoint(mark,fleet,s,info,harbour,h){
 const pad=s.beam*.5+4;
 const fits=q=>within(q)&&open(q,pad)&&open(xy(q,s.length*.4,0,h),pad)&&open(xy(q,-s.length*.4,0,h),pad)&&afloatAt(q,s,h)&&
    fleet.every((p,j)=>dist(p,q)>(s.length+info[j].length)*.5+4);
 if(fits(mark))return mark;
 for(let k=1;k<23;k++)for(let j=0;j<=k;j++){
  const q=xy(harbour,-Math.ceil(j*.5)*102*(j%2?1:-1),(k-j)*97,h);
  if(fits(q))return q;
 }
 return safePoint(mark,s.length*.55+46);
}
const hull=(id,p,h,speed=0)=>({id,x:p.x,z:p.z,h:angle(h),speed,gear:0,
 shaft:speed,wheel:0,rudder:0,canvas:0,sway:0,vx:0,vz:0,anchored:speed===0});
// An invited crew adds a new hull alongside the anchored flagship. Relaunching
// from port here would silently move the player and throw away the last fix.
export function addAtAnchor(c){
 const n=c.cruise,i=n.fleet.length,lead=n.fleet[0];
 const info=group(c).map(stats),s=info[i];
 n.custom=board(c);n.pitch=stationPitch(info);
 const q=spawnPoint(xy(lead,-.4*n.pitch,n.pitch),n.fleet,s,info,lead,lead.h);
 n.fleet.push({...hull(c.fleet[i],q,lead.h),drive:s.drive});
 delete n.navigation;delete n.cruiseMark;
}

function resetPassage(n){
 delete n.netWatch;
 stowDeck(n);
 if(n.mess?.packed)n.mess.packed=false;
 if(n.mess?.hailed)delete n.mess.hailed;
 Object.assign(n,{chain:0,anchor:'down',gear:0,approach:null,mark:null,path:[],going:'',hold:null,job:null,report:null,signal:null,
  wake:[],fronts:[],tack:0,wind:null,pursuit:{},seen:{},impacts:0,legMiles:0,handMiles:0,lastFix:null,lastImpact:null,backing:0});
 delete n.launch;delete n.cruiseMark;delete n.slots;delete n.navigation;delete n.lightHint;delete n.split;delete n.practiceShift;delete n.forewarned;delete n.exerciseFront;
}
export function launchFleet(c,info=group(c).map(stats)){
 const n=c.cruise??={v:2,underway:false,patrolEdition:1,day:1,time:0,form:'screen',collected:[],respite:{},won:[],guide:true,sailed:0};
 // Rebuilding a convoy (resume, casualties, a change of flag) is not
 // a port call. A 1.9 story at sea receives its kit on the next voyage.
 if(!n.underway){
  if(c.tide||c.firstRun&&c.bonus&&!c.story)c.emberKit=true;
  if(c.emberKit){
   n.ember=freshLens();
   if(n.time>0)n.ember.setAt=n.time;
  }
 }
 if(c.openingLetter){n.passage={};delete c.openingLetter}
 startBayPassage(c);
 const nearbyPatrol=openPatrolLog(n,c.day);
 n.day=c.day;n.coastEdition=2;
 const legacy=n.v===1;
 n.v=2;
 n.custom=board(c);n.pitch=stationPitch(info);
 if(!n.underway||n.fleet?.length!==c.fleet.length||c.fleet.some((id,i)=>n.fleet[i]?.id!==id)){
  const outer=berths[c.at],h=shores[c.at].yaw;
  const dock=n.tiedAt===c.at;
  resetPassage(n);delete n.detail;
  if(nearbyPatrol)n.pursuit=nearbyPatrol;
  Object.assign(n,{underway:true,cleared:false,home:c.at,style:'normal',route:'',lines:dock,fleet:[]});
  n.fleet.push(hull(c.fleet[0],dock?alongside(c.at,info[0]):outer,h));
  const orders={...n,fleet:c.fleet.map(id=>({id}))};
  for(let i=1;i<c.fleet.length;i++){
   // The screen is initially laid out around the outer buoy. The inner
   // ship weighs from the actual fenders if she tied up on the last call.
   const p=stationAt(orders,i,{...outer,h});
   n.fleet.push(hull(c.fleet[i],spawnPoint(p,n.fleet,info[i],info,outer,h),h));
  }
  fixShip(n);
 }else if(legacy){
  // Version one used a compressed 4.35x speed and a small sea chart.
  // Transfer the formation as a whole. Stale plotted tracks are discarded.
  const old=n.fleet,origin=stretch(old[0]);
  resetPassage(n);n.anchor=old[0].speed>.2?'up':'down';n.lines=false;
  n.fleet=[];
  for(let i=0;i<old.length;i++){
   const p=old[i],goal={x:origin.x+p.x-old[0].x,z:origin.z+p.z-old[0].z};
   const q=spawnPoint(goal,n.fleet,info[i],info,safePoint(origin,64),p.h);
   n.fleet.push(hull(p.id,q,p.h,Math.min(info[i].speed,p.speed/4.35)));
  }
  fixShip(n);
 }
 // Always derive drive capability from the ship register, including
 // after an upgrade, a change of flagship or migration from a pre-rig save.
 n.fleet.forEach((p,i)=>p.drive=info[i].drive);
 if(n.fleet[0].drive==='sail'&&n.gear<0)n.gear=0;
 if(!validPace(n))delete n.cruiseMark;
 return n;
}
