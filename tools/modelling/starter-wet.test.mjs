import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as T from 'three';
import {founderPreview,FOUNDERS} from '../../src/game/founder.js';
import {starterPreview,stopStarterPreview} from '../../src/view/starterPreview.js';
import {wetUniform,wetMaterial,updateWetDeck} from '../../src/view/wetDeck.js';
import {SeaState} from '../../src/view/seaState.js';
import {craftMaterial,noiseTexture,WOOD,PLANK} from '../../src/view/forge.js';
import {makeShip} from '../../src/view/ships.js';
import {launchMaterial} from '../../src/view/weathering.js';
import {HULLS} from '../../src/game/hulls.js';
import {Pilothouse} from '../../src/view/pilothouse.js';
import {HelmConsole} from '../../src/view/helmConsole.js';
import {helmPlan} from '../../src/game/helmPlan.js';

function mockAtlas(t){
 const original=globalThis.document,path=globalThis.Path2D;
 globalThis.Path2D=class {};
 globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})};
 t.after(()=>{globalThis.document=original;globalThis.Path2D=path});
}
test('founder uses real hull, waves, controls and one borrowed canvas',async context=>{
 const hook=registerHooks({load(url,context,next){
  return /\.(png|webp|jpg)$/.test(url)?{format:'module',shortCircuit:true,source:'export default ""'}:next(url,context);
 }});
 const {SeaView}=await import('../../src/view/sea.js').finally(()=>hook.deregister());
 mockAtlas(context);
 const surface=new SeaState(),noop=()=>{},canvas=new EventTarget();
 const parent={insertBefore(c){c.parentNode=this}};
 const captures=[];
 let down;
 canvas.addEventListener=(name,fn,options)=>{
  if(name==='pointerdown')down=fn;
  EventTarget.prototype.addEventListener.call(canvas,name,fn,options);
 };
 Object.assign(canvas,{style:{cssText:'original'},parentNode:parent,clientWidth:640,setPointerCapture:id=>captures.push(id)});
 const host={clientWidth:640,clientHeight:360,appendChild(c){c.parentNode=this}};
 const view=Object.assign(Object.create(SeaView.prototype),{
  scene:new T.Scene(),canvas,width:1280,height:720,ships:new Map(),center:new T.Vector3(),
  material:craftMaterial(null,null),picture:{clear:noop},effects:{reset:noop},
  ocean:{bank:{clear:noop},surface,reflect:noop,update:noop,waterTime:t=>t},renderer:{render:noop},
  surfaceAt(t){surface.update(t,this.wind,.85,0,0,[],true);return surface},
  resize(w,h){this.width=w;this.height=h},setWeather:noop,setCamera:noop
 });
 let t=0;
 const frame=v=>starterPreview(view,host,v,t+=.05,.05);
 const model=()=>view.ships.values().next().value.model;
 for(const lead of FOUNDERS){
  const v=founderPreview(774,{lead,paint:1,parts:[0]}).flagship;
  const before=JSON.stringify(v);
  frame(v);
  const first=model(),start=first.position.y;
  frame({...v});
  assert.equal(model(),first);
  assert.ok(Number.isFinite(view.distance)&&view.distance>0);
  assert.notEqual(first.position.y,start);
  assert.equal(JSON.stringify(v),before);
  frame({...v,paint:2});assert.notEqual(model(),first);
  assert.equal(view.ships.size,1);
 }
 const v=founderPreview(774).flagship;
 frame(v);
 const yaw=view.yaw,pitch=view.pitch;
 const drag=(name,x,y)=>canvas.dispatchEvent(Object.assign(new Event(name),{pointerId:1,button:0,clientX:x,clientY:y}));
 drag('pointerdown',10,10);drag('pointermove',90,63);frame(v);
 assert.ok(view.yaw>yaw&&view.pitch>pitch);
 drag('pointerup',90,63);
 const release=view.yaw;host.clientWidth=460;frame(v);
 assert.ok(view.yaw>release);assert.equal(view.width,460);
 assert.deepEqual(captures,[]);
 down({isTrusted:true,pointerId:7,button:0,preventDefault:noop,stopPropagation:noop});
 assert.deepEqual(captures,[7]);
 stopStarterPreview(view);stopStarterPreview(view);
 assert.equal(canvas.parentNode,parent);assert.equal(canvas.style.cssText,'original');
 assert.equal(view.width,1280);assert.equal(view.ships.size,0);
 view.material.dispose();
});

