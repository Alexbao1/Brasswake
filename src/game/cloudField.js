// Advected, periodic 3-D air density. The same field is sampled by the
// navigator on the CPU and by the two celestial shaders on the GPU.
// x,z are horizontal, the third volume coordinate is height above sea.
import {rng,clamp,smooth,mod,lerp} from '../math.js';
export const side=128,levels=48,steps=9;
let bytes;
export function vapour(){
 if(bytes)return bytes;
 const random=rng(703481);
 const tmp=new Float32Array(side*side*levels);
 // Periodic value noise, with a broad footprint, then increasingly
 // small billows. Integer periods keep the value and slope continuous.
 for(const [w,h,amount] of [[5,2,.46],[11,4,.27],[21,9,.15],[44,17,.08],[93,35,.04]]){
  const a=Float32Array.from({length:w*w*h},()=>random());
  const grid=(n,m)=>Array.from({length:n},(_,i)=>{
   const p=(i+.5)*m/n,l=Math.floor(p);
   return [l,(l+1)%m,smooth(p-l)];
  });
  const along=grid(side,w),up=grid(levels,h);
  let p=0;
  for(let k=0;k<levels;k++){
   const [u,v,c]=up[k];
   for(let j=0;j<side;j++){
    const [s,t,b]=along[j],us=(u*w+s)*w,ut=(u*w+t)*w,vs=(v*w+s)*w,vt=(v*w+t)*w;
    for(let i=0;i<side;i++){
     const x=along[i],l=x[0],r=x[1],f=x[2];
     const low=lerp(lerp(a[us+l],a[us+r],f),lerp(a[ut+l],a[ut+r],f),b);
     const high=lerp(lerp(a[vs+l],a[vs+r],f),lerp(a[vt+l],a[vt+r],f),b);
     tmp[p++]+=amount*lerp(low,high,c);
    }
   }
  }
 }
 bytes=Uint8Array.from(tmp,t=>Math.round(t*255));
 return bytes;
}

// Units in the sky field are kilometres. Forward advection is subtracted
// from the observer position. The high layer shears past the lower deck.
// Wrap the two offsets independently to keep precision in long careers.
export function airColumn(time,point,wind,bank){
 const x=(point?.x||0)*.001,z=(point?.z||0)*.001;
 const c=Math.cos(wind),s=Math.sin(wind);
 const flow=[
  mod((x-c*time*.0068)/5.43+.061,1),mod((z-s*time*.0068)/5.43+.38,1),
  mod((x-(c-.19*s)*time*.0091)/1.627+.52,1),mod((z-(s+.19*c)*time*.0091)/1.627+.27,1)
 ];
 const wet=bank?.kind==='wind';
 const d=wet?Math.max(0,bank.range+bank.r)*.001:0;
 const front=wet?[d*Math.cos(bank.bearing),d*Math.sin(bank.bearing),bank.r*.001,1-smooth((bank.range-3890)/1110)]:[0,0,1,0];
 return {flow,front};
}
function density(x,z,h){
 const a=vapour();
 const p=x*side-.5,q=z*side-.5,w=h*levels-.5;
 const u=Math.floor(p),v=Math.floor(q),s=Math.floor(w);
 const l=mod(u,side),r=(l+1)%side,t=mod(v,side)*side,b=(t+side)%(side*side);
 const slice=k=>{
  const m=mod(k,levels)*side*side;
  return lerp(lerp(a[m+t+l],a[m+t+r],p-u),lerp(a[m+b+l],a[m+b+r],p-u),q-v);
 };
 return lerp(slice(s),slice(s+1),w-s)/255;
}
// Optical thickness along one world bearing. Keep this small enough
// to sample the two watch sights without reading the GPU or sky pixels.
export function skyDepth({flow:f,front:b},{altitude,bearing}){
 const y=Math.sin(altitude),r=Math.cos(altitude);
 const x=r*Math.cos(bearing),z=r*Math.sin(bearing);
 let depth=0;
 for(let i=0;i<steps;i++){
  const t=(i+.5)/steps,height=.465+1.115*t;
  const range=height/Math.sqrt(y*y+.0046*height);
  const u=x*range,v=z*range;
  const m=density(f[0]+u/5.43,f[1]+v/5.43,.63*t+.12);
  const k=density(f[2]+v/1.627,f[3]+u/1.627,t+.237);
  const cloud=.76*m+.24*k;
  const front=b[3]*(1-smooth((Math.hypot(u-b[0],v-b[1])/b[2]+(k-.5)*.63-.78)/.65));
  const rim=t-.4;
  const mass=cloud-.527-.82*rim*rim+front*(.31+.21*t);
  depth+=Math.max(0,mass)*10.2;
 }
 return depth;
}
