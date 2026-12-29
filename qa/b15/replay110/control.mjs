// Offline input rig. The game resolves all camera, water, HUD hit tests,
// keys, pointer capture and simulated shots. No renderer or save slot.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as T from 'three';
import {angle,direction,dist} from '../../../src/math.js';
import {Command} from '../../../src/ui/command.js';
import {OceanHUD} from '../../../src/ui/oceanHUD.js';
import {boardBell} from '../../../src/ui/prologue.js';
import {updateSeat} from '../../../src/ui/battleCamera.js';
import {makeShip} from '../../../src/view/ships.js';
import {waterPoint} from '../../../src/ui/pointGuns.js';

const hook=registerHooks({load(url,ctx,next){
 if(/\.(png|webp|jpg|svg)$/.test(url))return {format:'module',source:'export default "";',shortCircuit:true};
 return next(url,ctx);
}});
const {SeaView}=await import('../../../src/view/sea.js').finally(()=>hook.deregister());

export function watch(spec,w,mode='chart',size=[1280,720]){
 const [width,height]=size,[f]=w.ships;
 const scale=Math.min(width/1536,height/876),camera=new T.PerspectiveCamera(38,width/height,.13,15000);
 const view={width,height,camera,material:new T.MeshStandardMaterial(),ships:new Map(),pilothouse:{},
  scene:new T.Scene(),cameraPhase:0,canvas:{style:{}},yaw:Math.PI+f.h,pitch:.62,distance:510,
  center:new T.Vector3(f.x,4,f.z),screen:SeaView.prototype.screen,ground:SeaView.prototype.ground};
 const messages=[];
 const a={view,scale,W:width/scale,H:height/scale,options:{reduced:true,showNames:true,sensitivity:1},
  audio:{play(){}},say(text){messages.push(text)},show(){assert.fail('unexpected dialog')}};
 const d=Object.assign(Object.create(Command.prototype),{a,spec,w,view,messages,selection:[w.flag],
  targetId:f.focus||0,hover:0,paused:true,bridge:true,mode:'chart',rate:.5,arcs:true,photo:false,
  pointAim:false,pointOwner:0,pointer:{x:-1,y:-1},pressed:new Set(),sweep:0,look:0,tilt:-.07,distance:510,updatePanel(){}});
 const labels=[];
 const c=new Proxy({measureText:s=>({width:s.length*14}),fillText:s=>labels.push(s)},{get:(o,k)=>o[k]??(()=>{})});
 const hud=d.hud=Object.assign(Object.create(OceanHUD.prototype),{p:d,c,canvas:{width,height},panels:[],
  scale:1,levels:[],balloons:[],last:0,watch:{hide(){},update(){}},hail(){},edgeWatch(){}});
 d.labels=labels;
 d.paint=()=>{
  labels.length=0;
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  hud.draw(w.time);
 };
 if(mode==='chart'){
  camera.position.set(f.x-255,490,f.z+96);camera.lookAt(f.x,0,f.z);camera.rotateZ(.073);
 }else{
  const model=makeShip(f,view.material,1);
  model.position.set(f.x,0,f.z);model.rotation.set(0,-f.h,0,'YXZ');model.updateMatrixWorld(true);
  view.ships.set(f.id,{model,v:f,s:f.s,h:f.h,length:f.s.length,beam:f.s.beam,lod:1});
  if(mode==='pilot'&&w.bell)boardBell(d);
  else{
   d.changeView(mode);
   d.look=angle(direction(f,w.ships.find(u=>u.team===1))-f.h);d.tilt=-.07;d.lookHold=12;
  }
  updateSeat(d);view.helmCamera.update(view,500);view.cameraPhase=view.helmCamera.phase;
 }
 d.paint();
 d.key=code=>d.keydown({code,preventDefault(){}});
 d.at=p=>{
  const q=hud.project(p,0);
  assert.ok(q.visible&&q.x>0&&q.x<a.W&&q.y>0&&q.y<a.H,'point must be inside the view');
  assert.ok(dist(waterPoint(view,q,scale),p)<1e-6);
  return q;
 };
 d.click=(p,button=0)=>{
  const e={button,pointerId:7};d.move(e,p);d.down(e,p);d.up(e,p);
 };
 return d;
}
