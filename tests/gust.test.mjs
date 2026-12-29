import {test} from 'node:test';
import assert from 'node:assert/strict';
import {device,fields} from '../src/sim/devices.js';
import {createBattle,step} from '../src/sim/battle.js';
import {zone,canSee,waterSpeed} from '../src/sim/world.js';
import {PI} from '../src/math.js';
function storm(){
 const still={x:0,z:0,h:0,auto:false,hold:true,guide:0,holdHeading:0,path:[],speed:0,fireAtWill:false,autoOrders:false};
 const w=createBattle({friends:['cyclone','tug'],enemies:['tug','tug','tug','tug'],wind:0,reefs:[],deployment:[
  still,{...still,z:131},{...still,z:-131},{...still,x:131},{...still,x:266,z:120},{...still,x:-331}
 ]});
 const [u,a,b,c,d,e]=w.ships;
 w.reefs=[{x:164,z:71,r:23}];
 return {w,u,a,b,c,d,e};
}
test('阵风 · 横风航速与反向泄压，友军同样受风，船头迎风受力轻，礁挡风',()=>{
 const {w,u,a,b,c,d,e}=storm();
 const beam=waterSpeed(w,u,PI*.5);
 assert.ok(beam>waterSpeed(w,u,0)*1.322);
 assert.equal(device(w,u),'');
 step(w,9);
 assert.ok(waterSpeed(w,u,PI*.5)<beam*.666);
 step(w,12);
 assert.ok(!a.slideZ&&!b.slideZ&&!c.slideX);
 step(w,17);
 assert.ok(a.slideZ>22);
 assert.ok(Math.abs(a.slideZ+b.slideZ)<.811);
 assert.ok(c.slideX<a.slideZ*.462&&c.slideX>0);
 step(w,40);
 assert.ok(!d.slideZ&&!e.slideX);
 assert.equal(waterSpeed(w,u,PI*.5),beam);
});
test('阵风 · 烟幕移出原来的火线后，能挡住另一条射线',()=>{
 const {w,u,a,b}=storm();
 w.reefs=[];
 const smoke=zone(w,'smoke',{x:50,z:0},19,21,b);
 const t={...b,x:97,z:0};
 const c={...a,x:142,z:91},d={...b,x:142,z:-91};
 assert.equal(canSee(w,u,t),false);
 assert.ok(canSee(w,c,d));
 assert.equal(device(w,u),'');
 for(let j=0;j<55;j++)fields(w,.05);
 assert.ok(w.zones.includes(smoke));
 assert.ok(canSee(w,u,t));
 assert.equal(canSee(w,c,d),false);
});
test('阵风 · 反转完成之前的瘫痪会切断排气',()=>{
 const {w,u,a}=storm();
 assert.equal(device(w,u),'');u.disabled=true;
 for(let j=0;j<55;j++)fields(w,.05);
 assert.equal(a.slideZ,0);
 assert.ok(!w.zones.find(z=>z.kind==='gust'));
});
