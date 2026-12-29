import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Color} from 'three';
import {mirrorStrength,drawReflectedObjects,seaReflection,seaLighting} from '../src/view/seaLight.js';

test('俯视随距离提前收掉物体倒影，远海和低档都不画第二景',()=>{
 for(const pitch of [-.1,.2,.55,.75,1,1.2]){
  let prev=1;
  for(let d=0;d<=1800;d++){
   const q=mirrorStrength(2,d,pitch);
   assert.ok(q>=0&&q<=prev&&prev-q<.015);
   assert.equal(mirrorStrength(0,d,pitch),0);
   assert.equal(mirrorStrength(1,d,pitch),q);
   if(d<=150)assert.equal(q,1);
   if(d>=650||d>=433&&pitch>.91)assert.equal(q,0);
   prev=q;
  }
 }
 assert.ok(mirrorStrength(2,405,.40)>mirrorStrength(2,405,1.1));
});

function reflect(fail,night){
 const originalColor=new Color(.18,.28,.48),color=originalColor.clone();
 const before={},sky={},camera={},opaque={},scene={background:sky};
 let target=before,alpha=.8,rendered=0,cleared=0;
 const o={scene,target:opaque,dome:{visible:true},mesh:{visible:true},stars:night?{visible:true}:null,bank:{rain:{visible:!night}}};
 const renderer={shadowMap:{autoUpdate:night},
  getClearColor:c=>c.copy(color),getClearAlpha:()=>alpha,setClearColor:(c,a)=>{color.set(c);alpha=a},
  getRenderTarget:()=>target,setRenderTarget:x=>{target=x},
  clear:()=>{assert.equal(target,opaque);assert.equal(alpha,0);assert.equal(color.getHex(),0);cleared++},
  render:(s,m)=>{
   assert.equal(s,scene);assert.equal(m,camera);assert.equal(s.background,null);
   assert.equal(target,opaque);assert.equal(renderer.shadowMap.autoUpdate,false);
   assert.ok(!o.mesh.visible&&!o.dome.visible&&!o.bank.rain.visible&&!o.stars?.visible);
   rendered++;
   if(fail)throw Error('中断');
  }};
 const run=()=>drawReflectedObjects(o,renderer,camera);
 if(fail)assert.throws(run,/中断/);else run();
 assert.equal(rendered,1);assert.equal(cleared,1);
 assert.equal(renderer.shadowMap.autoUpdate,night);
 assert.equal(o.bank.rain.visible,!night);
 assert.equal(!!o.stars?.visible,night);
 assert.ok(o.dome.visible&&o.mesh.visible);
 assert.ok(color.equals(originalColor));assert.equal(alpha,.8);
 assert.equal(target,before);assert.equal(scene.background,sky);
}
test('近景倒影只取物体，恢复原本的天幕、星、雨和清屏色',()=>{reflect(false,true);reflect(false,false)});
test('渲染被打断也能恢复原有渲染目标与主场景状态',()=>{reflect(true,true);reflect(true,false)});
test('远海无需倒影贴图，泡沫削弱闪光，涌浪有独立的背光面',()=>{
 assert.equal(seaReflection.match(/texture2D\(mirrorTex/g)?.length,1);
 assert.equal(seaReflection.match(/texture2D\(seaNoise/g)?.length,1);
 assert.match(seaReflection,/if\(mirrorOn>\.001\)[\s\S]*texture2D\(mirrorTex/);
 assert.match(seaReflection,/castImage\.a/);
 assert.match(seaReflection,/sparkle=[^;]*foam/);
 assert.match(seaLighting,/dot\(broadNormal,sunDir\)/);
 assert.doesNotMatch(seaLighting,/texture2D/);
});
