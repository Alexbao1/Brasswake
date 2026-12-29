import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,step} from '../src/sim/battle.js';
import {collide,moveUnit} from '../src/sim/helm.js';
import {contact} from '../src/sim/ram.js';
import {footprints} from '../src/sim/cradle.js';
import {device,maintain,useRepair} from '../src/sim/devices.js';
import {beak} from '../src/game/breacher.js';
function strike(type,offset=0,back=false){
 const idle={auto:false,autoOrders:false,x:0,z:0,h:0,guide:0,holdHeading:null,hold:true,path:[],speed:0,fireAtWill:false};
 const w=createBattle({ai:'cadet',friends:[type],enemies:['regent'],reefs:[],deployment:[{...idle},{...idle,x:178}]});
 const [u,v]=w.ships;
 const x=beak(u.s).tip+v.s.beam*.48-.16;
 Object.assign(u,{vx:14,vz:0,speed:14,z:offset*v.s.length});
 Object.assign(v,{x,h:Math.PI*.5,vx:0,vz:0});
 assert.equal(device(w,u),'');
 if(back)w.ships.reverse();
 return {u,v,w};
}
test('石楠 · 尖角最先触及舯部能破坏轮机，锁舵期间不残留舵速',()=>{
 for(const back of [true,false]){
  const {u,v,w}=strike('bastion',0,back);
  u.rudder=.1;
  const c=contact(u,v,footprints(u),footprints(v));
  assert.equal(c.h.beak,true);
  assert.ok(Math.abs(c.point.x-beak(u.s).tip)<.15);
  v.x+=.25;collide(w,.05);assert.equal(v.s.hp,v.hull);
  v.x-=.25;collide(w,.05);
  assert.ok(v.parts[2]<.25);
  assert.ok(Math.abs(v.spin||0)<.001);
  moveUnit(w,u,.05);assert.equal(u.rudder,0);
 }
});
test('石楠 · 冲击首尾分别产生顺向和逆向偏航，不能隔舱命中轮机',()=>{
 for(const f of [-1,1]){
  const {u,v,w}=strike('bastion',f*.303);
  collide(w,.05);
  assert.equal(v.parts[2],1);assert.ok(v.spin*f<0);
  const first=v.h;
  for(let i=0;i<20;i++)moveUnit(w,v,.05);
  assert.ok(f*(first-v.h)>.076);
 }
});
test('独角 · 破口留在前炮舱，抢修堵漏，再无持续伤害',()=>{
 const {u,v,w}=strike('auger',.206);
 collide(w,.05);
 assert.equal(v.breach,3);assert.equal(v.coiled,6);
 const first=v.hull;maintain(w,v,.25);assert.ok(v.hull<first);
 assert.equal(v.parts[2],1);assert.equal(useRepair(w,v),'');
 const second=v.hull;maintain(w,v,.25);assert.ok(v.hull>second);
});
test('独角 · 被侧撞、被追尾、被倒车撞上都不会触发钻头',()=>{
 for(const side of [0,1,2]){
  const {u,v,w}=strike('auger');
  if(side===2){u.vx=0;v.vx=-10}
  else{
   Object.assign(v,{x:side?-u.s.length*.473-v.s.beam*.48+.3:0,z:side?0:u.s.beam*.48+v.s.length*.473-.3,vx:side?24:0,vz:side?0:-11});
  }
  collide(w,.05);
  assert.ok(u.ramWait>0,'collision '+side);assert.equal(v.coiled,0);
 }
});
test('独角 · 撞到装甲冲角正面不钻入，双方仍有动能损伤',()=>{
 const {u,v,w}=strike('auger');
 v.h=Math.PI;v.s.ram=true;v.x=beak(u.s).tip+v.s.length*.473-.112;
 collide(w,.05);
 assert.ok(v.hull<v.s.hp&&u.hull<u.s.hp);assert.equal(v.coiled,0);
});
