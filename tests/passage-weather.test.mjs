import test from 'node:test';
import assert from 'node:assert/strict';
import {D,angle,dist,direction,heading} from '../src/math.js';
import {newCampaign,validateState} from '../src/game/campaign.js';
import {Convoy,berths,drive,holdCourse,toggleAnchor,brake,startSalvage} from '../src/game/voyage.js';
import {approachPier} from '../src/game/roadstead.js';
import {instruments,sightLine,transitFix,courseSlip} from '../src/game/sextant.js';
import {chartOrigin,observedLocally,dueSight} from '../src/game/chartPosition.js';
import {fisherSlip,paperPoint,markSlip,letterTarget,canName} from '../src/game/openingPassage.js';
import {acknowledge} from '../src/game/lookout.js';
import {sailingTarget} from '../src/game/sightings.js';
import {cloudCourse,roundCourse,weatherLimit} from '../src/game/weather.js';
import {cloudReport,weatherReturn} from '../src/ui/rainWatch.js';
import {Voyage} from '../src/ui/voyage.js';
import {fitHands} from '../src/ui/workingHelm.js';
import {coastRange} from '../src/ui/seaWatch.js';

const dial=h=>Math.round(h/D)*D;
const deck=v=>({convoy:v,n:v.n,lead:v.lead,weatherPeek:true});
function waitFor(v,limit,ready){
 const end=v.n.time+limit;
 while(!ready()&&v.n.time<end&&!v.n.report&&v.forced==null)v.step(.25);
 assert.ok(ready(),'未能按时完成操作，船钟 '+Math.round(v.n.time));
}
function depart(v,h){
 assert.ok(holdCourse(v.n,h));assert.equal(toggleAnchor(v.n),'');
 waitFor(v,8,()=>v.n.anchor==='up');assert.equal(drive(v.n,3),'');
}
function stopAt(v,p,pad){
 const {lead,n}=v;
 assert.ok(observedLocally(n,p));
 holdCourse(n,dial(direction(lead,p)));
 waitFor(v,260,()=>dist(lead,p)<300&&dist(lead,p)<=coastRange(deck(v))+pad);
 brake(n);waitFor(v,45,()=>Math.abs(lead.speed)<1.55);
 assert.equal(toggleAnchor(n),'');waitFor(v,15,()=>n.anchor==='down'&&Math.abs(lead.speed)<.25);
}
// A hand reading to the nearest half degree, with no access to a hidden
// destination or teleportation to the next instrument station.
function observe(v){
 const {n,weather}=v,kind=instruments(n,weather)[0];
 if(!kind)return null;
 const line=sightLine(n,weather,kind);
 return transitFix(n,line,Math.round(line.altitude/D*2)/2);
}
function firstWarning(){
 const c=newCampaign({lead:'kite',founder:{},openingLetter:true});
 const v=new Convoy(c),{n,lead}=v;
 assert.equal(sailingTarget(c,'c0'),undefined);assert.ok(!canName(c,'p1'));
 const morning=observe(v),clue=fisherSlip(c);
 assert.equal(morning.kind,'sun');assert.equal(heading(clue.course),'114°');
 assert.notEqual(clue.course,dial(morning.bearingRead));
 depart(v,clue.course);
 waitFor(v,210,()=>!!v.discovery);assert.equal(v.discovery.key,'c0');
 const p=sailingTarget(c,'c0');
 n.route=p.key;v.discovery=null;
 // The escort may call the raft before the flagship can actually see it.
 waitFor(v,35,()=>observedLocally(n,p));
 stopAt(v,p,42);
 assert.equal(startSalvage(c,p.id),'');waitFor(v,40,()=>!!v.action);
 assert.equal(v.action.count,12);assert.equal(c.cargo.grain.q,12);
 n.route='';v.action=null;
 // The log keeps the last manual sight, never the moving fleet. Recheck
 // at the crates to use this anchorage as our departure for the crossing.
 assert.ok(observe(v));
 const slip=markSlip(n,paperPoint(29.5,19));
 n.passage.pin=slip.pin;n.mark={...slip.pin};
 assert.ok(dist(slip.pin,berths[1])<230);assert.ok(!canName(c,'p1'));
 depart(v,slip.course);
 // Continue after a real sighting. No respite, coast clearance, forced
 // encounter, cargo or ship position is edited to clear the route.
 let reports=0;
 for(let i=0;i<5000&&!v.forecast;i++){
  if(n.report){acknowledge(n);reports++}
  assert.equal(v.forced,null);v.advance(.25,128);
 }
 assert.ok(reports>0);assert.equal(v.forecast,'wind');assert.ok(v.cloud.range>=3600&&v.cloud.range<=3650);
 const watch=cloudCourse(lead,v.cloud,n.hold),left=roundCourse(watch.left);
 assert.ok(watch.across);assert.ok(Math.abs(angle(left+60*D))<5.1*D);
 const report=cloudReport(deck(v));assert.ok(report.detail.includes(heading(left)));
 assert.deepEqual(n.forewarned,[v.cloud.id]);assert.ok(!n.fronts.includes(v.cloud.id));
 return {save:JSON.stringify(c),id:v.cloud.id,left};
}

