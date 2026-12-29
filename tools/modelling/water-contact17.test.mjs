import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {windWisps} from '../../src/view/windWisps.js';
import {wetMaterial,updateDeckWash,bowWashSpray,updateWetDeck} from '../../src/view/wetDeck.js';
import {recoveryTow} from '../../src/view/recoveryTow.js';

function fixture(){
 const ship={v:{},model:new T.Group(),x:18,z:-15,h:.74,length:64,beam:12,s:{deck:4.7},speed:9};
 const view={material:new T.MeshStandardMaterial(),camera:new T.PerspectiveCamera(),distance:142,
  center:{x:18,z:-15},quality:1,ships:new Map([[2,ship]]),hoistVoyage:{fleet:[{id:2}]},
  ocean:{surface:{t:1,height:()=>0},bank:{shape:{x:0,y:0}}}};
 const points=[],fx={mist:{put(...a){points.push(a)}}};
 return {view,ship,points,fx};
}
test('single wind strokes stay clear of rotated hulls and stop under reduced motion',()=>{
 const {view,ship,points,fx}=fixture();
 for(let i=0;i<100;i++){
  ship.h=i*.057;points.length=0;
  windWisps(fx,view,i*.17,9,3);
  assert.ok(points.length<=25);
  const c=Math.cos(ship.h),s=Math.sin(ship.h);
  for(const [x,y,z,w] of points){
   const dx=x-ship.x,dz=z-ship.z;
   assert.ok(y>1&&Math.max(Math.abs(dx*c+dz*s)-32,Math.abs(dz*c-dx*s)-6)>w*.5);
  }
 }
 assert.ok(points.length);console.log('wind sample',points.length);
 points.length=0;view.ocean.bank.reducedMotion=true;
 windWisps(fx,view,2,9,3);assert.equal(points.length,0);
});

test('relative crest, spray budget, pause, draining, dry weather and rain film',()=>{
 const {view,ship,points,fx}=fixture(),base=view.material;
 base.onBeforeCompile=s=>{s.uniforms.certificate={value:1}};
 const shader={...T.ShaderLib.standard,uniforms:{}};
 wetMaterial(base,base).onBeforeCompile(shader);
 const f=shader.uniforms.washFront.value;
 assert.equal(updateWetDeck(base,0,0,.1),0);
 updateDeckWash(view,.1);assert.equal(f.w,0);
 view.ocean.surface.height=()=>3.6;ship.model.position.y=3.6;
 updateDeckWash(view,.1);assert.equal(f.w,0);
 ship.model.position.y=0;
 for(let i=0;i<5;i++)updateDeckWash(view,.1);
 const paused=f.clone();updateDeckWash(view,0);assert.ok(f.equals(paused));
 assert.ok(f.w>.8);bowWashSpray(fx,view);
 assert.ok(points.length>0&&points.length<=12);
 assert.ok(points.some(p=>p[1]>ship.s.deck));
 console.log('crest',f.w,'max Y',Math.max(...points.map(p=>p[1])),'sprites',points.length);
 points.length=0;view.quality=0;bowWashSpray(fx,view);assert.ok(points.length<=6);
 view.ocean.surface.height=()=>0;
 for(let i=0;i<26;i++)updateDeckWash(view,.1);
 assert.equal(f.w,0);
 const rain=updateWetDeck(base,1,3,3);
 assert.ok(rain>.5&&updateWetDeck(base,0,45,42)<rain);
 view.ocean.bank.reducedMotion=true;view.ocean.surface.height=()=>8;
 updateDeckWash(view,.2);assert.equal(f.w,0);
});

test('sling follows wave in flagship coordinates before lifting at the worker',()=>{
 const base={x:1100,z:-809},start={x:125,y:6,z:-58},end={x:38,y:4,z:27};
 const sea={height:(x,z)=>1.6*Math.sin(.23*x+.11*z)};
 let last=Infinity;
 for(let i=0;i<=100;i++){
  const q=recoveryTow(sea,base,start,end,i/100,7);
  const distance=Math.hypot(q.x-end.x,q.z-end.z);
  assert.ok(distance<=last+1e-6);last=distance;
  if(i>=21&&i<=78)assert.ok(Math.abs(q.y+.32-sea.height(base.x+q.x,base.z+q.z))<1e-6);
  if(i===91)assert.ok(q.y>end.y&&distance<7);
  if(i===100)assert.ok(distance<1e-6&&Math.abs(q.y-end.y)<1e-6);
 }
});
