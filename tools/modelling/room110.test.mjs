import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeShip} from '../../src/view/ships.js';
import {founderPreview} from '../../src/game/founder.js';
// Baseline main hull plus static wheelhouse triangles, excluding moving parts.
const baseline={freight:[57192,21647,8772],kite:[65044,20905,6100],swift:[49048,15657,4908],winch:[96645,33352,10236]};
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
for(const lead of ['freight','kite','swift','winch'])test(lead,()=>{
 const v=founderPreview(42,{lead,tune:0,parts:[],flag:2}).flagship;
 for(const lod of [0,1,2]){
  const m=makeShip(v,mat,lod);m.updateMatrixWorld(true);
  const {shell,walk}=m.userData.helmSeat;
  const p=shell.geometry.attributes.position;
  const heights=[walk.start[1]-1.63,walk.route.at(-1)[1]-1.63];
  let count=0,tenons=0;
  for(let i=0;i<p.count;i+=3){
   const face=h=>[0,1,2].every(j=>Math.abs(p.getY(i+j)-h)<1e-5);
   if(!heights.some(h=>face(h)||face(h-.118)))continue;
   const w=Math.max(...[0,1,2].map(j=>p.getX(i+j)))-Math.min(...[0,1,2].map(j=>p.getX(i+j)));
   if(Math.abs(w-.18)<1e-5){
    if(heights.some(face))count++;else tenons++;
   }
  }
  assert.equal(count,0,'coplanar post caps');
  assert.equal(tenons,16,'eight housed posts');
  const total=(p.count+m.userData.main.geometry.attributes.position.count)/3;
  console.log(lead,lod,total,total-baseline[lead][lod]);
  assert.ok(total<=baseline[lead][lod]+(!lod&&lead==='freight'?5200:0));
  const ray=new T.Raycaster();
  function check(a,d,z,h0,h1){
   for(let i=0;i<=4;i++){
    const t=i/4,x=a+t*(d-a),y=h0+t*(h1-h0);
    for(const h of [0,-.33]){
     ray.set(new T.Vector3(x,y+h,z-.16),new T.Vector3(0,0,1));ray.far=.18;
     assert.ok(ray.intersectObject(m,true).length,'rail and post '+[x,y+h,z]);
    }
   }
  }
  const [[,,lane],[end],[front]]=walk.route;
  for(const side of [-1,1]){
   check(front,end,lane+side*.605,heights[1]+.95,heights[0]+.95);
   if(lead==='freight'){
    for(const [a,d,w] of [[-16.94,-10.32,1.94],[-30.5,-28.14,1.72]]){
     const zone=walk.zones.find(q=>q.x0===a&&q.x1===d);
     const y=t=>zone.y0+t*(zone.y1-zone.y0)+.92;
     check(a+.035*(d-a),d-.035*(d-a),-1.42+side*(w/2-.07),y(.035),y(.965));
    }
   }
  }
 }
});
