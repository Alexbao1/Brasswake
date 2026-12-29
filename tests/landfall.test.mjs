import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial,Vector3} from 'three';
import {dist} from '../src/math.js';
import {berths,shores,islets,globalPoint} from '../src/game/archipelago.js';
import {coastClearance,mainlandRange} from '../src/game/world/coasts.js';
import {observedLocally} from '../src/game/chartPosition.js';
import {pierDeck} from '../src/view/harbourWorks.js';
import {portAppearance,portGlows,islandReach} from '../src/view/landfall.js';
import {cruiseIslands} from '../src/view/archipelago.js';

const far={x:1e6,y:0,z:0};
function onLine(m){
 const b=berths[1],scale=1-m/dist(berths[0],b);
 return {x:b.x*scale,z:b.z*scale,y:11};
}
function stream(root,p,weather='fair',quality=1,diagonal=false){
 const at=diagonal?{...berths[5],y:110}:p;
 return root.userData.stream(at,diagonal?2180:23,1.6,123,{
  observer:p,quality,weather,pitch:diagonal?1.2:.05,yaw:diagonal?.9:2.4
 });
}
test('八港进港灯位与码头实物重合，前方先见灯，背岸没有透视灯，最近岬角始终显形',()=>{
 for(const land of shores){
  const lights=portGlows(land),pos=lights.geometry.attributes.position;
  assert.equal(pos.count,2);
  for(const j of [0,1]){
   const x=j?65:-65;
   assert.equal(pos.getX(j),x);
   assert.ok(Math.abs(pos.getY(j)-pierDeck-4.44)<1e-5);
   assert.equal(pos.getZ(j),land.r+41);
  }
  assert.ok(lights.material.depthTest&&!lights.material.depthWrite);
  lights.material.dispose();lights.geometry.dispose();
  const q=globalPoint(land,93,land.r+148+2650);
  const s=portAppearance(land,q,'fair');
  assert.ok(s.red>.2&&s.green>.2);
  assert.equal(s.shore,0);assert.equal(s.town,0);
  assert.equal(observedLocally({fleet:[q]},berths[land.port]),false);
  const rear=globalPoint(land,0,-land.r-950);
  const r=portAppearance(land,rear,'fair');
  assert.equal(r.red+r.green,0);
  for(const weather of ['fair','squall','mist']){
   for(const b of land.parts){
    const p=globalPoint(land,b.x,b.z-b.r-520);
    assert.equal(portAppearance(land,p,weather).shore,1);
   }
  }
 }
});
test('赤炉港实船 057° 接近，晴雨雾先引航灯、再原报告、后屋顶，着色单调',()=>{
 for(const w of ['fair','squall','mist','fog','wind']){
  let glimpse=0,sight=0,roofs=0,prior={shore:0,town:0};
  for(let d=3100;d>150;d-=10){
   const p=onLine(d),s=portAppearance(shores[1],p,w);
   if(!glimpse&&s.red>.1&&s.green>.1)glimpse=d;
   if(!sight&&observedLocally({fleet:[p]},berths[1],w!=='fair'))sight=d;
   if(!roofs&&s.town>.001)roofs=d;
   for(const key of ['town','shore']){
    assert.ok(s[key]>=prior[key]&&s[key]-prior[key]<.08,w+' '+d+' '+key);
   }
   if(!sight)assert.ok(s.shore<.08&&s.town===0);
   prior=s;
  }
  assert.ok(glimpse>sight&&sight>roofs&&roofs>0);
  assert.ok(Math.abs(sight-(w==='fair'?1660:690))<=10);
  assert.equal(prior.shore,1);assert.equal(prior.town,1);
 }
});
test('按旗舰而非镜头判断远岛，灯雾材质一次释放，三档画质均保留近礁',()=>{
 for(const quality of [0,1,2]){
  const basis=new MeshStandardMaterial({vertexColors:true}),root=cruiseIslands(basis);
  const point=onLine(2250);
  stream(root,point,'fair',quality);
  const port=root.getObjectByName('Harbour 1');
  assert.ok(port);
  const light=port.getObjectByName('Harbour leading lights'),
   cliff=port.getObjectByName('Distant headland'),roofs=port.getObjectByName('Distant roofs');
  assert.ok(light.visible&&cliff.visible&&!roofs.visible);
  const gains=light.material.uniforms.power.value.clone(),alpha=cliff.material.opacity;
  assert.ok(alpha<.04&&alpha>0);
  stream(root,point,'fair',quality,true);
  assert.ok(port.visible&&!roofs.visible);
  assert.equal(alpha,cliff.material.opacity);
  assert.ok(light.material.uniforms.power.value.equals(gains));
  port.updateMatrixWorld();
  const lamp=light.localToWorld(new Vector3(-65,pierDeck+4.44,shores[1].r+41));
  assert.ok(dist(lamp,globalPoint(shores[1],-65,shores[1].r+41))<1e-6);
  stream(root,onLine(1370),'fair',quality);
  assert.ok(roofs.visible&&roofs.material.opacity>.1&&roofs.material.opacity<.5);
  let count=0;
  for(const resource of [light.material,light.geometry,cliff.material,roofs.material]){
   resource.addEventListener('dispose',()=>count++);
  }
  const isle=islets[0],near={x:isle.x,z:isle.z+isle.r+390};
  stream(root,near,'mist',quality,true);
  assert.ok(root.getObjectByName('Reef '+isle.id)?.visible);
  assert.equal(count,4);
  stream(root,far,'fair',quality);
  assert.equal(count,4);assert.equal(basis.opacity,1);
  root.traverse(o=>o.material?.dispose());basis.dispose();
 }
});
test('大陆地平线按水平船位更新，海峡能连续看岸，外洋保留失岸段',()=>{
 const root=cruiseIslands(null),p={x:20000,z:-12800};
 const bank=root.children.find(q=>q.userData.visibility);
 for(const w of ['fair','squall','mist']){
  stream(root,p,w,1,true);
  const u=bank.material.uniforms;
  assert.equal(u.reach.value,mainlandRange(w));
  assert.equal(u.observerXZ.value.x,p.x);
  assert.equal(u.observerXZ.value.y,p.z);
  stream(root,{...p,x:p.x+1},w);
  assert.equal(u.observerXZ.value.x,p.x+1);
  assert.ok(islandReach(w)>1100);
 }
 assert.equal(mainlandRange('fair'),14800);
 assert.ok(mainlandRange('mist')<mainlandRange('squall'));
 for(let i=20;i<=80;i++)assert.ok(coastClearance(onLine(i*.01*dist(berths[0],berths[1])))<mainlandRange('fair'));
 assert.ok(coastClearance({x:-22600,z:-23000})>mainlandRange('fair'));
 stream(root,far);root.traverse(o=>o.material?.dispose());
});

