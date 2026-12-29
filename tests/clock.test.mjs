import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,step} from '../src/sim/battle.js';
import {device} from '../src/sim/devices.js';
import {zone,defeat} from '../src/sim/world.js';
import {bargeTime} from '../src/game/ordnance.js';
function drill(){
 const idle={x:0,z:0,h:0,speed:0,guide:0,path:[],hold:true,auto:false,autoOrders:false,fireAtWill:false};
 const deployment=[0,103,206,388,596].map(x=>({...idle,x,h:Math.PI/2,holdHeading:Math.PI/2}));
 const w=createBattle({ai:'cadet',weather:'fair',friends:['clock','raft','swift','lance','clock'],enemies:['regent'],reefs:[],deployment:[...deployment,{...idle,x:91,z:238}]});
 for(const t of w.ships.slice(1))t.cool=32;
 return [w,...w.ships];
}
const eq=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' != '+b);
test('刻度 · 两波灯号沿队列传递，重叠舰只领一次，不能无限接力',()=>{
 const [w,u,v,relay,t,b,e]=drill();
 device(w,u);
 step(w,15);eq(v.cool,32-.75);eq(t.cool,32-.75);
 step(w,24);eq(v.cool,32-1.95-18);eq(relay.cool,32-1.95);
 step(w,24);eq(relay.cool,32-3.15-18);eq(t.cool,32-3.15);
 step(w,33);
 for(const s of [v,relay,t])eq(s.cool,32-4.8-18);
 for(const s of [b,e])eq(s.cool,32-4.8);
});
test('刻度 · 烟墙截断灯号，候选转发舰在二响前沉默也能切断接力',()=>{
 for(const smoke of [true,false]){
  const [w,u,v,r,t]=drill();
  device(w,u);
  if(smoke)zone(w,'smoke',{x:159,z:0},27,11,t);
  step(w,52);
  if(smoke)eq(r.cool,32-2.6);
  else defeat(w,r);
  step(w,48);eq(t.cool,27);eq(v.cool,9);
 }
});
test('刻度 · 加速装置不会跳过火艇离舰，作业中装置不能被重复开启',()=>{
 const [w,u,v,r,t,b,e]=drill();
 v.cool=0;
 assert.equal(device(w,v,e),'');
 assert.equal(device(w,u),'');
 r.effect=12;r.cool=18;
 step(w,34);eq(bargeTime(w,v),0);
 eq(v.cool,v.s.trait.cool-1.7-18);
 step(w,27);assert.ok(bargeTime(w,v)>5);
 eq(r.effect,r.cool);assert.ok(device(w,r));
});
