import test from 'node:test';
import assert from 'node:assert/strict';
import {angle,xy,coords,dist} from '../src/math.js';
import {capacity,deposit,roster,equip,addShip} from '../src/game/company.js';
import {newCampaign,validateState} from '../src/game/campaign.js';
import {Convoy,toggleAnchor,drive,holdCourse} from '../src/game/voyage.js';
import {hoist,lowerFlag,flagState} from '../src/game/seaOrders.js';
import {fixShip} from '../src/game/reckoning.js';
import {keelGap,clearanceAt} from '../src/game/shiphandling.js';
import {open} from '../src/game/pilotage.js';
import {FOUNDERS} from '../src/game/founder.js';

const seed=249173,dt=.05;
const opening=lead=>newCampaign({seed,lead,founder:{}});
// Position an anchored test fixture exactly once. From here on all movement
// uses the same helm, engine, sails, flag delays and collision code as play.
function openWater(v){
 Object.assign(v.lead,{x:99000,z:44000,h:angle(v.wind+Math.PI/2)});
 assert.ok(open(v.lead,1200));
 assert.ok(clearanceAt(v.lead)>1200);
 fixShip(v.n);
}
function sail(v){
 if(v.n.anchor==='up'&&!v.n.gear){
  assert.equal(drive(v.n,2),'');
  assert.ok(holdCourse(v.n,v.lead.h));
 }
 v.step(dt);
}
test('双船直航起步无擦撞、无误报，保持可操纵的真实间距',()=>{
 for(const type of FOUNDERS){
  const v=new Convoy(opening(type)),{n}=v;
  assert.equal(toggleAnchor(n),'');
  for(let k=0;k<60/dt;k++){
   sail(v);
   assert.ok(!v.call);
   assert.equal(n.impacts,0);
   assert.ok(!v.orders[1]?.pass);
  }
  assert.ok(n.legMiles>100);
  assert.ok(v.formation.worst<12);
 }
});
test('后船从同列前船旁超越，留足船宽才并回，存读档保留超越方向',()=>{
 const v=new Convoy(opening('freight')),{lead,n}=v,p=n.fleet[1];
 n.form='custom';n.custom={4:22};
 openWater(v);
 Object.assign(p,xy(lead,-157),{h:lead.h});
 assert.equal(toggleAnchor(n),'');
 let copy=null,hand=0,crossed=false;
 for(let k=0;k<260/dt;k++){
  const before={...p};
  sail(v);
  assert.ok(dist(p,before)<1.2);
  assert.ok(keelGap(p,lead,v.info[1],v.info[0]).gap>15);
  if(copy)sail(copy);
  const pass=v.orders[1]?.pass;
  if(pass){
   if(!hand)hand=Math.sign(pass);
   assert.equal(Math.sign(pass),hand);
   if(k>15/dt&&!copy){
    const state=JSON.parse(JSON.stringify(v.c));
    assert.ok(validateState(state,null));
    copy=new Convoy(state);
   }
  }
  const at=coords(lead,p);
  if(at.f>=0&&!crossed){
   assert.ok(hand*at.r>35);
   crossed=true;
  }
 }
 assert.ok(crossed&&copy);
 assert.ok(v.formation.worst<3);
 assert.ok(!v.orders[1].pass);
 assert.ok(dist(copy.n.fleet[1],p)<.001);
 assert.equal(n.impacts,0);
});
test('玩家强行冲向惊险距离内的僚舰仍会收到让行警告并承受擦撞',()=>{
 const v=new Convoy(opening('kite')),{lead,n}=v;
 n.form='custom';n.custom={4:58};
 openWater(v);
 Object.assign(n.fleet[1],xy(lead,80),{h:lead.h});
 const speed=v.info[0].speed*.95;
 Object.assign(n,{anchor:'up',gear:3});
 Object.assign(lead,{speed,shaft:speed,canvas:.95,vx:Math.cos(lead.h)*speed,vz:Math.sin(lead.h)*speed});
 let warned=false;
 for(let k=0;k<20/dt;k++){
  v.step(dt);
  if(!n.impacts&&v.call?.urgent)warned=true;
 }
 assert.ok(warned);
 assert.ok(n.impacts>0);
 assert.ok(v.vessels[0].health<1);
});
function heavy(load){
 const c=opening('freight');
 const swift=addShip(c,'swift','试航样本',{name:'追风'});
 swift.drivetrain='sail';
 assert.equal(equip(c,c.ships[1],1,1),'');
 for(const type of ['leviathan','citadel','gyro','crab','crown','choir','dredge','regent','dawn'])addShip(c,type,'试航样本');
 assert.equal(roster(c,c.ships.find(v=>v.type==='citadel').id,'flag'),'');
 if(load)deposit(c.cargo,'grain',Math.floor(load*capacity(c)));
 const v=new Convoy(c);
 openWater(v);
 for(let i=1;i<v.n.fleet.length;i++)Object.assign(v.n.fleet[i],v.station(i));
 assert.equal(toggleAnchor(v.n),'');
 return v;
}
test('十二船重型混编在海上环护、改纵列、再环护，擦肩时留出间隙并最终归位',()=>{
 for(const load of [0,.95]){
  const v=heavy(load),{c,n}=v;
  assert.equal(n.fleet.length,12);
  const plan=[[180,'wake'],[760,'screen']];
  let changes=0,minGap=Infinity,peak=0;
  for(let k=0;k<1850/dt;k++){
   if(plan.length&&n.time>=plan[0][0])assert.equal(hoist(c,plan.shift()[1],false),'');
   if(n.signal&&flagState(n).execute){
    const before=n.fleet.map(p=>[p.x,p.z,p.h,p.speed]);
    assert.equal(lowerFlag(n),'');
    assert.deepEqual(n.fleet.map(p=>[p.x,p.z,p.h,p.speed]),before);
    changes++;
   }
   sail(v);
   if(k%20===0)peak=Math.max(peak,v.formation.worst);
   if(n.time>180&&n.time<300){
    // The vessel turning back through the line has priority, but the
    // dredger is already backing clear of another vessel in its path.
    minGap=Math.min(minGap,keelGap(n.fleet[5],n.fleet[9],v.info[5],v.info[9]).gap);
   }
   assert.equal(n.impacts,0,'collision at '+n.time.toFixed(2));
  }
  assert.equal(changes,2);
  assert.ok(minGap>8);assert.ok(peak>1000);
  assert.ok(v.formation.worst<10,'station error '+v.formation.worst);
  assert.equal(v.forced,null);
 }
});
