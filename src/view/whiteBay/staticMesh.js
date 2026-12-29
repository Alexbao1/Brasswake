import * as T from 'three';

// The added district consists of rigid, untextured Forge faces. Pack these
// incrementally instead of running whole-mesh normal and bounds passes in
// the same frame. Stamped or lofted parts still need the full Forge path.
export function* staticMesh(b,material){
 if(b.patches.length)return b.mesh(material,true);
 const p=new Float32Array(b.p),n=new Float32Array(p.length);
 yield;
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(p,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
 geo.setAttribute('kind',new T.Uint8BufferAttribute(b.k,1));
 geo.setAttribute('normal',new T.BufferAttribute(n,3));
 yield;
 const a=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3();
 const box=new T.Box3();
 for(let i=0;i<p.length;i+=9){
  a.fromArray(p,i);u.fromArray(p,i+3);v.fromArray(p,i+6);
  box.expandByPoint(a);box.expandByPoint(u);box.expandByPoint(v);
  u.sub(a).cross(v.sub(a)).normalize();
  u.toArray(n,i);u.toArray(n,i+3);u.toArray(n,i+6);
  if(i%73728===0)yield;
 }
 // Each cylinder edge belongs to the wall on both sides, never to its cap.
 for(const [start,count,stride] of b.rounds){
  const ring=Array.from({length:count},(_,j)=>new T.Vector3().fromArray(n,3*(start+j*stride)));
  for(let j=0;j<count;j++){
   const i=3*(start+j*stride);
   a.addVectors(ring[j],ring[(j+count-1)%count]).normalize();
   a.toArray(n,i);a.toArray(n,i+12);a.toArray(n,i+15);
   a.addVectors(ring[j],ring[(j+1)%count]).normalize();
   a.toArray(n,i+3);a.toArray(n,i+6);a.toArray(n,i+9);
  }
 }
 geo.boundingBox=box;
 geo.boundingSphere=box.getBoundingSphere(new T.Sphere());
 const mesh=new T.Mesh(geo,material);
 mesh.castShadow=mesh.receiveShadow=true;
 return mesh;
}
