import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createStarOptics} from '../src/view/starOptics/index.js';
import {aim,clearRadius,direction,field,guard,horizonDip,levelPlane,projectCore} from '../src/view/starOptics/rays.js';
import {tissue} from '../src/view/starOptics/retina.js';
import {pupilSpan} from '../src/view/starOptics/pupil.js';

const D=Math.PI/180,H=35+8/60,Q=59+52/60+44/3600;
const base={mode:'sight',mount:1,pitch:0,roll:0,yaw:0,alt:H,starH:H,ring:Q,thread:0,
 clock:49200,t:1,light:1,fog:0,visible:true,film:0,zoom:1};
function scene(quality=2){
 const camera=new T.PerspectiveCamera(54,16/9,.085,15000);
 camera.position.set(-200,7.4,86);camera.updateMatrixWorld(true);
 const scene=new T.Scene(),water=new T.Mesh(),map=new T.Texture();
 const hook=()=>{throw Error('主场景不得为附加光路重选海床')};
 water.onBeforeRender=hook;
 water.geometry.userData.rings=[{r:14600}];
 const sky={cloud:{value:.25},heightPixels:{value:909},fogK:{value:.00042},seaNoise:{value:map},
  vapour:{value:new T.Data3DTexture()},driftSky:{value:new T.Vector4(.7,.3,0,0)},stormCentre:{value:new T.Vector4(0,0,1,0)}};
 const target={outside:true},writes=[],captures=[],frames=[];
 const state={target,face:2,level:3,scissor:true,rect:[5,11,801,420],viewport:[30,12,941,539],
  w:1440,h:900,reads:0,value:255};
 const renderer={autoClear:false,shadowMap:{autoUpdate:true,needsUpdate:true},
  getDrawingBufferSize:s=>s.set(state.w,state.h),getPixelRatio:()=>1.25,
  getRenderTarget:()=>state.target,getActiveCubeFace:()=>state.face,getActiveMipmapLevel:()=>state.level,
  getViewport:t=>t.fromArray(state.viewport),getScissor:t=>t.fromArray(state.rect),getScissorTest:()=>state.scissor,
  setViewport:(...a)=>{state.viewport=a.length===1?a[0].toArray():a},
  setScissor:v=>{state.rect=v.toArray()},setScissorTest:v=>{state.scissor=v},
  setRenderTarget(t,face=0,level=0){state.target=t;state.face=face;state.level=level},
  copyFramebufferToTexture(texture){assert.equal(state.target,null);captures.push(texture)},
  readRenderTargetPixels(t,x,y,w,h,data){
   assert.deepEqual([t.width,t.height,x,y,w,h],[1,1,0,0,1,1]);state.reads++;
   data[0]=state.value;
  },
  render(src,c){
   if(src===scene){
    assert.equal(renderer.shadowMap.autoUpdate,false);
    assert.equal(renderer.shadowMap.needsUpdate,false);
    assert.equal(scene.matrixWorldAutoUpdate,false);
    if(water.visible)water.onBeforeRender();
    sky.heightPixels.value=883;
    const pass=state.target.depthTexture?'mirror':'direct';
    writes.push({pass,camera:c.clone(),target:state.target,fog:sky.fogK.value,water:water.visible,
     clip:state.target.scissorTest?state.target.scissor.toArray():null});
    if(pass===state.fail)throw Error('光路失效');
   }else if(state.target?.width===1){
    if(state.fail==='cell')throw Error('光路失效');
    state.cell=src;state.meter=state.target;
   }else{
    assert.equal(renderer.autoClear,false);assert.equal(state.target,null);
    assert.deepEqual(state.viewport,[0,0,state.w/1.25,state.h/1.25]);
    assert.equal(state.scissor,false);
    if(state.fail==='finish')throw Error('光路失效');
    frames.push(src);
   }
  }
 };
 function restored(){
  assert.equal(camera.fov,54);
  assert.deepEqual(camera.position.toArray(),[-200,7.4,86]);
  assert.equal(camera.rotation.x,0);
  assert.equal(scene.matrixWorldAutoUpdate,true);
  assert.equal(water.onBeforeRender,hook);assert.equal(water.visible,true);
  assert.equal(sky.heightPixels.value,909);assert.equal(sky.fogK.value,.00042);
  assert.equal(state.target,target);assert.equal(state.face,2);assert.equal(state.level,3);
  assert.deepEqual(state.rect,[5,11,801,420]);assert.deepEqual(state.viewport,[30,12,941,539]);
  assert.equal(state.scissor,true);assert.equal(renderer.autoClear,false);
  assert.deepEqual(renderer.shadowMap,{autoUpdate:true,needsUpdate:true});
 }
 const view={quality,renderer,camera,scene,finish:quality>0?{}:null,ocean:{mesh:water,u:sky}};
 const optics=createStarOptics(view);
 const draw=(q={})=>{optics.draw(Object.freeze({...base,...q}));restored();return frames.at(-1)?.material.uniforms};
 return {optics,view,camera,sky,draw,restored,frames,captures,writes,state};
}
function near(a,b,eps=1e-8){assert.ok(Math.abs(a-b)<eps,a+' vs '+b)}
// Comparing raw Euler components fails at the wrap (e.g. -358° == 2°).
function bearing(camera,yaw,pitch,roll){
 const expected=new T.Quaternion().setFromEuler(new T.Euler(pitch,-yaw*D,roll*D,'YXZ'));
 for(const v of [new T.Vector3(0,0,-1),new T.Vector3(0,1,0)]){
  near(v.clone().applyQuaternion(camera.quaternion).distanceTo(v.applyQuaternion(expected)),0);
 }
}

