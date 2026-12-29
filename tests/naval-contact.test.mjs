import test from 'node:test';
import assert from 'node:assert/strict';
import {angle,dist,xy} from '../src/math.js';
import {createBattle,replay,step,order} from '../src/sim/battle.js';
import {station} from '../src/sim/helm.js';
import {currentGear} from '../src/sim/navalHelm.js';
import {contact} from '../src/sim/ram.js';
import {footprints} from '../src/sim/cradle.js';
import {newCampaign,engagePatrol,validateState} from '../src/game/campaign.js';
import {addShip} from '../src/game/company.js';
import {Convoy,targetOf,patrolPose} from '../src/game/voyage.js';
import {contactSnapshot,BATTLE_RULES} from '../src/game/battleRules.js';
import {forcedContact} from '../src/game/lookout.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y);
function position({form='screen',range=339,count=3,gear=2}={}){
 const c=newCampaign({seed:820065});
 c.watch.manual=true;
 while(c.fleet.length<count)addShip(c,c.fleet.length%2?'regent':'kite','编队试验',{division:1});
 const v=new Convoy(c),n=v.n,p=targetOf(c,'e0');
 Object.assign(n,{form,gear,legMiles:2060,lines:false,anchor:'up'});
 if(form==='custom')n.custom={...n.custom,[c.fleet[1]]:4,[c.fleet[2]]:76};
 for(const [i,u] of n.fleet.entries()){
  const speed=i===2?-2:7+i*.23;
  Object.assign(u,i?v.station(i):xy(p,-range,0,0),{speed,h:i?i*.21:0,shaft:speed,wheel:0,rudder:0});
 }
 return {v,n,c,p};
}
function begin(c,lesson=false){
 assert.equal(engagePatrol(c,0,lesson),'');
 validateState(c);
 return createBattle(c.battle.spec);
}
function clear(w){
 for(const [i,u] of w.ships.entries()){
  for(const t of w.ships.slice(i+1))assert.equal(contact(u,t,footprints(u),footprints(t)),null);
  assert.ok(w.reefs.every(r=>dist(u,r)>r.r+u.s.length*.53));
  assert.ok(w.bound>Math.max(Math.abs(u.x),Math.abs(u.z))+u.s.length);
 }
}
test('海图接战 · 五种编队与 3 / 12 艘混合舰队按逐舰实距、航向和有向初速投影',()=>{
 for(const count of [3,12])for(const form of ['wake','wedge','abreast','screen','custom']){
  const {c,n,p}=position({form,count});
  const list=structuredClone(n.fleet),expected=contactSnapshot(c,p,false);
  const w=begin(c),[f]=w.ships;
  assert.equal(w.marine,true);assert.equal(w.rules,BATTLE_RULES);
  assert.deepEqual(c.battle.spec.approach,expected);
  assert.deepEqual(expected.stations,list.map(({id,x,z,h,speed})=>({serial:id,dx:x-list[0].x,dz:z-list[0].z,h,speed})));
  for(const [i,spot] of expected.stations.entries()){
   const u=w.ships[i];
   assert.equal(u.serial,spot.serial);close(u.x-f.x,spot.dx);close(u.z-f.z,spot.dz);
   close(angle(u.h-spot.h),0);close(u.speed,spot.speed);close(u.vx,Math.cos(spot.h)*spot.speed);
   close(u.vz,Math.sin(spot.h)*spot.speed);
   if(form==='screen'||form==='custom'){
    assert.equal(u.form,'wedge');
    if(u.guide&&u.marineSlot)close(dist(u,station(w,u)),0);
   }
  }
  clear(w);
  if(form==='screen'||form==='custom'){
   assert.ok(w.ships[1].marineSlot);
   order(w,[1,2],'form',{form:'abreast',spacing:1});
   assert.equal(w.ships[1].marineSlot,undefined);
  }
 }
});
test('海图接战 · 侦察舰在 820 米边界先遇敌，敌方僚舰同样保留海图方位',()=>{
 for(const range of [810,820,821]){
  const {c,n,p}=position({range});
  const enemy=patrolPose(p,1);
  Object.assign(n.fleet[1],xy(enemy,-90,0,0));
  assert.equal(forcedContact(c,p),range<=820);
  if(range>820){assert.ok(engagePatrol(c,0,false));assert.equal(c.battle,null);continue}
  const w=begin(c),[f,scout,,r,tail]=w.ships;
  assert.equal(w.marine,true);close(dist(f,r),range);close(dist(scout,tail),90);
  close(tail.h,enemy.h);close(tail.x-r.x,enemy.x-p.x);close(tail.z-r.z,enemy.z-p.z);
  close(r.speed,p.speed);close(tail.speed,enemy.speed);
  clear(w);
  const archive=parseArchive(serialized(c));
  assert.equal(archive.version,3);
  assert.deepEqual(createBattle(archive.battle.spec),w);
 }
});
test('海图接战 · 狭窄并排不挪船，重叠才移到最近安全水面，远离战场的僚舰不拉回旗舰身边',()=>{
 for(const spacing of [0,38]){
  const {c,n}=position();
  const f=n.fleet[0];
  Object.assign(n.fleet[1],{x:f.x,z:f.z+spacing,h:f.h});
  Object.assign(n.fleet[2],{x:f.x-4300,z:f.z-500});
  const w=begin(c),[flag,near,far]=w.ships;
  assert.equal(w.marine,true);clear(w);
  if(spacing)close(dist(flag,near),spacing);
  else assert.ok(dist(flag,near)<50);
  close(dist(flag,far),2500);close((far.z-flag.z)/(far.x-flag.x),500/4300);
 }
});
test('海图接战 · 轮机在倒车，船体仍有前向余速，进战不会瞬停或重置舵角',()=>{
 const {c,n}=position({gear:-1});
 Object.assign(n.fleet[0],{speed:6,shaft:-2,wheel:.85,rudder:.042});
 const w=begin(c),u=w.ships[0];
 assert.equal(currentGear(w,u),-1);close(u.speed,6);close(u.shaft,-2);close(u.wheel,.85);close(u.rudder,.042);
 step(w);assert.ok(u.speed<6&&u.speed>5);assert.ok(u.wheel<.85&&u.wheel>.7);assert.ok(u.h>0);
 assert.deepEqual(replay(c.battle.spec,w.commands,w.tick),w);
});
test('海图接战 · 旧压缩海图和显式教学分流，不能用损坏的归属顺序挪用舰号',()=>{
 const {c,n,p}=position();
 const projected=begin(c);
 const old={...c,cruise:{...n,v:1}};
 const legacy=contactSnapshot(old,p,false);
 assert.equal(legacy.marine,undefined);assert.equal(legacy.stations,undefined);
 const w=createBattle({...c.battle.spec,rules:5,approach:legacy});
 assert.ok(!w.marine);close(dist(w.ships[0],w.ships[3]),500);
 close(w.ships[0].speed,legacy.speed/4.35);
 for(const value of [null,{serial:12345,dx:19,dz:19,h:0,speed:1},{...c.battle.spec.approach.stations[1],h:NaN}]){
  const spec=structuredClone(c.battle.spec);spec.approach.stations[1]=value;
  const r=createBattle(spec);assert.ok(!r.marine);clear(r);
  close(dist(r.ships[0],r.ships[3]),dist(projected.ships[0],projected.ships[3]));
  close(r.ships[0].speed,projected.ships[0].speed);
 }
 const t=begin(position().c,true);
 assert.equal(t.contact,'lesson');assert.ok(!t.marine);
});
