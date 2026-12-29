import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {D,angle,direction,dist,xy} from '../src/math.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {watchSky,reduceSight,skyIsClear} from '../src/game/almanac.js';
import {transitFix,instruments,sightLine,sightError,courseSlip} from '../src/game/sextant.js';
import {traverse,beginSight,fixShip} from '../src/game/reckoning.js';
import {observedLocally,rangeOrigin,relativeMark,chartOrigin} from '../src/game/chartPosition.js';
import {lights,inSight} from '../src/game/lights.js';
import {beaconGlass} from '../src/game/beaconGeometry.js';
import {smallIsland} from '../src/view/headlands.js';
import {Voyage} from '../src/ui/voyage.js';
import {fitHands,rimHeading,powerDetent} from '../src/ui/workingHelm.js';

import {open,clear} from '../src/game/pilotage.js';
const seas=[{x:-57000,z:-77555},{x:119000,z:-76555},{x:-41000,z:55745},{x:131000,z:51445}];
test('四个观测站均有开阔水面和清晰的本地视距',()=>{
 for(const p of seas)assert.ok(open(p,500)&&clear(p,{x:p.x+3850,z:p.z+105},90));
});
const close=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
function offshore(point,time=500){
 const v=new Convoy(newCampaign({founder:{}})),{n,lead}=v;
 Object.assign(lead,point,{h:0,speed:7});
 n.time=time;n.anchor='up';n.lines=false;n.guide=false;
 fixShip(n,{x:point.x-70,z:point.z+30});
 n.plot.afloat=100;n.plot.at=time-100;
 return v;
}

test('晨昏 · 日月离地平线 1.5°，夜空再升至 2° 才能量北辰，雾中均不可量',()=>{
 for(const [night,polar,limit] of [[false,false,1.5],[true,false,1.5],[true,true,2]]){
  assert.ok(!skyIsClear({night,altitude:(limit-.001)*D},'',polar));
  assert.ok(skyIsClear({night,altitude:limit*D},'',polar));
 }
 const {n}=offshore({x:0,z:0});
 for(const [time,list] of [[3875,['sun']],[3920,[]],[3975,[]],[3990,['moon']],[4000,['star','moon']],
   [8350,['star','moon']],[8380,['moon']],[8400,[]],[8460,[]],[8490,['sun']]]){
  n.time=time;
  assert.deepEqual(instruments(n,''),list);
  assert.deepEqual(instruments(n,'fog'),[]);
  for(const k of ['sun','moon','star']){
   assert.equal(!!sightLine(n,'',k),list.includes(k));assert.equal(sightLine(n,'fog',k),null);
  }
 }
});

test('四海区 · 日月、北辰还原船位，手动读数误差恰好 ±0.28° 可用，超出不落笔',()=>{
 for(const p of seas)for(const [time,kind] of [[500,'sun'],[4650,'moon'],[4650,'star']]){
  const {n,lead}=offshore(p,time),polar=kind==='star';
  // Do not pretend a shaded star is visible. Wait at this point until a
  // gap crosses the sight. An open interval is required in all four seas.
  while(!instruments(n,'').includes(kind)&&n.time-time<550)n.time+=5;
  const sky=watchSky(n.time,p),line=sightLine(n,'',kind);
  assert.ok(line,kind+' did not clear within one watch');
  const degrees=line.altitude/D;
  if(polar){
   close(line.bearing,sky.star.bearing);close(line.altitude,sky.star.altitude);
   assert.ok(Math.abs(line.bearing+Math.PI/2)<D&&line.bearing!==-Math.PI/2);
  }
  close(dist(reduceSight(sky,polar?sky.star.altitude:sky.altitude,polar),p),0);
  const before=structuredClone(n.plot);
  for(const err of [-.2801,.2801,NaN]){
   assert.equal(transitFix(n,line,degrees+err),null);assert.deepEqual(n.plot,before);assert.ok(!n.lastFix);
  }
  for(const err of [-.28,.28]){
   n.plot={...before};
   const index=degrees+err;close(sightError(line,index),-err);
   const fix=transitFix(n,line,index);
   assert.equal(fix.kind,kind);assert.equal(Math.sign(fix.altitude-degrees),Math.sign(err));
   assert.ok(fix.precision>230&&dist(chartOrigin(n),lead)>1&&dist(chartOrigin(n),lead)<fix.precision);
   close(fix.error,dist(before,n.plot));assert.deepEqual([lead.x,lead.z],[p.x,p.z]);
  }
 }
});

