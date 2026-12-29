import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,step} from '../src/sim/battle.js';
import {device} from '../src/sim/devices.js';
import {berthed} from '../src/sim/cradle.js';
const still={x:0,z:0,h:0,auto:false,hold:true,guide:0,holdHeading:0,path:[],speed:0,fireAtWill:false,autoOrders:false};
function berthTrial({type='citadel',speed=9.5,distance=113,lading=0,side=1,z=0,invert=false}={}){
 const turn=side>0?0:Math.PI;
 const friends=['dock',{type,lading}],deployment=[{...still},{...still,x:-distance*side,h:turn,holdHeading:turn,z,hold:false,speed,path:[{x:0,z:0}]}];
 if(invert){friends.reverse();deployment.reverse()}
 const w=createBattle({friends,enemies:['swift'],reefs:[],deployment:[...deployment,{...still,z:865,x:786}]});
 const d=w.ships[+invert],s=w.ships[1-(+invert)];d.rudder=0;s.hull*=.236;device(w,d);d.deployment=1;
 let min=Infinity,stepMax=0,last=s.x;
 for(let i=0;i<269;i++){step(w,1);min=Math.min(min,Math.hypot(s.x-d.x,s.z-d.z));stepMax=Math.max(stepMax,Math.abs(s.x-last));last=s.x}
 return {type,speed,distance,lading,side,z,invert,min,at:s.x*side,across:s.z,stepMax,finalSpeed:s.speed,berthed:berthed(d,s)};
}
test('重舰沿浮坞轴线或略偏航进场都应停在入口外，不穿坞或瞬移',()=>{
 const offsets=[0,.1,-.1,.25,-.25,.4,-.4,.6,-.6,1,-1,3,-3,5,-5];
 for(const z of offsets)for(const side of [1,-1])for(const lading of [0,1])for(const invert of [false,true]){
  const log=berthTrial({side,z,lading,invert});
  assert.ok(log.min>=80&&log.at<-65,JSON.stringify(log));
  assert.ok(log.stepMax<1,JSON.stringify(log));
  assert.equal(log.berthed,false,JSON.stringify(log));
 }
});
