import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeShip} from '../../src/view/ships.js';
import {founderPreview} from '../../src/game/founder.js';
const mat=new T.MeshStandardMaterial({side:T.DoubleSide});
const V=(...a)=>new T.Vector3(...a);
import {createSextantFrame} from '../../src/view/sextantBench/index.js';
test('four real ships, eye corridor, floor and walk-up interaction on all LODs',()=>{
 const pivots=new Map();
 for(const lead of ['freight','kite','swift','winch'])for(const lod of [0,1,2]){
  const v=founderPreview(32,{lead}).flagship,m=makeShip(v,mat,lod);
  m.updateMatrixWorld(true);
  const w=m.userData.helmSeat.walk,g=w.tools.find(t=>t.key==='glass');
  const p=V(...g.pivot),b=g.bench;
  const glass=b.getObjectByName('观察镜玻璃'),skin=b.getObjectByName('鲸膜');
  const raw=(origin,direction,far,obj=m)=>new T.Raycaster(origin,direction.normalize(),0,far).intersectObject(obj,true);
  const cast=(...args)=>raw(...args).filter(h=>h.object!==glass&&h.object!==skin);
  assert.equal(!!glass,!lod);
  assert.equal(Object.keys(g).includes('setLens'),false);
  for(const optic of [skin,glass].filter(Boolean)){
   assert.ok(optic.material.transparent&&!optic.material.depthWrite&&!optic.castShadow);
   const shader={...T.ShaderLib.standard};
   optic.material.onBeforeCompile(shader);
   for(const source of [shader.vertexShader,shader.fragmentShader])assert.doesNotMatch(source,/^[^#\n]*\S[^#\n]*#/m);
  }
  if(glass){
   glass.geometry.computeBoundingBox();
   assert.ok(glass.geometry.boundingBox.getSize(V()).x>.035);
  }
  if(lead==='freight'){
   const drum=m.getObjectByName('起锚绞盘');
   if(drum){
    const c=drum.getWorldPosition(V()),a=drum.geometry.attributes.position;
    let radius=0;
    for(let i=0;i<a.count;i++)radius=Math.max(radius,Math.hypot(a.getX(i),a.getZ(i)));
    const gap=Math.hypot(c.x-p.x,c.z-p.z)-radius-.402;
    assert.ok(gap>.045);
    console.log('drum',c.toArray(),radius,gap);
    if(!lod){
     for(const part of [b,g.head]){
      const pos=part.geometry.attributes.position;
      let hits=0;
      for(let i=0;i<pos.count;i++){
       const pt=V().fromBufferAttribute(pos,i).applyMatrix4(part.matrixWorld);
       if(Math.hypot(pt.x-c.x,pt.z-c.z)>radius+.08)continue;
       const next=V().fromBufferAttribute(pos,i%3===2?i-2:i+1).applyMatrix4(part.matrixWorld);
       if(cast(pt,next.clone().sub(pt),next.distanceTo(pt),drum).length)hits++;
      }
      assert.equal(hits,0,part.name);
      console.log('intersection',part.name,hits);
     }
    }
   }
   for(let j=0;j<=24;j++){
    const yaw=g.yaw-j*.45/24;
    for(const slope of [-.032,0,.032]){
     const hit=cast(p,V(Math.cos(yaw),slope,Math.sin(yaw)),100).find(h=>h.object!==b&&h.object!==g.head);
     assert.ok(!hit,'horizon '+[yaw,slope,hit?.distance]);
    }
   }
  }
  const forward=cast(p,V(Math.cos(g.yaw),0,Math.sin(g.yaw)),100);
  const down=cast(p,V(0,-1,0),2.5).filter(h=>h.object!==b&&h.object!==g.head);
  const contact=down[0]?.distance;
  let best=Infinity,stand;
  for(const zone of w.zones)for(let i=0;i<=4;i++)for(let j=0;j<=4;j++){
   const eye=V(zone.x0+(zone.x1-zone.x0)*i/4,zone.y0+(zone.y1-zone.y0)*i/4+1.63,zone.z0+(zone.z1-zone.z0)*j/4);
   const dist=eye.distanceTo(V(...g.point));
   if(dist>2.4||dist>=best||eye.x>=p.x-.47)continue;
   const hit=cast(eye,V(...g.point).sub(eye),dist+.05)[0];
   if((hit?.object===b||hit?.object===g.head)&&Math.abs(hit.distance-dist)<.115){best=dist;stand=eye.toArray()}
  }
  const keys=w.tools.map(t=>t.key).sort();
  assert.deepEqual(keys,lead==='freight'?['bell','book','chart','glass','hold','lamp','log','spy']:['glass']);
  assert.ok(stand&&best<g.range);
  assert.ok(Math.abs(contact-(lead==='freight'?1.67:1.59))<.09);
  assert.equal(forward.length,0);
  const dir=V(Math.cos(g.yaw),0,Math.sin(g.yaw));
  assert.equal(cast(p.clone().addScaledVector(dir,-.85),dir,.89).length,0);
  assert.deepEqual(pivots.get(lead)??g.pivot,g.pivot);
  pivots.set(lead,g.pivot);
  for(const [dx,dz] of [[.19,0],[-.19,0],[0,.19],[0,-.19]]){
   const support=cast(p.clone().add(V(dx,-contact+.16,dz)),V(0,-1,0),.25).find(h=>h.object!==b&&h.object!==g.head);
   assert.ok(support,lead+' foot '+dx+' '+dz);
  }
  assert.equal(g.head.parent,b);
  assert.equal(g.head.rotation.y,0);
  assert.ok(!JSON.stringify(g).includes('geometry'));
  const base=b.matrixWorld.clone();
  for(const angle of Array.from({length:73},(_,i)=>(i-72)*Math.PI/36)){
   g.head.rotation.y=angle;m.updateMatrixWorld(true);
   assert.ok(base.equals(b.matrixWorld));
   assert.ok(g.head.getWorldPosition(V()).distanceTo(p)<1e-6);
   const axis=V(1,0,0).transformDirection(g.head.matrixWorld);
   assert.equal(cast(p.clone().addScaledVector(axis,-.85),axis,1.7,b).length,0);
  }
  for(const [t,left] of [[0,3],[.2,3],[.5,3],[.8,3],[1,3],[1,1],[1,0],[0,0],[0,1]]){
   g.setLens(t,left,t*90);m.updateMatrixWorld(true);
   assert.equal(skin.visible,left>0&&t!==.5);
   assert.equal(skin.parent,t>=.5?g.head:b);
   assert.equal(b.getObjectsByProperty('name','鲸膜').length,1);
   const axis=V(1,0,0).transformDirection(g.head.matrixWorld);
   const hits=raw(p.clone().addScaledVector(axis,-.15),axis,.3,b);
   assert.equal(hits.some(h=>h.object===skin&&h.object.visible),t>.5&&left>0);
   assert.equal(hits.some(h=>h.object===glass),!lod);
   assert.ok(hits.every(h=>h.object===glass||h.object===skin));
   if(!lod)assert.equal(g.head.getObjectByName('分度指针').rotation.x,(45-t*90)*Math.PI/180);
  }
  g.setLens(0,3,30);m.updateMatrixWorld(true);
  const parts=[];b.traverse(o=>{if(o.geometry)parts.push(o)});
  for(const part of parts){
  const a=part.geometry.attributes.position;
  for(let j=0;j<a.count;j++){
   const pt=V().fromBufferAttribute(a,j).applyMatrix4(part.matrixWorld);
   assert.ok(!w.zones.some(r=>pt.x>=r.x0&&pt.x<=r.x1&&pt.z>=r.z0&&pt.z<=r.z1),lead+' '+pt.toArray());
  }
  }
  let triangles=0;
  for(const o of parts)triangles+=(o.geometry.index??o.geometry.attributes.position).count/3;
  assert.ok(triangles>500&&triangles<[14000,1900,800][lod]);
  assert.equal(b.children.length,2);
  // Turning radius at the height of the lid and at the lower cradle.
  const hp=g.head.geometry.attributes.position;
  for(let j=0;j<hp.count;j++){
   const yawRadius=Math.hypot(hp.getX(j),hp.getZ(j));
   assert.ok(yawRadius<(hp.getY(j)<-.36?.36:.402));
  }
  if(!lod){
   assert.ok(skin.material.transparent&&!skin.material.depthWrite);
   const skinPos=skin.geometry.attributes.position;
   assert.ok(skinPos.getY(skinPos.count-1)-skinPos.getY(0)>.015);
   for(const o of [skin,b]){
    const shader={...T.ShaderLib.standard};
    o.material.onBeforeCompile(shader);
    for(const source of [shader.vertexShader,shader.fragmentShader]){
     assert.match(source,/^\s*#define STANDARD\b/m);
     for(const line of source.split('\n')){
      if(line.includes('#'))assert.match(line,/^\s*#/,line);
     }
    }
    assert.ok(shader.vertexShader.includes('benchP=position'));
    if(o===b){
     assert.match(shader.fragmentShader,/float tag=floor\(benchKind\+\.5\)/);
     assert.match(shader.fragmentShader,/fwidth\(grainP\)/);
     for(const slot of new Set(b.geometry.attributes.kind.array)){
      for(const drift of [-1e-5,1e-5])assert.equal(Math.floor(slot+drift+.5),slot);
     }
    }
    assert.ok(shader.fragmentShader.includes(o===b?'float glint':'float vein'));
    assert.ok(shader.fragmentShader.includes('#include <opaque_fragment>'));
   }
   assert.equal(b.material,g.head.material);
   glass.material.dispose();b.material.dispose();
  }
  skin.material.dispose();
  m.position.set(109,2,-170);m.rotation.set(.15,-.7,.1);m.updateMatrixWorld(true);
  assert.ok(m.localToWorld(p).distanceTo(b.getWorldPosition(V()))<1e-6);
  console.log(lead,lod,triangles,g.pivot,contact,stand);
  m.traverse(o=>o.geometry?.dispose());
 }
});

test('eye framing, actuator angles, clear aperture, clock and teardown',()=>{
 let width=1440,height=900,scene,camera,frames=0,fail=false,released=0;
 const noise=new T.Texture();
 noise.addEventListener('dispose',()=>assert.fail('borrowed noise'));
 const renderer={autoClear:true,getDrawingBufferSize:v=>v.set(width,height),clearDepth(){assert.equal(this.autoClear,false)},
  render(s,c){if(fail)throw Error('lost');scene=s;camera=c;frames++;s.updateMatrixWorld(true);c.updateMatrixWorld(true)}};
 const frame=createSextantFrame({renderer,noise});
 const q={mode:'sight',mount:.5,thread:45,alt:35,clock:49200,film:0,light:1};
 frame.draw(q);assert.equal(frames,0);
 q.mount=1;
 const get=n=>scene.getObjectByName(n);
 const check=()=>{
  frame.draw(q);assert.equal(renderer.autoClear,true);
  const radius=Math.min(.385*height,.404*width);
  const edge=V(1,0,0).project(camera);
  assert.ok(Math.abs(edge.x*width/2-radius)<1e-5&&Math.abs((1-edge.y)/2-.46)<1e-6);
  let tris=0,batches=0,min=2;
  const p=V();
  scene.traverseVisible(o=>{
   if(!o.geometry)return;
   const a=o.geometry.attributes.position;
   batches++;tris+=o.geometry.index.count/3;
   for(let i=0;i<a.count;i++){
    p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);
    min=Math.min(min,Math.hypot(p.x,p.y));
   }
  });
  console.log(q.mode,width,height,min,tris,batches);
  assert.ok(min>.988&&min<.993);
  assert.ok(tris<80000&&batches<=12);
 };
 check();
 const tab=get('铜扣').position.y;
 assert.ok(!get('航钟').visible&&!get('膜晶边').visible&&get('指标臂').visible);
 q.mode='glow';q.film=.5;q.alt=45;check();
 assert.equal(get('指标臂').rotation.z,0);
 assert.ok(get('铜扣').position.y<tab);
 q.mode='plate';q.film=1;q.light=0;width=2504;height=1360;check();
 assert.ok(get('航钟').visible&&get('膜晶边').visible&&!get('指标臂').visible);
 assert.ok(Math.abs(get('铜扣').position.y-1.081)<1e-6);
 assert.equal(get('刻丝端').rotation.z,Math.PI/4);
 assert.equal(get('航钟').material.uniforms.day.value,0);
 const before=get('微动轮').rotation.z;
 q.thread+=1/3600;q.clock++;frame.draw(q);
 assert.ok(Math.abs(get('微动轮').rotation.z-before-Math.PI/30)<1e-8);
 assert.ok(Math.abs(get('秒针').rotation.z+Math.PI/30)<1e-8);
 width=700;height=1000;q.thread=59.8789;q.zoom=16;check();
 fail=true;assert.throws(()=>frame.draw(q),/lost/);assert.equal(renderer.autoClear,true);
 let owned=0;
 scene.traverse(o=>{if(o.geometry){owned++;o.geometry.addEventListener('dispose',()=>released++)}});
 get('航钟').material.addEventListener('dispose',()=>released++);
 frame.dispose();frame.dispose();frame.draw(q);
 assert.equal(released,owned+1);assert.equal(scene.children.length,0);
});
