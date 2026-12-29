import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {founderPreview} from '../../src/game/founder.js';
import {updateMachines} from '../../src/view/sculpt.js';
import {HULLS,vessel} from '../../src/game/hulls.js';
import {makeShip} from '../../src/view/ships.js';
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const types=['kite','freight','winch','swift'];
const boat=lead=>founderPreview(42,{lead,tune:0,parts:[],flag:2}).flagship;
// Audit the integrated assembly, including the independently moving
// needle. Counting only children[0] missed it, and depended on child order.
function cost(shell,lod){
 const triangles=g=>(g.index??g.attributes.position).count/3;
 let total=0,draws=0;
 shell.traverse(o=>{if(o.isMesh){total+=triangles(o.geometry);draws++}});
 assert.equal(draws,lod===0?3:2);
 assert.ok(triangles(shell.geometry)<5000,'cabin and static furnishings');
 assert.ok(total-triangles(shell.geometry)<[3000,1000,300][lod],'moving parts');
 assert.ok(total<[7200,3500,1600][lod],`integrated wheelhouse ${lod}: ${total}`);
 return total;
}
for(const lead of types)test(lead+' deck@1',()=>{
 const v=boat(lead),s=HULLS[lead],m=makeShip(v,mat,0);
 m.updateMatrixWorld(true);
 const {eye,walk:w,shell,forward,up}=m.userData.helmSeat;
 assert.equal(shell.parent,m);assert.equal(w.wheel.parent,shell);assert.equal(w.wheel.rotation.x,0);
 assert.equal(shell.material,m.userData.main.material);
 assert.deepEqual(forward,[1,0,0]);assert.deepEqual(up,[0,1,0]);
 assert.equal(w.eyeHeight,1.63);assert.equal(w.radius,1.28);
 assert.deepEqual(w.route[0],w.start);assert.deepEqual(w.route.at(-1),eye);
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,2.15);
 let delta=0;
 function probe(x,y,z){
  ray.ray.origin.set(x,y+1.85,z);
  const h=ray.intersectObject(m,true)[0];
  assert.ok(h&&Math.abs(h.point.y-y)<.14,[x,y,z,h?.point.y,h?.object.geometry.attributes.kind.getX(h.face.a)].join('/'));
  delta=Math.max(delta,Math.abs(h.point.y-y));
 }
 for(const a of w.zones){
  assert.ok(a.x0<a.x1&&a.z0<a.z1&&a.axis==='x');
  for(let i=0;i<=8;i++)for(let j=0;j<=4;j++){
   probe(T.MathUtils.lerp(a.x0,a.x1,i/8),T.MathUtils.lerp(a.y0,a.y1,i/8),T.MathUtils.lerp(a.z0,a.z1,j/4));
  }
 }
 for(let i=1;i<w.route.length;i++)for(let j=0;j<=20;j++){
  const [x,y,z]=w.route[i].map((v,k)=>T.MathUtils.lerp(w.route[i-1][k],v,j/20));
  const zones=w.zones.filter(a=>a.x0<=x+1e-7&&a.x1>=x-1e-7&&a.z0<=z+1e-7&&a.z1>=z-1e-7);
  assert.ok(zones.length);
  for(const a of zones)assert.ok(Math.abs(a.y0+(x-a.x0)/(a.x1-a.x0)*(a.y1-a.y0)+1.63-y)<.001);
  probe(x,y-1.63,z);
 }
 const sight=()=>{
  ray.ray.origin.fromArray(eye);ray.far=Infinity;
  return [-90,-15,0,15,90].map(d=>{
   ray.ray.direction.set(Math.cos(d*Math.PI/180),0,Math.sin(d*Math.PI/180));
   const h=ray.intersectObject(m,true)[0];return h?+h.distance.toFixed(2):Infinity;
  });
 };
 const initial=sight();
 assert.equal(initial[2],Infinity);assert.equal(initial[0],Infinity);assert.equal(initial[4],Infinity);
 const ship={model:m,v:{...v,x:0,z:0,h:0,speed:6,canvas:1},s,length:s.length,beam:s.beam};
 const costs=[cost(shell,0)],underway=[];
 for(const wind of [-1.57,1.57]){
  for(let i=0;i<32;i++)updateMachines(ship,i*.1,.1,wind,9);
  m.updateMatrixWorld(true);underway.push(sight());
  for(const i of [0,2,4])assert.equal(underway.at(-1)[i],Infinity);
  assert.equal(m.userData.helmSeat.shell,shell);
 }
 for(const lod of [1,2]){
  const other=makeShip({...v,paint:2,skin:lod===2?1:0},mat,lod),seat=other.userData.helmSeat;
  assert.equal(other.children.filter(o=>o.name==='艉楼舵位').length,1);
  assert.deepEqual(seat.eye,eye);assert.deepEqual(seat.walk.zones,w.zones);costs.push(cost(seat.shell,lod));
 }
 console.log(s.name,lead,'start',w.start,'eye',eye,'cost',costs,'error',delta.toFixed(3),'sea',underway);
 assert.ok(costs[1]<costs[0]&&costs[2]<costs[1]);
 assert.equal(makeShip(vessel(lead,1),mat,2).userData.helmSeat,undefined);
});
test('Dawn keeps the seated camera only',()=>assert.equal(makeShip(vessel('dawn',1),mat,2).userData.helmSeat.walk,undefined));
