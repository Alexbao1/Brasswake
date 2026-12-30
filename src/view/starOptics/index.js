import * as T from 'three';
import {vertex,fragment,shutter} from './aperture.js';
import {tissue} from './retina.js';
import {pupilSpan} from './pupil.js';
import {aim,clearRadius,direction,field,horizonDip,levelPlane,power,prism,projectCore,unit} from './rays.js';

const sameSurface=()=>{};

function objective(size,hdr,depth){
 const depthTexture=depth?new T.DepthTexture(size,size,T.UnsignedIntType):null;
 const rt=new T.WebGLRenderTarget(size,size,{type:hdr?T.HalfFloatType:T.UnsignedByteType,depthTexture});
 rt.texture.name=depth?'Index mirror':'Horizon glass';
 return rt;
}

function flatGlass(width,height){
 const map=new T.FramebufferTexture(width,height);
 map.name='Current eyepiece surroundings';
 map.minFilter=map.magFilter=T.LinearFilter;
 return map;
}

function uniforms(){
 const values={
  screen:new T.Vector2(),directUV:new T.Vector4(),radius:0,
  tangent:0,mirror:new T.Matrix3(),core:new T.Vector3(),glint:new T.Vector2(),
  orbit:new T.Vector2(),needle:new T.Vector2(),plumb:new T.Vector3(),
  lightness:0,fogCover:0,magnifier:1,reading:false,magnified:false,economy:false,reduced:false,
  film:0,emulsion:0,burn:0,back:null,sea:null,reflected:null,occlusion:null,tissue:null,grain:null,
  hasAir:false,vapour:null,driftSky:new T.Vector4(),stormCentre:new T.Vector4(0,0,1,0)
 };
 return Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]));
}

