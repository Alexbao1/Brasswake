import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HULLS,TYPES,vessel,stats,gunLayout} from '../src/game/hulls.js';
import {makeShip} from '../src/view/ships.js';
import {createBattle,SCENARIOS,order,step,replay,checkVictory} from '../src/sim/battle.js';
import {traceHull,STEP,defeat,zone,waterSpeed,canSee,active,spotted} from '../src/sim/world.js';
import {device,closestTarget,checkDevice} from '../src/sim/devices.js';
import {strike,fireCheck,projectile} from '../src/sim/guns.js';
import {station} from '../src/sim/helm.js';
import {dist,PI,D,xy,sum} from '../src/math.js';
function duel(a='crown',b='crown',h=0){
 const base={h:0,x:0,z:0,speed:0,auto:false,hold:true,guide:0,path:[],fireAtWill:false,autoOrders:false};
 return createBattle({friends:[a],enemies:[b],reefs:[],deployment:[{...base,z:200},{...base,h}]});
}
test('纵贯伤害由贯穿水线的路径决定，横舱壁能截断传递',()=>{
 const run=(h,body=0)=>{
  const v=vessel('crown',1);v.fit[2]=body;
  const w=duel('crown',v,h),[a,t]=w.ships;
  const hit=traceHull({x:0,z:100},{x:0,z:-100},t);
  strike(w,{owner:1,team:0,power:18,h:-PI/2,kind:'solid'},t,hit,t);
  return {n:t.parts.filter(h=>h<1).length,hp:t.score.taken};
 };
 const side=run(0),stern=run(-PI/2),bulkhead=run(-PI/2,3);
 assert.equal(side.n,1);assert.equal(stern.n,5);assert.equal(bulkhead.n,2);
 assert.ok(stern.hp>side.hp*2);assert.ok(bulkhead.hp<stern.hp);
});
test('射界、岛礁、友舰、烟幕、照明与独立装填',()=>{
 const w=duel(),[a,t]=w.ships;
 assert.equal(fireCheck(w,a,t),'');
 assert.equal(fireCheck(w,a,t,1),'射界外');
 w.reefs=[{x:1,z:124,r:21}];assert.equal(fireCheck(w,a,t),'岛礁遮挡');
 w.reefs=[];zone(w,'smoke',{x:0,z:103},37,20,a);
 assert.equal(canSee(w,a,t),false);t.mark=8;
 assert.equal(canSee(w,a,t),true);
 assert.equal(order(w,[1],'fire',{target:2}),'');
 assert.ok(a.port>0&&a.star===0);
 step(w,44);
 assert.ok(t.hull<t.s.hp);
 const w2=createBattle({friends:['kite','kite'],enemies:['crown']});
 const [u,v,q]=w2.ships;
 Object.assign(u,{x:0,z:0,h:0});Object.assign(v,{x:0,z:83,h:0});Object.assign(q,{x:0,z:169,h:0});
 assert.match(fireCheck(w2,u,q),/遮挡/);
});
test('换向风与破帆会改变同舰速度',()=>{
 const w=duel('clipper'),u=w.ships[0];
 const best=waterSpeed(w,u,w.wind);assert.ok(best>waterSpeed(w,u,w.wind+PI)*1.84);
 u.rig=.16;assert.ok(waterSpeed(w,u,w.wind)<best);
});
test('编队沿领舰航迹过两个弯，无瞬移，尾舰追上',()=>{
 const w=createBattle({friends:Array(4).fill('kite'),enemies:['freight'],setup:'cross',wind:1.08,reefs:[]});
 Object.assign(w.ships[4],{x:960,z:960,auto:false,hold:true,path:[]});
 for(const p of [{x:105,z:104},{x:105,z:-518},{x:607,z:-518}])order(w,[1,2,3,4],'course',{p,append:p.z<0});
 let worst=0;
 for(let n=0;n<150;n++){
  step(w,20);
  for(const u of w.ships.slice(1,4))worst=Math.max(worst,dist(u,station(w,u)));
 }
 assert.ok(worst<34,worst+' m');
 assert.ok(dist(w.ships[3],station(w,w.ships[3]))<14);
 assert.ok(w.ships[0].x>550);
});
test('领舰瘫痪后下一舰保留航路',()=>{
 const w=createBattle(SCENARIOS[1]),[head,next,third]=w.ships;
 const p=head.path[0];defeat(w,head);step(w,2);
 assert.deepEqual(next.path[0],p);assert.equal(third.guide,next.id);
});
test('所有 48 套装置有有效场景，可以激活并推进至冷却',()=>{
 for(const type of TYPES){
  const w=createBattle({friends:[type,'swift'],enemies:['crown'],reefs:[]});
  const [u,v,t]=w.ships;
  for(const q of w.ships)Object.assign(q,{x:0,z:0,h:0,vx:0,vz:0,autoOrders:false,hold:true,speed:0,guide:0,path:[],auto:false,fireAtWill:false});
  v.z=81;v.hull*=.4;v.crew=.48;
  if(type==='dawn')defeat(w,v);
  t.x=146;if(type==='regent')Object.assign(t,{x:0,z:-162});
  t.hull*=.51;t.crew=.4;t.spirit=.4;u.port=6;
  if(type==='swift'||type==='gyro'){
   assert.match(checkDevice(w,u),/5\.9 节/);
   assert.equal(u.cool,0);assert.equal(u.score.casts,0);
   Object.assign(u,{hold:false,speed:7,vx:7});
  }
  assert.equal(checkDevice(w,u),'',type);assert.equal(device(w,u),'',type);
  assert.ok(u.cool>0&&u.score.casts===1,type);
  assert.notEqual(device(w,u),'',type);
  step(w,260);
  for(const q of w.ships)assert.ok(Number.isFinite(q.x+q.z+q.hull+q.h),type);
  if(type==='winch')assert.ok(dist(u,t)<100);
  if(type==='dawn')assert.equal(v.disabled,false);
  if(type==='ark'||type==='gull'||type==='dock')assert.ok(v.hull>v.s.hp*.4,type);
 }
});
test('甲板俘获目标，进入战报的是船型，而不是临时实体引用',()=>{
 const w=duel('winch','swift');w.goal='capture';
 const [u,t]=w.ships;t.z=179;t.crew=.29;t.spirit=.3;t.hull*=.49;
 order(w,[u.id],'board',{target:t.id});step(w,201);
 assert.equal(w.outcome.won,true);assert.deepEqual(w.outcome.prizes,['swift']);
});
test('指令回放与 JSON 中途存档都能复现战果',()=>{
 const config=SCENARIOS[0],w=createBattle(config);
 order(w,[1,2],'auto',{value:true});step(w,340);order(w,[2],'skill');
 const other=JSON.parse(JSON.stringify(w));
 step(w,4800);step(other,4800);
 const r=replay(config,w.commands,w.tick);
 assert.deepEqual(w.outcome,other.outcome);assert.deepEqual(w.outcome,r.outcome);
 assert.ok(w.outcome);
});
test('各海战的自动对手均可推进到终局',()=>{
 for(const c of SCENARIOS){
  const w=createBattle(c);
  order(w,active(w,0).filter(t=>!t.protected).map(t=>t.id),'auto',{value:true});
  step(w,Math.ceil(w.limit/STEP));
  assert.ok(w.outcome,c.name);
  assert.ok(w.ships.every(u=>[u.x,u.z,u.h,u.hull,...u.parts].every(Number.isFinite)));
  assert.ok(sum(w.ships,u=>u.score.damage)>200);
 }
});
test('舰体、装配、炮位与高低细节模型保持一致',()=>{
 assert.ok(TYPES.length>=48);
 for(const [i,type] of TYPES.entries()){
  const v=vessel(type,i);v.fit=[i%4,(i+1)%4,(i+2)%4,(i+3)%4];v.skin=i%7;
  const s=stats(v),mounts=gunLayout(s);
  assert.equal(mounts.length,s.guns);assert.ok(mounts.every(m=>Number.isFinite(m.x+m.lateral+m.y)));
  for(const lod of [0,2]){
   const m=makeShip(v,null,lod);assert.ok(m.userData.highest>0,type);assert.ok(m.userData.main.geometry.boundingSphere.radius>2,type);
   m.traverse(o=>{if(o.geometry){assert.ok(o.geometry.attributes.position.array.every(Number.isFinite),type);o.geometry.dispose()}});
  }
 }
});
