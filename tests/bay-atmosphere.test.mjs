import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as T from 'three';
import {watchSky} from '../src/game/almanac.js';
import {ShoreLighting} from '../src/view/shoreLighting.js';
import {Finish} from '../src/view/finish.js';
import {WeatherBank} from '../src/view/weatherBank.js';
import {SeaState} from '../src/view/seaState.js';
import {createBayAtmosphere} from '../src/view/bayAtmosphere/index.js';
import {rippleFrame} from '../src/view/bayAtmosphere/water.js';

const hook=registerHooks({load(url,ctx,next){
 return /\.png$/.test(url)?{format:'module',shortCircuit:true,source:'export default ""'}:next(url,ctx);
}});
const {SeaView}=await import('../src/view/sea.js');
const {Ocean}=await import('../src/view/ocean.js');
hook.deregister();

const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,a+' / '+b);
const V=T.Vector3;
function rig(quality=2,harbor=true){
 const scene=new T.Scene(),sun=new T.DirectionalLight();
 scene.fog=new T.FogExp2(0xcabcae,.0008);
 const sh=sun.shadow;sh.mapSize.setScalar(2048);sh.camera.near=.2;sh.camera.far=1800;
 sh.map=new T.WebGLRenderTarget(2048,2048);
 const renderer={shadowMap:{autoUpdate:true,enabled:quality>0},capabilities:{maxTextureSize:16384},getPixelRatio:()=>1,
  target:null,clear(){},getRenderTarget(){return this.target},setRenderTarget(t){this.target=t},
  getClearAlpha(){return 1},getClearColor(c){return c.set(0x163341)},setClearColor(){},calls:[],
  render(obj,cam){this.calls.push({obj,cam,target:this.target})}};
 const data={time:0,fastSea:0,night:0,lunar:0,lensFilter:0,directGain:1,cloud:0,swell:0,
  sunDir:new V(),sunColor:new T.Color(),tint:new V(),fogColor:new T.Color(),deep:new V(),fogK:0,
  mirrorOn:1,mirrorTex:null,mirrorMatrix:new T.Matrix4(),wakeSheet:new T.Texture(),
  currents:new Float32Array(12),center:new T.Vector2(),patchOrigin:new T.Vector2(),washSize:0,
  onChart:0,inHarbor:0,energy:0,rough:0,bedMap:new T.Texture()};
 const u=Object.fromEntries(Object.entries(data).map(([k,value])=>[k,{value}]));
 const water=new T.ShaderMaterial({uniforms:u}),mesh=new T.Mesh(new T.BufferGeometry(),water);
 mesh.geometry.userData.fine=true;
 mesh.geometry.setIndex([0,1,2]);mesh.geometry.userData.rings=[{end:3,r:1},{end:3,r:1e5}];
 const o=Object.assign(Object.create(Ocean.prototype),{
  scene,u,mesh,bank:new WeatherBank(scene,u),surface:new SeaState(),dome:new T.Group(),stars:new T.Group(),
  daylight:{sky:new T.Color()},target:new T.WebGLRenderTarget(704,396,{type:T.HalfFloatType}),
  mirrorCamera:new T.PerspectiveCamera(),contact:{advance(){},locate(){}},life:{update(){}},
  paintWash(ships,reefs,size,center,t){this.lastWashTime=t}
 });
 scene.add(o.mesh,o.dome,o.stars);
 const v=Object.assign(Object.create(SeaView.prototype),{
  width:1280,height:720,quality,scene,sun,renderer,harbor,ocean:o,sunDir:new V(),islands:new T.Group(),
  finish:quality?new Finish(quality):null,hemi:new T.HemisphereLight(0xc5ddec,0x9e9883,1.61),
  fill:new T.DirectionalLight(0xffdecb,.66),bounce:new T.DirectionalLight(0x77e6ff,.429),
  camera:new T.PerspectiveCamera(38,16/9,.18,15000),center:new V(-122.0334,12.2751,-91.5032),
  yaw:1.30,pitch:.371,distance:184.98176,shoreLighting:new ShoreLighting(new T.Texture()),
  material:new T.MeshStandardMaterial(),ships:new Map(),picture:{},wind:-2.74,reefs:[]
 });
 v.finish?.resize(v.width,v.height);
 v.sailingSky(watchSky(25,v.center),'');
 v.setCamera();
 return v;
}
function snapshot(v){
 const {hemi,sun,fill,bounce,scene,ocean:o}=v,s=sun.shadow,c=s.camera;
 return {
  light:[sun,hemi,fill,bounce].map(l=>[l.intensity,l.color.toArray(),l.position.toArray()]),
  ground:hemi.groundColor.toArray(),ambient:scene.environmentIntensity,
  fog:[scene.fog.color.toArray(),scene.fog.density,o.u.fogColor.value.toArray(),o.u.fogK.value],
  sun:[v.sunDir.toArray(),o.u.sunDir.value.toArray(),o.u.directGain.value],
  shadow:[s.map?.texture.id,s.mapSize.toArray(),s.matrix.toArray(),s.bias,s.normalBias,
   c.left,c.bottom,c.right,c.top,c.near,c.far,c.projectionMatrix.toArray()],
  camera:[v.camera.position.toArray(),v.camera.projectionMatrix.toArray()],
  target:o.target.texture.id,material:o.mesh.material.id
 };
}
function shade(m){
 const s={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}};
 m.onBeforeCompile(s,{});
 return s;
}

