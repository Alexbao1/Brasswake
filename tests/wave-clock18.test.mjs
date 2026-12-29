import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {PerspectiveCamera,Vector3,Scene,MeshStandardMaterial} from 'three';
import {SeaState} from '../src/view/seaState.js';
import {VoyageWater,waterOffsets} from '../src/view/voyageWater.js';
import {moveWaterFrame,voyageFrame} from '../src/view/seaFrame.js';
import {WeatherBank} from '../src/view/weatherBank.js';
import {Exhaust} from '../src/view/exhaust.js';
import {wetUniform} from '../src/view/wetDeck.js';
const hook=registerHooks({load(url,ctx,next){return /\.png$/.test(url)?{format:'module',shortCircuit:true,source:'export default ""'}:next(url,ctx)}});
const {SeaView}=await import('../src/view/sea.js');
const {Ocean}=await import('../src/view/ocean.js');
const {DeckWork}=await import('../src/view/launchWork.js');
hook.deregister();
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<=tol,a+' vs '+b);
function rig(){
 const lead={id:1,x:-57000,z:-77555,h:Math.PI/4,speed:13.1};
 const n={time:750,fleet:[lead],anchor:'up'},sea=new SeaState();
 const bank=new WeatherBank(new Scene(),{night:{value:0}});
 const o=Object.assign(Object.create(Ocean.prototype),{
  travel:new VoyageWater(),surface:sea,bank,contact:{locate(){},advance(){}},
  target:{width:640},mesh:{geometry:{userData:{fine:true},index:{count:3},setDrawRange(){}}},
  watch:{},life:{update(){}},paintWash(...a){this.washTime=a.at(-1)},reflect(){},
  u:Object.fromEntries(Object.entries({swell:1.84,time:0,energy:0,rough:0,bedMap:{},onChart:0,inHarbor:0,
   mirrorOn:0,currents:new Float32Array(12),fastSea:0,center:new Vector3(),patchOrigin:new Vector3(),washSize:0}).map(([k,value])=>[k,{value}]))
 });
 let particles;
 const camera=new PerspectiveCamera();camera.position.set(lead.x,15,lead.z);
 const v=Object.assign(Object.create(SeaView.prototype),{ocean:o,wind:-.785,center:new Vector3(lead.x,4,lead.z),
  reefs:[],islands:{children:[],userData:{}},harbor:false,ships:new Map(),picture:{update(){}},material:new MeshStandardMaterial(),
  quality:2,camera,setCamera(){},renderer:{render(){}},effects:{update(t,dt){particles={t,dt}},finish(){}},pitch:.3,distance:230});
 const work=Object.assign(Object.create(DeckWork.prototype),{view:v,root:{},parts:{}});
 function advance(dt,offset=0){
  const from=n.time;
  n.time+=dt;
  const travel=lead.speed*dt;
  lead.x+=travel+offset;
  moveWaterFrame(v,[],offset,0);
  // Simulate a separate sky update. This should never be mistaken for
  // an extra step by a later render or a turn of the paused camera.
  bank.read({kind:'wind',range:-500,bearing:.6,spread:1,time:n.time,wind:-.785,strength:1},'squall');
  const frame=voyageFrame(v,n,from,travel);
  work.update(n,[{}],frame.elapsed);
  const first=sea.motion;
  v.render(frame.elapsed,frame.delta,frame);
  for(const stamp of [first,sea.motion,sea.t,particles.t,o.washTime,wetUniform(v.material).value.z,o.u.time.value,frame.elapsed])near(stamp,n.time);
  near(particles.dt,dt);
  near(bank.rainTime,(n.time%256+256)%256);
  const where=sea.origin;
  assert.deepEqual(o.u.currents.value,waterOffsets(new Float32Array(12),where[0]-sea.offsetX,where[1]-sea.offsetZ,n.time));
  return sea.hull({},lead,48,10,true);
 }
 return {o,n,v,sea,bank,advance};
}
for(const rate of [1,2,4,8])test(rate+' 倍全链 · 甲板先读，船体、雨、湿漆、泡沫和速度线同表，暂停转镜不偷走时间',()=>{
 const {o,n,sea,v,bank,advance}=rig();advance(0);
 for(let i=0;i<60;i++)advance(rate/60);
 near(n.time-750,rate);near(o.travel.distance,13.1*rate);
 const phase=Array.from(sea.phase),noise=o.u.currents.value.slice(),rain=bank.flow.clone();
 v.camera.position.x+=40;
 advance(0);advance(0);
 assert.deepEqual(Array.from(sea.phase),phase);assert.deepEqual(o.u.currents.value,noise);
 assert.ok(bank.flow.equals(rain));near(o.travel.delta,0);near(o.travel.distance,13.1*rate);
});
test('航时相等，尾迹时刻、船身相位和泡沫滚动相等。接报只推进实际走完的时间',()=>{
 const normal=rig(),fast=rig();
 normal.advance(0);fast.advance(0);
 for(let i=0;i<480;i++)normal.advance(1/60);
 for(let i=0;i<60;i++)fast.advance(8/60);
 for(let i=0;i<8;i++)near(normal.sea.phase[i],fast.sea.phase[i]);
 near(normal.o.travel.distance,fast.o.travel.distance);
 near(normal.bank.rainTime,fast.bank.rainTime);
 near(normal.bank.flow.z,fast.bank.flow.z);
 fast.advance(.05);fast.n.report={kind:'sail'};fast.advance(0);
 near(fast.o.travel.distance,8.05*13.1);near(fast.o.travel.elapsed,758.05);
});
test('折叠海里不进入局部速度线，航次重新装载清空上次的光流',()=>{
 const a=rig(),b=rig();a.advance(0);b.advance(0);
 for(let i=0;i<60;i++){
  const p=a.advance(.1),q=b.advance(.1,72);
  near(p.y,q.y,1e-4);near(p.pitch,q.pitch,1e-4);
  near(a.o.travel.distance,b.o.travel.distance);assert.deepEqual(a.o.u.currents.value,b.o.u.currents.value);
 }
 const n={...b.n,time:13};
 const s=voyageFrame(b.v,n,13,0);near(s.elapsed,13);near(s.distance,0);near(s.delta,0);
});
test('迎着阵雨换镜头不会重开雨幕或漏掉切到海图时的漂移',()=>{
 const a=rig(),b=rig();
 a.advance(0);b.advance(0);
 for(let i=0;i<48;i++){
  b.v.camera.position.y=i<40?1300:12;
  a.advance(.175);b.advance(.175);
 }
 assert.ok(a.bank.travel.distanceTo(b.bank.travel)<1e-6);
 near(a.bank.rainTime,b.bank.rainTime);near(a.bank.flow.z,b.bank.flow.z);
});
test('缩距时烟团和泡沫共同平移，空气阻力、寿命和速度不改变',()=>{
 const {v}=rig(),ship={x:0,z:0,trail:[{x:-1,z:2}]},exhaust=new Exhaust();
 const puff={born:0,x:2,z:7,vx:3,age:.2},stack={x:1,z:8,slots:[puff,{}]};
 exhaust.history.set(ship,[stack]);
 v.effects={exhaust,queue:[{...puff}],sparks:[{...puff}]};
 moveWaterFrame(v,[ship],23,-48);
 for(const p of [puff,v.effects.queue[0],v.effects.sparks[0]])assert.deepEqual(p,{born:0,x:25,z:-41,vx:3,age:.2});
 assert.equal(stack.x,24);assert.equal(stack.z,-40);
 assert.deepEqual(ship.trail,[{x:22,z:-46}]);
});
