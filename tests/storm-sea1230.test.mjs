import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as T from 'three';
import {xy} from '../src/math.js';
import {islands} from '../src/game/archipelago.js';
import {windAt} from '../src/game/atlas.js';
import {fronts,movingFront,seaWind,waterWeather} from '../src/game/weather.js';
import {HULLS} from '../src/game/hulls.js';
import {SeaState,deckRise} from '../src/view/seaState.js';
import {stormExposure} from '../src/view/stormSwell.js';
import {clearCrest} from '../src/ui/seaCamera.js';

const hooks=registerHooks({load(url,context,next){
 return /\.png$/.test(url)?{format:'module',shortCircuit:true,source:'export default ""'}:next(url,context);
}});
const {Ocean}=await import('../src/view/ocean.js');
hooks.deregister();

const wind=windAt(1),open={x:1186,z:552},berth={x:-125,z:-94};
const rms=a=>Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length);
function field(t,p=open,power=1,docked=false,s=new SeaState()){
 s.windLoad=power;
 s.update(t,wind,.84+power,p.x,p.z,islands,docked);
 return s;
}

test('成组涌浪 · 日间外海连续十分钟，以上穿静水面分开整列，内港不受增幅',()=>{
 function series(p,power,docked){
  const s=new SeaState(),levels=[],heights=[];
  let lo=Infinity,hi=-Infinity,found=false;
  for(let i=0;i<4800;i++){
   field(i/8,p,power,docked,s);
   const y=s.height(p.x,p.z);
   if(y>=0&&levels.at(-1)<0){
    if(found)heights.push(hi-lo);
    lo=hi=y;found=true;
   }
   lo=Math.min(lo,y);hi=Math.max(hi,y);levels.push(y);
  }
  heights.sort((a,b)=>a-b);
  return {median:heights[heights.length>>1],rms:rms(levels),count:heights.length};
 }
 const squall=series(open,1,false),fair=series(open,0,false),dock=series(berth,1,true);
 assert.ok(squall.count>65&&squall.median>5&&squall.median<7);
 assert.ok(squall.rms>2.25&&squall.rms<2.65&&squall.median>fair.median*2.7);
 assert.ok(dock.rms<.19&&dock.median<.46);
 assert.equal(stormExposure(0,true,1),0);assert.equal(stormExposure(.89,false,1),0);
 assert.equal(stormExposure(0,false,0),0);
 // Two independent metres / radians samples from the accepted calm and basin.
 const s=field(26,open,0),a=field(26,berth,1,true);
 assert.ok(Math.abs(s.height(open.x,open.z)+.0920428733)<1e-7);
 assert.ok(Math.abs(a.height(berth.x,berth.z)+.1399347086)<1e-7);
});

function sail(hz,hull=HULLS.freight,h=1.777,span=64){
 const {beam:B,length:L}=hull,s=new SeaState(),speed=7.15,base=movingFront(fronts[11],1,780);
 const y=[],angles=[],rate=[],pitch=[],bow=[],sides=[];
 for(let i=0;i<=span*hz;i++){
  const t=764+i/hz,p=xy(base,(t-780)*speed,0,h),c=xy(p,-5,0,h);
  const weather=waterWeather(p,t,1,null,true);
  assert.equal(weather.zone?.kind,'wind');
  const w=seaWind(1,t,weather.pressure);
  s.windLoad=weather.bank.strength**2;
  s.update(t,w,.84+s.windLoad,c.x,c.z,islands,false);
  const v=s.hull({},{...p,h,speed,canvas:.67},L,B,true);
  const crest=r=>{
   const q=xy(p,.425*L,r,h);
   return s.height(q.x,q.z)-deckRise(v,.425*L,r);
  };
  y.push(v.y);pitch.push(v.pitch);
  if(i)rate.push((v.roll-angles[i-1])*hz);
  angles.push(v.roll);bow.push(crest(0));sides.push(Math.max(crest(.29*B),crest(-.29*B)));
 }
 return {drive:rms(y),roll:rms(angles),high:Math.max(...angles.map(Math.abs)),rate:rms(rate),pitch:rms(pitch),
  bow:Math.max(...bow),side:Math.max(...sides),above:sides.filter(v=>v>hull.deck).length/hz};
}
test('一号航日 · 驮鲸穿过实际风暴中心，短时冲过一侧舷，船首、两舷保留高度差',()=>{
 const q=sail(24);
 assert.ok(q.drive>1.77&&q.drive<2.15&&q.bow>3.8&&q.side>HULLS.freight.deck+.6);
 assert.ok(q.above>.15&&q.above<2&&q.rate<.15);
 const fast=sail(60);
 for(const k of ['drive','roll','rate','pitch'])assert.ok(Math.abs(fast[k]-q[k])<.003,k);
 assert.ok(Math.abs(q.bow-fast.bow)<.06&&Math.abs(q.side-fast.side)<.06);
});
test('实船压浪 · 小艇、雨燕和执政官仍区分载体大小，不按浪峰强行翻转',()=>{
 const tender=sail(24,{length:9,beam:3,deck:1}),small=sail(24,HULLS.swift),large=sail(24,HULLS.regent);
 assert.ok(tender.drive>small.drive&&small.drive>large.drive);
 assert.ok(tender.pitch>small.pitch&&small.pitch>large.pitch);
 assert.ok(tender.rate<.29&&small.rate<.18&&large.rate<.105);
 for(const v of [tender,small,large])assert.ok(v.high<.19&&v.roll<.14);
});
test('入云及出云 · 不重置相位，不突然降浪，暂停、位移与近岸接缝连续',()=>{
 const s=field(0,open,0);let last=s.height(open.x,open.z);
 for(let k=1;k<=960;k++){
  const t=k/60,load=k<=480?1:0;
  field(t,open,load,false,s);
  const y=s.height(open.x,open.z);
  if(k===1)assert.ok(s.rough>0&&s.rough<.02);
  if(k===480)assert.ok(s.rough>.995);
  assert.ok(Math.abs(y-last)<.19);last=y;
 }
 assert.ok(s.rough<.002);
 field(432.25,open,1,false,s);
 const h=s.height(open.x,open.z);
 for(let i=0;i<120;i++)s.update(432.25,wind+i*.017,1.84,open.x,open.z,islands,false);
 assert.equal(s.height(open.x,open.z),h);
 const fresh=field(432.25);
 for(const r of [240,784]){
  const x=open.x+r,z=open.z;
  assert.ok(Math.abs(fresh.height(x+.0001,z)-fresh.height(x-.0001,z))<.00035);
 }
 const local=field(112);
 const y=local.height(open.x+16,open.z+4);
 local.update(112,wind,1.84,open.x-28,open.z+10,islands,false);
 assert.ok(Math.abs(local.height(open.x+16,open.z+4)-y)<.00004);
});
test('低机位 · 高浪能截断近水视线，眼位仍在实浪上方',()=>{
 const s=new SeaState(),d=115,pitch=-.055,center={...open,y:4},yaw=-.65;
 const v={distance:d,pitch,center,yaw,ocean:{surface:s}};
 const point=m=>xy(open,m,0,yaw),eye=point(d*Math.cos(pitch));
 let covered=0,clear=0;
 for(let i=0;i<360;i++){
  field(411+i/12,open,1,false,s);clearCrest(v,1,1/12);
  const z=center.y+d*Math.sin(pitch);
  assert.ok(z>s.height(eye.x,eye.z)+1.5);
  const a=s.height(open.x,open.z);
  let block=false;
  for(let k=5;k<110;k++){
   const q=point(k);
   if(s.height(q.x,q.z)>a+.85+(z-a-.85)*k/(d*Math.cos(pitch)))block=true;
  }
  if(block)covered++;else clear++;
 }
 assert.ok(covered>30&&clear>12);
});

