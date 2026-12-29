import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,engagePatrol,settle,validateState} from '../src/game/campaign.js';
import {equip} from '../src/game/company.js';
import {Convoy,drive,brake,holdCourse,sailTo,splitDrive,toggleAnchor} from '../src/game/voyage.js';
import {rateLimit} from '../src/game/reckoning.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {underway} from '../src/view/underway.js';

function launch(lead='kite'){
 const c=newCampaign({lead,founder:{},bonus:true});
 assert.equal(equip(c,c.ships[0],1,1),'');
 const v=new Convoy(c),{n}=v;
 assert.equal(toggleAnchor(n),'');v.step(4);assert.equal(n.anchor,'up');
 n.fleet.forEach((p,i)=>Object.assign(p,{x:100000-155*i,z:60000,h:0}));
 n.wake=[];
 return v;
}
const run=(v,t,helm=0)=>{for(let i=0;i<Math.round(20*t);i++)v.step(.05,helm)};
function pair(n,port,starboard){
 for(const [side,gear] of Object.entries({port,starboard})){
  const diff=gear-(n.split?.[side]??n.gear);
  for(let i=0;i<Math.abs(diff);i++)assert.equal(splitDrive(n,side,Math.sign(diff)),'');
 }
}

test('分车 · 只响应明轮和双轴旗舰的明确单挡指令，不夺走被拒绝的领航或保向',()=>{
 const c=newCampaign({founder:{}}),{n}=new Convoy(c);
 for(const drive of ['sail','screw','vector','living']){
  const q={...n,fleet:[{drive}],anchor:'up',hold:.9},before=structuredClone(q);
  assert(splitDrive(q,'port',1));assert.deepEqual(q,before);
 }
 const v=launch();holdCourse(v.n,.4);drive(v.n,2);
 const before=structuredClone(v.n);
 assert(splitDrive(v.n,'port',2));assert(splitDrive(v.n,'unknown',1));
 assert.deepEqual(v.n,before);
 assert.equal(splitDrive(v.n,'port',1),'');assert.equal(v.n.hold,null);
 assert.deepEqual(v.n.split,{port:3,starboard:2});
 assert(splitDrive(v.n,'port',1));assert.deepEqual(v.n.split,{port:3,starboard:2});
 pair(v.n,3,-1);assert.equal(v.n.gear,1);assert(splitDrive(v.n,'starboard',-1));
 assert.equal(v.lead.shaft,0);assert.equal(v.lead.speed,0);assert.equal(v.lead.h,0);
 assert.equal(rateLimit(v),1);
 assert(sailTo(v.n,{x:101800,z:60000}));assert(!v.n.split);
 assert.equal(splitDrive(v.n,'starboard',-1),'');assert(!v.n.path.length);
 assert.deepEqual(v.n.split,{port:2,starboard:1});
});

test('分车 · 独立明轮和双轴的左右实转、反向过零、转艏与双侧显示一致',()=>{
 for(const lead of ['kite','swift']){
  const v=launch(lead),{n,lead:u}=v,s=v.info[0];
  assert.equal(u.drive,lead==='kite'?'twin':'paddle');
  pair(n,3,-1);run(v,.05);
  assert(u.portShaft>0&&u.portShaft<s.speed*.1);
  assert(u.starboardShaft<0&&u.starboardShaft> -s.speed*.1);
  run(v,4);assert(u.h>0&&u.pivot>0&&u.speed>0);assert.equal(u.shaft,(u.portShaft+u.starboardShaft)/2);
  assert.equal(n.fleet[1].portShaft,undefined);
  const rig=underway({v:u,s,model:{userData:{drive:s.drive}}},1,.05);
  assert.equal(rig.port,u.portShaft);assert.equal(rig.starboard,u.starboardShaft);
  const old={...u};pair(n,-1,3);assert.deepEqual(u,old);
  run(v,.05);assert(u.portShaft>0&&u.starboardShaft<0&&u.pivot>0);
  let leftZero=false,rightZero=false;
  for(let i=0;i<110;i++){
   run(v,.05);if(u.portShaft===0)leftZero=true;if(u.starboardShaft===0)rightZero=true;
  }
  assert(leftZero&&rightZero);assert(u.portShaft<0&&u.starboardShaft>0&&u.pivot<0&&u.rudder<0);
  const h=u.h;run(v,1);assert(u.h<h);
 }
});

test('分车 · 同等车令满载船起步慢，打舵仍有效，读档保留独立轴速和余转',()=>{
 const light=launch(),loaded=launch();
 loaded.info[0].lading=1;
 for(const v of [light,loaded]){pair(v.n,3,1);run(v,2)}
 assert(loaded.lead.speed<light.lead.speed);assert(loaded.lead.h<light.lead.h);
 const other=new Convoy(parseArchive(serialized(light.c)));
 run(light,2,-1);run(other,2,-1);
 assert.deepEqual(other.lead,light.lead);assert.deepEqual(light.n.split,{port:3,starboard:1});
 assert(light.lead.wheel<0);
 brake(light.n);assert(!light.n.split);
 run(light,.05);assert(light.lead.portShaft>light.lead.starboardShaft);
 assert.equal(rateLimit(light),1);
 const saved=new Convoy(parseArchive(serialized(light.c)));
 run(light,4);run(saved,4);
 assert.deepEqual(saved.lead,light.lead);assert.equal(light.lead.portShaft,null);assert.equal(light.lead.shaft,0);
});

test('分车 · 合车、保向、抛锚和接战解除分车，不给战斗或战后留下一侧推力',()=>{
 for(const release of [n=>drive(n,n.gear+1),n=>drive(n,n.gear-1),n=>holdCourse(n,.3),toggleAnchor]){
  const v=launch(),{n}=v;
  pair(n,1,-1);run(v,2);assert(n.split&&v.lead.h>0);
  release(n);assert(!n.split);validateState(v.c);
  if(n.anchor==='drop')assert(splitDrive(n,'starboard',1));
  run(v,4);assert.equal(v.lead.portShaft,null);assert.equal(v.lead.starboardShaft,null);
 }
 const v=launch('swift'),{c,n,lead:u}=v;
 pair(n,-1,1);run(v,2);assert(u.h<0);
 n.pursuit[0]={x:u.x+190,z:u.z,h:0,speed:1};
 assert.equal(engagePatrol(c,0,false),'');assert(!n.split);validateState(c);
 const {spec}=c.battle;
 assert(!('portShaft' in spec.approach.engines[0]));
 assert.equal(settle(c,{battleId:spec.battleId,won:false,time:15,log:[],prizes:[]}),'');
 const after=new Convoy(c);run(after,.25);
 assert.equal(after.lead.shaft,0);assert.equal(after.lead.pivot,0);
 assert(after.lead.portShaft==null&&after.lead.starboardShaft==null);validateState(c);
});
