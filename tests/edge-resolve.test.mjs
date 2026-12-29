import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Finish} from '../src/view/finish.js';
import {createBayContacts} from '../src/view/bayAtmosphere/contacts.js';

function scene(finish){
 const camera=new T.PerspectiveCamera(38,2504/1360,.13,15000);
 const draws=[];
 let target;
 const view={camera,scene:{},distance:70,harbor:false,weather:'sunset',ocean:{u:{
  tint:{value:new T.Vector3(.92,.97,1.01)},sunDir:{value:new T.Vector3(1,1,-1)},
  cloud:{value:.2},directGain:{value:.91}}},
  renderer:{
   setRenderTarget(t){target=t},
   render(object){draws.push([target,object])}
  }};
 return {view,draw(){draws.length=0;finish.draw(view);return draws.slice()}};
}

test('轻量、均衡不编入滤波，精细、极致沿用 4× MSAA 与既有渲染目标',()=>{
 for(let q=0;q<4;q++){
  const f=new Finish(q),high=q>=2;
  try{
   const mat=f.composite.quad.material;
   assert.equal(f.hdr.samples,high?4:0);
   assert.equal(f.hdr.texture.type,T.HalfFloatType);
   assert.equal(f.hdr.depthTexture.type,T.UnsignedIntType);
   assert.equal(f.edgeEnabled,high);
   assert.equal('edgeEnabled' in mat.uniforms,high);
   assert.equal(mat.fragmentShader.includes('resolveEdges('),high);
   assert.equal(mat.fragmentShader.includes('uniform bool edgeEnabled;'),high);
   assert.equal(f.blur.quad.material.fragmentShader.includes('resolveEdges('),false);
   f.edgeEnabled=true;
   assert.equal(f.edgeEnabled,high);
  }finally{f.dispose()}
 }
});

test('航行、港内、图鉴与战斗使用同一合成，切换不重编译也不读前帧',()=>{
 for(const q of [1,2,3]){
  const f=new Finish(q);
  try{
   const {view,draw}=scene(f),{quad,u}=f.composite;
   const material=quad.material,version=material.version;
   f.resize(2504,1360);
   const prior=draw();
   assert.deepEqual(prior.map(([target])=>target),[f.hdr,...f.low,...f.low,null]);
   assert.equal(prior[0][1],view.scene);
   assert.equal(prior.at(-1)[1],quad);
   assert.equal(u.px.value.x,1/2504);
   assert.equal(u.px.value.y,1/1360);
   for(const on of [false,true,false,true]){
    view.harbor=!view.harbor;
    view.weather=on?'squall':'night';
    f.edgeEnabled=on;
    const next=draw();
    for(const [i,[target,object]] of next.entries()){
     assert.equal(target,prior[i][0]);
     assert.equal(object,prior[i][1]);
    }
    assert.equal(next.length,prior.length);
    assert.equal(f.edgeEnabled,q>=2&&on);
    assert.equal(u.beauty.value,+view.harbor);
    assert.equal(u.power.value,on?1.09:1);
    assert.equal(quad.material,material);
    assert.equal(material.version,version);
    const maps=Object.values(u).map(x=>x.value).filter(x=>x?.isTexture);
    assert.deepEqual(maps,[f.hdr.texture,f.hdr.depthTexture,f.low[1].texture]);
   }
   f.resize(1280,720);
   assert.equal(f.hdr.width,1280);
   assert.equal(f.hdr.height,720);
   assert.deepEqual(u.px.value.toArray(),[1/1280,1/720]);
  }finally{f.dispose()}
 }
});

test('白鲸湾柔接触合成复用同一开关，日夜和重进不改材质、阴影或 UI',()=>{
 for(const q of [2,3]){
  const f=new Finish(q);
  f.resize(1440,900);
  const weight={value:1};
  const {view,draw}=scene(f);
  try{
   for(const on of [false,true]){
    const bay=f.bayContacts=createBayContacts(f,weight);
    try{
     const normal=f.composite.quad.material,local=bay.resolve.material;
     assert.equal(local.fragmentShader,normal.fragmentShader);
     assert.equal(local.defines.WHITE_BAY,1);
     assert.equal(local.uniforms.edgeEnabled,normal.uniforms.edgeEnabled);
     assert.equal(bay.sample.material.uniforms.edgeEnabled,undefined);
     for(const enabled of [on,!on]){
      f.edgeEnabled=enabled;
      weight.value=enabled?.43:1;
      view.harbor=true;
      const sequence=draw();
      assert.deepEqual(sequence.map(([target])=>target),[f.hdr,...f.low,...f.low,bay.target,null]);
      assert.equal(sequence[5][1],bay.sample);
      assert.equal(sequence[6][1],bay.resolve);
      assert.equal(local.uniforms.edgeEnabled.value,enabled);
      assert.equal(local.uniforms.bayWeight,weight);
      assert.equal(local.uniforms.contactMap.value,bay.target.texture);
      assert.equal(bay.target.texture.format,T.RedFormat);
     }
    }finally{f.bayContacts=null;bay.dispose()}
    view.harbor=false;
    assert.equal(draw().at(-1)[1],f.composite.quad);
    assert.equal(f.edgeEnabled,!on);
   }
  }finally{f.dispose()}
 }
});