function ocean(){
 const scene=new T.Scene(),sun=new T.DirectionalLight();
 sun.castShadow=true;sun.shadow.mapSize.setScalar(1024);scene.add(sun);
 const doc=globalThis.document,p=T.TextureLoader.prototype,load=p.load,f=T.FileLoader.prototype,read=f.loadAsync;
 try{
  globalThis.document={createElement:()=>({getContext:()=>({})})};
  p.load=(name,done)=>{done();return new T.Texture()};
  f.loadAsync=async()=>({stars:[]});
  return new Ocean(scene,new T.Texture());
 }finally{
  if(doc)globalThis.document=doc;else delete globalThis.document;
  p.load=load;f.loadAsync=read;
 }
}
test('浪上飞沫 · 只在高档开阔风暴启用，复用一次绘制，暂停不续播，退区无残留',()=>{
 const o=ocean(),eye=new T.PerspectiveCamera(38,1.6,.18,15000);
 const c=new T.Vector3(open.x,3,open.z),light=new T.Vector3(.77,.38,.48).normalize();
 eye.position.set(open.x+85,17,open.z);eye.lookAt(c);eye.updateMatrixWorld(true);
 o.paintWash=()=>{};
 function turn(t,rough=true,harbor=false){
  o.sailingLight(light,.39,false,rough?'squall':'fair',rough?{kind:'wind',range:-2121,spread:2,bearing:.48,strength:1,time:t,wind}:null);
  o.prepare(t,c,wind,islands,harbor);
  o.update(t,c,eye,new Map(),islands,harbor);
 }
 turn(52);
 assert.equal(o.spindrift,undefined);
 o.waterShadow.mapSize.setScalar(2048);turn(52);
 const mist=o.spindrift,clock=()=>mist.material.uniforms.driftOrigin.value.z;
 assert.ok(mist.visible&&mist.parent===o.mesh&&mist.material.depthTest&&!mist.material.depthWrite);
 assert.equal(mist.geometry.instanceCount,4096);
 assert.equal(clock(),52);
 assert.equal(mist.material.uniforms.wash,o.u.wash);
 const h=o.surface.height(open.x,open.z);
 for(let j=0;j<16;j++){c.x+=.5;turn(52)}
 assert.equal(clock(),52);assert.equal(o.surface.height(open.x,open.z),h);
 o.bank.reducedMotion=true;turn(52);assert.equal(mist.visible,false);
 o.bank.reducedMotion=false;turn(52);assert.equal(mist.visible,true);
 o.waterShadow.mapSize.setScalar(1024);turn(52);assert.equal(mist.visible,false);
 o.waterShadow.mapSize.setScalar(4096);turn(52);assert.equal(mist.visible,true);
 turn(53,true,true);assert.equal(mist.visible,false);
 turn(63,false);assert.equal(mist.visible,false);
 turn(75);assert.equal(mist.visible,true);
 assert.equal(o.spindrift,mist);assert.equal(o.mesh.children.filter(q=>q===mist).length,1);
});
