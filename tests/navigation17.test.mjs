import test from 'node:test';
import assert from 'node:assert/strict';
import {startCareer,validateState} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {SeaState} from '../src/view/seaState.js';
import {moveWaterFrame} from '../src/view/seaFrame.js';
import {paceWatch} from '../src/ui/cruisePace.js';
import {offshoreRun} from '../src/game/longWatch.js';
import {waterOffsets} from '../src/view/voyageWater.js';

const near=(a,b,eps=.00001)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
test('折叠的海里不改变船边相位、风转、泡沫带、相机和浪纹速度',()=>{
 const a=new SeaState(),b=new SeaState(),base={x:1024,z:2048};
 const view={center:{...base},ocean:{surface:b}};
 const ship={...base,trail:[{...base}],wake:{...base}};
 const uv=s=>waterOffsets([],s.origin[0]-s.offsetX,s.origin[1]-s.offsetZ,s.t);
 for(let i=0;i<90;i++){
  if(i)moveWaterFrame(view,[ship],55,-27);
  const {x,z}=view.center;
  a.update(i/10,.1+i*.002,1,base.x,base.z);
  b.update(i/10,.1+i*.002,1,x,z);
  for(const p of [0,8,34,-45]){
   near(a.height(base.x+p,base.z+8),b.height(x+p,z+8));
  }
  assert.deepEqual(uv(a),uv(b));
  near(ship.x-x,0);near(ship.trail[0].z-z,0);near(ship.wake.x-x,0);
 }
});
test('真实操船 · 相同 8 倍时钟，额外移动不改航速和控制，保留推算偏差与档案',()=>{
 const c=startCareer({lead:'kite',seed:32}),q=new Convoy(c),{n,lead:l}=q;
 Object.assign(l,{x:-15000,z:-80000,h:0,speed:9,canvas:1,gear:3,anchored:false,water:{x:0,z:0}});
 Object.assign(n,{anchor:'up',gear:3,hold:0,guide:false,route:'',time:750,legMiles:1800});
 Object.assign(n.plot,{x:l.x-150,z:l.z-87});
 const original=new Convoy(structuredClone(c));
 q.straightRun=1;q.spatialLimit=()=>16;
 original.advance(.05,8);q.advance(.05,8);
 near(n.time,original.n.time);near(l.speed,original.lead.speed,1e-3);near(l.h,original.lead.h,.001);
 assert.ok(q.shiftX>10&&q.shiftX<=80);
 near(l.x-original.lead.x,q.shiftX,.01);
 assert.ok(l.x-n.plot.x>149);assert.ok(n.plot.miles>original.n.plot.miles);
 validateState(structuredClone(c));
 q.advance(.05,8,1);assert.equal(q.shiftX,0);assert.equal(q.chartScale,1);
});
test('同移全队及纵队的局部航迹。分开两种选项，避碰、拖船、近敌拦截',()=>{
 const u={x:.5,z:0,h:0,speed:10},wing={x:-100,z:45};
 const n={fleet:[u,wing],anchor:'up',hold:0,path:[],wake:[{x:-35,z:0}],plot:{x:-5,z:0,miles:0,afloat:.05},time:10,legMiles:0,handMiles:0,sailed:0};
 const v={n,lead:u,straightRun:1,roll:{delay:0},spatialLimit:()=>16};
 offshoreRun(v,0,0,.05,0,false);near(u.x,8);near(u.x-wing.x,100.5);near(u.x-n.wake[0].x,35.5);
 for(const [o,k,value] of [[v,'threat',true],[n,'detail',{}],[n,'report',{}],[n,'launch',true],[wing,'warp',2],[v,'avoid',[{}]],[v,'roll',{delay:200}]]){
  const old=o[k];o[k]=value;offshoreRun(v,u.x-.5,0,.05,0,false);near(u.x,8);o[k]=old;
 }
 const c=startCareer({lead:'winch',seed:45}),q=new Convoy(c);
 Object.assign(q.lead,{h:0,speed:10,x:-15000,z:-80000,anchored:false});
 Object.assign(q.n,{anchor:'up',gear:2,hold:0});
 const watch={n:q.n,lead:q.lead,convoy:q,rate:1,a:{options:{shorterSea:false}}};
 for(let i=0;i<720;i++)paceWatch(watch,.05);
 assert.equal(watch.rate,8);assert.equal(q.straightRun,0);
 Object.assign(watch.a.options,{shorterSea:true,autoCruise:false});
 for(let i=0;i<720;i++)paceWatch(watch,.05);
 assert.equal(watch.rate,1);assert.equal(q.straightRun,1);
});
