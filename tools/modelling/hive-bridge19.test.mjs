import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {bellSpec} from '../../src/game/bellBattle.js';
import {createBattle,order,tick} from '../../src/sim/battle.js';
import {makeShip} from '../../src/view/ships.js';
import {updateMachines} from '../../src/view/sculpt.js';
import {strikeDeck} from '../../src/sim/strikeWing.js';
import {landing,landingTime,rendezvous,cradle} from '../../src/game/flightDeck.js';
import {Pilothouse} from '../../src/view/pilothouse.js';
import {HelmCamera} from '../../src/view/helmCamera.js';
import {BridgeImpact} from '../../src/view/bridgeImpact.js';
const vec=(...p)=>new T.Vector3(...p);
for(const lod of [0,1,2])test('bell lookout '+lod,()=>{
 const w=createBattle(bellSpec()),u=w.ships[0],r=w.ships[3],s=u.s;
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
 const model=makeShip(u,mat,lod),ship={v:u,s,model,length:s.length,beam:s.beam,h:0};
 const {eye,walk}=model.userData.helmSeat;
 assert.equal(walk,undefined);assert.deepEqual(eye,model.userData.pilotEye);
 console.log('eye',eye);
 const base=vec(...eye),old=vec(.065*s.length,s.deck+.293*s.length,.165*s.beam);
 const pads=model.userData.mechanics.filter(p=>p.action.type==='park');
 assert.equal(pads.length,4);
 const cast=(start,dir)=>{
  const meshes=[];model.traverseVisible(o=>{if(o.isMesh)meshes.push(o)});
  return new T.Raycaster(start,dir.normalize(),.01,95).intersectObjects(meshes,false)[0]?.distance??Infinity;
 };
 const pose=()=>{
  ship.sorties=w.flights.filter(f=>f.owner===u.id&&f.delay<=0);
  updateMachines(ship,w.time,.05,w.wind,7);model.updateMatrixWorld(true);
 };
 let caught=false;
 for(let i=0;i<=150;i++){
  if(i===1)assert.equal(order(w,[u.id],'skill',{}),'');
  if(i)tick(w);
  if(i!==0&&i!==54&&i!==130&&(!r.snare||caught))continue;
  if(r.snare)caught=true;
  pose();
  const dx=r.x-u.x,dz=r.z-u.z,c=Math.cos(u.h),a=Math.sin(u.h);
  const target=vec(c*dx+a*dz,0,c*dz-a*dx);
  const legacy=cast(old,target.clone().sub(old));
  console.log(lod,i,u.deployment,'old',legacy,'target',target.toArray());
  if(i===54||i===130)assert.ok(legacy<90);
  for(const h of [0,6,13])for(const dz of [-5,0,5])
   assert.equal(cast(base,target.clone().add(vec(dz,h,0)).sub(base)),Infinity,'target '+i);
 }
 assert.ok(caught);
 // Sweep the inboard wing chord across the aft structure, at full span.
 const rail=strikeDeck(s);
 for(let i=0;i<3;i++){
  const from=rendezvous(rail,i),L=cradle(rail,i).l;
  for(let step=0;step<=30;step++){
   const {p,tilt}=landing(rail,i,landingTime('osprey')*step/30,from);
   if(p[0]>-29)break;
   for(const x of [-.278,-.198,0]){
    const start=vec(x*L,.081*L,0).applyAxisAngle(vec(0,0,1),tilt).add(vec(...p));
    assert.ok(cast(start,vec(0,0,i===1?-1:1))>.636*L,'return '+i+' '+step);
   }
  }
 }
 for(const spread of [0,.09,.18,.27,.36,.45,.54,.63,1]){
  u.deployment=spread;pose();
  for(const dir of [[1,0,0],[1,-.093,0],[0,-.14,-1],[0,0,-1],[.25,-.145,-1]])
   assert.equal(cast(base,vec(...dir)),Infinity,'spread '+spread+' dir '+dir);
 }
 assert.ok(Math.abs(cast(base,vec(0,-1,0))-1.63)<.025);
 const view={center:vec(),scene:new T.Scene(),camera:new T.PerspectiveCamera(),eye:{mode:'pilot',ship,look:Math.atan2(-305,36-eye[0]),tilt:-.098}};
 const house=new Pilothouse(view),cam=new HelmCamera();
 cam.mount(ship,mat);cam.update(view,0);house.update(view.eye,0);
 assert.ok(!house.root);assert.equal(cam.sight.value.x,0);
 assert.ok(view.camera.position.distanceTo(base)<1e-6);
 for(const [W,H] of [[1024,768],[1280,720],[1920,1080]]){
  const c=view.camera;
  c.aspect=W/H;c.updateProjectionMatrix();c.updateMatrixWorld(true);
  const aim=vec(36,5,-305).project(c);
  assert.ok(Math.abs(aim.x)*W/2<2&&Math.abs(aim.y)*H/2<2);
 }
 const impact=new BridgeImpact(view);
 impact.apply({time:1,sequence:2,eventTime:()=>.95,arrived:[{target:u.id,kind:'hit',x:u.x,z:u.z-3,amount:36}]});
 assert.ok(impact.light?.visible);impact.dispose();
});