test('海平镜按真方位、实际眼高与净孔换算，镜外与图中无自动吸附',()=>{
 const {camera,view}=scene();
 near(horizonDip(view),Math.atan2(7.4,14600));
 near(clearRadius(1440,900),346.5);near(clearRadius(600,1100),242.4);
 for(const zoom of [1,4,16]){
  const q={...base,zoom};
  near(field(q),Math.tan(12*D/zoom));
  const direct=aim(new T.PerspectiveCamera(),camera,q,field(q),false,horizonDip(view));
  near(direct.rotation.x,-horizonDip(view));
  assert.deepEqual(direct.position.toArray(),camera.position.toArray());
 }
});

test('棱镜只改变直视路，装膜仍能比海平面，换港不改变指标与星高',()=>{
 const {optics,draw,writes}=scene();
 const ray=[],path=[];
 for(const prism of [0,90,180,270,360]){
  const yaw=358,roll=-2.5,pitch=.15,start=writes.length;
  const u=draw({yaw,roll,pitch,prism,film:1,zoom:1});
  const routes=writes.slice(start),forward=routes.at(-1);
  assert.equal(forward.pass,'mirror');bearing(forward.camera,yaw,D*(H+pitch),roll);
  ray.push(u.core.value.toArray());path.push(forward.camera.projectionMatrix.toArray());
  if(prism%360){
   assert.equal(routes.length,2);
   const glass=routes[0].camera;
   bearing(glass,yaw+prism,pitch*D-Math.atan2(7.4,14600),roll);
   assert.deepEqual(glass.projectionMatrix.toArray(),path[0]);
  }else assert.equal(routes.length,1);
 }
 for(let i=1;i<ray.length;i++){
  assert.deepEqual(ray[0],ray[i]);assert.deepEqual(path[0],path[i]);
 }
 optics.dispose();
});

test('叠像 · 两个物镜同时覆盖中带，装膜全幅显环，拆膜缩回，渲染目标不重建',()=>{
 for(const tier of [0,1,2,3]){
  const {draw,optics,writes,state,captures}=scene(tier);
  let a,b;
  for(const film of [0,.0001,.25,.75,1,.5,0]){
   const u=draw({film,zoom:16,prism:180,yaw:.04732817638154074,alt:35-2/3600,starH:34.99957258774278});
   const [left,right]=writes.slice(-2);
   a??=left.target;b??=right.target;
   assert.equal(left.target,a);assert.equal(right.target,b);
   const w=a.width,span=pupilSpan(w);
   assert.ok(span>w*.65&&span<w*.71);
   assert.deepEqual(left.clip,[0,0,span,w]);
   assert.deepEqual(right.clip,film===0?[w-span,0,span,w]:null);
   near(u.core.value.x,-.05168928673204904);
   near(u.core.value.y,.0001830928480480347);
   assert.equal(u.emulsion.value,film);
   assert.equal(optics.canExpose(),film===1);
  }
  assert.equal(state.reads,1);assert.equal(writes.length,14);assert.equal(captures.length,7);
  draw({film:0,zoom:1});
  assert.equal(writes.length,15);assert.equal(writes.at(-1).pass,'mirror');
  draw({mode:'plate',zoom:16});assert.equal(writes.length,15);
  optics.dispose();
 }
});

