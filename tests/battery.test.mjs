import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {stats,vessel,gunLayout,HULLS,TYPES} from '../src/game/hulls.js';
import {fitting,selected,viewBank,positionOf} from '../src/game/battery.js';
import {newCampaign,validateState,sortie} from '../src/game/campaign.js';
import {equip,capacity,deposit,ship,fitPrice} from '../src/game/company.js';
import {createBattle,order,step,replay} from '../src/sim/battle.js';
import {fireCheck,salvo} from '../src/sim/guns.js';
import {reach,arc,reload,sideOf} from '../src/sim/world.js';
import {D,angle,xy,PI} from '../src/math.js';
import {makeShip} from '../src/view/ships.js';
import {updateMachines} from '../src/view/sculpt.js';

const freeze={x:0,z:0,h:0,speed:0,auto:false,autoOrders:false,path:[],hold:true,holdHeading:0,guide:0,fireAtWill:false};
const crossed=()=>fitting(fitting(vessel('kite',71),0,1,-1),0,2,1);
const setup=()=>({friends:[crossed()],enemies:['kite','crown'],weather:'fair',wind:0,strength:0,reefs:[],ai:'cadet',
 deployment:[freeze,{...freeze,x:76,z:-459},{...freeze,x:73,z:269}]});
const copy=q=>JSON.parse(JSON.stringify(q));
test('改装 · 左右舷装不同炮架，一套备件可两舷调换，单舷液压占四箱，舱位不足不扣款',()=>{
 const c=newCampaign({bonus:true}),v=ship(c,1);
 const existing=capacity(c);deposit(c.cargo,'wood',existing-4);
 const cash=c.credits;
 assert.equal(equip(c,v,0,3,1),'');
 assert.equal(v.fit[0],0);assert.equal(v.starFit,3);
 assert.equal(cash-2000,c.credits);assert.equal(capacity(c),existing-4);
 const state=copy(c);
 assert.match(equip(c,v,0,3,-1),/舱位/);assert.deepEqual(copy(c),state);
 assert.equal(equip(c,v,0,0,1),'');assert.equal(v.starFit,undefined);
 assert.equal(equip(c,v,0,3,-1),'');assert.equal(c.credits,cash-2000);
 assert.equal(fitPrice(v,0,3).owned,true);assert.equal(selected(v,0,1),0);
 assert.equal(validateState(copy(c)),true);
 const broken=copy(c);broken.ships[0].starFit=-1;assert.throws(()=>validateState(broken));
 assert.equal(sortie(c,'patrol',0),'');
 const w=createBattle(copy(c.battle).spec);
 assert.equal(w.ships[0].s.barrel,3);assert.equal(w.ships[0].starFit,0);
});
test('混装 · 左长炮先打，右短炮等敌人逼近，回旋时遵守各自的炮架限位',()=>{
 const w=createBattle(setup()),[u,a,b]=w.ships;
 assert.equal(reach(u,-1),531);assert.equal(reach(u,1),307);assert.equal(arc(u,-1),27*D);assert.equal(arc(u,1),42*D);
 assert.equal(fireCheck(w,u,a),'');
 assert.equal(fireCheck(w,u,{...a,z:451}),'距离过远');
 const z=xy(u,263,0,PI*.5+32*D);
 assert.equal(fireCheck(w,u,{...b,...z}),'');
 assert.equal(fireCheck(w,u,{...a,...z,z:-z.z}),'射界外');
 assert.equal(salvo(w,u,-1,a),true);assert.equal(u.star,0);assert.equal(salvo(w,u,1,b),true);
 assert.ok(u.port>u.star);assert.equal(u.star,reload(u,1));
 assert.ok(w.pending.find(g=>g.side<0).speed>w.pending.find(g=>g.side>0).speed);
 assert.ok(w.pending.find(g=>g.side<0).energy<w.pending.find(g=>g.side>0).energy);
 u.h=.914;step(w,18);
 assert.ok(w.shots.length>7);
 for(const q of w.shots)assert.ok(Math.abs(angle(q.h-u.h-q.side*PI*.5))<=arc(u,q.side)+.002);
});
test('炮膛 · 前后两组炮分批击发，每一门的三维炮口与发射点重合，回放位置相同',()=>{
 const spec=setup(),w=createBattle(spec),u=w.ships[0];
 const model=makeShip(u,null,1);
 const ports=model.userData.mechanics.filter(m=>m.action.type==='trunnion');
 assert.equal(ports.length,14);
 assert.equal(order(w,[u.id],'fire',{target:2}),'');assert.equal(order(w,[u.id],'fire',{target:3}),'');
 for(let i=0;i<20;i++){
  step(w);updateMachines({v:u,model,clock:w.time},w.time,.05);model.updateMatrixWorld(true);
  for(const g of ports){
   const {index,side,length}=g.action;
   const mark=u.galleries[side<0?'port':'star'][index];
   if(!mark||mark.due!==w.time)continue;
   const p=g.mesh.localToWorld(new T.Vector3(0,0,side*length));
   const pos=xy(u,p.x,p.z);
   const shot=w.events.find(e=>e.kind==='gun'&&e.t===w.time&&Math.hypot(e.x-pos.x,e.z-pos.z)<.0001);
   assert.ok(shot);assert.ok(Math.abs(shot.y-p.y)<1e-4);
  }
 }
 assert.equal(u.score.shots,14);
 assert.deepEqual(replay(spec,w.commands,w.tick).shots,w.shots);
});
test('炮位 · 每一型可左右混装，船体尺寸和固装装置保持不变，两舷炮口分离',()=>{
 for(const k of TYPES){
  const v=fitting(fitting(vessel(k,1),0,2,1),0,1,-1);
  const s=stats(v),right=viewBank(s,1);
  const list=gunLayout(s),other=gunLayout(right);
  assert.equal(list.length,s.guns);assert.equal(other.length,list.length);assert.equal(right.trait.device,HULLS[k].trait.device);
  for(const [i,g] of list.entries()){
   const r=other[i];
   assert.ok(g.lateral>r.lateral,k);
   assert.deepEqual([g.x,g.y],[r.x,r.y],k);
   assert.equal(positionOf(g,-1)[2],-g.lateral);
  }
 }
});
