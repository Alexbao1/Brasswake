import {GUN_STEEL,GUN_BRONZE,BORE} from './shipSurface.js';
import {clamp,TAU,PI,lerp} from '../math.js';
import {blend,shade,add,mix,sub,unit,cross,GOLD,GLASS,LAMP,IRON,IVORY,LACQUER} from './forge.js';
import {path,bezier,surface,vec} from './sculpt.js';
import {FOLIO} from './inlay.js';

export const samples=(n,p)=>Array.from({length:n+1},(_,i)=>p(i/n));
export const band=(b,n,p,r,c,k=GOLD,m=5)=>b.pipe(samples(n,p),r,c,k,m);
// A parallel-transported sweep. Unlike a row of short cylinders it has no cut ends
// at bends. The optional aspect projects a thin edge onto feathers or blade faces.
export function welt(b,n,p,r,c,k=GOLD,m=6,aspect=1,reference=[0,1,0]){
 const closed=n>=9&&Math.hypot(...sub(p(1),p(0)))<1e-5;
 if(b.lod===1){n=Math.min(n,closed?40:17);m=Math.min(m,5)}
 if(b.lod===2){n=Math.min(n,closed?19:8);m=Math.min(m,3)}
 if(b.hull&&b.lod===1){n=Math.min(n,closed?29:13);m=Math.min(m,4)}
 if(b.hull&&b.lod===2)n=Math.min(n,closed?14:7);
 const pts=samples(n,p);
 let normal=reference;
 const frames=pts.map((x,i)=>{
  const tangent=closed?unit(sub(pts[(i+1)%n],pts[(i+n-1)%n])):unit(sub(pts[Math.min(n,i+1)],pts[Math.max(i-1,0)]));
  let axis=cross(tangent,normal);
  if(Math.hypot(...axis)<.00005)axis=cross(tangent,Math.abs(tangent[0])>.87?[0,0,1]:[1,0,0]);
  axis=unit(axis);normal=unit(cross(axis,tangent));
  const w=typeof r==='function'?r(i/n):r;
  return [x,vec(normal,w),vec(axis,w*aspect)];
 });
 if(closed)frames[n]=frames[0];
 const col=typeof c==='function'?c:()=>c,start=b.k.length;
 let last;
 for(let i=0;i<=n;i++){
  const [x,u,v]=frames[i],ring=[];
  for(let j=0;j<m;j++){
   const a=TAU*j/m;
   ring.push(add(add(x,u,Math.cos(a)),v,Math.sin(a)));
  }
  if(i)for(let j=0;j<m;j++){
   const h=(j+1)%m;
   b.quad(last[j],last[h],ring[h],ring[j],col(i/n,j/m),k);
  }
  last=ring;
 }
 b.patch(start,n,m,{wrapV:true,wrapU:closed});
}
export function blade(b,pts,r,c,k=GOLD,n=14,m=7,end=.018,aspect=.78){
 welt(b,n,t=>bezier(pts,t),t=>lerp(r,end,1-(1-t)**.884),c,k,m,aspect);
}
export function ovalBezel(b,p,x,y,z,r,c,detail=1){
 const ring=t=>[p[0]+x*Math.cos(TAU*t),p[1]+y*Math.sin(TAU*t),p[2]+z*Math.cos(TAU*t)];
 welt(b,detail?28:14,ring,r,c,GOLD,6);
}
export function thread(b,pts,r,c,k=GOLD,near=true){
 welt(b,near?17:8,t=>bezier(pts,t),t=>r*(.05+.95*Math.sin(t*PI)**.54),c,k,5);
}
// Barrel segments are measured from the common gun-table muzzle. The cavity
// runs into the casting and remains dark inside when seen from an oblique angle.
export function culverin(b,point,dir,r,length,col,near,mid,design=0){
 const m=near?19:mid?11:7,R=design===2?r*1.148:r;
 const black=0x110d1c,base=0x563829,C=design===2?0xad764b:design===1?0x383741:0xaf7136;
 const bore=design===2?.78:.68,casting=design===1?GUN_STEEL:GUN_BRONZE;
 const p=t=>add(point,dir,length*t);
 if(!mid){
  b.tube(p(-.44),p(1),R*1.21,C,casting,7,R);b.tube(p(.973),p(1.016),R*1.129,col,GOLD,7);
  b.tube(p(1.016),p(1.033),R*bore,black,BORE,7);return;
 }
 b.tube(p(-.69),p(.054),R*1.46,base,GOLD,m,R*1.33,false);
 b.tube(p(.04),p(.918),R*1.216,C,casting,m,R*.993,false);
 for(const [a,d,x,y] of [[-.151,.023,1.407,1.41],[.014,.071,1.32,1.297],[.225,.259,1.227,1.239],[.789,.836,1.053,1.088],[.864,.966,1.059,1.148],[.967,1,1.148,1.123]]){
  b.tube(p(a),p(d),R*x,col,GOLD,m,R*y,false);
 }
 b.tube(p(.91),p(.97),R*1.102,col,GOLD,m,R*1.106);
 b.tube(p(.971),p(.998),R*bore,black,BORE,m);
 b.tube(p(.997),p(1),R*bore,col,GOLD,m,R*1.123,false);
 b.tube(p(.10),p(.119),R*1.247,base,IRON,m);
 if(near){
  for(let i=0;i<8;i++){
   const ray=unit(cross(dir,[Math.sin(i*TAU/8),Math.cos(i*TAU/8),0]));
   b.line(add(p(.28),ray,R*1.164),add(p(.458),ray,R*1.105),.021*R,col,GOLD);
  }
 }
}