test('高倍水准丝只响应仪器仰角、滚转及视场，方位、装膜、星高、海床、指标均不能移动零面',()=>{
 const {draw,view,state,optics}=scene();
 const edge=view.ocean.mesh.geometry.userData.rings[0];
 for(const zoom of [4,16]){
  edge.r=14600;
  const q={zoom,pitch:.114,roll:3.2,prism:90};
  const plane=draw(q).plumb.value.clone();
  assert.ok(plane.length()>=1);
  edge.r=2400;
  const v=draw({...q,alt:2,yaw:142,prism:270,visible:false,film:1,starH:60,thread:45,ring:5,fog:1});
  assert.deepEqual(v.plumb.value.toArray(),plane.toArray());
  near(draw({...q,focus:3}).plumb.value.z,Math.sin(.114*D)/Math.tan(1.5*D));
  for(const other of [{mode:'glow',glow:0},{mode:'glow',glow:.6},{mode:'plate'},{zoom:1}]){
   assert.equal(draw({...q,...other}).plumb.value.lengthSq(),0);
   assert.deepEqual(draw(q).plumb.value.toArray(),plane.toArray());
  }
 }
 assert.equal(state.reads,0);
 optics.dispose();
});

test('朝水平方向发射真实平光，与投影水准丝重合，仰俯、顺逆滚转和视野外均成立',()=>{
 const source=new T.PerspectiveCamera(),axis=new T.PerspectiveCamera(),v=new T.Vector3();
 for(const zoom of [4,16])for(const pitch of [-1.6,-.24,0,.34,2.4])for(const roll of [-12,0,8]){
  const q={...base,zoom,pitch,roll,yaw:317,prism:90},f=field(q);
  const normal=levelPlane(q,f,v);
  aim(axis,source,q,f,false);
  for(const bearing of [-.2,0,.3]){
   const a=(q.yaw+q.prism+bearing)*D;
   const ray=new T.Vector3(Math.sin(a),0,-Math.cos(a)).project(axis);
   near(guard*(ray.x*normal.x+ray.y*normal.y)+normal.z,0);
  }
  const core=projectCore(aim(axis,source,{...q,yaw:0},f,true),f,q,new T.Vector3());
  near(core.x*normal.x+core.y*normal.y+normal.z,0);
  if(Math.abs(pitch)>1&&zoom===16)assert.ok(Math.abs(normal.z)>guard);
 }
});

test('真实云线与星心一起换仰角，含非零俯仰、方位过零、顺时针滚转和视锥外',()=>{
 const {camera}=scene();
 const c=new T.PerspectiveCamera(),out=new T.Vector3();
 const star=new T.Vector3(0,Math.sin(D*H),-Math.cos(D*H));
 for(const yaw of [0,1.17,358.83,9])for(const roll of [-3,0,3])for(const alt of [30,H,H+.5]){
  const q={...base,yaw,roll,alt,pitch:.62},f=field(q);
  aim(c,camera,q,f,true);
  const v=projectCore(c,f,q,out);
  // Project a real world point along the same ray through Three's camera.
  const p=c.position.clone().addScaledVector(star,4000).project(c);
  near(v.x,guard*p.x);near(v.y,guard*p.y);
  assert.equal(v.z,1);
 }
 const projected=q=>{
  const f=field(q);
  return projectCore(aim(c,camera,q,f,true),f,q,out).clone();
 };
 near(projected(base).y,0);
 assert.ok(projected({...base,alt:30}).y>.39);
 assert.ok(projected({...base,yaw:2}).x<0);
 assert.equal(projected({...base,yaw:180,alt:0}).z,0);
 assert.equal(projected({...base,visible:false}).z,0);
 assert.equal(projected({...base,starH:undefined}).z,0);
 const d=direction(60,new T.Vector2());
 near(d.x,-Math.sqrt(3)/2);near(d.y,.5);
});

test('当前帧背景只复制一次，指标路另取视角，卸膜、日夜、显环和定影分开',()=>{
 const {optics,draw,writes,captures,frames,state,sky}=scene();
 draw({mount:.997});assert.equal(captures.length,0);
 let u=draw({alt:30});
 assert.equal(writes.length,1);
 assert.equal(writes[0].pass,'mirror');
 near(writes[0].camera.rotation.x,30*D);
 assert.equal(captures[0],u.back.value);assert.equal(u.emulsion.value,0);
 assert.equal(u.occlusion.value,writes[0].target.depthTexture);
 const cold=draw({film:1,light:0});
 assert.equal(cold.lightness.value,0);assert.equal(cold.burn.value,0);
 assert.equal(cold.emulsion.value,1);assert.equal(cold.vapour.value,sky.vapour.value);
 assert.equal(writes.at(-1).target.scissorTest,false);
 const fired=draw({film:1,mode:'glow',glow:.53});
 assert.equal(fired.burn.value,.53);
 const count=writes.length;
 const plate=draw({mode:'plate',visible:false,yaw:90,thread:Q-22});
 assert.equal(plate.reading.value,true);
 assert.equal(writes.length,count);
 const ring=plate.orbit.value.clone(),needle=plate.needle.value.clone();
 u=draw({mode:'plate',t:99000,clock:812501,yaw:0,thread:Q-1/3600,zoom:16});
 assert.equal(u.orbit.value.distanceTo(ring),0);
 assert.ok(u.needle.value.distanceTo(needle)>.2);
 assert.ok(u.needle.value.distanceTo(ring)>.000004);
 assert.equal(u.magnifier.value,16);assert.equal(state.reads,0);
 assert.equal(draw({film:0}).emulsion.value,0);
 assert.equal(draw({mode:'plate',ring:null}).orbit.value.length(),0);
 assert.equal(captures.length,frames.length);
 optics.dispose();
});