// Measure the actual vertices that pulse, independently of the chart's
// station calculation. This catches placement or seating errors in either LOD.
function glassCenter(tower,far){
 const mesh=smallIsland(null,tower,far);
 try{
  mesh.userData.watchLight(.2,400,'fair');
  const {position,color}=mesh.geometry.attributes,box=new Box3(),v=new Vector3();
  for(const {start,count} of color.updateRanges){
   for(let i=start/3;i<(start+count)/3;i++)box.expandByPoint(v.fromBufferAttribute(position,i));
  }
  assert.ok(!box.isEmpty());
  return mesh.localToWorld(box.getCenter(v));
 }finally{mesh.geometry.dispose();mesh.material?.dispose()}
}
test('量灯 · 八座远近景灯室几何中心、灯座偏移和舷侧眼高共同还原旗舰位置',()=>{
 for(const t of lights){
  const {n,lead}=offshore(t.where);
  n.survey.lights={[t.number]:1};
  const top=glassCenter(t,false);
  close(top.distanceTo(glassCenter(t,true)),0,.0001);close(top.distanceTo(beaconGlass(t)),0,.0001);
  assert.ok(dist(top,t)>10);assert.deepEqual(instruments(n,'fog'),[t.key]);
  const eye={x:lead.x+30,z:lead.z-7,y:9.78};
  const line=sightLine(n,'fog',t.key,eye);
  close(line.height,top.y-eye.y,.0001);close(line.bearing,direction(eye,top));
  close(line.altitude,Math.atan2(top.y-eye.y,dist(eye,top)));
  const shot=transitFix(n,line,line.altitude/D-.18);
  assert.equal(shot.light,t.number);assert.ok(shot.range>dist(eye,top));
  close(shot.range-dist(eye,top),dist(n.plot,lead),.0001);assert.ok(dist(n.plot,lead)<shot.precision);
 }
});
test('量灯 · 追踪保留边缘余量，目标丢失后拒绝校位并取消代测',()=>{
 const t=lights[0],v=offshore(t.where),{n,lead}=v,away=direction(t,t.where);
 v.weather='fog';lead.speed=0;
 assert.equal(sightLine(n,'fog',t.key),null);
 n.survey.lights={[t.number]:1};assert.match(beginSight(v),/手测 0 \/ 3/);
 n.sights={count:3,at:n.time};assert.equal(beginSight(v),'');
 Object.assign(lead,xy(t,650,0,away));
 assert.equal(inSight(n,true),null);assert.equal(inSight(n,true,t.number),t);traverse(v,.2);
 assert.ok(n.sight>0);
 Object.assign(lead,xy(t,676,0,away));
 const lost=sightLine(n,'fog',t.key);assert.equal(lost,null);assert.equal(transitFix(n,lost,0),null);
 traverse(v,3);assert.equal(n.sight,0);assert.equal(n.sightingLight,undefined);assert.ok(!n.lastFix&&v.hail);
});

