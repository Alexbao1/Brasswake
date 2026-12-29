import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {WeatherBank} from '../../src/view/weatherBank.js';
import {SeaState} from '../../src/view/seaState.js';
import {wetMaterial,updateDeckWash} from '../../src/view/wetDeck.js';

test('squall bearing and thunder survive changing seats without repeating a strike',()=>{
 const bank=new WeatherBank(new T.Scene(),{night:{value:0}}),camera=new T.PerspectiveCamera();
 const front={kind:'wind',range:-350,bearing:.71,spread:1,strength:1,wind:-.27};
 bank.anchor.set(1000,-900);
 const draw=time=>{bank.read({...front,time},'squall');bank.advance(time,camera,0,true)};
 camera.position.set(1138,180,-970);
 for(let i=0;i<=94;i++)draw(i*.05);
 assert.equal(bank.strike,1);assert.ok(bank.bolt.z>.7&&bank.strikeRange>0);
 const sky=[bank.arc,bank.origin,bank.bolt].map(v=>v.toArray());
 camera.position.set(1014,9,-901);draw(94*.05);
 assert.deepEqual([bank.arc,bank.origin,bank.bolt].map(v=>v.toArray()),sky);
 assert.deepEqual(bank.origin.toArray(),[1000,-900,1]);
 bank.reducedMotion=true;
 for(let i=95;i<535;i++)draw(i*.05);
 assert.equal(bank.strike,1);assert.equal(bank.bolt.z,0);
 bank.clear();assert.equal(bank.origin.z,0);
});

test('relative bow water reaches the deck in rough seas and drains after passage',()=>{
 const base=new T.MeshStandardMaterial();
 base.onBeforeCompile=s=>{s.uniforms.certificate={value:1}};
 const mat=wetMaterial(base,base),shader={...T.ShaderLib.standard,uniforms:{}};
 mat.onBeforeCompile(shader);
 const ship={v:{},model:new T.Group(),z:0,h:0,length:64,beam:11.5,s:{deck:4.7},speed:4};
 const view={material:base,ships:new Map([[2,ship]]),hoistVoyage:{fleet:[{id:2}]},ocean:{}};
 const f=shader.uniforms.washFront.value;
 for(const swell of [.8,1.84]){
  const sea=view.ocean.surface=new SeaState();sea.windLoad=swell>1?1:0;
  let peak=0;
  for(let i=0;i<600;i++){
   const x=ship.x=i*.4;sea.update(i*.1,Math.PI,swell,x,0);
   const p=sea.ride({},x,0,0,64,11.5,4);
   ship.model.position.y=p.y;ship.model.rotation.z=p.pitch;
   updateDeckWash(view,.1);peak=Math.max(peak,f.w);
  }
  if(swell<1)assert.equal(peak,0);else assert.ok(peak>.3);
 }
 view.ocean.surface.height=()=>-4;
 for(let i=0;i<30;i++)updateDeckWash(view,.1);
 assert.equal(f.w,0);base.dispose();
});
