import assert from 'node:assert/strict';
import test from 'node:test';
import {SeaDepth,detailedSurface,maxDepth} from '../src/view/seaDepth.js';
import {Seabed,BED_SIZE as N,BED_STEP as step} from '../src/view/seaState.js';
import {sounding,shoalHeads} from '../src/game/world/shoalField.js';
import * as T from 'three';
import {registerHooks} from 'node:module';
import {islands,shores} from '../src/game/archipelago.js';
import {windAt} from '../src/game/atlas.js';
const hook=registerHooks({load(url,ctx,next){return /\.png$/.test(url)?{format:'module',shortCircuit:true,source:'export default ""'}:next(url,ctx)}});
const {Ocean}=await import('../src/view/ocean.js');
hook.deregister();
function sea(shadow=2048){
 const scene=new T.Scene(),sun=new T.DirectionalLight();
 sun.castShadow=true;sun.shadow.mapSize.setScalar(shadow);scene.add(sun);
 const doc=globalThis.document,p=T.TextureLoader.prototype,load=p.load,
  f=T.FileLoader.prototype,read=f.loadAsync;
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

function eyes(pitch){
 const camera=new T.PerspectiveCamera(38,1.6,.492,15000);
 camera.position.set(-125+246*Math.cos(pitch)*Math.cos(1.32),2+246*Math.sin(pitch),-94+246*Math.cos(pitch)*Math.sin(1.32));
 camera.lookAt(-125,2,-94);camera.updateMatrixWorld(true);
 return camera;
}
function observe(o,quality,pitch,material=o.mesh.material){
 const renderer={getRenderTarget:()=>quality===0?null:{samples:quality>1?4:0}};
 const key=o.scene.children.find(l=>l.castShadow&&l.isDirectionalLight);
 key.shadow.mapSize.setScalar(quality>1?2048:1024);
 o.mesh.onBeforeRender(renderer,o.scene,eyes(pitch),o.mesh.geometry,material);
}
function nearTexel(bed,x,z){
 const i=Math.floor((x-bed.origin[0])/step),j=Math.floor((z-bed.origin[1])/step);
 return {x:bed.origin[0]+(i+.5)*step,z:bed.origin[1]+(j+.5)*step,idx:i+j*N};
}
const read=(texture,pt)=>maxDepth*(1-texture.image.data[pt.idx]/255);

test('两船下方、栈桥、疏浚区和真实浅礁 · 测深取自操船水深而非遮浪岸架',()=>{
 const bed=new Seabed(),field=new SeaDepth();
 bed.update(islands,-125,-94);
 const image=field.sample(bed);
 assert.equal(image.format,T.RedFormat);assert.equal(image.image.width,N);
 for(const z of [-168,-150,-130,-112,-94,-80,-60,-24]){
  const p=nearTexel(bed,-125,z);
  assert.ok(bed.at(p.x,p.z)>.6);
  assert.equal(sounding(p),null);
  assert.equal(read(image,p),9);
 }
 let shallow=0,deep=0,largest=0;
 for(let z=-730;z<190;z+=8)for(let x=-610;x<320;x+=8){
  const p=nearTexel(bed,x,z),meters=sounding(p)?.depth??9;
  if(meters>0&&meters<8.5)shallow++;
  if(meters===9)deep++;
  largest=Math.max(largest,Math.abs(read(image,p)-meters));
 }
 console.log('White Bay centres, shallow / deep / max error (m)',shallow,deep,largest.toFixed(4));
 assert.ok(shallow>500&&deep>4000);
 assert.ok(largest<=9/510+1e-5);
 const tooth=shoalHeads.find(q=>q.source.port==null).teeth[1];
 bed.update(islands,tooth.x,tooth.z);
 const p=nearTexel(bed,tooth.x,tooth.z);
 assert.ok(sounding(p)?.knuckle);
 assert.ok(Math.abs(read(field.sample(bed),p)-sounding(p).depth)<=9/510);
 field.dispose();
});

test('暂停、整格平移、对角跨格与返回 · 同位置深度稳定，非海图不复用港区',()=>{
 const bed=new Seabed(),f=new SeaDepth(),other=new SeaDepth();
 bed.update(islands,-125,-94);
 const map=f.sample(bed),v=map.version;
 for(let j=0;j<30;j++){
  bed.update(islands,-125+j,-94+j);
  assert.equal(f.sample(bed),map);
 }
 assert.equal(map.version,v);
 for(const [x,z] of [[768,0],[-768,-768],[0,0],[0,-768],[-768,0],[0,0]]){
  bed.update(islands,x,z);
  const reference=new Seabed();reference.update(islands,x,z);
  const expected=other.sample(reference);
  const actual=f.sample(bed);
  assert.equal(actual,map);
  assert.ok(Buffer.from(actual.image.data).equals(Buffer.from(expected.image.data)),x+','+z);
 }
 bed.update([{x:0,z:0,r:129}],0,0);
 assert.equal(f.sample(bed),null);
 bed.update([],0,0);
 assert.equal(f.sample(bed),null);
 f.dispose();other.dispose();
 assert.equal(f.at,null);
});

test('精细、极致与轻量、均衡按既有质量档选择，无宽度阈值与反射状态依赖',()=>{
 const o=sea(1024),u=o.u;
 o.prepare(8.2,{x:-125,z:-94},windAt(1),islands,true);
 for(const q of [0,1,2,3,1,2,0]){
  const high=q>1;
  o.target.setSize(q===1?1024:128,96);
  u.mirrorOn.value=0;
  observe(o,q,1.01);
  const m=o.mesh.material;
  assert.equal(m.defines.CHANNEL_DEPTH===1,high);
  assert.equal(!!u.channelMap.value,high);
  const rev=m.version;
  observe(o,q,1.33);
  assert.equal(m.version,rev);
 }
 assert.equal(detailedSurface({getRenderTarget:()=>null},{mapSize:{x:2048}}),true);
 assert.equal(detailedSurface({getRenderTarget:()=>null},{mapSize:{x:1024}}),false);
});

test('低镜头不建深度图，首航角度往返与港外共用同一潮面，船体与尾迹不动',()=>{
 const o=sea(),u=o.u;
 const state=o.prepare(8.2,{x:-125,z:-94},windAt(1),islands,true);
 const pose=()=>[...state.phase,...state.amp,...Object.values(state.ride({},-125,-89,.5,61,13,0))];
 const before=pose(),wake=u.wakeFrame.value.clone(),mesh=o.mesh.geometry;
 for(const a of [.099,.37]){
  observe(o,2,a);
  assert.equal(u.channelMap.value,null);
 }
 observe(o,2,.62);
 const texture=u.channelMap.value,rev=texture.version;
 const coastal=o.coastalMaterial({},'','');
 assert.equal(coastal.uniforms.channelMap,u.channelMap);
 for(const a of [1.01,1.33,.37,.099,.62,1.33]){
  observe(o,3,a,coastal);
  assert.equal(u.channelMap.value,texture);
  assert.equal(texture.version,rev);
  assert.deepEqual(pose(),before);
  assert.equal(o.mesh.geometry,mesh);
  assert.ok(u.wakeFrame.value.equals(wake));
 }
 coastal.dispose();
 observe(o,1,1.01);
 assert.equal(u.channelMap.value,null);
});