// Exercise actual order handlers without a browser or a renderer. No
// event below substitutes for the chart, the helmsman or the ship's log.
function withDocument(t,document){
 const prior=Object.getOwnPropertyDescriptor(globalThis,'document');
 globalThis.document=document;
 t.after(()=>{if(prior)Object.defineProperty(globalThis,'document',prior);else delete globalThis.document});
}
test('按键 V / B / Shift+G 切镜、保向、领航都保留推算原点，近处可目视，远处仍从纸图量',t=>{
 withDocument(t,{getElementById:()=>null});
 const convoy=offshore(seas[0]),{n,lead,c}=convoy,before=structuredClone(n.plot);
 const nav=Object.assign(Object.create(Voyage.prototype),{convoy,c,n,lead,layout:{family:'kite'},
  a:{audio:{play(){}},persist(){},say(){}},mode:'chart',renderPanel(){}});
 const near={kind:'cache',x:lead.x+460,z:lead.z,id:2},far={kind:'port',x:lead.x+1850,z:lead.z+100};
 n.mark={x:far.x,z:far.z};
 const press=(code,shiftKey=false)=>{
  nav.keydown({code,shiftKey,preventDefault(){}});
  assert.deepEqual(chartOrigin(n),before);assert.equal(chartOrigin(n),n.plot);
 };
 for(const mode of ['pilot','bow','chart']){press('KeyV');assert.equal(n.viewMode,mode)}
 press('KeyB');assert.equal(n.hold,lead.h);
 press('KeyG',true);assert.ok(n.path.length>0);assert.equal(n.hold,null);
 press('KeyB');assert.equal(n.path.length,0);assert.equal(n.hold,lead.h);
 assert.ok(observedLocally(n,near));assert.equal(rangeOrigin(n,near),lead);
 assert.equal(rangeOrigin(n,near,true),n.plot);assert.equal(rangeOrigin(n,far),n.plot);
 close(dist(lead,relativeMark(n,far)),dist(n.plot,far));
 nav.bearingTo(far);close(n.hold,direction(n.plot,far));assert.deepEqual(n.plot,before);
 lead.speed=6;lead.h=0;n.time+=10;traverse(convoy,10);
 close(n.plot.x,before.x+60);close(n.plot.z,before.z);
});
test('观测后的偏流修正向来流一侧偏转，抵消横漂，低速或短测不外推',()=>{
 for(const side of [-1,1]){
  const v=offshore(seas[1]),{n,lead}=v;
  n.plot.x=lead.x;n.plot.z=lead.z-side*70;
  const line=sightLine(n,'','sun'),fix=transitFix(n,line,line.altitude/D);
  close(fix.drift.z,side*.7);
  const east={x:lead.x+4500,z:lead.z},watch={n,lead,sailSpeed:0};
  const slip=courseSlip(watch,east);
  assert.equal(Math.sign(slip.correction),-side);
  close(lead.speed*Math.sin(slip.course)+fix.drift.z,0);
  lead.speed=1;assert.equal(courseSlip(watch,east).drift,null);
  n.plot.afloat=12;lead.speed=7;
  assert.ok(!transitFix(n,line,line.altitude/D).drift);assert.equal(courseSlip(watch,east).drift,null);
 }
});
test('罗盘按北上东右读数，帆船四挡，机动船多一挡倒车',()=>{
 for(const [x,y,a] of [[0,-1,-90],[1,0,0],[0,1,90],[-1,0,180]])close(angle(rimHeading(x,y)-a*D),0);
 close(rimHeading(Math.cos(13.2*D),Math.sin(13.2*D),5),15*D);
 for(const [drive,marks] of [['sail',[-72,-22,26,72]],['twin',[-72,-36,2,37,72]]]){
  marks.forEach((deg,i)=>assert.equal(powerDetent(drive,Math.sin(deg*D),-Math.cos(deg*D)),i+(drive==='sail'?0:-1)));
 }
});
test('操船台 · 拖回中心、拖出刻度或失去指针都取消，松在刻度上只下令一次',t=>{
 const calls=[],boxes={};
 for(const key of ['power','rose','wheel','helm']){
  const handlers={};
  boxes[key]={dataset:{},classList:{add(){},remove(){}},querySelector(){return this},setPointerCapture(){},
   getBoundingClientRect:()=>({left:0,top:0,width:200,height:200}),
   addEventListener:(type,fn)=>handlers[type]=fn,
   send:(type,x,y)=>handlers['pointer'+type]({clientX:100+x*100,clientY:100+y*100,button:0,isPrimary:true,
    pointerId:1,preventDefault(){},stopPropagation(){}})};
 }
 const root={querySelector:s=>boxes[s.slice(5)]},hint={};
 withDocument(t,{getElementById:id=>id==='voyage'?root:hint});
 const nav={a:{clearTip(){}},lead:{drive:'sail'},n:{anchor:'up'},convoy:{sailSpeed:0},
  releaseMark(){},action:(...a)=>calls.push(a)};
 fitHands(nav);
 for(const box of [boxes.rose,boxes.power]){
  box.send('down',.9,-.3);assert.ok(nav.hand);
  box.send('move',0,0);box.send('up',0,0);assert.equal(nav.hand,null);
  box.send('down',.9,-.3);box.send('cancel',.9,-.3);box.send('up',.9,-.3);
 }
 boxes.power.send('down',.9,-.3);boxes.power.send('up',.9,.3);
 assert.deepEqual(calls,[]);
 boxes.rose.send('down',0,-1);boxes.rose.send('up',0,-1);
 boxes.power.send('down',-.9,-.3);boxes.power.send('up',.9,-.3);
 assert.deepEqual(calls,[['setHeading',String(-Math.PI/2)],['lever','99.7']]);assert.ok(hint.hidden);
 boxes.power.send('down',.9,-.3);boxes.power.send('up',.9,-.3);
 assert.deepEqual(calls.at(-1),['telegraph','3']);
});