for(const quality of [2,3])test('07:34 · '+quality+' 档沿用钟面和日向，按港景标定光源，恢复后重进无漂移',()=>{
 const v=rig(quality),a=createBayAtmosphere(v),before=snapshot(v),o=v.ocean,base=o.mesh.material;
 const skin=v.material,sh=v.sun.shadow,oldSh=sh.map;
 a.update(1);
 const lit=snapshot(v),surface=o.bayWater,layer=v.finish.bayContacts,detail=v.shoreLighting.material;
 assert.deepEqual(lit.sun,before.sun);assert.deepEqual(lit.camera,before.camera);
 near(v.sun.intensity,4.72);near(v.hemi.intensity,1.37);near(v.fill.intensity,1.09);near(v.bounce.intensity,.284);
 near(v.scene.environmentIntensity,.35);near(v.scene.fog.density,.000533);near(o.u.fogK.value,.000533);
 assert.equal(v.sun.color.getHex(),0xffdeb0);assert.equal(v.scene.fog.color.getHex(),0xa7c4d5);
 assert.deepEqual([sh.camera.left,sh.camera.right,sh.camera.near,sh.camera.far],[-179,179,50,1340]);
 assert.deepEqual(sh.mapSize.toArray(),[4096,4096]);
 assert.deepEqual([surface.target.width,surface.target.height],[1152,648]);
 assert.equal(surface.target.texture.type,o.target.texture.type);
 assert.equal(surface.material.uniforms.wakeSheet,o.u.wakeSheet);
 assert.equal(surface.material.uniforms.time,o.u.time);
 assert.equal(surface.material.uniforms.bayWeight.value,1);
 assert.equal(surface.material.uniforms.baySlope.value.image.data.length,256*256*4);
 assert.equal(surface.target.depthTexture.type,T.UnsignedIntType);
 assert.equal(v.material,skin);
 assert.equal(layer.target.texture.format,T.RedFormat);
 const generated=sh.map=new T.WebGLRenderTarget(4096,4096);
 const own=[generated,surface.target,surface.material,surface.material.uniforms.baySlope.value,
  layer.target,layer.sample.material,layer.resolve.material,detail];
 let freed=0;
 for(const m of own)m.addEventListener('dispose',()=>freed++);
 sh.matrix.makeTranslation(20,33,12);
 for(let i=0;i<45;i++){
  a.restore();a.restore();assert.deepEqual(snapshot(v),before);assert.equal(sh.map,oldSh);
  assert.equal(o.mesh.material,base);assert.ok(!v.finish.bayContacts&&!o.bayWater);
  a.update(1);
  assert.equal(o.bayWater,surface);assert.equal(v.finish.bayContacts,layer);
  assert.equal(sh.map,generated);assert.equal(sh.matrix.elements[12],20);assert.equal(freed,0);
 }
 a.update(.5);near(v.sun.intensity,(4.72+before.light[0][0])*.5);
 near(v.scene.fog.density,(.000533+before.fog[1])*.5);
 a.update(.5);near(v.sun.intensity,(4.72+before.light[0][0])*.5);
 a.update(0);assert.deepEqual(snapshot(v),before);
 a.dispose();a.dispose();a.update(1);
 assert.deepEqual(snapshot(v),before);assert.equal(freed,own.length);
});

test('低两档、战场、未入湾时保持原材质和目标，无独立镜面或后期',()=>{
 for(const quality of [0,1,2,3]){
  const v=rig(quality,false),before=snapshot(v),skin=v.shoreLighting.material,a=createBayAtmosphere(v);
  for(const w of [NaN,-1,0,Infinity,...(quality<2?[1]:[])]){
   a.update(w);assert.deepEqual(snapshot(v),before);
   assert.equal(v.shoreLighting.material,skin);assert.ok(!v.ocean.bayWater&&!v.finish?.bayContacts);
  }
  v.picture.w={};a.update(1);assert.deepEqual(snapshot(v),before);
  assert.equal(v.shoreLighting.material,skin);a.dispose();
 }
});