test('开闸只读最后有效帧的一个像素，测偏可以灼，遮挡、退片和镜外均不灼',()=>{
 const {draw,optics,state,restored}=scene();
 assert.equal(optics.canExpose(),false);
 for(const q of [{film:0},{film:1,yaw:95},{film:1,yaw:142},{film:1,visible:false},{film:1,mode:'plate'},{film:1,ring:undefined}]){
  draw(q);assert.equal(optics.canExpose(),false);
 }
 assert.equal(state.reads,0);
 draw({film:1,alt:29,thread:133,clock:11});
 assert.equal(state.reads,0);
 for(let i=0;i<3;i++)assert.equal(optics.canExpose(),true);
 assert.equal(state.reads,1);restored();
 state.value=0;draw({film:1});
 assert.equal(optics.canExpose(),false);assert.equal(state.reads,2);
 draw({film:1,mount:0});assert.equal(optics.canExpose(),false);
 assert.equal(state.reads,2);
 optics.dispose();
});

test('高倍重新投影海面，浓雾不被提亮，各档复用镜头并可释放',()=>{
 for(const tier of [0,1,2,3]){
  const {view,draw,state,writes,captures,optics,frames,sky}=scene(tier);
  const u=draw({zoom:16,focus:1.5});
  const [a,b]=writes;
  assert.equal(a.pass,'direct');assert.equal(b.pass,'mirror');
  near(a.camera.fov,b.camera.fov);near(b.camera.rotation.x,D*H);
  assert.ok(a.fog<b.fog);
  assert.equal(b.target.texture.type,tier===0?T.UnsignedByteType:T.HalfFloatType);
  assert.ok(b.target.width<=[416,608,896,1152][tier]);
  draw({zoom:4,fog:1});
  assert.equal(writes[2].fog,sky.fogK.value);
  assert.equal(writes[2].target,a.target);assert.equal(writes[3].target,b.target);
  assert.equal(captures[0],captures[1]);
  let resized=0;captures[0].addEventListener('dispose',()=>resized++);
  state.w=1024;state.h=768;draw({zoom:4,film:1});
  assert.equal(resized,1);assert.notEqual(captures.at(-1),captures[0]);
  assert.equal(optics.canExpose(),true);
  const track=[a.target,b.target,state.cell.material,state.meter,u.tissue.value,captures.at(-1),frames[0].material,frames[0].geometry];
  let freed=0;for(const t of track)t.addEventListener('dispose',()=>freed++);
  sky.seaNoise.value.addEventListener('dispose',()=>assert.fail('不能释放共享海面纹理'));
  const n=frames.length;
  optics.dispose();optics.dispose();draw();
  assert.equal(frames.length,n);assert.equal(optics.canExpose(),false);
  assert.equal(freed,track.length);
 }
});

test('遮挡采样与各路渲染异常均恢复原目标、主相机、海床、阴影及裁剪',()=>{
 const {state,draw,restored,optics}=scene();
 for(const fail of ['direct','mirror','finish','cell']){
  state.fail=fail;
  if(fail==='cell'){
   draw({film:1});assert.throws(()=>optics.canExpose(),/光路失效/);
  }else{
   assert.throws(()=>draw({zoom:4}),/光路失效/);
   assert.equal(optics.canExpose(),false);
  }
  restored();
 }
 optics.dispose();
});

test('鲸膜分支、辐丝、银粉与亮粒四个通道确定，复看不重新随机采样',()=>{
 const a=tissue(256),b=tissue(256);
 assert.deepEqual(a.image.data,b.image.data);
 const sums=[0,0,0,0];
 a.image.data.forEach((v,i)=>sums[i%4]+=v);
 assert.equal(new Set(sums).size,4);
 assert.ok(sums.every(n=>n>0));
 a.dispose();b.dispose();
});
