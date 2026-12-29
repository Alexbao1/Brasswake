import test from 'node:test';
import assert from 'node:assert/strict';
import {afloat,run} from '../qa/Windows-1.10/helm/probe.mjs';
import {angle,D,dist} from '../src/math.js';
import {orderLaunch,warpOff,changeTack,drive,brake} from '../src/game/pilot.js';
import {Convoy,berths} from '../src/game/voyage.js';
import {validateState} from '../src/game/campaign.js';
import {Voyage} from '../src/ui/voyage.js';
import {paceWatch} from '../src/ui/cruisePace.js';

const sea=()=>{
 const convoy=afloat('kite'),{n,lead}=convoy;
 Object.assign(lead,{speed:10,h:0});n.hold=0;convoy.c.firstRun.lesson='done';
 return Object.assign(Object.create(Voyage.prototype),{convoy,n,lead,c:convoy.c,keys:new Set(),friends:[{length:65}],rate:1,
  view:{distance:620},zoom:620,mode:'chart',a:{options:{},scale:1,audio:{play(){}}},refresh:0});
};
function coast(v,s){
 for(let i=0;i<Math.round(s*20);i++)paceWatch(v,.05);
 return v.rate;
}
test('A short destination, a close harbour or a short box job cannot arm the fast clock',()=>{
 for(const kind of ['mark','port','bay','path']){
  const v=sea(),{lead:p,n}=v;
  if(kind==='mark')n.mark={x:p.x+900,z:p.z};
  if(kind==='port')Object.assign(p,{x:berths[5].x+760,z:berths[5].z});
  if(kind==='path')n.path=[{x:p.x+200,z:p.z},{x:p.x+1120,z:p.z}];
  if(kind==='bay'){n.passage={bay:true};Object.assign(p,{x:berths[0].x+1210,z:berths[0].z})}
  assert.equal(coast(v,55),1,kind);assert.equal(v.convoy.straightRun,0);
 }
});
test('Long watch waits on both elapsed seconds and speed, then survives drag, zoom, pan, look blend and idle frames',()=>{
 const v=sea();assert.equal(coast(v,17.9),1);assert.equal(coast(v,.2),2);
 assert.equal(coast(v,6),4);assert.equal(coast(v,6),8);
 const mouse={clientX:200,clientY:210,pointerId:1,button:0};
 v.down(mouse);assert.equal(v.rate,8);
 mouse.clientX+=92;v.move(mouse);assert.equal(coast(v,1),8);v.up(mouse);
 v.wheel(-70);assert.ok(v.zoom<620);assert.equal(coast(v,1),8);
 v.keys.add('KeyE');v.view.cameraMoving=true;assert.equal(coast(v,1),8);
 v.pendingPoint={x:0,y:0};v.scope={power:3};assert.equal(coast(v,1),8);
 assert.equal(paceWatch(v,0),8);v.convoy.threat=true;assert.equal(coast(v,.2),1);
 v.convoy.threat=false;v.lead.speed=3;assert.equal(coast(v,55),1);
 assert.equal(coast(v,6),2);assert.equal(paceWatch(v,.05,-1),1);
 assert.equal(coast(v,1),1);v.lead.speed=10;assert.equal(coast(v,38),8);
 v.scope=null;v.keys.clear();v.keydown({code:'KeyA',preventDefault(){}});
 assert.equal(v.rate,1);assert.equal(v.fastWatch,false);
});
test('Manual helm can pay off either way with no tender in fair and squall conditions',()=>{
 for(const boat of ['freight','kite','swift','winch'])for(const storm of [true,false]){
  const v=afloat(boat,storm,0);
  assert.match(orderLaunch(v),/超出放艇水域/);assert.match(warpOff(v.n,v.info[0]),/离岸/);
  assert.equal(drive(v.n,1),'');
  for(const h of [-1,1,'K']){
   const r=run(boat,storm,h);const note=JSON.stringify(r);
   assert.ok(r.pressed>10&&r.escaped&&r.escaped<23&&r.wayOn&&r.wayOn<31,note);
   assert.ok(r.started>.9&&r.way>4&&r.full&&r.contact===0&&!r.tow,note);
   if(h==='K')assert.ok(r.full<42,note);
  }
 }
});
test('No steering impulse at anchor, under bare poles or without a helm order; the wind can set the hull astern',()=>{
 for(const pair of [[0,1],[1,0]]){
  const v=afloat('freight',false,pair[0]),p=v.lead,h=p.h;
  v.step(7,pair[1]);assert.equal(p.h,h);
  v.n.anchor='down';v.n.gear=2;v.step(6,1);assert.equal(p.h,h);
 }
 for(const k of [-1,1]){
  const v=afloat('freight'),p=v.lead,h=p.h,o={...p};
  v.step(.05,k);assert.equal(p.h,h);
  v.step(5,k);assert.ok(k*angle(p.h-h)>3*D&&dist(p,o)>1);
  assert.ok(Math.hypot(p.haulX,p.haulZ)>.1&&p.speed===0&&!p.towing);
  brake(v.n);v.step(4);assert.equal(p.haulX,0);assert.equal(p.haulZ,0);
 }
});
test('A tack is replayable and a deliberate compass bearing does not follow the weather',()=>{
 const v=afloat('freight');assert.equal(changeTack(v),'');v.step(5);
 validateState(v.c);const q=new Convoy(structuredClone(v.c));
 v.step(8);q.step(8);assert.ok(dist(v.lead,q.lead)<1e-6);
 const storm=afloat('freight',true);const heading=storm.n.hold=storm.lead.h;
 storm.step(6);assert.equal(storm.n.hold,heading);
});
