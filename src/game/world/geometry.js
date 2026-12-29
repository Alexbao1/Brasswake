import {coasts} from './coasts.js';

const edges=[],grid=new Map(),bands=new Map(),cell=1800;
const key=(x,z)=>x+z*512;
for(const coast of coasts){
 let a=coast.points.at(-1);
 for(const b of coast.points){
  const dx=b.x-a.x,dz=b.z-a.z;
  const e={a,b,dx,dz,len:dx*dx+dz*dz,coast,
   left:Math.min(a.x,b.x),right:Math.max(a.x,b.x),top:Math.min(a.z,b.z),bottom:Math.max(a.z,b.z)};
  edges.push(e);
  for(let j=Math.floor(e.top/cell);j<=Math.floor(e.bottom/cell);j++){
   if(!bands.has(j))bands.set(j,[]);
   bands.get(j).push(e);
  }
  for(let i=Math.floor((e.left-800)/cell);i<=Math.floor((e.right+800)/cell);i++)
   for(let j=Math.floor((e.top-800)/cell);j<=Math.floor((e.bottom+800)/cell);j++){
    const k=key(i,j);
    if(!grid.has(k))grid.set(k,[]);
    grid.get(k).push(e);
   }
  a=b;
 }
}
// Group consecutive edges. Reject a block with the two chart axes
// and the segment normal before testing individual shoreline facets.
const blocks=[];
for(let j=0;j<edges.length;j+=18){
 const part=edges.slice(j,j+18);
 const minX=Math.min(...part.map(e=>e.left)),maxX=Math.max(...part.map(e=>e.right));
 const minZ=Math.min(...part.map(e=>e.top)),maxZ=Math.max(...part.map(e=>e.bottom));
 blocks.push({x:(minX+maxX)/2,z:(minZ+maxZ)/2,w:(maxX-minX)/2,h:(maxZ-minZ)/2,part});
}
const nearby=p=>grid.get(key(Math.floor(p.x/cell),Math.floor(p.z/cell)));
export const hasCoastNear=p=>!!nearby(p);
const project=(p,a,dx,dz,len)=>Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(len||1)));
function distance2(p,a,dx,dz,len){
 const t=project(p,a,dx,dz,len);
 return (p.x-a.x-dx*t)**2+(p.z-a.z-dz*t)**2;
}
// A segment wholly inland has no boundary crossing. Ray parity is valid
// across these disjoint coastlines. Index by latitude for short probes.
export function inland({x,z}){
 const list=bands.get(Math.floor(z/cell));
 if(!list)return false;
 let inside=false;
 for(const e of list)if((e.a.z>z)!==(e.b.z>z)&&x<e.a.x+e.dx*(z-e.a.z)/e.dz)inside=!inside;
 return inside;
}
// Segment capsule vs polyline.
export function crossing(a,b,pad,hits){
 const left=Math.min(a.x,b.x)-pad,right=Math.max(a.x,b.x)+pad;
 const top=Math.min(a.z,b.z)-pad,bottom=Math.max(a.z,b.z)+pad;
 const x=b.x-a.x,z=b.z-a.z,len=x*x+z*z,r2=pad*pad;
 const short=len<(800-pad)**2&&pad<800;
 const near=short?nearby(a):null;
 if(short&&!near)return;
 const offset=Math.sqrt(len)*pad;
 for(let j=0;j<(short?1:blocks.length);j++){
  const g=blocks[j];
  if(!short&&(left>g.x+g.w||right<g.x-g.w||top>g.z+g.h||bottom<g.z-g.h||
     Math.abs((g.x-a.x)*z-(g.z-a.z)*x)>offset+g.w*Math.abs(z)+g.h*Math.abs(x)))continue;
  for(const e of near||g.part){
   if(left>e.right||right<e.left||top>e.bottom||bottom<e.top)continue;
   const u=e.a.x-a.x,v=e.a.z-a.z,det=x*e.dz-z*e.dx;
   if(det){
    const t=(u*e.dz-v*e.dx)/det,s=(u*z-v*x)/det;
    if(t>=0&&t<=1&&s>=0&&s<=1){
     if(!hits)return e.coast;
     hits.add(e.coast);continue;
    }
   }
   if(distance2(e.a,a,x,z,len)<r2||distance2(e.b,a,x,z,len)<r2||
     distance2(a,e.a,e.dx,e.dz,e.len)<r2||distance2(b,e.a,e.dx,e.dz,e.len)<r2){
     if(!hits)return e.coast;
     hits.add(e.coast);
    }
  }
 }
}
// Equivalent local osculating circles for lookout, escort and helm probes.
// Clamp at a headland so that the tangent never extends across a channel.
export function banks(p,rocks){
 const pool=nearby(p);
 if(!pool)return rocks;
 let out;
 for(const e of pool){
  const t=project(p,e.a,e.dx,e.dz,e.len),x=e.a.x+t*e.dx,z=e.a.z+t*e.dz;
  const d=Math.hypot(x-p.x,z-p.z);
  if(d>780)continue;
  const r=Math.min(20000,Math.min(t,1-t)*Math.sqrt(e.len)*2);
  const scale=r/(d||1);
  (out??=[...rocks]).push({x:x+(x-p.x)*scale,z:z+(z-p.z)*scale,r,bank:true});
 }
 return out||rocks;
}
export function nearestWater(p,pad,accept){
 const candidates=[];
 for(const {a,dx,dz,len} of edges){
  const t=project(p,a,dx,dz,len),x=a.x+t*dx,z=a.z+t*dz;
  candidates.push({x,z,d:(x-p.x)**2+(z-p.z)**2,h:Math.atan2(dz,dx)+Math.PI/2});
 }
 candidates.sort((a,b)=>a.d-b.d);
 for(const v of candidates)for(const factor of [1.05,2,4])for(let i=0;i<12;i++){
  const h=v.h+i*Math.PI/6,r=(pad+1)*factor;
  const q={x:v.x+r*Math.cos(h),z:v.z+r*Math.sin(h)};
  if(accept(q))return q;
 }
}