test('pilot window and console share the hull reservoir and leave instruments dry',()=>{
 const view={material:craftMaterial(null,null),scene:new T.Scene(),camera:new T.PerspectiveCamera(),sunDir:new T.Vector3()};
 const v=founderPreview(774).flagship;
 const house=new Pilothouse(view),consoleModel=new HelmConsole(view,{v},helmPlan(v,'sail'));
 house.build();
 updateWetDeck(view.material,1,5,5);
 for(const obj of [house,consoleModel]){
  assert.equal(obj.material.uniforms.wetDeck,wetUniform(view.material));
  assert.match(obj.material.fragmentShader,/wetDeck.x>0\. && \(abs\(k-2\.\)/);
  obj.dispose();
 }
 view.material.dispose();
});

test('rain accumulates, stops splashing and dries independently per renderer',()=>{
 const a={},b={};
 const full=updateWetDeck(a,1,8,8);
 for(let i=0;i<80;i++)updateWetDeck(b,1,i*.1,.1);
 assert.ok(full>.90&&Math.abs(full-wetUniform(b).value.x)<1e-6);
 const drying=updateWetDeck(a,0,28,20);
 assert.ok(drying>0&&drying<full);assert.equal(wetUniform(a).value.y,0);
 assert.equal(wetUniform(b).value.y,1);
 assert.equal(updateWetDeck(a,0,400,372),0);
});

test('winch bow retains separate wet patches twenty seconds after rain',()=>{
 const model=makeShip(founderPreview(774,{lead:'winch'}).flagship);
 const {position,normal,kind}=model.userData.main.geometry.attributes;
 const heights=[];
 for(let i=0;i<kind.count;i++){
  if(position.getX(i)>15&&kind.getX(i)===PLANK&&Math.abs(normal.getY(i))>.9)heights.push(position.getY(i));
 }
 assert.ok(heights.length);
 const y=heights.sort((a,b)=>a-b)[heights.length>>1];
 model.traverse(o=>o.geometry?.dispose());
 const texture=noiseTexture(),{width:n,data}=texture.image;
 const pixel=u=>Math.floor((u-Math.floor(u))*n);
 const sample=(x,z)=>data[4*(pixel(z)*n+pixel(x))+2]/255;
 const base={},full=updateWetDeck(base,1,8,8),after=updateWetDeck(base,0,28,20);
 // Unit upward normal, unfiltered local samples. This is a coverage
 // estimate on a rectangular strip, not a count of visible screen pixels.
 let old=0,now=0,peak=0,total=0;
 for(let i=0;i<160;i++)for(let j=0;j<48;j++){
  const x=15+i*.07,z=(j-24)*.05;
  const pores=sample(x*.064+y*.019,z*.145+y*.019);
  const basin=pores+.18*(sample((x+y*.23)*.153,(z+y)*.153)-.5);
  if(after*(.35+.65*sample(x*.073+y*.019,z*.073+y*.019))>.68)old++;
  if(basin+.36*(after-.64)>.585)now++;
  if(basin+.36*(full-.64)>.585)peak++;
  total++;
 }
 texture.dispose();
 console.log('pool mask above half, samples', {old,now,peak,total});
 assert.ok(now>old&&now>total*.05&&now<peak&&peak<total*.85);
});

test('standard and founder shader retain patina and share rain without wetting shore',context=>{
 const base=craftMaterial(null,null),v=founderPreview(347).flagship;
 const shared=wetMaterial(base,base);
 assert.equal(shared,wetMaterial(base,base));assert.notEqual(shared,base);
 mockAtlas(context);
 try{
  for(const m of [base,shared,wetMaterial(base,launchMaterial(base,v,HULLS[v.type]))]){
   const s={...T.ShaderLib.standard,uniforms:{}};
   m.onBeforeCompile(s);
   assert.ok(s.uniforms.certificate);
   if(m===base){assert.ok(!s.uniforms.wetDeck);continue}
   assert.equal(s.uniforms.wetDeck,wetUniform(base));
   assert.equal(s.fragmentShader.split('float filmCover').length,2);
   assert.ok(s.fragmentShader.indexOf('float filmCover')>s.fragmentShader.indexOf('float roughnessFactor'));
   assert.match(s.fragmentShader,/filmWave=dropRing/);
   assert.ok(s.fragmentShader.includes('bool timber=k=='+WOOD+'.||k=='+PLANK+'.;'));
   assert.ok(s.fragmentShader.includes('if(timber&&wetDeck.y>0.)'));
   assert.ok(s.fragmentShader.includes('smoothstep(.48,.69,basin+.36*(wetDeck.x-.64))'));
   assert.match(s.fragmentShader,/arc\*flash/);
   const film=s.fragmentShader.split('float filmCover')[1].split('roughnessFactor=mix')[0];
   assert.equal(film.match(/texture2D\(/g)?.length,1);
   assert.doesNotMatch(s.fragmentShader,/\\n/);
  }
 }finally{base.dispose()}
});
