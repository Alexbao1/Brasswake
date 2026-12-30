import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {footprint,fringe,pupilSpan} from '../src/view/starOptics/pupil.js';
import {aim,field,guard,levelPlane,projectCore,clearRadius} from '../src/view/starOptics/rays.js';

const deg=Math.PI/180;
const datum={mode:'sight',pitch:0,roll:0,starH:34.99957258774278,alt:35-2/3600,
 yaw:.04732817638154074,prism:180,zoom:16,visible:true};
function project(q){
 const f=field(q),c=aim(new T.PerspectiveCamera(),new T.PerspectiveCamera(),q,f,true);
 return projectCore(c,f,q,new T.Vector3());
}

test('有限口径 · 直视与反射的双线性采样足迹含镜缘色散，裁剪有界',()=>{
 assert.ok(footprint>.25&&footprint<.55);
 // Every target size used by createStarOptics. For each, check the
 // extremal red, green and blue samples on each side of the mirror.
 for(let n=128;n<=1152;n+=16){
  const span=pupilSpan(n);
  assert.ok(Number.isInteger(span)&&span>n/2&&span<n);
  for(const scale of [1-fringe,1,1+fringe]){
   for(const s of [-1,1]){
    const uv=.5*(1+s*footprint*scale/guard);
    const texel=uv*n-.5;
    assert.ok(Math.floor(texel)>=n-span&&Math.ceil(texel)<span);
   }
   assert.ok(1.011*1.041*scale<guard*(1-1/n));
  }
 }
});

test('白鲸湾反望 · 原鼠标读数 0.047328° 保留，16 倍星心越过中线压在内侧短丝上',()=>{
 const radius=clearRadius(1280,720);
 const raw=project(datum);
 assert.ok(raw.z===1&&raw.x<-.021&&raw.x>-.146);
 assert.ok(Math.abs(640+raw.x*radius-625.672)<.01);
 assert.ok(Math.abs(180/Math.PI*Math.atan(raw.y*field(datum))*3600-.494)<.02);
 for(const roll of [-.46,-.1,0,.17,.46]){
  const q={...datum,roll},plane=levelPlane(q,field(q),new T.Vector3());
  const altitudes=[-24,-1,0,1,24].map(t=>{
   const p=project({...q,alt:q.alt+t/3600});
   return Math.atan(plane.dot(p)*field(q))/deg*3600;
  });
  assert.ok(altitudes[0]>24&&altitudes[1]>1&&altitudes[2]>0&&altitudes[2]<1);
  assert.ok(altitudes[3]<0&&altitudes[4]<-23);
  assert.ok(Math.abs(altitudes[0]-altitudes[4]-48)<.0001);
 }
});

test('转望两侧 · 星心连续过零，装片、方位棱镜、倍率不添横移，镜背不可见',()=>{
 for(const zoom of [1,4,16]){
  const near={...datum,zoom,yaw:0,starH:35.71951499235041,alt:35+43/60+10/3600};
  const x0=project(near);
  assert.ok(Math.abs(x0.x)<1e-12);
  let last=1;
  for(let n=-32;n<=32;n++){
   const q={...near,yaw:.15*n/zoom},a=project(q),b=project({...q,yaw:-q.yaw});
   assert.ok(a.x<last&&a.z===1);
   assert.ok(Math.abs(a.x+b.x)<1e-12&&Math.abs(a.y-b.y)<1e-12);
   for(const film of [0,.01,.5,1]){
    const v=project({...q,prism:90,film});
    assert.deepEqual(v.toArray(),a.toArray());
   }
   last=a.x;
  }
  assert.equal(project({...near,yaw:180}).z,0);
  assert.equal(project({...near,yaw:.6,visible:false}).z,0);
 }
 const x=project({...datum,zoom:1,yaw:.6,starH:35.71951499235041,alt:35+43/60+10/3600}).x;
 assert.ok(x>-.041&&x<-.039);
});