// Closest hull capsule against real headland endpoints and sides. The larger
// tangent circles above are only useful for the lookout's forward probes.
export function keepOffBanks(p,ux,uz,half,r,push,sweep=false){
 const pool=nearby(p);
 if(!pool)return;
 const reach=half+r;
 for(const e of pool){
  if(p.x<e.left-reach||p.x>e.right+reach||p.z<e.top-reach||p.z>e.bottom+reach)continue;
  let best=r*r,nx=0,nz=0;
  // A long lookout sweep can cross an oblique bank in the middle of
  // both segments, hundreds of metres from any of the four endpoints.
  // The hull collision solver keeps its original endpoint response.
  if(sweep&&half>0){
   const u=e.a.x-p.x,v=e.a.z-p.z,det=ux*e.dz-uz*e.dx;
   if(det){
    const t=(u*e.dz-v*e.dx)/det,s=(u*uz-v*ux)/det;
    if(Math.abs(t)<=half&&s>=0&&s<=1)best=0;
   }
  }
  for(let j=0;j<4&&best>0;j++){
   const q=j===2?e.a:e.b;
   const t=j<2?(j?half:-half):Math.min(half,Math.max(-half,(q.x-p.x)*ux+(q.z-p.z)*uz));
   const x=p.x+ux*t-e.a.x,z=p.z+uz*t-e.a.z;
   const s=Math.max(0,Math.min(1,(x*e.dx+z*e.dz)/e.len));
   const dx=x-e.dx*s,dz=z-e.dz*s,d=dx*dx+dz*dz;
   if(d<best){best=d;nx=dx;nz=dz}
  }
  if(best>=r*r)continue;
  const d=Math.sqrt(best);
  if(d>.0001)push(nx/d,nz/d,r-d,'触礁',e.coast);
  else{
   const start=sweep?-half:0;
   const sign=(p.x+ux*start-e.a.x)*e.dz-(p.z+uz*start-e.a.z)*e.dx>=0?1:-1;
   push(sign*e.dz/Math.sqrt(e.len),-sign*e.dx/Math.sqrt(e.len),r,'触礁',e.coast);
  }
 }
}