// Drive the same Y and compass listeners as the helm. Only hit boxes and
// pointer capture are stand-ins. In particular releaseMark is the real one.
function turnAtCloud(t,convoy,course){
 const previous=globalThis.document,boxes={},hint={};
 for(const name of ['wheel','helm','rose','power']){
  boxes[name]={dataset:{},classList:{add(){},remove(){}},querySelector(){return this},setPointerCapture(){},
   getBoundingClientRect:()=>({left:0,top:0,width:200,height:200}),addEventListener(type,fn){this[type]=fn}};
 }
 const root={querySelector:s=>boxes[s.slice(5)]};
 globalThis.document={getElementById:id=>id==='voyage'?root:hint};
 t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous});
 const {lead,n,c}=convoy;
 const nav=Object.assign(Object.create(Voyage.prototype),{convoy,n,lead,c,mode:'bow',look:0,tilt:0,keys:new Set(),
  a:{audio:{play(){}},clearTip(){},persist(){},say(){}}});
 const y=()=>nav.keydown({code:'KeyY',preventDefault(){}});
 const event=(h,r=90)=>({clientX:100+r*Math.cos(h),clientY:100+r*Math.sin(h),
  pointerId:1,isPrimary:true,button:0,preventDefault(){},stopPropagation(){}});
 fitHands(nav);y();
 const watch=nav.weatherPeek,last=n.hold;
 assert.ok(watch);boxes.rose.pointerdown(event(course));boxes.rose.pointerup(event(course,0));
 assert.equal(n.hold,last);assert.equal(nav.weatherPeek,watch);assert.ok(!nav.weatherPass);
 boxes.rose.pointerdown(event(last));boxes.rose.pointermove(event(course));boxes.rose.pointerup(event(course));
 assert.ok(Math.abs(angle(n.hold-course))<1e-7);assert.equal(nav.weatherPeek,watch);
 assert.ok(cloudReport(nav));y();assert.ok(!nav.weatherPeek);
 assert.ok(cloudReport(nav),'退出看云视角，不丢掉绕行提醒');
 return nav;
}

// Both decisions start at the same observed cloud and recorded helm.
// Return to the pencil mark only after the cloud is aft, or after clearing
// the rain. Each subsequent correction needs a fresh sight and a helm order.
function finish({save,id,left},around,t){
 const c=JSON.parse(save);validateState(c);
 const v=new Convoy(c),{n,lead}=v,pin=letterTarget(n);
 const nav=around?turnAtCloud(t,v,left):null;
 if(!around)drive(n,2);
 let nearest=Infinity,wet=0,returned=false,again=0,fixes=0;
 const correct=()=>{
  const shot=observe(v);if(!shot)return false;
  const slip=courseSlip(v,pin,shot);if(!slip)return false;
  assert.ok(shot.precision>=35&&shot.precision<260);
  assert.ok(dist(chartOrigin(n),lead)<shot.precision,'观测后的实际偏差应落在仪器容差内');fixes++;
  return holdCourse(n,slip.course);
 };
 for(let i=0;i<2500&&!v.foundRoad;i++){
  assert.equal(v.forced,null);
  if(v.forecast){assert.notEqual(v.cloud?.id,id,'同一雨墙不应重复打断航行');v.forecast=null}
  if(n.report)acknowledge(n);
  v.weatherNotice=null;
  const b=v.cloud;
  if(b?.id===id)nearest=Math.min(nearest,b.range);
  if(v.weather==='wind'){
   if(!wet){assert.deepEqual(instruments(n,v.weather),[]);assert.ok(weatherLimit(v)<=16)}
   wet++;
  }
  const held=n.hold,reminder=nav&&weatherReturn(nav);
  if(reminder){
   assert.ok(!returned);assert.match(reminder,/R/);assert.match(cloudReport(nav).text,/R/);
   assert.ok(Math.abs(angle(b.bearing-lead.h))>110*D);assert.equal(n.hold,held);
   assert.ok(!weatherReturn(nav),'同一轮绕行只提醒一次');
  }
  if(!returned&&(around?reminder:wet&&v.weather==='')){
   drive(n,3);returned=correct();
  }
  if(returned&&dueSight(n)&&n.time>again){correct();again=n.time+60}
  v.advance(.25,256);
 }
 assert.ok(returned&&fixes>=2);
 assert.equal(n.fronts.includes(id),!around);
 if(around)assert.ok(!wet&&nearest>200);else assert.ok(wet>0&&nearest<0);
 assert.ok(v.foundRoad&&canName(c,'p1'));assert.equal(n.route,'p1');assert.equal(n.mark,null);
 const port=berths[1];
 assert.ok(dist(lead,port)>1000&&dist(lead,port)<=1660);
 stopAt(v,port,70);assert.ok(approachPier(c,1).moorable);
 assert.equal(n.handMiles,n.legMiles);assert.ok(n.handMiles>60000);
 assert.equal(n.impacts,0);assert.equal(c.cargo.grain.q,12);validateState(c);
}
test('首航 · 口信找货，实船停锚起货，货单点位与手航雨墙分岔',async t=>{
 const watch=firstWarning();
 await t.test('左绕至雨帘落在身后，校位重返航线并抵达赤炉港',t=>finish(watch,true,t));
 await t.test('二挡直穿，雨中无法观星，放晴后实测纠偏并稳锚',()=>finish(watch,false));
});
