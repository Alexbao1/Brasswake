import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createBattle,step} from '../src/sim/battle.js';
import {device,fields} from '../src/sim/devices.js';
import {canSee} from '../src/sim/world.js';
import {launchAt,DISPLAY,feather,spreadAt,flareArc} from '../src/game/festival.js';
import {vessel} from '../src/game/hulls.js';
import {makeShip} from '../src/view/ships.js';
import {updateMachines} from '../src/view/sculpt.js';

const still={x:0,z:0,h:0,auto:false,hold:true,guide:0,holdHeading:0,path:[],speed:0,fireAtWill:false,autoOrders:false};
function show(){
 const w=createBattle({friends:['revel'],enemies:['regent','swift','vigil','layer'],reefs:[],deployment:[
  still,{...still,x:427},{...still,x:416,z:51},{...still,x:436,z:378},{...still,x:-450,z:0}
 ]});
 const [u,target]=w.ships;
 for(const s of w.ships)s.spirit=.967;
 assert.equal(device(w,u,target),'');
 assert.ok(w.zones.some(z=>z.kind==='festival'));
 return {w,u,z:w.zones.find(z=>z.kind==='festival')};
}
test('花火 · 白色在先，五发落点不追踪，亮区后进船会暴露，士气只扣一次',()=>{
 const {w,u,z}=show();
 const [,target,second,late,hidden]=w.ships;
 const wait=t=>{while(w.time<t){fields(w,.05);w.time+=.05}};
 wait(.6);
 assert.ok(z.shower.every(f=>!f.start));
 wait(1.044);
 assert.equal(z.shower.filter(f=>f.start).length,1);
 const white=z.shower[0];
 assert.equal(white.i,0);
 assert.deepEqual(white.start,feather(u.s,0,1).origin);
 assert.ok(z.shower.every(f=>f.x>335));
 const snapshot=JSON.stringify(z.shower.map(f=>[f.x,f.z]));
 target.x+=216;u.z-=35;u.h+=.39;
 wait(white.crack+.18);
 assert.ok(white.open&&!z.shower[1].open);
 assert.ok(second.mark>13);
 assert.ok(target.mark===0);
 assert.equal(JSON.stringify(z.shower.map(f=>[f.x,f.z])),snapshot);
 wait(white.crack+1.325);
 late.x=white.x;late.z=white.z;
 hidden.x=white.x-89;hidden.z=white.z;
 w.reefs=[{x:white.x-46,z:white.z,r:10}];
 wait(white.crack+2);
 assert.ok(second.spirit>.589&&second.spirit<.591);
 assert.ok(late.mark>12&&late.spirit===.967);
 assert.equal(hidden.mark,0);
 assert.equal(z.shower.filter(f=>f.open).length,5);
 const resumed=JSON.parse(JSON.stringify(w));
 for(let i=0;i<100;i++){fields(w,.05);fields(resumed,.05)}
 assert.deepEqual(JSON.parse(JSON.stringify(w.zones)),resumed.zones);
});
test('花火 · 敌方如果赶在后四发起射前瘫痪发射船，首发仍在空中',()=>{
 const {w,u,z}=show();
 for(let i=0;i<19;i++)fields(w,.05);
 u.disabled=true;
 for(let i=0;i<102;i++)fields(w,.05);
 assert.equal(z.shower.filter(f=>f.open).length,1);
 assert.equal(z.shower.filter(f=>f.dud).length,4);
});
test('花火 · 发射原点等于张扇后的五个模型管口',()=>{
 const v=vessel('revel',1),model=makeShip(v,new T.MeshBasicMaterial(),1);
 v.x=0;
 for(const [i,j] of DISPLAY.racks.entries()){
  const d=launchAt(i);
  v.effect=DISPLAY.hold-d;
  updateMachines({v,model},d,0);
  const a=model.userData.mechanics.find(p=>p.action.type==='display'&&p.action.j===j);
  assert.ok(a);
  const f=feather(a.action.s,j,spreadAt(d));
  const at=a.mesh.localToWorld(new T.Vector3(...a.action.tube));
  assert.ok(at.distanceTo(new T.Vector3(...f.origin))<1e-5);
  const end=[107,98,37];
  assert.deepEqual(flareArc(f.origin,end,f.dir,0),f.origin);
  assert.ok(new T.Vector3(...flareArc(f.origin,end,f.dir,1)).distanceTo(new T.Vector3(...end))<1e-7);
 }
});
