import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Triangle,Box3,Group,Matrix4,MeshStandardMaterial,Vector3} from 'three';
import {Forge,CORD,GOLD,IRON} from '../../src/view/forge.js';
import {bollard,pierDeck,cleats,mooringPlan} from '../../src/view/harbourWorks.js';
import {shores,globalPoint} from '../../src/game/archipelago.js';
import {stevedores,quayShift} from '../../src/view/stevedores.js';

function measure(lod,small){
 const b=new Forge('test',lod);
 bollard(b,0,0,0,small);
 const g=b.geometry(),p=g.attributes.position,n=g.attributes.normal;
 g.computeBoundingBox();
 for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
 const v=(attr,i)=>new Vector3().fromBufferAttribute(attr,i);
 for(let i=0;i<p.count;i+=3){
  const a=v(p,i),cross=v(p,i+1).sub(a).cross(v(p,i+2).sub(a));
  assert.ok(cross.lengthSq()>1e-10);
  for(let j=0;j<3;j++)assert.ok(Math.abs(v(n,i+j).length()-1)<1e-5);
 }
 const {min,max}=g.boundingBox;
 assert.ok(Math.abs(max.y-1.17)<.0001&&min.y>=-.01501&&min.y<=0);
 for(const k of ['x','z'])assert.ok(Math.abs(min[k]+max[k])<.001);
 assert.ok(max.x<=(small?.54:.89)+.0001&&max.z<=(small?.39:.61)+.0001);
 assert.ok([GOLD,IRON,...(small?[]:[CORD])].every(k=>b.k.includes(k)));
 if(!small&&lod===1){
  for(let i=0;i<p.count;i++){
   const a=v(p,i);
   if(a.y<.157)assert.ok(Math.abs(a.x)<=.89001&&Math.abs(a.z)<=.51001);
  }
 }
 assert.equal(g.groups.length,0);
 return p.count/3;
}
const main=measure(1,false),small=measure(1,true),coarse=measure(2,false);
assert.ok(main<1000&&small<=112&&coarse<=140);
assert.equal(measure(0,false),main);
assert.equal(readFileSync(new URL('../../src/view/harbourWorks.js',import.meta.url),'utf8')
 .split('for(const x of cleats)bollard(b,x,r+41,y);').length,2);
const land=shores[0];
const plan=mooringPlan(land,{...globalPoint(land,0,land.r+53),h:land.yaw,length:60,beam:12});
for(const {target:[x,y,z]} of plan){
 assert.ok(cleats.includes(x)&&Math.abs(y-pierDeck-.73)<.0001&&z===land.r+41);
}
// Actual instanced crew poses against a conservative full rectangular plinth.
const crew=quayShift(land).filter(a=>a.kind==='linesman');
assert.equal(crew.length,cleats.length);
const root=new Group(),animate=stevedores(root,land,new MeshStandardMaterial(),crew);
const legs=root.getObjectByName('Gait'),foot=new Box3(),matrix=new Matrix4();
const points=legs.geometry.attributes.position;
let poses=0;
for(let k=0;k<240;k++){
 const t=k*.1;
 animate(t,true,2,k<120?null:plan,{handling:(k%120)/120});
 for(let i=0;i<crew.length*2;i++){
  legs.getMatrixAt(i,matrix);
  foot.makeEmpty();
  for(let j=0;j<points.count;j++)foot.expandByPoint(new Vector3().fromBufferAttribute(points,j).applyMatrix4(matrix));
  const x=crew[i>>1].post,z=land.r+41;
  poses++;
  // Inflate the 0.89 x 0.51 half extents by 10 mm in both axes.
  const w=.90,d=.52;
  const box=new Box3(new Vector3(x-w,pierDeck-.015,z-d),new Vector3(x+w,pierDeck+.156,z+d));
  if(!box.intersectsBox(foot))continue;
  for(let j=0;j<points.count;j+=3){
   const triangle=new Triangle(...[0,1,2].map(k=>new Vector3().fromBufferAttribute(points,j+k).applyMatrix4(matrix)));
   assert.ok(!box.intersectsTriangle(triangle),'leg touches plinth at '+t);
  }
 }
}
console.log({main,small,coarse,quayTriangles:9*main+16*small,poses});