test('月光、雾雨、地平线过渡保持原光照，不将厚云下的日照恢复为晴天',()=>{
 const v=rig(2,false),a=createBayAtmosphere(v);
 for(const mode of ['moon','squall','mist']){
  v.setWeather(mode);v.setCamera();const before=snapshot(v);
  a.update(1);assert.deepEqual(snapshot(v),before);assert.ok(!v.finish.bayContacts);
  a.restore();
 }
 for(const front of ['wind','fog']){
  const bank={kind:front,range:-100,strength:1,time:25,wind:0,spread:1.5,bearing:-.4};
  v.sailingSky(watchSky(25),front,bank);v.setCamera();const old=snapshot(v);
  a.update(1);assert.deepEqual(snapshot(v),old);assert.equal(v.ocean.bank.depth,1);a.restore();
 }
 let k=0;
 for(const t of [-1400,-580,-562.5,-530,-365,-185,25]){
  v.sailingSky(watchSky(t),'');v.setCamera();const before=snapshot(v);
  a.update(1);
  const gain=v.ocean.bayWater?.material.uniforms.bayWeight.value??0;
  if(t<-500)assert.equal(gain,0);
  if(t===-365)assert.ok(gain>0&&gain<1);
  assert.ok(gain>=k);k=gain;assert.deepEqual(snapshot(v).sun,before.sun);
  a.restore();assert.deepEqual(snapshot(v),before);
 }
 near(k,1);
 v.sailingSky({...watchSky(25),depth:5},'');v.setCamera();a.update(1);
 assert.ok(v.sun.intensity<3);assert.ok(v.ocean.u.directGain.value<.2);a.dispose();
});

test('夜雾入港后延迟补齐三批岸材，白天和尺寸重建共享专材所取的权重',()=>{
 const v=rig(),light=v.shoreLighting,original=light.material;
 const root=new T.Group(),town=new T.Group(),pier=new T.Group();
 root.name='Harbour 0';town.name='Town';pier.name='Inner basin';
 v.islands.add(root);root.add(town,pier);
 v.setWeather('mist');v.setCamera();
 const a=createBayAtmosphere(v);
 a.update(1);
 const variant=light.material,derived=shade(variant);
 assert.notEqual(variant,original);
 assert.equal(derived.uniforms.bayShore.value,1);assert.equal(derived.uniforms.baySunlight.value,0);
 assert.equal(derived.uniforms.roofWindow.value,light.window);
 for(const token of ['directLight.color*=coastSun;','#include <alphamap_fragment>','#include <opaque_fragment>',
  'float fissure','float salty','float strake','float enamel'])assert.ok(derived.fragmentShader.includes(token));
 const add=(parent,m)=>parent.add(new T.Mesh(new T.BufferGeometry(),m));
 add(town,v.material);add(town,original);a.update(.6);
 assert.ok(town.children.every(m=>m.material===variant));near(derived.uniforms.bayShore.value,.6);
 const custom=new T.MeshStandardMaterial();add(pier,original);add(pier,custom);
 a.update(1);assert.equal(pier.children[0].material,variant);
 a.restore();v.sailingSky(watchSky(25),'');v.setCamera();a.update(1);
 assert.equal(derived.uniforms.baySunlight.value,1);
 a.dispose();assert.equal(derived.uniforms.bayShore.value,0);
 assert.equal(light.material,original);assert.equal(pier.children[0].material,original);
 assert.equal(town.children[0].material,v.material);assert.equal(town.children[1].material,original);
 v.width=1440;v.height=900;v.finish.resize(1440,900);
 const b=createBayAtmosphere(v);b.update(.75);
 assert.equal(variant,light.material);near(derived.uniforms.baySunlight.value,.75);
 assert.equal(v.finish.bayContacts.target.width,1440);assert.equal(v.ocean.bayWater.target.height,810);
 assert.equal(pier.children[1].material,custom);b.dispose();
 assert.doesNotMatch(shade(original).fragmentShader,/bayShore/);
});

