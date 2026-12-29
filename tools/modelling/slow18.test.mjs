import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createBattle,tick} from '../../src/sim/battle.js';
import {STEP,zone} from '../../src/sim/world.js';
import {device} from '../../src/sim/devices.js';
import {BattleFrames} from '../../src/view/battleFrames.js';
import {deckFrame,DisplayTracks} from '../../src/view/flightFrames.js';
import {FleetPicture} from '../../src/view/fleet.js';
import {makeShip} from '../../src/view/ships.js';
import {updateMachines} from '../../src/view/sculpt.js';

function setup(type='gull'){
 const still={x:0,z:0,h:0,auto:false,hold:true,guide:0,holdHeading:0,path:[],speed:0,fireAtWill:false,autoOrders:false};
 const w=createBattle({rules:7,friends:[type,'tug'],enemies:['regent','tug'],reefs:[],wind:.18,strength:.91,
  deployment:[still,{...still,x:570,z:type==='gull'?0:-220},{...still,x:570,z:type==='gull'?200:0},{...still,x:985,z:-728}]});
 const [u,friend,target]=w.ships;
 target.hull*=.671;target.mark=91;friend.hull*=.21;friend.fire=5;
 assert.equal(device(w,u,target),'');
 const z=zone(w,'bell',{x:0,z:0},30,3,u,{i:0,passed:[]});
 const noop=()=>{},ship={v:u,s:u.s,model:makeShip(u,undefined,1),length:u.s.length,beam:u.s.beam};
 let radius;
 const view={ships:new Map([[u.id,ship]]),distance:150,quality:1,wind:w.wind,
  effects:{event:noop,spark:noop,mist:{put:noop},flare:{put(x,y){if(y===1.63)radius??=x}}}};
 const frames=view.battleFrame=new BattleFrames(w,view);
 view.scene=new T.Scene();
 const picture=new FleetPicture(view);picture.attach(w);
 let acc=0;
 function advance(rate){
  acc+=rate/60;
  while(acc+1e-10>=STEP){if(acc<2*STEP-1e-10)frames.beforeTick();tick(w);acc=Math.max(0,acc-STEP)}
  frames.sample(acc);
 }
 function draw(raw=false){
  view.battleFrame=raw?null:frames;
  deckFrame(ship,w,view.battleFrame,frames.time,frames.dt,view,updateMachines);
  radius=undefined;picture.update(frames.time,frames.dt);
  const m=picture.small.get(w.flights[0]?.id);
  assert.equal(ship.v,u);
  return [m?.position.toArray().join(','),m?.children[0]?.rotation[u.type==='hive'?'y':'x'],radius,ship.sorties?.[0]?.run,
   ship.model.userData.mechanics.find(p=>p.action.type==='hiveLift')?.mesh.rotation.z];
 }
 return {w,u,frames,advance,draw,picture,ship,z,close(){frames.dispose();picture.clear()}};
}
const counts=rows=>rows[0].map((_,i)=>new Set(rows.map(row=>row[i])).size);
for(const rate of [.25,.5,1])test('60 display requests at '+rate,()=>{
 const a=setup();
 // Skip deliberate rail dwell (.151 of launch time).
 for(let i=0;i<6;i++)a.advance(3);
 const start=a.w.tick,old=[],now=[];
 for(let i=0;i<60;i++){
  a.advance(rate);
  const before=JSON.stringify(a.w);
  old.push(a.draw(true));now.push(a.draw());
  assert.equal(JSON.stringify(a.w)===before,true);
 }
 console.log(rate,a.w.tick-start,counts(old),counts(now));
 assert.equal(a.w.tick-start,20*rate);
 assert.deepEqual(counts(now).slice(0,3),[60,60,60]);
 // Once airborne the launch rail is stationary; its run counter stops.
 assert.equal(counts(now)[3],rate===1?57:60);
 const paused=a.draw();
 for(let i=0;i<12;i++){a.advance(0);assert.deepEqual(a.draw(),paused)}
 for(const speed of [.25,1,.5,12]){
  const t=a.frames.time;a.advance(speed);a.draw();
  assert.ok(Math.abs(a.frames.time-t-speed/60)<1e-8);
 }
 a.close();
});
test('actual hive lift, delayed slot and rotor',()=>{
 const a=setup('hive'),old=[],now=[];
 a.advance(3);
 for(let i=0;i<60;i++){a.advance(.25);old.push(a.draw(true));now.push(a.draw())}
 console.log('lift',counts(old)[4],counts(now)[4]);
 assert.equal(counts(now)[4],60);assert.equal(a.picture.small.size,0);
 for(let i=0;i<20;i++)a.advance(3);
 const rotor=[];
 for(let i=0;i<60;i++){a.advance(.25);rotor.push(a.draw())}
 assert.equal(counts(rotor)[1],60);a.close();
});
test('launch, turn, latch, zone expiry, disposal',()=>{
 const a=setup(),q=a.w.flights[0],seen=new Set();
 let turned=false;
 for(let i=0;i<1600&&a.w.flights.includes(q)&&!a.w.outcome;i++){
  a.advance(3);seen.add(q.flightPhase);
  const b=a.frames.flights.find(v=>v.id===q.id);
  if(!b)continue;
  const initial=a.draw()[0],heading=b.h;
  a.frames.sample(.025);
  const halfway=a.draw()[0];
  if(q.flightPhase==='away'&&Math.abs(q.h-heading)>.001&&initial!==halfway)turned=true;
  if(q.flightPhase==='berthing'&&q.run>.2&&q.run<.5)assert.notEqual(initial,halfway);
 }
 a.draw();
 assert.deepEqual([...seen],['rail','away','berthing']);assert.ok(turned);
 assert.ok(!a.picture.small.has(q.id));assert.ok(!a.frames.zones.some(z=>z.id===a.z.id));
 a.close();assert.equal(a.frames.flights.length,0);assert.equal(a.picture.small.size,0);
});
test('fog, identity reuse, angle wrap and last pair only',()=>{
 const a=setup(),track=new DisplayTracks(),w=a.w;
 const q={team:1,owner:3,x:10000,z:0,h:3.13,id:9};
 track.capture(w,[q]);q.x=10;assert.equal(track.sample(w,[q],.5)[0].x,10);
 track.capture(w,[q]);q.x=20;q.h=-3.13;
 const mid=track.sample(w,[q],.5)[0];assert.ok(Math.abs(mid.h)>3.13);assert.equal(mid.x,15);
 q.x=10000;assert.equal(track.sample(w,[q],.5).length,0);
 const fresh={...q,x:18};assert.equal(track.sample(w,[fresh],.5)[0].x,18);
 track.capture(w,[fresh]);fresh.x=28;track.capture(w,[fresh]);fresh.x=38;
 assert.equal(track.sample(w,[fresh],.5)[0].x,33);
 assert.equal(track.sample(w,[],.5).length,0);a.close();
});
test('cast edge, expiry, skipped pair and detached samples',()=>{
 const a=setup(),{frames,w,u}=a;
 frames.beforeTick();tick(w);
 const end=u.castAge;
 if(Number.isFinite(end))assert.equal(frames.sample(.025),w.time-.025);
 const unit={...u,id:1,team:0,castAge:1,lastCast:0,effect:.05};
 const copy={...w,ships:[unit],flights:[],zones:[],cables:[],shots:[],events:[],event:0};
 const display=new BattleFrames(copy,{ships:new Map()});
 display.beforeTick();copy.tick++;copy.time+=STEP;unit.effect=0;unit.castAge+=STEP;
 display.sample(.025);
 assert.ok(Math.abs(display.pose(unit).castAge-1.025)<1e-8);assert.equal(display.pose(unit).effect,.025);
 display.beforeTick();copy.tick++;copy.time+=STEP;unit.lastCast=copy.time;unit.castAge=0;unit.effect=4;
 display.sample(.025);assert.equal(display.pose(unit).castAge,0);assert.equal(display.pose(unit).effect,4);
 copy.tick+=3;copy.time+=.15;unit.effect=3.85;display.sample(.025);
 assert.equal(display.pose(unit).effect,3.85);
 display.dispose();a.close();assert.equal(a.ship.pose,undefined);assert.equal(a.ship.sorties,undefined);
});
