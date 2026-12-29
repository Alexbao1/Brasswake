import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {HULLS,TYPES,vessel} from '../../src/game/hulls.js';
import {founderPreview} from '../../src/game/founder.js';
import {craftMaterial,CORD} from '../../src/view/forge.js';
import {makeShip} from '../../src/view/ships.js';
import {setCanvas} from '../../src/view/underway.js';
import {coverage,filterRig} from '../../src/view/rigFilter.js';
import {finishShipShader,surfaceOf} from '../../src/view/shipSurface.js';

function lift(width,target=coverage.diameter){
 return Math.min(coverage.limit-1,Math.max(0,Math.min(coverage.extra,target-width))/Math.max(.001,width))*T.MathUtils.smoothstep(width,.08,.28);
}
// Orthographic local approximation to a 670 px broadside in the open view.
// Project the actual tube triangles. Count scan rows missing all 4 sample
// locations, away from the ends. This is not a WebView screenshot test.
function gaps(attr,scale,on){
 const {position:p,stayOffset:o}=attr;
 const samples=[[.375,.125],[.875,.375],[.125,.625],[.625,.875]];
 let gaps=0,rows=0,light=0,one=0;
 for(let i=0;i<o.count;){
  if(!o.getX(i)&&!o.getY(i)&&!o.getZ(i)){i+=3;continue}
  // Both poses use exactly the same set of scan rows.
  const pts=[],lo=Math.min(p.getY(i),p.getY(i+2))*scale,hi=Math.max(p.getY(i),p.getY(i+2))*scale;
  const start=i;
  do{
   for(let j=i;j<i+6;j++){
    const r=new T.Vector3().fromBufferAttribute(o,j).multiplyScalar(.001);
    const a=new T.Vector3().fromBufferAttribute(p,j);
    if(on)a.addScaledVector(r,lift(2*r.length()*scale));
    pts.push(a.multiplyScalar(scale));
   }
   i+=6;
  }while(i<o.count&&Math.abs(p.getX(i)-p.getX(start))<.26&&Math.abs(p.getY(i)-p.getY(start))<.26&&
   Math.abs(p.getZ(i)-p.getZ(start))<.26&&(o.getX(i)||o.getY(i)||o.getZ(i)));
  for(let y=Math.ceil(lo+2);y<hi-2;y++){
   let hits=0;
   for(const [sx,sy] of samples){
    let min=Infinity,max=-Infinity;
    for(let j=0;j<pts.length;j+=3)for(let t=0;t<3;t++){
     const a=pts[j+t],b=pts[j+(t+1)%3];
     if((a.y>y+sy)===(b.y>y+sy))continue;
     const x=a.x+(b.x-a.x)*(y+sy-a.y)/(b.y-a.y);
     min=Math.min(min,x);max=Math.max(max,x);
    }
    if(Math.ceil(min-sx)<=max-sx)hits++;
   }
   rows++;if(!hits)gaps++;if(hits<=2)light++;if(hits===1)one++;
  }
 }
 return {rows,gaps,light,one};
}

test('working freight stays under sail and furled, projected readback',()=>{
 const v=founderPreview(42,{lead:'freight',tune:0,parts:[],flag:2}).flagship;
 const mat=craftMaterial(null,null),model=makeShip(v,mat,0);
 const data=model.userData,main=data.main.geometry.attributes,rig=data.runningLines.geometry.attributes;
 const before=rig.position.array.slice(),packed=rig.stayOffset.array.slice();
 for(const p of data.mechanics)if(p.action.ties?.length)setCanvas({model,v},p,{canvas:0,pressure:1,billow:1,trim:0,luff:0},1,0);
 assert.notDeepEqual(rig.position.array,before);assert.deepEqual(rig.stayOffset.array,packed);
 const viewport=data.main.material;
 viewport.onBeforeRender({getCurrentViewport:v=>v.set(0,0,2504,1360)});
 const s={uniforms:{},vertexShader:'vStamp=uv;',fragmentShader:'// ship surface\nvec3 gleam=vec3(0.);'};
 finishShipShader(s);
 assert.match(s.fragmentShader,/raySpan=min/);
 assert.match(s.fragmentShader,/\.046\/fw/);
 filterRig(s,{value:1360});assert.match(s.vertexShader,/transformed\+=radial/);
 assert.ok(lift(1.26)>0);assert.equal(lift(1.8),0);assert.equal(lift(3),0);
 for(const width of [670,400,220]){
  const scale=width/HULLS.freight.length;
  for(const [mesh,a] of [['main',main],['running',rig]]){
   const old=gaps(a,scale,false),now=gaps(a,scale,true);
   console.log({width,mesh,old,now,bytes:a.stayOffset.array.byteLength});
   assert.equal(now.rows,old.rows);assert.ok(now.rows>0&&now.gaps<=old.gaps&&now.light<old.light);
  }
 }
 mat.dispose();
});