test('实景斜裁面深度反投影到水线，镜像不带天空；反射退出和异常均还原',()=>{
 const v=rig(3),o=v.ocean,r=v.renderer,base=o.target;
 const a=createBayAtmosphere(v);a.update(1);
 const coast=o.bayWater,u=coast.material.uniforms;
 const behind=new T.WebGLRenderTarget(11,11);
 r.setRenderTarget(behind);
 r.render=(scene,camera)=>{
  assert.ok(!o.mesh.visible&&!o.dome.visible);assert.equal(camera,o.mirrorCamera);
  assert.equal(r.target,coast.target);assert.equal(r.shadowMap.autoUpdate,false);
 };
 o.reflect(r,v.camera);
 assert.equal(r.target,behind);assert.equal(o.target,base);
 assert.equal(u.mirrorTex.value,coast.target.texture);assert.equal(u.bayMirrorDepth.value,coast.target.depthTexture);
 assert.equal(o.u.mirrorTex.value,null);
 for(const y of [.07,.6,1.2,12,40]){
  const p=new V(-91,y,-96),ndc=p.clone().project(o.mirrorCamera);
  assert.ok(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1&&Math.abs(ndc.z)<1);
  ndc.z=Math.round((ndc.z*.5+.5)*16777215)*2/16777215-1;
  near(ndc.applyMatrix4(u.bayMirrorInverse.value).y,y,.00015);
 }
 coast.material.onBeforeRender();assert.equal(u.bayShadowOn.value,0);
 v.sun.shadow.map=new T.WebGLRenderTarget(4096,4096);
 coast.material.onBeforeRender();assert.equal(u.baySunMap.value,v.sun.shadow.map.texture);
 assert.equal(u.bayShadowOn.value,1);assert.equal(u.bayShadowProj.value,v.sun.shadow.matrix);
 r.render=()=>{throw new Error('injected')};
 o.u.mirrorOn.value=0;o.reflect(r,v.camera);o.u.mirrorOn.value=1;
 assert.throws(()=>o.reflect(r,v.camera),/injected/);
 assert.equal(o.target,base);assert.equal(r.target,behind);assert.equal(r.shadowMap.autoUpdate,true);
 assert.ok(o.mesh.visible&&o.dome.visible);a.dispose();
});

test('软接触只在 HDR 完成后采样，焦距跟镜头走，零权重和无 HDR 仍可绘制',()=>{
 const v=rig(3),r=v.renderer,f=v.finish,a=createBayAtmosphere(v);
 a.update(1);
 const {target,sample,resolve}=f.bayContacts,u=sample.material.uniforms;
 f.draw(v);
 assert.equal(r.calls.length,7);
 assert.equal(r.calls.at(-2).obj,sample);assert.equal(r.calls.at(-2).target,target);
 assert.equal(r.calls.at(-1).obj,resolve);assert.equal(r.calls.at(-1).target,null);
 assert.equal(u.zMap.value,f.hdr.depthTexture);assert.equal(resolve.material.uniforms.mainMap.value,f.hdr.texture);
 near(u.pixelSpan.value,2*Math.tan(19*Math.PI/180)/720);
 v.camera.fov=72;v.camera.updateProjectionMatrix();f.draw(v);
 near(u.pixelSpan.value,2*Math.tan(36*Math.PI/180)/720);
 r.calls.length=0;a.update(0);f.draw(v);
 assert.equal(r.calls.length,6);assert.equal(r.calls.at(-1).obj,f.composite.quad);
 assert.ok(!f.composite.quad.material.defines.WHITE_BAY);
 a.dispose();v.finish=null;r.capabilities.maxTextureSize=2048;
 const b=createBayAtmosphere(v);b.update(1);
 assert.equal(v.sun.shadow.mapSize.x,2048);assert.ok(v.ocean.bayWater);b.dispose();
});

test('停表、转镜、重定位与高倍推进 · 细浪和尾迹同表，航姿和浪高不变',()=>{
 const v=rig(2,false),o=v.ocean,a=createBayAtmosphere(v);
 const t=32;v.surfaceAt(t);o.travel={owner:{},stamp:t,elapsed:1738.125,blur:.79};
 const height=o.surface.height(0,0),wake=o.u.wakeSheet;
 a.update(1);
 const u=o.bayWater.material.uniforms,expected=new Float32Array(6);
 function draw(){o.update(t,v.center,v.camera,v.ships,v.reefs,false)}
 draw();
 const phase=rippleFrame(expected,o.travel.elapsed,o.surface);
 assert.deepEqual(u.bayUV.value,expected);near(phase,u.bayPhase.value);
 near(o.lastWashTime,o.travel.elapsed);assert.equal(u.wakeSheet,wake);
 near(o.surface.height(0,0),height);
 v.yaw-=1.7;v.setCamera();draw();assert.deepEqual(u.bayUV.value,expected);
 o.surface.shiftFrame(64,-32);draw();
 for(let i=0;i<6;i++)near(u.bayUV.value[i],expected[i],.000005);
 near(u.bayPhase.value,phase,.00008);
 o.travel.elapsed+=.73;draw();assert.notDeepEqual(u.bayUV.value,expected);
 assert.equal(u.fastSea.value,.79);assert.equal(u.wakeSheet,wake);a.dispose();
});
