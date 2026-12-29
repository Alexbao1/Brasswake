import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {crashSample} from '../qa/b15/crash-sample.mjs';
import {createBattle,replay} from '../src/sim/battle.js';
import {signal} from '../src/sim/world.js';
import {BattleFrames} from '../src/view/battleFrames.js';
import {Command} from '../src/ui/command.js';
import {HELM_FOV} from '../src/ui/bridgeFraming.js';
import {OceanHUD} from '../src/ui/oceanHUD.js';

const reference=crashSample();
function run(width,height,quality,reduced=false,c=reference){
 const {spec,record}=c.battle;
 const w=replay(spec,record.commands,record.at),scale=Math.min(width/1536,height/876);
 const ships=new Map(w.ships.map(v=>[v.id,{v,s:v.s,model:new T.Group(),beam:v.s.beam}]));
 const camera=new T.PerspectiveCamera(HELM_FOV,width/height,1.84,15000);
 const view={scene:new T.Scene(),center:new T.Vector3(),ships,quality,sailingSky(){},
  render(){
   const {distance:r,yaw:y,pitch:p,center}=this;
   camera.position.set(r*Math.cos(y)*Math.cos(p),r*Math.sin(p),r*Math.sin(y)*Math.cos(p)).add(center);
   camera.lookAt(center);camera.updateMatrixWorld(true);
  },
  screen(x,y,z){
   const v=new T.Vector3(x,y,z).project(camera);
   return {x:(1+v.x)*width/2,y:(1-v.y)*height/2,visible:Math.abs(v.z)<1};
  }};
 const frames=view.battleFrame=new BattleFrames(w,view);
 const d=Object.assign(Object.create(Command.prototype),{w,spec,view,frames,selection:record.selection.slice(),
  bridge:true,pressed:new Set(),paused:true,rate:record.rate,acc:0,refresh:0,shake:0,targetId:0,arcs:true,
  a:{c,W:width/scale,H:height/scale,scale,options:{reduced,showNames:true},audio:{}},
  hud:{draw(){}},syncConsole(){},updatePanel(){}});
 d.setBridgeCamera();
 const advance=n=>{for(let i=0;i<n;i++)d.frame(1/60)};
 d.command(['play']);
 return {d,w,view,frames,advance};
}
// Inspect the actual canvas clipping scope, including the selected bow marker
// and the broadside and harpoon boundaries. No DOM or GPU is required.
function inspect(d){
 let clipped=false,bow,arc=false,stack=[];
 const ctx=new Proxy({save(){stack.push(clipped)},restore(){assert.ok(stack.length);clipped=stack.pop()},
  clip(rule){assert.equal(rule,'evenodd');clipped=true},measureText(s){return {width:s.length*14}}},
  {get:(o,k)=>o[k]??(()=>{})});
 const hud=Object.assign(Object.create(OceanHUD.prototype),{
  p:d,c:ctx,levels:[],panels:[],scale:1,canvas:{width:1,height:1},watch:{update(){}},hail(){},edgeWatch(){},
  balloons:[],last:0,curve(ps,color,...args){
   if(color==='#ffe3a2'&&ps.length===3)bow={clipped,points:ps.map(p=>this.project(p))};
   if(ps.length===44||ps.length===45)arc=clipped;
   return OceanHUD.prototype.curve.call(this,ps,color,...args);
  }});
 hud.draw(d.frames.time);
 assert.equal(stack.length,0);
 const gap=hud.breakers[0];
 assert.ok(bow);
 assert.equal(bow.clipped,!!gap);assert.equal(arc,!!gap);
 if(gap){
  for(const p of bow.points)assert.ok(((p.x-gap.x)*2/gap.w)**2+((p.y-gap.y)*2/gap.h)**2<1);
  for(const {label} of hud.contact)if(label){
   assert.ok(Math.abs(label.x-gap.x)*2>=label.w+gap.w||Math.abs(label.y-gap.y)*2>=label.h+gap.h);
  }
 }
 return gap;
}
function projection({view,frames}){
 const fx=frames.volumes;
 fx.begin(view,frames.time,7*Math.cos(frames.w.wind),7*Math.sin(frames.w.wind));
 fx.finish();
 const p=new T.Vector3(),m=new T.Matrix4();
 return [fx.spray.mesh,fx.shells.mesh].map(mesh=>{
  const box=new T.Box2(),pos=mesh.geometry.attributes.position;
  // Shell bodies and splinters share a batch. A captain in the newer
  // engagement has also fired. Keep measuring the wood itself.
  const skip=mesh===fx.shells.mesh?frames.shots.length:0;
  for(let i=skip;i<mesh.count;i++){
   mesh.getMatrixAt(i,m);
   for(let j=0;j<pos.count;j++){
    p.fromBufferAttribute(pos,j).applyMatrix4(m);
    box.expandByPoint(view.screen(p.x,p.y,p.z));
   }
  }
  return {n:mesh.count-skip,width:box.max.x-box.min.x,height:box.max.y-box.min.y,
   transforms:mesh.instanceMatrix.array.slice(0,16*mesh.count)};
 });
}
function recoil({view,frames},id){
 const ship=view.ships.get(id),{model,pose}=ship;
 ship.h=pose.h;model.position.set(pose.x,0,pose.z);model.rotation.set(0,-pose.h,0,'YXZ');
 frames.wreck(ship,frames.time);
 return {x:model.position.x-pose.x,z:model.position.z-pose.z,yaw:model.rotation.y+pose.h,heel:model.rotation.x};
}