// Neither ray advances the sea, helm, clouds, rig nor the celestial clock.
// Draw after the game's normal Finish, before the physical sextant frame.
export function createStarOptics(view){
 const r=view.renderer,u=uniforms();
 const mat=new T.ShaderMaterial({name:'Whale emulsion',vertexShader:vertex,fragmentShader:fragment,
  uniforms:u,toneMapped:false,depthWrite:false,depthTest:false});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);
 quad.frustumCulled=false;
 const cell=new T.Mesh(quad.geometry,new T.ShaderMaterial({name:'Star shutter',vertexShader:vertex,
  fragmentShader:shutter,uniforms:u,toneMapped:false,depthWrite:false,depthTest:false}));
 cell.frustumCulled=false;
 const meter=new T.WebGLRenderTarget(1,1,{depthBuffer:false}),sample=new Uint8Array(4);
 const flat=new T.OrthographicCamera(-1,1,1,-1,0,1),index=new T.PerspectiveCamera(),direct=new T.PerspectiveCamera();
 const viewport=new T.Vector4(),clip=new T.Vector4(),sun=new T.Vector3();
 let back,stock,right,left,eligible=false,measured=null,disposed=false;

 function fit(w,h,radius,magnified,live){
  if(back?.image.width!==w||back.image.height!==h){
   back?.dispose();back=flatGlass(w,h);u.back.value=back;
  }
  if(!stock)u.tissue.value=stock=tissue(view.quality===0?640:1024);
  if(!live)return;
  const cap=[416,608,896,1152][view.quality]??896;
  const size=Math.min(cap,Math.max(128,Math.ceil(2.09*radius/16)*16));
  const hdr=!!view.finish;
  if(right&&right.texture.type!==(hdr?T.HalfFloatType:T.UnsignedByteType)){
   right.dispose();left?.dispose();left=right=null;u.sea.value=null;
  }
  if(!right)right=objective(size,hdr,true);
  right.setSize(size,size);
  u.reflected.value=right.texture;u.occlusion.value=right.depthTexture;
  if(magnified){
   if(!left)left=objective(size,hdr,false);
   left.setSize(size,size);u.sea.value=left.texture;
  }
 }

 function prepare(q,w,h){
  const cam=view.camera,sky=view.ocean?.u;
  const radius=clearRadius(w,h),tangent=field(q),reading=q.mode==='plate';
  const projection=cam.projectionMatrix.elements;
  const burning=q.mode==='glow',record=Number.isFinite(q.ring);
  u.film.value=burning?1:unit(q.film);
  u.emulsion.value=record?u.film.value:0;
  u.burn.value=burning&&record?unit(q.glow,1):0;
  const magnified=prism(q)!==0||power(q)>1||tangent*Math.max(projection[0],projection[5])>.94;
  fit(w,h,radius,magnified,!reading);
  u.radius.value=radius;u.tangent.value=tangent;
  u.lightness.value=unit(q.light,1);u.fogCover.value=unit(q.fog);
  u.magnifier.value=power(q);u.magnified.value=magnified;
  u.reading.value=reading;u.reduced.value=!!q.reduced;u.economy.value=view.quality<2;
  if(record)direction(q.ring,u.orbit.value);else u.orbit.value.set(0,0);
  direction(q.thread,u.needle.value);
  levelPlane(q,tangent,u.plumb.value);
  u.grain.value=view.noise??sky?.seaNoise?.value??null;
  if(reading)return;
  u.hasAir.value=!!sky?.vapour?.value;
  if(u.hasAir.value){
   u.vapour.value=sky.vapour.value;
   u.driftSky.value.copy(sky.driftSky.value);
   u.stormCentre.value.copy(sky.stormCentre.value);
  }
  const source=sky?.sunDir?.value??view.sunDir;
  if(source)sun.copy(source).transformDirection(cam.matrixWorldInverse);
  u.glint.value.set(.62*sun.x-.51,.33*sun.y+.65).normalize();
  aim(index,cam,q,tangent,true);
  u.mirror.value.setFromMatrix4(index.matrixWorld);
  projectCore(index,tangent,q,u.core.value);
  const dip=horizonDip(view);
  if(magnified)aim(direct,cam,q,tangent,false,dip);
  const dx=projection[0]*.5,dy=projection[5]*.5,roll=(q.roll||0)*Math.PI/180;
  u.directUV.value.set(.5-.5*projection[8]-dx*dip*Math.sin(roll),
   .5-.5*projection[9]-dy*dip*Math.cos(roll),dx*tangent,dy*tangent);
 }

 function live(){
  const {scene,ocean}=view,water=ocean?.mesh,sky=ocean?.u,shadow=r.shadowMap;
  const auto=shadow.autoUpdate,update=shadow.needsUpdate,world=scene.matrixWorldAutoUpdate;
  const height=sky?.heightPixels?.value,visible=water?.visible,k=sky?.fogK?.value,prepareWater=water?.onBeforeRender;
  try{
   shadow.autoUpdate=false;shadow.needsUpdate=false;scene.matrixWorldAutoUpdate=false;
   // Ocean has already picked its depth chart in the primary HDR pass.
   // An unsampled secondary target must not dispose the main depth chart.
   if(water)water.onBeforeRender=sameSurface;
   r.autoClear=true;
   if(u.magnified.value){
    // Keep actual near waves and island silhouettes at high magnification.
    // The polarising glass cuts glare on clear water, not fog banks.
    if(k>0){
     const clear=Math.min(k,u.magnifier.value>8.?.000039:.000067);
     sky.fogK.value=clear+(k-clear)*Math.max(u.fogCover.value,unit((sky.cloud?.value-.30)/.28));
    }
    left.scissorTest=true;left.scissor.set(0,0,pupilSpan(left.width),left.height);
    r.setRenderTarget(left);r.render(scene,direct);
    if(k>0)sky.fogK.value=k;
   }
   // A wet membrane sees the ring across the whole field, even during fitting.
   right.scissorTest=!u.emulsion.value;
   const start=right.width-pupilSpan(right.width);
   right.scissor.set(start,0,right.width-start,right.height);
   const m=index.matrixWorld.elements;
   if(water&&index.position.y>7&&-m[9]>(Math.abs(m[1])+Math.abs(m[5]))/index.projectionMatrix.elements[5]+.04)
    water.visible=false;
   r.setRenderTarget(right);r.render(scene,index);
  }finally{
   if(water){water.visible=visible;water.onBeforeRender=prepareWater}
   if(height!==undefined)sky.heightPixels.value=height;
   if(k!==undefined)sky.fogK.value=k;
   scene.matrixWorldAutoUpdate=world;shadow.autoUpdate=auto;shadow.needsUpdate=update;
  }
 }

 function draw(q){
  eligible=false;measured=null;
  if(disposed||!q||unit(q.mount,1)<1)return;
  const {x:w,y:h}=r.getDrawingBufferSize(u.screen.value);
  if(!(w>0&&h>0))return;
  prepare(q,w,h);
  const prior=r.getRenderTarget(),face=r.getActiveCubeFace(),level=r.getActiveMipmapLevel();
  const scissor=r.getScissorTest(),auto=r.autoClear;
  r.getViewport(viewport);r.getScissor(clip);
  try{
   r.setRenderTarget(null);
   r.copyFramebufferToTexture(back);
   if(!u.reading.value)live();
   r.setRenderTarget(null);
   r.autoClear=false;
   r.setScissorTest(false);
   const ratio=r.getPixelRatio();
   r.setViewport(0,0,w/ratio,h/ratio);
   r.render(quad,flat);
   const point=u.core.value;
   // Outer one percent sits below the metal stop. The objective's
   // pincushion maps this clear radius to 1.03 in tangent coordinates.
   eligible=q.mode==='sight'&&u.emulsion.value===1&&point.z>0&&Math.hypot(point.x,point.y)<1.03;
  }finally{
   r.autoClear=auto;
   r.setRenderTarget(null);
   r.setViewport(viewport);r.setScissor(clip);r.setScissorTest(scissor);
   if(prior)r.setRenderTarget(prior,face,level);
  }
 }

 function canExpose(){
  if(!eligible||disposed)return false;
  if(measured!==null)return measured;
  const prior=r.getRenderTarget(),face=r.getActiveCubeFace(),level=r.getActiveMipmapLevel();
  const auto=r.autoClear;
  try{
   r.autoClear=false;
   r.setRenderTarget(meter);
   r.render(cell,flat);
   sample.fill(0);
   r.readRenderTargetPixels(meter,0,0,1,1,sample);
   // Transmission only. No comparison with the index, clock or needle.
   measured=sample[0]>=8;
   return measured;
  }finally{
   r.autoClear=auto;
   r.setRenderTarget(prior,face,level);
  }
 }

 function dispose(){
  if(disposed)return;
  disposed=true;
  quad.geometry.dispose();mat.dispose();cell.material.dispose();meter.dispose();
  back?.dispose();stock?.dispose();left?.dispose();right?.dispose();
  for(const key of ['back','sea','reflected','occlusion','grain','tissue','vapour'])u[key].value=null;
  back=stock=left=right=null;
 }
 return {draw,canExpose,dispose};
}
