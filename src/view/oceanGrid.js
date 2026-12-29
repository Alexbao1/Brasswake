import * as T from 'three';
import {smooth} from '../math.js';

// Quasi-equilateral rings anchored to the sampling patch, never to the
// camera orbit. Radial and angular resolution grow together. In particular
// there is no tall, thin radial triangle under a distant vessel.
export function waterGrid(fine){
 const rings=[{r:0,first:0,n:1,offset:0,end:0}];
 const scale=fine?1:1.38;
 let vertices=1,indices=0;
 for(let r=0;r<14600;){
  const step=scale*Math.hypot(.76,.0097*r)*(1+.47*smooth((r-920)/1310))
    +.4*Math.max(0,r-3300);
  r=Math.min(14600,r+step);
  const n=Math.max(r>3300?64:6,Math.round(2*Math.PI*r/step));
  indices+=3*(n+(rings.length>1?rings.at(-1).n:0));
  rings.push({r,n,first:vertices,offset:rings.length%2*.5,end:indices});
  vertices+=n;
 }
 const points=new Float32Array(3*vertices),tri=new Uint32Array(indices);
 let cursor=0;
 for(let k=1;k<rings.length;k++){
  const a=rings[k-1],b=rings[k];
  for(let i=0;i<b.n;i++){
   const angle=(i+b.offset)*2*Math.PI/b.n;
   const id=3*(b.first+i);
   points[id]=b.r*Math.cos(angle);
   points[id+2]=b.r*Math.sin(angle);
  }
  // Advance the side whose next edge midpoint is reached first. Both
  // neighbouring rings use the exact same edge indices, even at the seam.
  let i=k===1?1:0,j=0;
  while(i<a.n||j<b.n){
   const left=a.first+i%a.n,right=b.first+j%b.n;
   tri[cursor++]=left;
   if(j===b.n||i<a.n&&(i+.5+a.offset)*b.n<(j+.5+b.offset)*a.n){
    tri[cursor++]=a.first+(++i)%a.n;
   }else{
    tri[cursor++]=b.first+(++j)%b.n;
   }
   tri[cursor++]=right;
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(points,3));
 geo.setIndex(new T.BufferAttribute(tri,1));
 geo.userData={fine,rings};
 return geo;
}

// A steeply downward view cannot see the outer rings. Project the four
// corners to a conservative water slab. If the horizon is visible, keep
// the full grid. Culling never moves a vertex or changes a wave phase.
export function visibleIndices(geo,camera,origin){
 const all=geo.index.count;
 if(!camera.isPerspectiveCamera)return all;
 const m=camera.matrixWorld.elements,p=camera.projectionMatrix.elements;
 const x=camera.position.x-origin[0],z=camera.position.z-origin[1];
 const bottom=camera.position.y+16;
 let range=x*x+z*z;
 for(let i=0;i<4;i++){
  const u=((i&1?1:-1)+p[8])/p[0],v=((i&2?1:-1)+p[9])/p[5];
  const dy=m[1]*u+m[5]*v-m[9];
  if(dy>=-.001||bottom<=0)return all;
  const t=-bottom/dy;
  const dx=x+(m[0]*u+m[4]*v-m[8])*t;
  const dz=z+(m[2]*u+m[6]*v-m[10])*t;
  range=Math.max(range,dx*dx+dz*dz);
 }
 const rings=geo.userData.rings;
 let lo=1,hi=rings.length-1;
 const safe=Math.sqrt(range)+2;
 while(lo<hi){
  const j=(lo+hi)>>1;
  if(rings[j].r<safe)lo=j+1;else hi=j;
 }
 return rings[Math.min(lo+1,rings.length-1)].end;
}
