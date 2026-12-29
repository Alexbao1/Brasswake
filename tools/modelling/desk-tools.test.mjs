import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {vessel} from '../../src/game/hulls.js';
import {plansFor,helmPlan} from '../../src/game/helmPlan.js';
import {deskTools} from '../../src/view/helmCounter.js';
import {HelmConsole} from '../../src/view/helmConsole.js';
import {GLASS,IVORY,PLANK} from '../../src/view/forge.js';

test('all nine counters keep spyglass and writing set clear of the dials',()=>{
 const sizes=[[1280,720],[1440,900],[1920,1080],[2560,1080]];
 assert.equal(plansFor.length,9);
 for(const family of plansFor){
  const sail=['kite','swift','freight','winch'].includes(family);
  const v=vessel(sail?family:'swift',1);
  const layout=helmPlan(v,sail?'sail':family);
  assert.equal(layout.family,family);
  const camera=new T.PerspectiveCamera(38,1,.15,15000),scene=new T.Scene();
  const helm=new HelmConsole({scene,camera},{v},layout);
  const {shelf}=helm,tools=deskTools(layout);
  const {position,kind}=shelf.geometry.attributes;
  assert.equal(helm.root.children.length,2);
  assert.equal(shelf.material,helm.base.material);
  assert.equal(Math.sign(tools.spy[0]),family==='twin'?1:-1);
  assert.ok(tools.spy[0]*tools.book[0]<0);
  const local=new T.Vector3(),lens=[],pages=[],barrel=[];
  for(let i=0;i<position.count;i++){
   local.fromBufferAttribute(position,i);
   if(local.z<-162)continue;
   if(kind.getX(i)===GLASS)lens.push(local.clone());
   if(kind.getX(i)===IVORY)pages.push(local.clone());
   if(kind.getX(i)===PLANK&&Math.abs(local.x-tools.spy[0])<75)barrel.push(local.clone());
  }
  assert.ok(lens.length&&pages.length&&barrel.length);
  let edge=Infinity;
  for(const [w,h] of sizes){
   camera.aspect=w/h;camera.updateProjectionMatrix();
   helm.update(w,h,1);scene.updateMatrixWorld(true);
   const project=p=>{
    const q=p.clone().applyMatrix4(shelf.matrixWorld).project(camera);
    return [q.x*w*.5,(q.y+1)*h*.5];
   };
   for(const [id,[x,y,z,width,height]] of Object.entries(tools)){
    const [cx,cy]=project(new T.Vector3(x,y,z));
    const [right,top]=project(new T.Vector3(x+width/2,y+height/2,z));
    const dx=right-cx,dy=top-cy;
    assert.ok(Math.abs(cx)-dx>385&&cy-dy>0&&cy+dy<h,family);
    edge=Math.min(edge,w/2-Math.abs(cx)-dx);
    const points=id==='spy'?lens:pages;
    for(const p of points){
     const [px,py]=project(p);
     assert.ok(Math.abs(px)<w*.5&&py>0&&py<h,family+' clipped');
     assert.ok(Math.abs(px-cx)<=dx+16&&Math.abs(py-cy)<=dy+16,family+' misaligned');
    }
   }
  }
  assert.ok(edge>=0,family+' '+edge);
  assert.ok(position.count/3<9500);
  console.log(family,position.count/3,'triangles, min edge',edge.toFixed(1));
  helm.dispose();
 }
});