for(const rules of [10,11])test('规则 '+rules+' 首战撞船 · 真实半速原镜头，两档画质均能让出箭头和虚线，暂停和离场不留缺口',()=>{
 const c=rules===10?reference:crashSample(12,rules),{spec,record}=c.battle;
 assert.equal(spec.rules,rules);
 for(const [W,H,quality] of [[1440,900,2],[1280,720,0]]){
  const r=run(W,H,quality,false,c),{d,w,frames,advance}=r;
  advance(76);assert.equal(inspect(d),undefined);
  advance(56);
  const snapshot=structuredClone(w),zone=inspect(d),shape=projection(r);
  const e=w.events.find(e=>e.kind==='crash');
  assert.ok(zone&&Math.abs(frames.time-e.t-.45)<1e-7);
  assert.equal(d.view.distance,921);
  const [spray,wood]=shape;
  assert.deepEqual([spray.n,wood.n],quality?[19,10]:[9,4]);
  assert.ok(spray.width>(quality?46:30)&&spray.height>25&&wood.width>25);
  const a=recoil(r,e.a),b=recoil(r,e.b);
  assert.ok(a.x*b.x+a.z*b.z<0&&Math.abs(a.yaw)<.08&&Math.abs(b.yaw)<.08);
  const t=frames.time;
  d.command(['play']);advance(8);
  // The camera keeps following while paused. Freeze world transforms
  // exactly, but the HUD must reproject them under the current camera.
  assert.equal(frames.time,t);
  const paused=inspect(d),q=d.view.screen(e.x,6,e.z);
  assert.deepEqual([paused.x,paused.y],[q.x/d.a.scale,q.y/d.a.scale]);
  assert.deepEqual(projection(r).map(p=>p.transforms),shape.map(p=>p.transforms));
  assert.deepEqual(recoil(r,1),a);
  assert.deepEqual(w,snapshot);assert.deepEqual(w,replay(spec,record.commands,w.tick));
  d.command(['play']);advance(152);
  assert.equal(inspect(d),undefined);
  assert.deepEqual(recoil(r,1),{x:0,z:0,yaw:0,heel:0});
  assert.equal(d.shake,0);frames.dispose();
 }
});
test('减弱动态 · 可辨碰撞但不挪动船模、不偏转，碰撞中仍能立即操舵',()=>{
 const normal=run(1440,900,2),reduced=run(1440,900,2,true);
 normal.advance(132);reduced.advance(132);
 const a=recoil(normal,1),b=recoil(reduced,1);
 assert.deepEqual([b.x,b.z,b.yaw],[0,0,0]);
 assert.ok(Math.abs(b.heel)<Math.abs(a.heel)*.35);
 const [water]=projection(reduced);
 assert.ok(inspect(reduced.d)&&water.width>30&&water.width<projection(normal)[0].width);
 assert.deepEqual(normal.w,reduced.w);
 const {d,w}=reduced;
 d.a.audio.play=()=>{};
 d.keydown({code:'KeyA',preventDefault(){}});
 assert.equal(w.commands.at(-1).key,'helm');assert.equal(w.commands.at(-1).args.value,-1);
 normal.frames.dispose();reduced.frames.dispose();
});
test('视野外两艘敌船相撞不会挖空射界或生成水花、木片',()=>{
 const w=createBattle({rules:9,friends:['swift'],enemies:['kite','swift'],weather:'mist',reefs:[],
  deployment:[{x:0,z:0,h:0},{x:930,z:340,h:0},{x:958,z:343,h:0}]});
 const view={scene:new T.Scene(),ships:new Map(),quality:2,distance:921,screen:()=>assert.fail('hidden contact projected')};
 const frames=view.battleFrame=new BattleFrames(w,view);
 signal(w,'crash',w.ships[1],{a:2,b:3,normal:0,closing:14});
 const hud=Object.assign(Object.create(OceanHUD.prototype),{p:{w,view,frames}});
 hud.impactAreas(.45);
 assert.deepEqual(hud.breakers,[]);
 const fx=frames.volumes;fx.begin(view,.45,0,0);fx.finish();
 assert.equal(fx.spray.mesh.count+fx.shells.mesh.count,0);
 frames.dispose();
});
