import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeShip} from '../../src/view/ships.js';
import {founderPreview} from '../../src/game/founder.js';
import {Forge} from '../../src/view/forge.js';
import {fitWorkingTimber} from '../../src/view/workingFinish.js';
import {shipWheel,finishCabin} from '../../src/view/helmCraft.js';

const profiles={kite:[.408,2.08,2.38],freight:[.408,3.22,3.65],winch:[.466,2.16,3.08],swift:[.342,2.12,2.81]};
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
for(const [type,[r,width,extent]] of Object.entries(profiles))test(type+' joinery and deck clearance',()=>{
 const v=founderPreview(42,{lead:type,tune:0,parts:[],flag:2}).flagship;
 for(const lod of [0,1,2]){
  const model=makeShip(v,mat,lod),{walk,eye}=model.userData.helmSeat;
  const [x,h,z]=eye,top=h-walk.eyeHeight,k={type,lod};
  const drum=new Forge('helm',lod,true),b=new Forge('watch-'+type,lod,true);
  shipWheel(drum,k,r);finishCabin(b,k,x,top,z,width,x+extent,x-1.37);
  for(const f of [drum,b]){
   fitWorkingTimber(f,'helm');
   assert.ok([...f.p,...f.c].every(Number.isFinite));
   assert.equal(f.k.length*3,f.p.length);
  }
  const wheel=walk.wheel,old=wheel.geometry.attributes.position.count/3;
  wheel.geometry.dispose();wheel.geometry=drum.geometry();
  const extra=b.k.length?b.mesh(mat):null;
  if(extra)model.add(extra);
  const total=(drum.k.length+b.k.length)/3;
  console.log(type,lod,'old',old,'wheel',drum.k.length/3,'furniture',b.k.length/3,'net',total-old);
  assert.ok(total<[4000,1600,300][lod]);
  assert.ok(wheel.geometry.attributes.normal.array.every(Number.isFinite));
  for(let j=0;j<drum.p.length;j+=3){
   const [u,v,w]=drum.p.slice(j,j+3),radius=Math.hypot(v,w);
   assert.ok(radius<=r+.104001&&u>=-.132&&u<.035);
   assert.ok(wheel.position.y+radius<h);
   assert.ok(wheel.position.x+u>x+.41+.25);
  }
  const ray=new T.Raycaster();
  for(let i=0;i<4;i++){
   wheel.rotation.x=i*.339;
   model.updateMatrixWorld(true);
   ray.ray.origin.fromArray(eye);ray.far=Infinity;
   for(const d of [0,90,-90]){
    ray.ray.direction.set(Math.cos(d*Math.PI/180),0,Math.sin(d*Math.PI/180));
    assert.equal(ray.intersectObject(model,true).length,0,'view '+d+' lod '+lod);
   }
  }
  ray.ray.direction.set(0,-1,0);ray.far=1.7;
  for(const a of walk.zones)for(let i=0;i<=14;i++)for(let j=0;j<=10;j++){
   ray.ray.origin.set(T.MathUtils.lerp(a.x0,a.x1,i/14),T.MathUtils.lerp(a.y0,a.y1,i/14)+1.85,T.MathUtils.lerp(a.z0,a.z1,j/10));
   assert.equal(ray.intersectObjects(extra?[wheel,extra]:[wheel]).length,0,'walking volume');
  }
  if(type==='swift'&&extra){
   const axis=new T.Vector3(-.944,.33,0).normalize();
   ray.ray.origin.set(x+1.51,top+1.264,z-width*.5+.29).addScaledVector(axis,.5);
   ray.ray.direction.copy(axis).negate();
   const hit=ray.intersectObject(extra)[0];
   assert.ok(hit&&hit.distance>.39,'trumpet bore');
  }
  model.traverse(o=>o.geometry?.dispose());
 }
});
