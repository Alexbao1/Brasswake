import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {vessel,HULLS} from '../../src/game/hulls.js';
import {makeShip} from '../../src/view/ships.js';
import {updateMachines} from '../../src/view/sculpt.js';
import {finSpray} from '../../src/view/effects.js';

test('living hulls omit the bower and whale foils cross the water under way',()=>{
 for(const type of ['dawn','leviathan','choir','ray','diver']){
  const s=HULLS[type],v=Object.assign(vessel(type,1),{speed:s.speed,h:0,x:0,z:0,shaft:s.speed});
  const model=makeShip(v,undefined,0),ship={s,v,model},parts=model.userData.mechanics;
  assert.ok(!parts.some(p=>p.action.type==='bower'),type);
  let count=0;
  const fx={mist:{put(x,y,z){assert.ok(Number.isFinite(x+y+z));count++}}};
  for(let i=0;i<145;i++){
   count=0;
   updateMachines(ship,i/32,1/32,0,8);
   finSpray(fx,ship,{height:()=>0},1/32,i%2===0);
   assert.ok(count<=(i%2===0?4:8));
  }
  assert.ok(parts.every(p=>p.mesh.quaternion.toArray().every(Number.isFinite)),type);
  if(type==='dawn'||type==='leviathan'){
   assert.equal(ship.finContacts.length,4);
   assert.ok(ship.finContacts.every(p=>p.force>0),type);
   for(let i=0;i<32;i++)finSpray(fx,ship,{height:()=>100},1/32,false);
   count=0;
   finSpray(fx,ship,{height:()=>100},1/32,false);
   assert.equal(count,0);
  }
 }
});

test('kite retrofit exhaust clears original cabin and windows',()=>{
 const v=vessel('kite',1),mesh=fit=>makeShip({...v,fit},undefined,1).userData.main.geometry.attributes;
 const base=mesh([0,0,0,0]),p=base.position,points=new Set(),cabin=[];
 const vec=(p,i)=>new T.Vector3().fromBufferAttribute(p,i);
 for(let i=0;i<p.count;i++)points.add(vec(p,i).toArray().join(','));
 for(let i=0;i<p.count;i+=3)if([21,5].includes(base.kind.getX(i)))cabin.push([vec(p,i),vec(p,i+1),vec(p,i+2)]);
 assert.ok(cabin.length);
 for(const fit of [[0,1,0,0],[0,0,0,2]]){
  const {position:q}=mesh(fit),ray=new T.Ray(),out=new T.Vector3();
  let added=0;
  for(let i=0;i<q.count;i+=3){
   const a=vec(q,i);
   if(a.x>0||points.has(a.toArray().join(',')))continue;
   const b=vec(q,i+1),c=vec(q,i+2);
   added++;
   for(const [u,w] of [[a,b],[a,c],[b,c]]){
    ray.origin.copy(u);ray.direction.subVectors(w,u).normalize();
    for(const tri of cabin)if(ray.intersectTriangle(...tri,false,out))
     assert.ok(out.distanceToSquared(u)>=u.distanceToSquared(w),fit.join(','));
   }
  }
  assert.ok(added);
 }
});