test('all 48 classes, three levels, material tags and rig memory',()=>{
 const mat=craftMaterial(null,null);
 assert.equal(TYPES.length,48);
 for(const lod of [0,1,2]){
  let bytes=0,draws=0,tris=0,meshes=0,peak=0;
  for(const type of TYPES){
   const model=makeShip({...vessel(type,1),x:0,z:0,h:0},mat,lod);
   let cost=0;
   model.traverse(m=>{
    if(!m.isMesh)return;
    draws+=Math.max(1,m.geometry.groups.length);
    const {kind,position,stayOffset}=m.geometry.attributes;
    tris+=(m.geometry.index??position).count/3*(m.isInstancedMesh?m.count:1);
    assert.equal(kind.count,position.count);
    if(stayOffset){cost+=stayOffset.array.byteLength;meshes++}
    for(let i=0;i<kind.count;i+=3){
     const k=kind.getX(i);
     if(!surfaceOf(k)||kind.getX(i+1)!==k||kind.getX(i+2)!==k)assert.fail(type);
     if(stayOffset&&(stayOffset.getX(i)||stayOffset.getY(i)||stayOffset.getZ(i)))assert.equal(k,CORD);
    }
    m.geometry.dispose();
   });
   peak=Math.max(peak,cost);bytes+=cost;
  }
  console.log({lod,bytes,meshes,peak,draws,tris});
  assert.equal(draws,[1342,627,595][lod]);assert.equal(tris,[12902057,4590619,1273185][lod]);
 }
 mat.dispose();
});

// EYE open. Freeze the 26 s anchored pose recovered from SeaState at
// wind -pi/4, swell .8605172, origin (10.92,1.801), heading .03.
// Unlike gaps(), neighbouring pixels cannot pool samples to hide a hole.
function openRows(mesh,target,flip){
 const camera=new T.PerspectiveCamera(38,2504/1360,.18,15000);
 camera.position.set(-39.641187,10.658481,-175.454384);
 camera.lookAt(0,4,0);camera.updateMatrixWorld();
 const mv=camera.matrixWorldInverse.clone().multiply(mesh.matrixWorld);
 const {stayOffset:o,position:p}=mesh.geometry.attributes;
 const masks=new Uint8Array(90*11),widths=[];
 function project(i){
  const a=new T.Vector3().fromBufferAttribute(p,i);
  const r=new T.Vector3().fromBufferAttribute(o,i).multiplyScalar(.001);
  const w=r.length()*1360*camera.projectionMatrix.elements[5]/-a.clone().sub(r).applyMatrix4(mv).z;
  a.addScaledVector(r,lift(w,target)).applyMatrix4(mv).applyMatrix4(camera.projectionMatrix);
  return {x:1252*(1+a.x),y:680*(1-a.y),w};
 }
 const edge=(a,b,x,y)=>(b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x);
 for(let i=0;i<p.count;i+=3){
  if(!o.getX(i)&&!o.getY(i)&&!o.getZ(i))continue;
  const a=project(i),b=project(i+1),c=project(i+2);
  const start=Math.max(403,Math.floor(Math.min(a.y,b.y,c.y))),end=Math.min(492,Math.floor(Math.max(a.y,b.y,c.y)));
  const sign=Math.sign(edge(a,b,c.x,c.y));
  if(!sign)continue;
  for(let y=start;y<=end;y++){
   const left=Math.round(1165-.631*(y-300))-5;
   for(let x=Math.max(left,Math.floor(Math.min(a.x,b.x,c.x)));x<=Math.min(left+10,Math.floor(Math.max(a.x,b.x,c.x)));x++){
    for(let s=0;s<4;s++){
     const u=x+[3,7,1,5][s]/8,v=y+((flip?7:1)+(flip?-2:2)*s)/8;
     if(sign*edge(a,b,u,v)>=0&&sign*edge(b,c,u,v)>=0&&sign*edge(c,a,u,v)>=0){
      masks[(y-403)*11+x-left]|=1<<s;widths.push(a.w);
     }
    }
   }
  }
 }
 // aaPlain and aaCord both had this Gmin>95 mask, x centre +/-5.
 const weak='001001011010010110100100101001001011010010010110100100101101001001001011010010010010110110';
 let matched=0;
 const hist=[0,0,0,0,0];
 for(let i=0;i<masks.length;i+=11){
  let best=0;
  for(const n of masks.subarray(i,i+11))best=Math.max(best,(n&1)+(n>>1&1)+(n>>2&1)+(n>>3));
  hist[best]++;
  if((best<4)===(weak[i/11]==='1'))matched++;
 }
 return {hist,matched,min:Math.min(...widths),max:Math.max(...widths)};
}
test('EYE open 2504x1360 forward stay, rows 403..492',()=>{
 const mat=craftMaterial(null,null);
 const model=makeShip(founderPreview(32,{lead:'freight',tune:0,parts:[],flag:2}).flagship,mat,0);
 model.position.y=-.332413;
 model.rotation.set(.01120301874,-.03,-.00893646856,'YXZ');
 model.updateMatrixWorld(true);
 for(const flip of [false,true]){
  const mesh=model.userData.main;
  const plain=openRows(mesh,0,flip),prior=openRows(mesh,1.26,flip),now=openRows(mesh,coverage.diameter,flip);
  console.log({flip,plain,prior,now});
  assert.deepEqual(prior,plain);
  if(flip){assert.equal(prior.hist[3],40);assert.equal(prior.matched,90)}
  assert.ok(plain.min>1.26&&plain.max<1.33);
  assert.ok(now.hist[4]>prior.hist[4]&&now.hist[4]>=85);
 }
 mat.dispose();
});
