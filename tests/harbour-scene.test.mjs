import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {shores,globalPoint,localPoint,QUAY_EDGE,islets} from '../src/game/archipelago.js';
import {alongside,pierInfo} from '../src/game/pilotage.js';
import {HULLS} from '../src/game/hulls.js';
import {Forge} from '../src/view/forge.js';
import {apron,pierDeck,pierFront,cleats,liftAt,mooringPlan} from '../src/view/harbourWorks.js';
import {channelPose} from '../src/view/workingCraft.js';
import {quayShift,workerPose} from '../src/view/stevedores.js';
import {archipelago} from '../src/view/coast.js';
import {cruiseIslands} from '../src/view/archipelago.js';
import {settleHarbour} from './harbour-stream.mjs';

const near=(a,b,e=1e-4)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b);
function complexity(root){
 const total={draws:0,triangles:0};
 root.traverseVisible(m=>{
  if(!m.geometry)return;
  total.draws++;
  const {index,attributes,drawRange}=m.geometry;
  const used=Math.max(0,Math.min(drawRange.count,(index||attributes.position).count-drawRange.start));
  total.triangles+=used/3*(m.isInstancedMesh?m.count:1);
 });
 return total;
}
function settle(root,at,d,context={}){
 settleHarbour(45,i=>root.userData.stream(at,d,16/9,4+i/60,context));
 root.updateMatrixWorld(true);
}
test('apron fenders, true berth and facing agree with the pilotage geometry',()=>{
 assert.equal(pierFront,QUAY_EDGE);
 for(const land of shores){
  const b=new Forge('apron',1);apron(b,land.r,land.port);
  let seaward=-Infinity;
  for(let i=2;i<b.p.length;i+=3)seaward=Math.max(seaward,b.p[i]);
  assert.ok(seaward<=land.r+QUAY_EDGE+.001);
  near(seaward,land.r+QUAY_EDGE,.012);
  for(const key of ['swift','kite','winch','dock','regent']){
   const s=HULLS[key],u={...s,...alongside(land.port,s)};
   for(const reverse of [false,true]){
    u.h=land.yaw+Math.PI*Number(reverse);
    const q=pierInfo(u,s,land.port);
    assert.ok(q.safe);
    const lines=mooringPlan(land,u);
    assert.equal(lines.length,4);
    const origin=localPoint(land,u);
    for(const line of lines){
     assert.ok(line.origin[2]<origin.z,'moor from the side facing shore');
     assert.equal(line.target[2],land.r+41);
     assert.ok(cleats.includes(line.target[0]));
     assert.ok(line.target[1]>pierDeck);
    }
   }
  }
 }
});
test('the launch and skiff stay inside separate flooded lanes throughout each turn',()=>{
 for(const land of shores)for(const side of [-1,1]){
  const length=side<0?13.1:10.8,beam=side<0?4.4:3.8;
  for(let i=0;i<=540;i++){
   const t=i/10,q=channelPose(t,land,side),next=channelPose(t+.01,land,side);
   assert.ok((next.x-q.x)*Math.cos(q.h)+(next.z-q.z)*Math.sin(q.h)>0,'positive forward speed');
   for(const f of [-1,1])for(const g of [-1,1]){
    const x=q.x+.5*(length*f*Math.cos(q.h)-beam*g*Math.sin(q.h));
    const z=q.z+.5*(length*f*Math.sin(q.h)+beam*g*Math.cos(q.h))-land.r;
    assert.ok(x*side>6.46&&x*side<41.4,'no pier intersection');
    assert.ok(z>-12.25&&z<30.4,'no seawall or berth intersection');
   }
  }
 }
});
test('the hoist lifts above people and the rail before traversing in either direction',()=>{
 for(const land of shores)for(const side of [-1,1]){
  let loaded=false,empty=false;
  for(let i=0;i<501;i++){
   const p=liftAt(i/20,land.r,side,land.port),z=p.z-land.r;
   assert.ok(p.floor>=2.06&&p.floor<=18.451);
   if(z>-24.9999&&z<9.3999)near(p.floor,18.45);
   if(z>9.39&&p.floor<2.21&&p.cargo)loaded=true;
   if(z<-24.99&&p.floor<10.12&&!p.cargo)empty=true;
  }
  assert.ok(loaded&&empty);
 }
});
test('the two walking lanes stay on deck and each step meets the quay',()=>{
 for(const land of shores){
  const crew=quayShift(land);
  assert.ok(crew.length>=48);
  assert.ok(crew.filter(a=>a.parcel).length>=12);
  for(const a of crew)for(let i=0;i<160;i++){
   const q=workerPose(a,i*.89);
   assert.ok([q.x,q.y,q.z,q.h].every(Number.isFinite));
   if(a.kind==='wharf'){
    assert.ok(q.z>36.2&&q.z<39.5&&Math.abs(q.x)<63);near(q.y,pierDeck);
   }else if(a.kind==='ramp'){
    assert.ok(Math.abs(q.x-a.x)<1.1&&q.z<33.5&&q.z>-34.9);
    if(q.z>-3.89)near(q.y,pierDeck);
    if(q.z< -15)near(q.y,9.53);
   }else if(a.kind==='market')assert.ok(q.z< -23.9&&q.z> -26.8);
  }
 }
});
test('all ports stream at true world coordinates, cull, and release instance buffers',()=>{
 const root=cruiseIslands(null);
 const cliffs=root.children.find(q=>q.userData.visibility);
 assert.ok(cliffs);
 let disposed=0;
 for(const land of shores){
  const s=HULLS.kite,ship={...s,...alongside(land.port,s),moored:true};
  const at={...ship,y:12},ctx={yaw:land.yaw+1.26,pitch:.271,ship,quality:1};
  settle(root,at,173,ctx);
  const port=root.getObjectByName('Harbour '+land.port);
  assert.ok(port);
  assert.equal(disposed,land.port);
  assert.ok(port.getObjectByName('Inner basin').visible);
  const lines=port.getObjectByName('Mooring lines');
  assert.ok(lines.visible&&lines.children.length===1);
  const crew=port.getObjectByName('Vests');
  assert.ok(crew.count>=48);
  crew.addEventListener('dispose',()=>disposed++);
  const pos=port.localToWorld(new Vector3(0,0,land.r+QUAY_EDGE));
  const expected=globalPoint(land,0,land.r+QUAY_EDGE);
  near(pos.x,expected.x,1e-7);near(pos.z,expected.z,1e-7);
  const full=complexity(port),scene=complexity(root),atlas=complexity(cliffs);
  assert.ok(full.triangles<160000&&full.draws<36,JSON.stringify(full));
  assert.ok(atlas.triangles<68000&&atlas.draws<=5,JSON.stringify(atlas));
  assert.ok(scene.triangles<215000&&scene.draws<41,JSON.stringify(scene));
  port.traverse(m=>{
   const g=m.geometry;
   if(g)assert.ok(Number.isFinite(g.boundingSphere.radius),m.name);
  });
  settle(root,at,189,{...ctx,quality:0,ship:null});
  assert.ok(!lines.visible);assert.ok(crew.count<42);
  settle(root,at,2400,ctx);
  const low=complexity(port);
  assert.ok(low.triangles<12000&&low.draws<=3,JSON.stringify(low));
 }
 settle(root,{x:1e7,y:0,z:1e7},180);
 assert.equal(root.children.length,1);
 assert.equal(root.children[0],cliffs);assert.equal(complexity(root).triangles,0);
 assert.equal(disposed,shores.length);
});
test('at a low camera angle distant land is visible before the old overhead radius',()=>{
 const root=cruiseIslands(null),land=shores[0];
 const at=globalPoint(land,0,land.r+2490);
 settle(root,at,11,{yaw:land.yaw+Math.PI*.5,pitch:.018});
 assert.ok(root.getObjectByName('Distant headland')?.visible);
 assert.ok(!root.getObjectByName('Inner basin')?.visible);
 const rock=islets[0];
 settle(root,{x:rock.x,y:11,z:rock.z+252},189);
 assert.ok(root.getObjectByName('Reef '+rock.id));
});
test('the inspection backdrop stays out of the reverse battery and combat cameras',()=>{
 const demo=archipelago(null,1,true);
 const yard=demo.getObjectByName('Gallery service quay');
 assert.ok(yard);
 const tug=demo.getObjectByName('Harbour ferry');
 demo.userData.stream({},134,1.77,1);
 const x=tug.position.x;
 demo.userData.stream({},134,1.77,3);
 assert.notEqual(tug.position.x,x);
 demo.userData.stream({},134,1.77,5,{yaw:-1.116});
 assert.equal(yard.visible,false);
 const battle=archipelago(null,1,false);
 assert.equal(battle.getObjectByName('Gallery service quay'),undefined);
});
